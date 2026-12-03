"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/components/store";
import { Card, Header } from "@/components/ui";
import { api } from "@/lib/supabase";
import { buildSummary, localTips } from "@/lib/insights";
import { isoDate } from "@/lib/format";
import type { Tip } from "@/lib/types";

const ACTION: Record<Tip["action"], { label: string; href: string } | null> = {
  budget: { label: "Definir orçamento", href: "/ajustes#orcamentos" },
  goal: { label: "Ver objetivos", href: "/objetivos" },
  reminder: { label: "Ver contas fixas", href: "/ajustes#contas" },
  none: null,
};

export default function Dicas() {
  const { txs, profile, goals, tips, saveTips } = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const tried = useRef(false);

  const generate = useCallback(async () => {
    setBusy(true);
    setNote(null);
    try {
      const { tips: t } = await api<{ tips: Tip[] }>("/api/tips", { summary: buildSummary(txs, profile, goals, isoDate()) });
      await saveTips({ tips: t, source: "ai" });
    } catch {
      const t = localTips(txs, profile, goals, isoDate());
      await saveTips({ tips: t, source: "local" }).catch(() => {});
      setNote("Gerei dicas básicas. As dicas personalizadas pela IA aparecem quando a chave da API estiver configurada.");
    } finally {
      setBusy(false);
    }
  }, [txs, profile, goals, saveTips]);

  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    const age = tips ? Date.now() - new Date(tips.created_at).getTime() : Infinity;
    if (age > 7 * 864e5 && txs.length > 0) generate();
  }, [tips, txs.length, generate]);

  const list = tips?.content.tips ?? localTips(txs, profile, goals, isoDate());
  const when = tips ? new Date(tips.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "long" }) : null;

  return (
    <>
      <Header title="Dicas para você" />
      <p className="-mt-2 mb-4 text-sm text-soft">
        Baseadas na sua rotina, renda e objetivos{when && `, geradas em ${when}`}. Atualizam toda semana.
      </p>
      {note && <p className="mb-3 rounded-xl bg-warnbg p-3 text-sm">{note}</p>}
      <div className="space-y-3">
        {list.map((t, i) => (
          <Card key={i} className="border-l-4 border-green">
            <p className="font-bold">{t.title}</p>
            <p className="mt-1 text-sm">{t.body}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="rounded-lg bg-greenbg px-2 py-1 text-[13px] font-bold text-green">{t.impact}</span>
              {ACTION[t.action] && <Link href={ACTION[t.action]!.href} className="rounded-xl border border-line px-3 py-1.5 text-[13px] font-semibold">{ACTION[t.action]!.label}</Link>}
            </div>
          </Card>
        ))}
      </div>
      <button className="btn btn-ghost mt-4 w-full" onClick={generate} disabled={busy}>{busy ? "Analisando suas finanças…" : "Gerar novas dicas agora"}</button>
      <p className="mt-4 text-center text-xs text-soft">Dicas de organização e hábito. Não são recomendação de investimento.</p>
    </>
  );
}
