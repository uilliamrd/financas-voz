"use client";
import { useState } from "react";
import { useStore } from "@/components/store";
import { Bar, Card, Empty, Header, Sheet } from "@/components/ui";
import { brl, isoDate, MONTHS } from "@/lib/format";
import { goalPlan, incomeBase, isVariable } from "@/lib/insights";
import type { Goal } from "@/lib/types";

const toNum = (s: string) => { const v = parseFloat(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const fmtDate = (iso: string | null) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]}/${iso.slice(0, 4)}` : "sem prazo");

export default function Objetivos() {
  const { goals, saveGoal, deleteGoal, profile, txs } = useStore();
  const variable = isVariable(profile);
  const base = incomeBase(txs, profile, isoDate());
  const gp = profile?.goal_percent ?? 10;
  const perEntryMonths = (left: number) => (base.avg > 0 && gp > 0 ? Math.ceil(left / (base.avg * gp / 100)) : null);
  const [edit, setEdit] = useState<Partial<Goal> | null>(null);
  const [form, setForm] = useState({ name: "", target: "", saved: "", deadline: "" });
  const [deposit, setDeposit] = useState<Goal | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const openEdit = (g?: Goal) => {
    setEdit(g ?? {});
    setForm({ name: g?.name ?? "", target: g ? String(g.target).replace(".", ",") : "", saved: g ? String(g.saved).replace(".", ",") : "", deadline: g?.deadline ?? "" });
  };

  return (
    <>
      <Header title="Objetivos" right={<button className="btn btn-primary !py-2" onClick={() => openEdit()}>+ Novo</button>} />
      {variable && goals.length > 0 && (
        <p className="mb-3 rounded-2xl bg-greenbg p-3 text-[13px]">Renda variável: em vez de um valor fixo por mês, guarde <b>{gp}% de cada entrada</b>. Em meses bons, guarde mais. Dá para mudar a % em Ajustes.</p>
      )}
      {goals.length === 0 && <Empty>Crie seu primeiro objetivo, como a reserva de emergência.</Empty>}
      <div className="space-y-3">
        {goals.map((g) => {
          const p = goalPlan(g, isoDate());
          return (
            <Card key={g.id}>
              <button className="w-full text-left" onClick={() => openEdit(g)}>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-bold">{g.name}</h2>
                  <b className="num">{Math.round(p.pct * 100)}%</b>
                </div>
                <div className="my-2"><Bar pct={p.pct} /></div>
                <p className="text-[13px] text-soft">
                  <span className="num">{brl(g.saved)}</span> de <span className="num">{brl(g.target)}</span> · {fmtDate(g.deadline)}
                  {p.left <= 0 ? " · concluído!" : variable ? (perEntryMonths(p.left) ? ` · com ${gp}% de cada entrada, ~${perEntryMonths(p.left)} meses` : "") : p.perMonth ? ` · guarde ${brl(p.perMonth)}/mês` : ""}
                </p>
              </button>
              {p.left > 0 && <button className="btn btn-ghost mt-3 w-full !py-2 text-sm" onClick={() => { setDeposit(g); setAmount(""); }}>Guardar dinheiro</button>}
            </Card>
          );
        })}
      </div>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar objetivo" : "Novo objetivo"}>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try { await saveGoal({ id: edit?.id, name: form.name, target: toNum(form.target), saved: toNum(form.saved), deadline: form.deadline || null }); setEdit(null); } finally { setBusy(false); }
        }}>
          <label className="block text-sm font-semibold">Nome<input className="field mt-1" required value={form.name} placeholder="Viagem, notebook, reserva…" onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-semibold">Meta (R$)<input className="field mt-1 num" required inputMode="decimal" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
            <label className="block text-sm font-semibold">Já guardado<input className="field mt-1 num" inputMode="decimal" value={form.saved} onChange={(e) => setForm({ ...form, saved: e.target.value })} /></label>
          </div>
          <label className="block text-sm font-semibold">Prazo<input className="field mt-1" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
          <div className="flex gap-2 pt-2">
            {edit?.id && <button type="button" className="btn btn-ghost flex-1 text-out" onClick={async () => { await deleteGoal(edit.id!); setEdit(null); }}>Excluir</button>}
            <button className="btn btn-primary flex-1" disabled={busy || toNum(form.target) <= 0}>Salvar</button>
          </div>
        </form>
      </Sheet>

      <Sheet open={!!deposit} onClose={() => setDeposit(null)} title={deposit ? `Guardar em ${deposit.name}` : ""}>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          if (!deposit) return;
          setBusy(true);
          try { await saveGoal({ ...deposit, saved: deposit.saved + toNum(amount) }); setDeposit(null); } finally { setBusy(false); }
        }}>
          <input className="field num text-2xl font-bold" autoFocus inputMode="decimal" placeholder="R$ 0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy || toNum(amount) <= 0}>Adicionar {toNum(amount) > 0 && brl(toNum(amount))}</button>
        </form>
      </Sheet>
    </>
  );
}
