"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/components/store";
import { useVoice } from "@/components/Shell";
import { TxList } from "@/components/TxList";
import { Receivables } from "@/components/Receivables";
import { Bar, Card } from "@/components/ui";
import { budgetStatus, dailyAllowance, incomeBase, isVariable, localTips, monthSummary, projection, splitIncome, upcomingBills } from "@/lib/insights";
import { addDays, brl, dayLabel, isoDate, monthKey, MONTHS_FULL } from "@/lib/format";

export default function Home() {
  const { profile, txs, goals, tips, saveGoal } = useStore();
  const voice = useVoice();
  const today = isoDate();
  const s = useMemo(() => monthSummary(txs, monthKey(today)), [txs, today]);
  const allowance = useMemo(() => dailyAllowance(txs, profile, goals, today), [txs, profile, goals, today]);
  const bills = useMemo(() => upcomingBills(txs, profile, today), [txs, profile, today]);
  const budgets = useMemo(() => budgetStatus(txs, profile, today).filter((b) => b.pct >= 0.8), [txs, profile, today]);
  const proj = useMemo(() => projection(txs, today, profile), [txs, today, profile]);
  const variable = isVariable(profile);
  const base = useMemo(() => incomeBase(txs, profile, today), [txs, profile, today]);
  const refIncome = variable ? base.avg : allowance.income;
  // Renda variável: divisão da entrada mais recente dos últimos 7 dias.
  const lastIn = variable ? txs.find((t) => t.kind === "in" && t.occurred_on >= addDays(today, -7)) : undefined;
  const split = useMemo(() => (lastIn ? splitIncome(lastIn.amount, txs, profile, goals, today, lastIn.id) : null), [lastIn, txs, profile, goals, today]);
  const [stored, setStored] = useState<string[]>([]);
  useEffect(() => { try { setStored(JSON.parse(localStorage.getItem("entradas-guardadas") ?? "[]")); } catch {} }, []);
  const markStored = (id: string) => {
    const next = [...stored, id].slice(-50);
    setStored(next);
    try { localStorage.setItem("entradas-guardadas", JSON.stringify(next)); } catch {}
  };
  const tip = tips?.content.tips[0] ?? localTips(txs, profile, goals, today)[0];
  const first = profile?.name?.split(" ")[0];

  return (
    <>
      <div className="flex items-center justify-between pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-3">
        <div>
          <p className="text-sm text-soft">{MONTHS_FULL[Number(today.slice(5, 7)) - 1]}</p>
          <h1 className="text-[26px] font-extrabold tracking-tight">{first ? `Olá, ${first}` : "Olá"}</h1>
        </div>
        <div className="flex gap-2">
          <button aria-label="Foto de nota fiscal" onClick={() => voice("photo")} className="grid h-11 w-11 place-items-center rounded-full bg-card">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="4" /></svg>
          </button>
          <Link href="/ajustes" aria-label="Ajustes" className="grid h-11 w-11 place-items-center rounded-full bg-card">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
          </Link>
        </div>
      </div>

      <Card>
        <p className="text-sm text-soft">{s.balance >= 0 ? "Sobrou este mês" : "Faltou este mês"}</p>
        <p className={`num text-[40px] font-extrabold leading-tight ${s.balance < 0 ? "text-out" : ""}`}>{brl(s.balance)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-greenbg p-3"><p className="text-xs text-soft">Entradas</p><p className="num text-lg font-bold text-green">{brl(s.income)}</p></div>
          <div className="rounded-2xl bg-outbg p-3"><p className="text-xs text-soft">Saídas</p><p className="num text-lg font-bold text-out">{brl(s.out)}</p></div>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
          <span className="text-soft">{variable ? "Pode gastar hoje, com o que já entrou" : "Pode gastar hoje, sem atrasar objetivos"}</span>
          <b className="num">{brl(allowance.perDay)}</b>
        </div>
        {refIncome > 0 && proj !== null && proj > refIncome && (
          <p className="mt-2 rounded-xl bg-warnbg p-2 text-[13px]">No ritmo atual o mês fecha com {brl(proj)} de gastos, acima {variable ? "da sua média de entradas" : "da renda"}.</p>
        )}
        {variable && allowance.pendingFixed > 0 && (
          <p className="mt-2 text-[13px] text-soft">
            {s.balance >= allowance.pendingFixed
              ? <>As contas que faltam este mês (<b className="num">{brl(allowance.pendingFixed)}</b>) já estão cobertas pelo que entrou.</>
              : <>Para as contas que faltam este mês, ainda precisa entrar <b className="num text-ink">{brl(allowance.pendingFixed - Math.max(0, s.balance))}</b>.</>}
          </p>
        )}
      </Card>

      <Receivables />

      {lastIn && split && (
        <Card className="mt-3">
          <p className="font-bold">Divida sua entrada de {brl(lastIn.amount)}</p>
          <p className="text-xs text-soft">{lastIn.place ?? lastIn.category} · {dayLabel(lastIn.occurred_on, today)}</p>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-line">
            <div style={{ width: `${(split.bills / lastIn.amount) * 100}%`, background: "var(--out)" }} />
            <div style={{ width: `${(split.goals / lastIn.amount) * 100}%`, background: "var(--green)" }} />
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            <li className="flex justify-between"><span><i className="mr-2 inline-block h-2 w-2 rounded-full bg-out" />Contas e gastos do mês</span><b className="num">{brl(split.bills)}</b></li>
            <li className="flex justify-between"><span><i className="mr-2 inline-block h-2 w-2 rounded-full bg-green" />{split.goal ? split.goal.name : "Objetivos"} ({profile?.goal_percent ?? 10}%)</span><b className="num">{brl(split.goals)}</b></li>
            <li className="flex justify-between"><span><i className="mr-2 inline-block h-2 w-2 rounded-full bg-line" />Livre para gastar</span><b className="num">{brl(split.free)}</b></li>
          </ul>
          {split.goal && split.goals > 0 && (stored.includes(lastIn.id)
            ? <p className="mt-3 text-center text-sm font-semibold text-green">Guardado em {split.goal.name} ✓</p>
            : <button className="btn btn-primary mt-3 w-full" onClick={async () => { await saveGoal({ ...split.goal!, saved: split.goal!.saved + split.goals }); markStored(lastIn.id); }}>Já separei {brl(split.goals)} para {split.goal.name}</button>)}
        </Card>
      )}

      {(bills.length > 0 || budgets.length > 0) && (
        <Card className="mt-3">
          <p className="mb-2 font-bold">Atenção</p>
          <ul className="space-y-2 text-sm">
            {bills.map((b) => (
              <li key={b.name} className="flex justify-between gap-2">
                <span>{b.name} {b.inDays < 0 ? <b className="text-out">venceu dia {b.day}</b> : b.inDays === 0 ? <b className="text-warn">vence hoje</b> : <>vence em {b.inDays} {b.inDays === 1 ? "dia" : "dias"}</>}</span>
                <span className="num font-semibold">{brl(b.amount)}</span>
              </li>
            ))}
            {budgets.map((b) => (
              <li key={b.category}>
                <div className="mb-1 flex justify-between"><span>Orçamento de {b.category}</span><span className="num">{brl(b.used)} de {brl(b.limit)}</span></div>
                <Bar pct={b.pct} color={b.pct >= 1 ? "var(--out)" : "var(--warn)"} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tip && (
        <Link href="/dicas" className="mt-3 block rounded-3xl border-l-4 border-green bg-card p-4">
          <p className="font-bold">{tip.title}</p>
          <p className="mt-1 text-sm text-soft">{tip.body}</p>
        </Link>
      )}

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-lg font-bold">Últimos lançamentos</h2>
        <Link href="/historico" className="text-sm font-semibold text-green">Ver tudo</Link>
      </div>
      <TxList txs={txs.slice(0, 8)} />
      {txs.length === 0 && (
        <button className="btn btn-primary mt-2 w-full" onClick={() => voice("voice")}>Registrar meu primeiro gasto</button>
      )}
      <p className="mt-6 text-center text-xs text-soft">{s.count} lançamentos neste mês</p>
    </>
  );
}
