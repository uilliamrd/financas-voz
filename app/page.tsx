"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useStore } from "@/components/store";
import { useVoice } from "@/components/Shell";
import { TxList } from "@/components/TxList";
import { Bar, Card } from "@/components/ui";
import { budgetStatus, dailyAllowance, localTips, monthSummary, projection, upcomingBills } from "@/lib/insights";
import { brl, isoDate, monthKey, MONTHS_FULL } from "@/lib/format";

export default function Home() {
  const { profile, txs, goals, tips } = useStore();
  const voice = useVoice();
  const today = isoDate();
  const s = useMemo(() => monthSummary(txs, monthKey(today)), [txs, today]);
  const allowance = useMemo(() => dailyAllowance(txs, profile, goals, today), [txs, profile, goals, today]);
  const bills = useMemo(() => upcomingBills(txs, profile, today), [txs, profile, today]);
  const budgets = useMemo(() => budgetStatus(txs, profile, today).filter((b) => b.pct >= 0.8), [txs, profile, today]);
  const proj = useMemo(() => projection(txs, today, profile), [txs, today, profile]);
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
          <span className="text-soft">Pode gastar hoje, sem atrasar objetivos</span>
          <b className="num">{brl(allowance.perDay)}</b>
        </div>
        {allowance.income > 0 && proj !== null && proj > allowance.income && (
          <p className="mt-2 rounded-xl bg-warnbg p-2 text-[13px]">No ritmo atual o mês fecha com {brl(proj)} de gastos, acima da renda.</p>
        )}
      </Card>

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
