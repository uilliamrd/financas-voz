import type { Goal, Profile, Tip, Transaction } from "./types.ts";
import { brl, isoDate, MONTHS, monthKey, WEEKDAYS } from "./format.ts";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round2 = (v: number) => Math.round(v * 100) / 100;

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export const daysInMonth = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

export function monthSummary(txs: Transaction[], key: string, uptoDay = 31) {
  const list = txs.filter((t) => monthKey(t.occurred_on) === key && Number(t.occurred_on.slice(8)) <= uptoDay);
  const income = sum(list.filter((t) => t.kind === "in").map((t) => t.amount));
  const out = sum(list.filter((t) => t.kind === "out").map((t) => t.amount));
  const byCat = new Map<string, number>();
  list.filter((t) => t.kind === "out").forEach((t) => byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount));
  const byCategory = [...byCat.entries()].map(([category, value]) => ({ category, value: round2(value) })).sort((a, b) => b.value - a.value);
  return { key, income: round2(income), out: round2(out), balance: round2(income - out), byCategory, count: list.length };
}

export function lastMonths(txs: Transaction[], n: number, today = isoDate()) {
  const cur = monthKey(today);
  return Array.from({ length: n }, (_, i) => {
    const key = shiftMonth(cur, i - n + 1);
    const s = monthSummary(txs, key);
    return { key, label: MONTHS[Number(key.slice(5)) - 1], income: s.income, out: s.out };
  });
}

/** Gasto por dia da semana nas últimas 8 semanas. */
export function weekdaySpend(txs: Transaction[], today = isoDate()) {
  const start = new Date(today + "T12:00:00");
  start.setDate(start.getDate() - 56);
  const from = isoDate(start);
  const acc = Array(7).fill(0) as number[];
  txs.filter((t) => t.kind === "out" && t.occurred_on > from && t.occurred_on <= today)
    .forEach((t) => { acc[new Date(t.occurred_on + "T12:00:00").getDay()] += t.amount; });
  return acc.map((v, i) => ({ day: WEEKDAYS[i], value: round2(v / 8) }));
}

/** Compara o mês até hoje com a média dos 3 meses anteriores no mesmo período. */
export function categoryTrends(txs: Transaction[], today = isoDate(), profile: Profile | null = null) {
  txs = txs.filter((t) => !isFixedTx(t, profile, txs, today));
  const key = monthKey(today);
  const day = Number(today.slice(8));
  const cur = monthSummary(txs, key, day).byCategory;
  const prev = [1, 2, 3].map((i) => monthSummary(txs, shiftMonth(key, -i), day).byCategory);
  const monthsWithData = prev.filter((p) => p.length > 0).length;
  if (!monthsWithData) return [];
  const cats = new Set([...cur.map((c) => c.category), ...prev.flat().map((c) => c.category)]);
  return [...cats].map((category) => {
    const now = cur.find((c) => c.category === category)?.value ?? 0;
    const avg = sum(prev.map((p) => p.find((c) => c.category === category)?.value ?? 0)) / monthsWithData;
    const change = avg > 0 ? (now - avg) / avg : now > 0 ? 1 : 0;
    return { category, now: round2(now), avg: round2(avg), change };
  }).filter((t) => t.now > 0 || t.avg > 0).sort((a, b) => Math.abs(b.now - b.avg) - Math.abs(a.now - a.avg));
}

const norm = (s: string | null) => (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

/** Gastos que se repetem em pelo menos 2 dos últimos 3 meses com valor parecido. */
export function recurring(txs: Transaction[], today = isoDate()) {
  const key = monthKey(today);
  const months = [0, 1, 2].map((i) => shiftMonth(key, -i));
  const groups = new Map<string, Transaction[]>();
  txs.filter((t) => t.kind === "out" && months.includes(monthKey(t.occurred_on)) && (t.place || t.category))
    .forEach((t) => {
      const k = `${norm(t.place) || norm(t.category)}|${t.category}`;
      groups.set(k, [...(groups.get(k) ?? []), t]);
    });
  const out: { name: string; category: string; amount: number; day: number }[] = [];
  for (const list of groups.values()) {
    const ms = new Set(list.map((t) => monthKey(t.occurred_on)));
    if (ms.size < 2) continue;
    const amounts = list.map((t) => t.amount);
    const avg = sum(amounts) / amounts.length;
    if (amounts.every((a) => Math.abs(a - avg) / avg <= 0.15) && list.length <= ms.size + 1) {
      const last = list.sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))[0];
      out.push({ name: last.place ?? last.category, category: last.category, amount: round2(avg), day: Number(last.occurred_on.slice(8)) });
    }
  }
  return out.sort((a, b) => b.amount - a.amount);
}

export function goalPlan(g: Goal, today = isoDate()) {
  const left = Math.max(0, g.target - g.saved);
  const pct = Math.min(1, g.saved / g.target);
  if (!g.deadline) return { left, pct, monthsLeft: null as number | null, perMonth: null as number | null };
  const [y, m] = today.split("-").map(Number);
  const [gy, gm] = g.deadline.split("-").map(Number);
  const monthsLeft = Math.max(1, (gy - y) * 12 + (gm - m));
  return { left, pct, monthsLeft, perMonth: round2(left / monthsLeft) };
}

export const isVariable = (profile: Profile | null) => profile?.income_type === "variable";

/**
 * Renda de referência. Fixa: o maior entre o que entrou e a renda cadastrada.
 * Variável: média das entradas dos últimos 3 meses fechados (ou a média informada, se ainda não há histórico)
 * e o mês mais fraco, para planejar sem contar com dinheiro que talvez não venha.
 */
export function incomeBase(txs: Transaction[], profile: Profile | null, today = isoDate()) {
  const key = monthKey(today);
  const past = [1, 2, 3].map((i) => monthSummary(txs, shiftMonth(key, -i)).income).filter((v) => v > 0);
  const declared = profile?.monthly_income ?? 0;
  const avg = past.length ? round2(sum(past) / past.length) : declared;
  const low = past.length >= 2 ? Math.min(...past) : avg;
  return { avg, low: round2(low), months: past.length };
}

/** Quanto ainda pode gastar por dia neste mês sem atrasar objetivos nem as contas fixas. */
export function dailyAllowance(txs: Transaction[], profile: Profile | null, goals: Goal[], today = isoDate()) {
  const key = monthKey(today);
  const s = monthSummary(txs, key);
  // Renda variável: só conta o que já entrou de verdade, e os objetivos levam a % de cada entrada.
  const variable = isVariable(profile);
  const income = variable ? s.income : Math.max(s.income, profile?.monthly_income ?? 0);
  const monthTx = txs.filter((t) => monthKey(t.occurred_on) === key);
  const pendingFixed = sum((profile?.fixed_costs ?? []).filter((f) => !paidThisMonth(f, monthTx)).map((f) => f.amount));
  const goalsMonthly = variable
    ? (goals.some((g) => g.saved < g.target) ? s.income * (profile?.goal_percent ?? 10) / 100 : 0)
    : sum(goals.map((g) => goalPlan(g, today).perMonth ?? 0));
  const daysLeft = daysInMonth(key) - Number(today.slice(8)) + 1;
  const free = income - s.out - pendingFixed - goalsMonthly;
  return { perDay: Math.max(0, round2(free / daysLeft)), free: round2(free), pendingFixed: round2(pendingFixed), goalsMonthly: round2(goalsMonthly), daysLeft, income };
}

/**
 * Renda variável: como dividir uma entrada que acabou de chegar.
 * 1) Contas do mês que ainda faltam e gastos já feitos que o saldo não cobre; 2) a % dos objetivos; 3) o resto é livre.
 * `beforeId` exclui a própria entrada do saldo, para mostrar a divisão de uma entrada já registrada.
 */
export function splitIncome(amount: number, txs: Transaction[], profile: Profile | null, goals: Goal[], today = isoDate(), beforeId?: string) {
  const key = monthKey(today);
  const others = beforeId ? txs.filter((t) => t.id !== beforeId) : txs;
  const s = monthSummary(others, key);
  const monthTx = others.filter((t) => monthKey(t.occurred_on) === key);
  const pendingFixed = sum((profile?.fixed_costs ?? []).filter((f) => !paidThisMonth(f, monthTx)).map((f) => f.amount));
  // Se o mês já está no negativo (gastos antes desta entrada), isso também precisa ser coberto primeiro.
  const bills = round2(Math.min(amount, Math.max(0, pendingFixed - s.balance)));
  const open = goals.filter((g) => g.saved < g.target);
  const goalsPart = open.length ? round2(Math.min(amount - bills, amount * (profile?.goal_percent ?? 10) / 100)) : 0;
  // Reserva de emergência primeiro; os outros objetivos recebem depois que ela estiver completa.
  const target = open.find((g) => /reserva|emerg/i.test(g.name)) ?? open[0] ?? null;
  return { bills, goals: goalsPart, goal: target, free: round2(amount - bills - goalsPart), pendingFixed: round2(pendingFixed) };
}

/**
 * Gasto previsto para o fim do mês: contas fixas (pagas e pendentes) + gasto variável no ritmo atual.
 * Só calcula a partir do 7º dia, antes disso o ritmo ainda não diz nada.
 */
export function projection(txs: Transaction[], today = isoDate(), profile: Profile | null = null): number | null {
  const key = monthKey(today);
  const day = Number(today.slice(8));
  if (day < 7) return null;
  const monthOut = txs.filter((t) => t.kind === "out" && monthKey(t.occurred_on) === key);
  const fixedPaid = sum(monthOut.filter((t) => isFixedTx(t, profile, txs, today)).map((t) => t.amount));
  const variable = sum(monthOut.filter((t) => !isFixedTx(t, profile, txs, today)).map((t) => t.amount));
  const monthTx = txs.filter((t) => monthKey(t.occurred_on) === key);
  const pending = sum((profile?.fixed_costs ?? []).filter((f) => !paidThisMonth(f, monthTx)).map((f) => f.amount));
  return round2(fixedPaid + pending + (variable / day) * daysInMonth(key));
}

/** Gasto fixo: bate com uma conta fixa cadastrada, é Moradia, ou se repete todo mês. */
export function isFixedTx(t: Transaction, profile: Profile | null, all: Transaction[], today = isoDate()): boolean {
  if (t.kind !== "out") return false;
  if (t.category === "Moradia") return true;
  if ((profile?.fixed_costs ?? []).some((f) => paidThisMonth(f, [t]))) return true;
  return recurringKeys(all, today).has(`${norm(t.place) || norm(t.category)}|${t.category}`);
}

const recCache = new WeakMap<Transaction[], Map<string, Set<string>>>();
function recurringKeys(all: Transaction[], today: string): Set<string> {
  let byDay = recCache.get(all);
  if (!byDay) { byDay = new Map(); recCache.set(all, byDay); }
  let keys = byDay.get(today);
  if (!keys) {
    keys = new Set(recurring(all, today).filter((r) => r.amount >= 50).map((r) => `${norm(r.name)}|${r.category}`));
    byDay.set(today, keys);
  }
  return keys;
}

/** Resumo compacto enviado à IA para gerar dicas. */
export function buildSummary(txs: Transaction[], profile: Profile | null, goals: Goal[], today = isoDate()) {
  const key = monthKey(today);
  const top = [...txs.filter((t) => t.kind === "out" && t.occurred_on >= shiftMonth(key, -2) + "-01")
    .reduce((m, t) => m.set(t.place ?? t.category, (m.get(t.place ?? t.category) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, times]) => ({ name, times }));
  return {
    today,
    profile: profile ? { income_type: profile.income_type, monthly_income: profile.monthly_income, goal_percent_of_each_income: profile.income_type === "variable" ? profile.goal_percent : undefined, payday: profile.payday, fixed_costs: profile.fixed_costs } : null,
    income_base: incomeBase(txs, profile, today),
    current_month: monthSummary(txs, key),
    previous_months: [1, 2, 3].map((i) => monthSummary(txs, shiftMonth(key, -i))).map(({ key, income, out, byCategory }) => ({ key, income, out, byCategory: byCategory.slice(0, 6) })),
    trends_vs_3m_avg: categoryTrends(txs, today, profile).slice(0, 6),
    recurring: recurring(txs, today),
    weekday_avg_spend: weekdaySpend(txs, today),
    frequent_places: top,
    projected_month_out: projection(txs, today, profile),
    allowance: dailyAllowance(txs, profile, goals, today),
    goals: goals.map((g) => ({ name: g.name, target: g.target, saved: g.saved, deadline: g.deadline, ...goalPlan(g, today) })),
  };
}

const pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`;

/** Dicas por regras, sem IA (usadas quando a IA não está disponível ou há poucos dados). */
export function localTips(txs: Transaction[], profile: Profile | null, goals: Goal[], today = isoDate()): Tip[] {
  const tips: Tip[] = [];
  const key = monthKey(today);
  const s = monthSummary(txs, key);
  if (txs.length < 5) {
    tips.push({ title: "Registre tudo por 2 semanas", body: "Quanto mais lançamentos, melhores as dicas. Use o microfone sempre que gastar, até o cafezinho.", impact: "Dicas mais certeiras", action: "none" });
  }
  const up = categoryTrends(txs, today, profile).find((t) => t.avg > 0 && t.change > 0.2 && t.now - t.avg > 30);
  if (up) {
    const save = round2(up.now - up.avg);
    tips.push({ title: `${up.category} subiu ${pct(up.change)}`, body: `Neste mês você já gastou ${brl(up.now)} em ${up.category}, contra ${brl(up.avg)} no mesmo período dos meses anteriores. Segurar essa categoria no resto do mês economiza pelo menos ${brl(save)}.`, impact: `+ ${brl(save)}`, action: "budget" });
  }
  const proj = projection(txs, today, profile);
  const variable = isVariable(profile);
  const base = incomeBase(txs, profile, today);
  const income = variable ? base.avg : Math.max(s.income, profile?.monthly_income ?? 0);
  const fixedTotal = sum((profile?.fixed_costs ?? []).map((f) => f.amount));
  if (variable && fixedTotal > 0) {
    tips.push({ title: "Junte um mês de contas", body: `Com renda que muda todo mês, o primeiro passo é ter ${brl(fixedTotal)} separados, o valor de um mês das suas contas fixas. Assim um mês fraco não atrasa nenhuma conta. Toda entrada, separe primeiro o que falta das contas do mês.`, impact: "Contas sem sufoco", action: "goal" });
  }
  if (income > 0 && proj !== null && proj > income) {
    tips.push({ title: "No ritmo atual, o mês fecha no vermelho", body: variable ? `Seus gastos projetados são ${brl(proj)} e sua média de entradas é ${brl(income)}. Segure gastos variáveis nos próximos dias.` : `Seus gastos projetados são ${brl(proj)} e sua renda é ${brl(income)}. Segure gastos variáveis nos próximos dias.`, impact: `− ${brl(proj - income)}`, action: "budget" });
  }
  const reserve = goals.find((g) => /reserva|emerg/i.test(g.name));
  if (!reserve && income > 0) {
    tips.push({ title: "Comece a reserva de emergência", body: `O ideal é ter de 3 a 6 meses de gastos guardados. Com seus gastos atuais, a meta seria de ${brl(Math.max(s.out, income * 0.7) * 6)}. Crie o objetivo e comece com ${variable ? "10% de cada entrada" : "10% da renda"}.`, impact: variable ? "10% de cada entrada" : `${brl(income * 0.1)}/mês`, action: "goal" });
  } else if (reserve) {
    const p = goalPlan(reserve, today);
    if (variable && base.avg > 0) {
      const gp = profile?.goal_percent ?? 10;
      const months = Math.ceil(p.left / Math.max(1, base.avg * gp / 100));
      tips.push({ title: "Reserva no seu ritmo", body: `Guardando ${gp}% de cada entrada, com sua média de ${brl(base.avg)} por mês, a ${reserve.name} fica completa em cerca de ${months} ${months === 1 ? "mês" : "meses"}. Em meses bons, guarde um pouco mais para compensar os fracos.`, impact: `${pct(p.pct)} concluído`, action: "goal" });
    } else if (p.perMonth) tips.push({ title: "Reserva no prazo", body: `Para a ${reserve.name} chegar lá, guarde ${brl(p.perMonth)} por mês. Faça isso logo que o salário cair, antes de gastar.`, impact: `${pct(p.pct)} concluído`, action: "reminder" });
  }
  if (reserve && goalPlan(reserve, today).pct >= 1) {
    tips.push({ title: "Hora de investir", body: "Sua reserva está completa. O próximo passo é investir o que sobra todo mês. Comece por opções de baixo risco e liquidez, como Tesouro Selic ou CDB de liquidez diária.", impact: "Dinheiro rendendo", action: "goal" });
  }
  return tips.slice(0, 4);
}

function paidThisMonth(f: { name: string; amount: number; category: string }, monthTx: Transaction[]) {
  return monthTx.some((t) => t.kind === "out" && (
    (norm(f.name) && (norm(t.place).includes(norm(f.name)) || norm(t.description).includes(norm(f.name)))) ||
    (t.category === f.category && f.amount > 0 && Math.abs(t.amount - f.amount) / f.amount < 0.15)
  ));
}

/** Contas fixas não pagas que vencem nos próximos dias (ou já venceram neste mês). */
export function upcomingBills(txs: Transaction[], profile: Profile | null, today = isoDate(), within = 7) {
  const key = monthKey(today);
  const day = Number(today.slice(8));
  const monthTx = txs.filter((t) => monthKey(t.occurred_on) === key);
  return (profile?.fixed_costs ?? [])
    .filter((f) => f.day && !paidThisMonth(f, monthTx))
    .map((f) => ({ ...f, inDays: (f.day as number) - day }))
    .filter((f) => f.inDays <= within)
    .sort((a, b) => a.inDays - b.inDays);
}

/** Orçamentos por categoria: quanto já foi usado no mês. */
export function budgetStatus(txs: Transaction[], profile: Profile | null, today = isoDate()) {
  const s = monthSummary(txs, monthKey(today));
  return Object.entries(profile?.budgets ?? {}).filter(([, v]) => v > 0).map(([category, limit]) => {
    const used = s.byCategory.find((c) => c.category === category)?.value ?? 0;
    return { category, limit, used, pct: used / limit };
  }).sort((a, b) => b.pct - a.pct);
}

/** Entradas a receber: atrasadas, deste mês (inclui atrasadas) e dos próximos meses. */
export function receivables(pending: Transaction[], today = isoDate()) {
  const key = monthKey(today);
  const list = pending.filter((t) => t.kind === "in");
  const overdue = list.filter((t) => t.occurred_on < today);
  const month = list.filter((t) => monthKey(t.occurred_on) <= key);
  const later = list.filter((t) => monthKey(t.occurred_on) > key);
  return {
    overdue: round2(sum(overdue.map((t) => t.amount))),
    month: round2(sum(month.map((t) => t.amount))),
    later: round2(sum(later.map((t) => t.amount))),
    monthList: month.sort((a, b) => a.occurred_on.localeCompare(b.occurred_on)),
    laterList: later.sort((a, b) => a.occurred_on.localeCompare(b.occurred_on)),
  };
}

/** Total por categoria de um mês, para entradas ou saídas. */
export function categoryBreakdown(txs: Transaction[], key: string, kind: "in" | "out") {
  const list = txs.filter((t) => t.kind === kind && monthKey(t.occurred_on) === key);
  const total = round2(sum(list.map((t) => t.amount)));
  const acc = new Map<string, { value: number; count: number }>();
  list.forEach((t) => {
    const c = acc.get(t.category) ?? { value: 0, count: 0 };
    c.value += t.amount; c.count++;
    acc.set(t.category, c);
  });
  const items = [...acc.entries()]
    .map(([category, c]) => ({ category, value: round2(c.value), count: c.count, share: total ? c.value / total : 0 }))
    .sort((a, b) => b.value - a.value);
  return { total, items };
}

/** Detalhe de uma categoria num mês: lançamentos, onde mais, comparação e histórico. */
export function categoryDetail(txs: Transaction[], key: string, kind: "in" | "out", category: string, months = 6) {
  const of = (k: string) => txs.filter((t) => t.kind === kind && t.category === category && monthKey(t.occurred_on) === k);
  const list = of(key).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at));
  const total = round2(sum(list.map((t) => t.amount)));
  const prevTotal = round2(sum(of(shiftMonth(key, -1)).map((t) => t.amount)));
  const history = Array.from({ length: months }, (_, i) => {
    const k = shiftMonth(key, i - months + 1);
    return { key: k, label: MONTHS[Number(k.slice(5)) - 1], value: round2(sum(of(k).map((t) => t.amount))) };
  });
  const byPlace = new Map<string, { name: string; value: number; count: number }>();
  list.forEach((t) => {
    const name = (t.place || t.description || "Sem nome").trim();
    const id = norm(name);
    const p = byPlace.get(id) ?? { name, value: 0, count: 0 };
    p.value += t.amount; p.count++;
    byPlace.set(id, p);
  });
  const places = [...byPlace.values()].map((p) => ({ ...p, value: round2(p.value) })).sort((a, b) => b.value - a.value);
  const biggest = list.reduce<Transaction | null>((m, t) => (!m || t.amount > m.amount ? t : m), null);
  return {
    list, total, count: list.length,
    avg: list.length ? round2(total / list.length) : 0,
    prevTotal, change: prevTotal > 0 ? (total - prevTotal) / prevTotal : null,
    history, places, biggest,
  };
}
