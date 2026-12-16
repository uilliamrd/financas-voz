import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryTrends, dailyAllowance, goalPlan, incomeBase, monthSummary, projection, receivables, recurring, splitIncome } from "./insights.ts";
import type { Goal, Profile, Transaction } from "./types.ts";

let n = 0;
const tx = (occurred_on: string, kind: "in" | "out", amount: number, category: string, place: string | null = null): Transaction => ({
  id: String(n++), kind, amount, category, place, description: null, occurred_on, raw_text: null, created_at: occurred_on,
});

const txs: Transaction[] = [
  tx("2026-12-01", "in", 3200, "Salário"),
  tx("2026-12-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-12-02", "out", 150, "Alimentação", "Ifood"),
  tx("2026-11-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-11-02", "out", 40, "Alimentação", "Ifood"),
  tx("2026-10-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-10-02", "out", 50, "Alimentação", "Ifood"),
];

test("resumo do mês", () => {
  const s = monthSummary(txs, "2026-12");
  assert.equal(s.income, 3200);
  assert.equal(s.out, 1350);
  assert.equal(s.balance, 1850);
  assert.equal(s.byCategory[0].category, "Moradia");
});

test("tendência detecta alta em Alimentação", () => {
  const t = categoryTrends(txs, "2026-12-03").find((c) => c.category === "Alimentação")!;
  assert.equal(t.now, 150);
  assert.equal(t.avg, 45);
  assert.ok(t.change > 2);
});

test("aluguel é recorrente", () => {
  const r = recurring(txs, "2026-12-03");
  assert.equal(r[0].name, "Aluguel");
  assert.equal(r[0].amount, 1200);
});

test("plano do objetivo", () => {
  const p = goalPlan({ id: "g", name: "Reserva", target: 6000, saved: 1800, deadline: "2027-12-31", created_at: "" }, "2026-12-03");
  assert.equal(p.monthsLeft, 12);
  assert.equal(p.perMonth, 350);
});

test("valor diário livre considera objetivos", () => {
  const a = dailyAllowance(txs, null, [{ id: "g", name: "Reserva", target: 6000, saved: 1800, deadline: "2027-12-31", created_at: "" }], "2026-12-03");
  assert.equal(a.free, 3200 - 1350 - 350);
  assert.equal(a.daysLeft, 29);
});

test("aluguel não conta como alta de categoria nem infla a projeção", () => {
  const trends = categoryTrends(txs, "2026-12-03");
  assert.equal(trends.find((t) => t.category === "Moradia"), undefined);
  assert.equal(projection(txs, "2026-12-03"), null);
  const p = projection(txs, "2026-12-10")!;
  // 1200 fixo + 150 variável em 10 dias -> 1200 + 15*31
  assert.equal(p, 1200 + 465);
});

const autonomo: Profile = {
  id: "u", name: "U", monthly_income: 4000, payday: null, custom_categories: [], onboarded: true, budgets: {},
  income_type: "variable", goal_percent: 10,
  fixed_costs: [{ name: "Aluguel", amount: 1200, category: "Moradia", day: 5 }, { name: "Internet", amount: 100, category: "Contas", day: 15 }],
};
const reserva: Goal = { id: "g", name: "Reserva de emergência", target: 10000, saved: 0, deadline: null, created_at: "" };

test("renda variável: base é a média dos meses fechados e o pior mês", () => {
  const v = [tx("2026-09-10", "in", 5000, "Renda extra"), tx("2026-10-10", "in", 2000, "Renda extra"), tx("2026-11-10", "in", 3500, "Renda extra")];
  assert.deepEqual(incomeBase(v, autonomo, "2026-12-03"), { avg: 3500, low: 2000, months: 3 });
  assert.deepEqual(incomeBase([], autonomo, "2026-12-03"), { avg: 4000, low: 4000, months: 0 });
});

test("renda variável: cada entrada paga primeiro as contas que faltam, depois a % dos objetivos", () => {
  const v = [tx("2026-12-02", "in", 800, "Renda extra")];
  const s1 = splitIncome(800, v, autonomo, [reserva], "2026-12-03", v[0].id);
  assert.equal(s1.bills, 800); // contas pendentes (1300) maiores que a entrada
  assert.equal(s1.goals, 0);
  assert.equal(s1.free, 0);
  const v2 = [...v, tx("2026-12-03", "in", 2000, "Renda extra")];
  const s2 = splitIncome(2000, v2, autonomo, [reserva], "2026-12-03", v2[1].id);
  assert.equal(s2.bills, 500); // faltavam 1300, o saldo de 800 já cobre parte
  assert.equal(s2.goals, 200); // 10% da entrada
  assert.equal(s2.free, 1300);
  assert.equal(s2.goal?.name, "Reserva de emergência");
});

test("renda variável: o quanto pode gastar só conta o que já entrou", () => {
  const v = [tx("2026-12-01", "in", 1500, "Renda extra")];
  const a = dailyAllowance(v, autonomo, [reserva], "2026-12-01");
  assert.equal(a.income, 1500);
  assert.equal(a.goalsMonthly, 150);
  assert.equal(a.free, 1500 - 1300 - 150);
});

test("renda variável: gastos feitos antes da entrada entram na parte das contas", () => {
  const v = [tx("2026-12-01", "out", 1200, "Moradia", "Aluguel"), tx("2026-12-02", "in", 1800, "Renda extra")];
  const s = splitIncome(1800, v, autonomo, [reserva], "2026-12-03", v[1].id);
  assert.equal(s.bills, 1300); // 1200 do aluguel já pago + 100 da internet que falta
  assert.equal(s.goals, 180);
  assert.equal(s.free, 320);
});

test("a receber separa atrasados, mês atual e próximos meses", () => {
  const p = [
    { ...tx("2026-12-02", "in", 200, "Renda extra", "Socius"), status: "pending" as const },
    { ...tx("2026-12-15", "in", 200, "Renda extra", "Cerrado"), status: "pending" as const },
    { ...tx("2027-01-10", "in", 100, "Renda extra", "Alliance"), status: "pending" as const },
  ];
  const r = receivables(p, "2026-12-04");
  assert.equal(r.overdue, 200);
  assert.equal(r.month, 400);
  assert.equal(r.later, 100);
  assert.equal(r.monthList[0].place, "Socius");
});

test("categorias de entradas e detalhe da categoria", async () => {
  const { categoryBreakdown, categoryDetail } = await import("./insights.ts");
  const data: Transaction[] = [
    tx("2026-12-03", "in", 1000, "Renda extra", "Cliente A"),
    tx("2026-12-10", "in", 500, "Renda extra", "cliente a"),
    tx("2026-12-12", "in", 500, "Salário"),
    tx("2026-11-05", "in", 750, "Renda extra", "Cliente B"),
    tx("2026-12-04", "out", 80, "Alimentação", "Mercado"),
  ];
  const b = categoryBreakdown(data, "2026-12", "in");
  assert.equal(b.total, 2000);
  assert.equal(b.items[0].category, "Renda extra");
  assert.equal(b.items[0].count, 2);
  assert.equal(b.items[0].share, 0.75);
  const d = categoryDetail(data, "2026-12", "in", "Renda extra");
  assert.equal(d.total, 1500);
  assert.equal(d.list[0].occurred_on, "2026-12-10");
  assert.equal(d.places.length, 1);
  assert.equal(d.places[0].count, 2);
  assert.equal(d.prevTotal, 750);
  assert.equal(d.change, 1);
  assert.equal(d.history.at(-1)!.value, 1500);
  assert.equal(d.biggest!.amount, 1000);
});
