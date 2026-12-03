"use client";
import { useState } from "react";
import { CatIcon, Empty, Money, Sheet } from "./ui";
import { DraftEditor } from "./DraftEditor";
import { useStore } from "./store";
import { dayLabel } from "@/lib/format";
import { ruleKeyword } from "@/lib/parse";
import type { Draft, Transaction } from "@/lib/types";

export function TxList({ txs, grouped = false }: { txs: Transaction[]; grouped?: boolean }) {
  const { profile, updateTransaction, deleteTransaction, learnRule } = useStore();
  const custom = profile?.custom_categories ?? [];
  const [edit, setEdit] = useState<Transaction | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  if (!txs.length) return <Empty>Nenhum lançamento ainda. Toque no microfone e fale seu primeiro gasto.</Empty>;

  const open = (t: Transaction) => { setEdit(t); setDraft({ kind: t.kind, amount: t.amount, category: t.category, place: t.place, description: t.description, occurred_on: t.occurred_on }); setConfirmDel(false); };
  const close = () => { setEdit(null); setDraft(null); };

  let lastDay = "";
  return (
    <>
      <ul>
        {txs.map((t) => {
          const head = grouped && t.occurred_on !== lastDay ? dayLabel(t.occurred_on) : null;
          lastDay = t.occurred_on;
          return (
            <li key={t.id}>
              {head && <p className="mt-4 mb-1 text-xs font-semibold uppercase text-soft">{head}</p>}
              <button className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-0" onClick={() => open(t)}>
                <CatIcon name={t.category} custom={custom} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.place || t.description || t.category}</span>
                  <span className="block truncate text-[13px] text-soft">{t.category}{!grouped && ` · ${dayLabel(t.occurred_on)}`}</span>
                </span>
                <Money value={t.amount} kind={t.kind} className="font-bold" />
              </button>
            </li>
          );
        })}
      </ul>
      <Sheet open={!!edit} onClose={close} title="Editar lançamento">
        {draft && edit && (
          <>
            {edit.raw_text && <p className="mb-3 text-sm text-soft">Você disse: “{edit.raw_text}”</p>}
            <DraftEditor draft={draft} custom={custom} onChange={setDraft} />
            <div className="mt-4 flex gap-2">
              {confirmDel
                ? <button className="btn flex-1 bg-out text-white" onClick={async () => { await deleteTransaction(edit.id); close(); }}>Apagar mesmo</button>
                : <button className="btn btn-ghost flex-1 text-out" onClick={() => setConfirmDel(true)}>Apagar</button>}
              <button className="btn btn-primary flex-1" onClick={async () => {
                await updateTransaction(edit.id, draft);
                const k = ruleKeyword(draft);
                if (k && draft.category !== edit.category) await learnRule(k, draft.category);
                close();
              }}>Salvar</button>
            </div>
            {draft.category !== edit.category && draft.place && <p className="mt-2 text-center text-xs text-soft">Vou lembrar: {draft.place} = {draft.category}</p>}
          </>
        )}
      </Sheet>
    </>
  );
}
