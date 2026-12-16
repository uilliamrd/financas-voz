"use client";
import { useMemo, useState } from "react";
import { Bar as RBar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/components/store";
import { Card, Empty, Header } from "@/components/ui";
import { CategoryDetail } from "@/components/CategoryDetail";
import { categoryColor } from "@/lib/categories";
import { brl, brlShort, isoDate, monthKey, MONTHS_FULL } from "@/lib/format";
import { categoryBreakdown, categoryTrends, lastMonths, recurring, shiftMonth, weekdaySpend } from "@/lib/insights";

export default function Graficos() {
  const { txs, profile } = useStore();
  const custom = profile?.custom_categories ?? [];
  const today = isoDate();
  const [key, setKey] = useState(monthKey(today));
  const [kind, setKind] = useState<"in" | "out">("out");
  const [openCat, setOpenCat] = useState<string | null>(null);
  const cats = useMemo(() => categoryBreakdown(txs, key, kind), [txs, key, kind]);
  const months = useMemo(() => lastMonths(txs, 6, key === monthKey(today) ? today : key + "-28"), [txs, key, today]);
  const trends = useMemo(() => categoryTrends(txs, today, profile).slice(0, 6), [txs, today, profile]);
  const week = useMemo(() => weekdaySpend(txs, today), [txs, today]);
  const rec = useMemo(() => recurring(txs, today), [txs, today]);
  const maxWeek = Math.max(1, ...week.map((w) => w.value));
  const topDay = [...week].sort((a, b) => b.value - a.value)[0];
  const isCurrent = key === monthKey(today);
  const [y, m] = key.split("-").map(Number);

  return (
    <>
      <Header title={kind === "in" ? "De onde veio" : "Para onde foi"} />
      <div className="mb-3 flex items-center justify-between rounded-2xl bg-card p-1">
        <button className="h-10 w-10 text-xl" aria-label="Mês anterior" onClick={() => setKey(shiftMonth(key, -1))}>‹</button>
        <b>{MONTHS_FULL[m - 1]} {y}</b>
        <button className="h-10 w-10 text-xl disabled:opacity-30" aria-label="Próximo mês" disabled={isCurrent} onClick={() => setKey(shiftMonth(key, 1))}>›</button>
      </div>

      <Card>
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-card2 p-1 text-sm font-semibold">
          {([["out", "Saídas"], ["in", "Entradas"]] as const).map(([k, l]) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}
              className={`rounded-full py-1.5 ${kind === k ? (k === "in" ? "bg-green text-white" : "bg-ink text-bg") : "text-soft"}`}>{l}</button>
          ))}
        </div>
        {cats.items.length === 0 ? <Empty>{kind === "in" ? "Nenhuma entrada neste mês." : "Sem gastos neste mês."}</Empty> : (
          <div className="flex items-center gap-4">
            <div className="relative h-[150px] w-[150px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={cats.items} dataKey="value" nameKey="category" innerRadius={48} outerRadius={72} paddingAngle={1.5} stroke="none" isAnimationActive={false}
                    onClick={(e: { category?: string; payload?: { category?: string } }) => setOpenCat(e?.category ?? e?.payload?.category ?? null)} className="cursor-pointer">
                    {cats.items.map((c) => <Cell key={c.category} fill={categoryColor(c.category, custom)} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div><p className="text-[11px] text-soft">{kind === "in" ? "recebido" : "gasto"}</p><p className={`num text-sm font-extrabold ${kind === "in" ? "text-green" : ""}`}>{brl(cats.total)}</p></div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-[13px]">
              {cats.items.slice(0, 7).map((c) => (
                <li key={c.category} className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: categoryColor(c.category, custom) }} />
                  <span className="min-w-0 flex-1 truncate">{c.category}</span>
                  <b className="num">{Math.round(c.share * 100)}%</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        {cats.items.length > 0 && (
          <>
            <ul className="mt-4 border-t border-line pt-1">
              {cats.items.map((c) => (
                <li key={c.category}>
                  <button className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left last:border-0" onClick={() => setOpenCat(c.category)}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-semibold">{c.category}</span>
                        <span className="num font-semibold">{brl(c.value)}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line">
                        <span className="block h-full rounded-full" style={{ width: `${(c.value / cats.items[0].value) * 100}%`, background: categoryColor(c.category, custom) }} />
                      </span>
                      <span className="mt-1 block text-xs text-soft">{c.count} {c.count === 1 ? "lançamento" : "lançamentos"} · {Math.round(c.share * 100)}%</span>
                    </span>
                    <span className="text-lg text-soft" aria-hidden>›</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-center text-xs text-soft">Toque numa categoria para ver {kind === "in" ? "os recebimentos" : "as compras"}</p>
          </>
        )}
      </Card>
      <CategoryDetail category={openCat} kind={kind} monthKey={key} monthTotal={cats.total} onClose={() => setOpenCat(null)} />

      <Card className="mt-3">
        <p className="font-bold">Entradas e saídas por mês</p>
        <p className="text-xs text-soft">Últimos 6 meses</p>
        <div className="mt-2 h-[180px]">
          <ResponsiveContainer>
            <BarChart data={months} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--soft)", fontSize: 12 }} />
              <YAxis hide />
              <Tooltip cursor={{ fill: "var(--card2)" }} formatter={(v) => brl(Number(v))} contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--ink)" }} />
              <RBar dataKey="income" name="Entradas" fill="var(--green)" radius={[6, 6, 2, 2]} isAnimationActive={false} />
              <RBar dataKey="out" name="Saídas" fill="var(--out)" radius={[6, 6, 2, 2]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1 flex gap-4 text-xs text-soft"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-green" />Entradas</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-out" />Saídas</span></div>
      </Card>

      <Card className="mt-3">
        <p className="font-bold">Comparado com a média</p>
        <p className="text-xs text-soft">Este mês até hoje, contra o mesmo período dos 3 meses anteriores</p>
        {trends.length === 0 ? <Empty>Preciso de pelo menos um mês anterior para comparar.</Empty> : (
          <ul className="mt-2 text-sm">
            {trends.map((t) => (
              <li key={t.category} className="flex items-center justify-between border-b border-line py-2 last:border-0">
                <span>{t.category}</span>
                <span className="num">
                  <span className="mr-2 text-soft">{brlShort(t.now)} vs {brlShort(t.avg)}</span>
                  <b className={t.now > t.avg ? "text-out" : "text-green"}>{t.avg ? `${t.now > t.avg ? "+" : "−"}${Math.round(Math.abs(t.change) * 100)}%` : "novo"}</b>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-3">
        <p className="font-bold">Seus dias de mais gasto</p>
        <p className="text-xs text-soft">Média por dia da semana, últimas 8 semanas{topDay?.value > 0 && ` · pico: ${topDay.day}`}</p>
        <div className="mt-3 grid h-[120px] grid-cols-7 items-end gap-1.5">
          {week.map((w) => (
            <div key={w.day} className="flex h-full flex-col items-center justify-end gap-1">
              <span className="num text-[10px] text-soft">{w.value ? brlShort(w.value).replace("R$ ", "") : ""}</span>
              <div className="w-full rounded-md" style={{ height: `${(w.value / maxWeek) * 80}%`, minHeight: 3, background: w === topDay && w.value ? "var(--out)" : "var(--line)" }} />
              <span className="text-[11px] text-soft">{w.day.slice(0, 3)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-3">
        <p className="font-bold">Gastos que se repetem</p>
        <p className="text-xs text-soft">Detectados nos últimos 3 meses</p>
        {rec.length === 0 ? <Empty>Ainda não encontrei gastos recorrentes.</Empty> : (
          <ul className="mt-2 text-sm">
            {rec.map((r) => (
              <li key={r.name + r.category} className="flex justify-between border-b border-line py-2 last:border-0">
                <span>{r.name} <span className="text-soft">· por volta do dia {r.day}</span></span>
                <span className="num font-semibold">{brl(r.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
