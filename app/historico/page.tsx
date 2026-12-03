"use client";
import { useMemo, useState } from "react";
import { useStore } from "@/components/store";
import { TxList } from "@/components/TxList";
import { Header } from "@/components/ui";
import { brl } from "@/lib/format";

export default function Historico() {
  const { txs } = useStore();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | "in" | "out">("all");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return txs.filter((t) => (kind === "all" || t.kind === kind) && (!s || [t.place, t.description, t.category, t.raw_text].some((x) => x?.toLowerCase().includes(s))));
  }, [txs, q, kind]);
  const total = list.reduce((a, t) => a + (t.kind === "in" ? t.amount : -t.amount), 0);

  return (
    <>
      <Header title="Histórico" />
      <input className="field" placeholder="Buscar: padaria, uber, Lazer…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 flex gap-2 text-sm">
        {([["all", "Tudo"], ["out", "Saídas"], ["in", "Entradas"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-full px-3 py-1.5 font-semibold ${kind === k ? "bg-ink text-bg" : "bg-card text-soft"}`}>{l}</button>
        ))}
        <span className="num ml-auto self-center text-soft">{list.length} · {brl(total)}</span>
      </div>
      <TxList txs={list.slice(0, 400)} grouped />
    </>
  );
}
