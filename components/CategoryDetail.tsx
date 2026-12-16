"use client";
import { useMemo } from "react";
import { Bar as RBar, BarChart, Cell, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { useStore } from "./store";
import { CatIcon, Sheet } from "./ui";
import { TxList } from "./TxList";
import { categoryColor } from "@/lib/categories";
import { brl, brlShort, dayLabel, MONTHS_FULL } from "@/lib/format";
import { categoryDetail } from "@/lib/insights";

export function CategoryDetail({ category, kind, monthKey, monthTotal, onClose }: {
  category: string | null; kind: "in" | "out"; monthKey: string; monthTotal: number; onClose: () => void;
}) {
  const { txs, profile } = useStore();
  const custom = profile?.custom_categories ?? [];
  const d = useMemo(() => (category ? categoryDetail(txs, monthKey, kind, category) : null), [txs, monthKey, kind, category]);
  const color = category ? categoryColor(category, custom) : "";
  const month = MONTHS_FULL[Number(monthKey.slice(5)) - 1].toLowerCase();
  const isIn = kind === "in";
  // Gastar mais é ruim; receber mais é bom.
  const up = d?.change != null && d.change > 0;
  const good = isIn ? up : !up;

  return (
    <Sheet open={!!category && !!d} onClose={onClose}>
      {category && d && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <CatIcon name={category} custom={custom} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-bold">{category}</h2>
              <p className="text-[13px] text-soft">{isIn ? "Entradas" : "Saídas"} de {month}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-card2 p-4">
            <p className={`num text-[28px] font-extrabold leading-tight ${isIn ? "text-green" : ""}`}>{brl(d.total)}</p>
            <p className="mt-1 text-[13px] text-soft">
              {monthTotal > 0 && <>{Math.round((d.total / monthTotal) * 100)}% {isIn ? "do que entrou" : "do que saiu"} no mês · </>}
              {d.count} {d.count === 1 ? "lançamento" : "lançamentos"}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-card p-2.5">
                <p className="text-[11px] text-soft">Média por {isIn ? "entrada" : "compra"}</p>
                <p className="num font-bold">{brl(d.avg)}</p>
              </div>
              <div className="rounded-xl bg-card p-2.5">
                <p className="text-[11px] text-soft">Mês anterior</p>
                <p className="num font-bold">
                  {brl(d.prevTotal)}
                  {d.change != null && <span className={`ml-1.5 text-xs ${good ? "text-green" : "text-out"}`}>{up ? "+" : "−"}{Math.round(Math.abs(d.change) * 100)}%</span>}
                </p>
              </div>
            </div>
            {d.biggest && d.count > 1 && (
              <p className="mt-2 text-[13px] text-soft">
                {isIn ? "Maior entrada" : "Maior compra"}: <b className="text-ink">{d.biggest.place || d.biggest.description || category}</b>, {brl(d.biggest.amount)} ({dayLabel(d.biggest.occurred_on)})
              </p>
            )}
          </div>

          <p className="mt-4 font-bold">Últimos 6 meses</p>
          <div className="mt-1 h-[110px]">
            <ResponsiveContainer>
              <BarChart data={d.history} margin={{ top: 14, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--soft)", fontSize: 12 }} />
                <YAxis hide />
                <RBar dataKey="value" radius={[6, 6, 2, 2]} isAnimationActive={false}
                  label={{ position: "top", fill: "var(--soft)", fontSize: 10, formatter: (v: unknown) => (Number(v) ? brlShort(Number(v)).replace("R$ ", "") : "") }}>
                  {d.history.map((h) => <Cell key={h.key} fill={h.key === monthKey ? color : "var(--line)"} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {d.places.length > 1 && (
            <>
              <p className="mt-4 font-bold">{isIn ? "De onde veio" : "Onde você mais gastou"}</p>
              <ul className="mt-2 space-y-2.5">
                {d.places.slice(0, 5).map((p) => (
                  <li key={p.name} className="text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate">{p.name} <span className="text-soft">· {p.count}×</span></span>
                      <span className="num font-semibold">{brl(p.value)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full" style={{ width: `${(p.value / d.places[0].value) * 100}%`, background: color }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-5 font-bold">{isIn ? "Recebimentos" : "Compras"} ({d.count})</p>
          <p className="text-xs text-soft">Toque num item para corrigir ou mudar de categoria.</p>
          <TxList txs={d.list} />
        </>
      )}
    </Sheet>
  );
}
