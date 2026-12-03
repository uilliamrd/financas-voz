"use client";
import { useMemo, useState } from "react";
import { Bar as RBar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/components/store";
import { Card, Empty, Header } from "@/components/ui";
import { categoryColor } from "@/lib/categories";
import { brl, brlShort, isoDate, monthKey, MONTHS_FULL } from "@/lib/format";
import { categoryTrends, lastMonths, monthSummary, recurring, shiftMonth, weekdaySpend } from "@/lib/insights";

export default function Graficos() {
  const { txs, profile } = useStore();
  const custom = profile?.custom_categories ?? [];
  const today = isoDate();
  const [key, setKey] = useState(monthKey(today));
  const s = useMemo(() => monthSummary(txs, key), [txs, key]);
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
      <Header title="Para onde foi" />
      <div className="mb-3 flex items-center justify-between rounded-2xl bg-card p-1">
        <button className="h-10 w-10 text-xl" aria-label="Mês anterior" onClick={() => setKey(shiftMonth(key, -1))}>‹</button>
        <b>{MONTHS_FULL[m - 1]} {y}</b>
        <button className="h-10 w-10 text-xl disabled:opacity-30" aria-label="Próximo mês" disabled={isCurrent} onClick={() => setKey(shiftMonth(key, 1))}>›</button>
      </div>

      <Card>
        {s.byCategory.length === 0 ? <Empty>Sem gastos neste mês.</Empty> : (
          <div className="flex items-center gap-4">
            <div className="relative h-[150px] w-[150px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={s.byCategory} dataKey="value" nameKey="category" innerRadius={48} outerRadius={72} paddingAngle={1.5} stroke="none" isAnimationActive={false}>
                    {s.byCategory.map((c) => <Cell key={c.category} fill={categoryColor(c.category, custom)} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div><p className="text-[11px] text-soft">gasto</p><p className="num text-sm font-extrabold">{brl(s.out)}</p></div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-[13px]">
              {s.byCategory.slice(0, 7).map((c) => (
                <li key={c.category} className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: categoryColor(c.category, custom) }} />
                  <span className="min-w-0 flex-1 truncate">{c.category}</span>
                  <b className="num">{Math.round((c.value / s.out) * 100)}%</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        {s.byCategory.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-line pt-3 text-sm">
            {s.byCategory.map((c) => (
              <li key={c.category} className="flex justify-between"><span>{c.category}</span><span className="num font-semibold">{brl(c.value)}</span></li>
            ))}
          </ul>
        )}
      </Card>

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
