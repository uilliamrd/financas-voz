"use client";
import { useMemo, useState } from "react";
import { useStore } from "./store";
import { Card, Sheet } from "./ui";
import { receivables } from "@/lib/insights";
import { brl, isoDate } from "@/lib/format";
import { categoryNames } from "@/lib/categories";
import type { Transaction } from "@/lib/types";

const toNum = (s: string) => { const v = parseFloat(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const dm = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

interface Form { id?: string; place: string; amount: string; due: string; category: string; description: string; receivedOn: string }

/** Cartão "A receber": entradas previstas que ainda não caíram. Não somam no saldo até tocar em "Recebi". */
export function Receivables() {
  const { pending, profile, addPending, updateTransaction, deleteTransaction, markReceived } = useStore();
  const today = isoDate();
  const r = useMemo(() => receivables(pending, today), [pending, today]);
  const [form, setForm] = useState<Form | null>(null);
  const [showLater, setShowLater] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const cats = categoryNames("in", profile?.custom_categories ?? []);

  const openNew = () => { setForm({ place: "", amount: "", due: today, category: "Renda extra", description: "", receivedOn: today }); setConfirmDel(false); };
  const openEdit = (t: Transaction) => {
    setForm({ id: t.id, place: t.place ?? "", amount: String(t.amount).replace(".", ","), due: t.occurred_on, category: t.category, description: t.description ?? "", receivedOn: today });
    setConfirmDel(false);
  };
  const close = () => setForm(null);
  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const receive = async (id: string, on?: string) => { setBusy(id); try { await markReceived(id, on); } finally { setBusy(null); } };

  async function save() {
    if (!form) return;
    const amount = toNum(form.amount);
    if (!(amount > 0) || !form.place.trim()) return;
    const d = { kind: "in" as const, amount, category: form.category, place: form.place.trim(), description: form.description.trim() || null, occurred_on: form.due };
    if (form.id) await updateTransaction(form.id, d);
    else await addPending([d]);
    close();
  }

  const row = (t: Transaction) => {
    const late = t.occurred_on < today;
    return (
      <li key={t.id} className="flex items-center gap-2 border-b border-line py-2.5 last:border-0">
        <button className="min-w-0 flex-1 text-left" onClick={() => openEdit(t)}>
          <span className="block truncate font-semibold">{t.place || t.description || t.category}</span>
          <span className={`block text-[13px] ${late ? "font-semibold text-out" : "text-soft"}`}>
            {t.occurred_on === today ? "vence hoje" : late ? `venceu ${dm(t.occurred_on)}` : `vence ${dm(t.occurred_on)}`}
            {t.description ? ` · ${t.description}` : ""}
          </span>
        </button>
        <span className="num font-bold">{brl(t.amount)}</span>
        <button className="rounded-full bg-greenbg px-3 py-1.5 text-[13px] font-semibold text-green disabled:opacity-50" disabled={busy === t.id} onClick={() => receive(t.id)}>Recebi</button>
      </li>
    );
  };

  return (
    <>
      <Card className="mt-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-bold">A receber</p>
            <p className="text-xs text-soft">Não entra no saldo até você tocar em “Recebi”</p>
          </div>
          <button className="text-sm font-semibold text-green" onClick={openNew}>+ Adicionar</button>
        </div>
        {pending.length === 0 ? (
          <p className="mt-3 text-sm text-soft">Nada previsto. Adicione pagamentos que você espera receber.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-greenbg p-3"><p className="text-xs text-soft">Este mês</p><p className="num text-lg font-bold text-green">{brl(r.month)}</p></div>
              <div className={`rounded-2xl p-3 ${r.overdue > 0 ? "bg-outbg" : "bg-card2"}`}><p className="text-xs text-soft">Atrasado</p><p className={`num text-lg font-bold ${r.overdue > 0 ? "text-out" : ""}`}>{brl(r.overdue)}</p></div>
            </div>
            <ul className="mt-2">{r.monthList.map(row)}</ul>
            {r.laterList.length > 0 && (
              <>
                <button className="mt-2 w-full text-center text-sm font-semibold text-soft" onClick={() => setShowLater((v) => !v)}>
                  {showLater ? "Esconder" : "Ver"} próximos meses ({brl(r.later)})
                </button>
                {showLater && <ul className="mt-1">{r.laterList.map(row)}</ul>}
              </>
            )}
          </>
        )}
      </Card>

      <Sheet open={!!form} onClose={close} title={form?.id ? "A receber" : "Novo valor a receber"}>
        {form && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="col-span-2 text-xs text-soft">De quem
                <input className="field mt-1" value={form.place} placeholder="Cliente" onChange={(e) => set({ place: e.target.value })} />
              </label>
              <label className="text-xs text-soft">Valor (R$)
                <input className="field num mt-1 font-semibold" inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
              </label>
              <label className="text-xs text-soft">Vencimento
                <input className="field mt-1" type="date" value={form.due} onChange={(e) => set({ due: e.target.value })} />
              </label>
              <label className="text-xs text-soft">Categoria
                <select className="field mt-1 font-semibold" value={form.category} onChange={(e) => set({ category: e.target.value })}>
                  {!cats.includes(form.category) && <option>{form.category}</option>}
                  {cats.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="text-xs text-soft">Descrição
                <input className="field mt-1" value={form.description} placeholder="Ex.: mensalidade" onChange={(e) => set({ description: e.target.value })} />
              </label>
            </div>
            <button className="btn btn-primary mt-4 w-full" onClick={save}>Salvar</button>
            {form.id && (
              <>
                <div className="mt-4 border-t border-line pt-4">
                  <label className="block text-xs text-soft">Recebido em
                    <input className="field mt-1" type="date" value={form.receivedOn} onChange={(e) => set({ receivedOn: e.target.value })} />
                  </label>
                  <button className="btn mt-2 w-full bg-green text-white" onClick={async () => { await receive(form.id!, form.receivedOn); close(); }}>Recebi {form.amount && `R$ ${form.amount}`}</button>
                </div>
                {confirmDel
                  ? <button className="btn mt-2 w-full bg-out text-white" onClick={async () => { await deleteTransaction(form.id!); close(); }}>Apagar mesmo</button>
                  : <button className="btn btn-ghost mt-2 w-full text-out" onClick={() => setConfirmDel(true)}>Apagar (não vai mais receber)</button>}
              </>
            )}
          </>
        )}
      </Sheet>
    </>
  );
}

