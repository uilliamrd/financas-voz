"use client";
import type { Draft } from "@/lib/types";
import { categoryNames } from "@/lib/categories";

export function DraftEditor({ draft, onChange, custom = [] }: { draft: Draft; onChange: (d: Draft) => void; custom?: string[] }) {
  const cats = categoryNames(draft.kind, custom);
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="col-span-2 flex rounded-xl bg-card2 p-1 text-sm font-semibold">
        {(["out", "in"] as const).map((k) => (
          <button key={k} type="button" onClick={() => set({ kind: k, category: k === draft.kind ? draft.category : categoryNames(k, custom)[0] })}
            className={`flex-1 rounded-lg py-2 ${draft.kind === k ? (k === "out" ? "bg-out text-white" : "bg-green text-white") : "text-soft"}`}>
            {k === "out" ? "Saída" : "Entrada"}
          </button>
        ))}
      </label>
      <label className="text-xs text-soft">Valor (R$)
        <input className="field mt-1 font-semibold num" inputMode="decimal" value={String(draft.amount).replace(".", ",")}
          onChange={(e) => { const v = parseFloat(e.target.value.replace(/\./g, "").replace(",", ".")); set({ amount: Number.isFinite(v) ? v : 0 }); }} />
      </label>
      <label className="text-xs text-soft">Categoria
        <select className="field mt-1 font-semibold" value={cats.includes(draft.category) ? draft.category : ""} onChange={(e) => set({ category: e.target.value })}>
          {!cats.includes(draft.category) && <option value="">{draft.category}</option>}
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="text-xs text-soft">Onde
        <input className="field mt-1" value={draft.place ?? ""} placeholder="Padaria" onChange={(e) => set({ place: e.target.value || null })} />
      </label>
      <label className="text-xs text-soft">Data
        <input className="field mt-1" type="date" value={draft.occurred_on} onChange={(e) => set({ occurred_on: e.target.value })} />
      </label>
      <label className="col-span-2 text-xs text-soft">Descrição
        <input className="field mt-1" value={draft.description ?? ""} onChange={(e) => set({ description: e.target.value || null })} />
      </label>
    </div>
  );
}
