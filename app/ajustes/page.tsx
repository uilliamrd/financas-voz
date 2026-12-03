"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "@/components/store";
import { Card, Header, IncomeTypePicker } from "@/components/ui";
import { categoryNames } from "@/lib/categories";
import { brl } from "@/lib/format";
import { parseStatement } from "@/lib/importer";
import { supabase } from "@/lib/supabase";
import type { Draft, FixedCost } from "@/lib/types";

const toNum = (s: string) => { const v = parseFloat(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const money = (v: number) => (v ? String(v).replace(".", ",") : "");

function Section({ id, title, hint, children }: { id?: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <Card className="mt-3 scroll-mt-4">
      <h2 id={id} className="font-bold">{title}</h2>
      {hint && <p className="mb-3 text-[13px] text-soft">{hint}</p>}
      {children}
    </Card>
  );
}

export default function Ajustes() {
  const { profile, rules, txs, saveProfile, deleteRule, addTransactions } = useStore();
  const [name, setName] = useState(profile?.name ?? "");
  const [income, setIncome] = useState(money(profile?.monthly_income ?? 0));
  const [payday, setPayday] = useState(String(profile?.payday ?? ""));
  const [incomeType, setIncomeType] = useState<"fixed" | "variable">(profile?.income_type ?? "fixed");
  const [goalPct, setGoalPct] = useState(String(profile?.goal_percent ?? 10));
  const [fixed, setFixed] = useState<FixedCost[]>(profile?.fixed_costs ?? []);
  const [budgets, setBudgets] = useState<Record<string, string>>(Object.fromEntries(Object.entries(profile?.budgets ?? {}).map(([k, v]) => [k, money(v)])));
  const [newCat, setNewCat] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [imported, setImported] = useState<Draft[] | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const custom = profile?.custom_categories ?? [];

  useEffect(() => { if (saved) { const t = setTimeout(() => setSaved(null), 2000); return () => clearTimeout(t); } }, [saved]);

  const save = async (patch: Parameters<typeof saveProfile>[0], label: string) => { await saveProfile(patch); setSaved(label); };

  async function onFile(f: File | undefined) {
    if (!f) return;
    const text = await f.text();
    const ds = parseStatement(f.name, text, rules);
    const seen = new Set(txs.map((t) => `${t.occurred_on}|${t.amount}|${t.kind}`));
    const fresh = ds.filter((d) => !seen.has(`${d.occurred_on}|${d.amount}|${d.kind}`));
    setImported(fresh);
    setImportMsg(ds.length ? `${ds.length} lançamentos no arquivo, ${ds.length - fresh.length} já existiam.` : "Não reconheci lançamentos nesse arquivo. Use o OFX ou CSV exportado pelo app do banco.");
  }

  return (
    <>
      <Header title="Ajustes" right={saved && <span className="text-sm font-semibold text-green">{saved} ✓</span>} />

      <Section title="Você">
        <div className="space-y-2">
          <label className="block text-sm">Nome<input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="text-sm">Renda<div className="mt-1"><IncomeTypePicker value={incomeType} onChange={setIncomeType} /></div></div>
          {incomeType === "fixed" ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">Renda mensal (R$)<input className="field mt-1 num" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
              <label className="block text-sm">Dia do salário<input className="field mt-1" inputMode="numeric" value={payday} onChange={(e) => setPayday(e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">Média por mês (R$)<input className="field mt-1 num" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
              <label className="block text-sm">% de cada entrada para objetivos<input className="field mt-1 num" inputMode="numeric" value={goalPct} onChange={(e) => setGoalPct(e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
            </div>
          )}
          <button className="btn btn-primary w-full" onClick={() => save({ name: name || null, monthly_income: toNum(income), payday: incomeType === "fixed" ? Number(payday) || null : null, income_type: incomeType, goal_percent: Math.min(90, Number(goalPct) || 0) }, "Salvo")}>Salvar</button>
        </div>
      </Section>

      <Section id="contas" title="Contas fixas" hint="Aparecem em Atenção na tela inicial perto do vencimento, até você registrar o pagamento.">
        <div className="space-y-2">
          {fixed.map((f, i) => {
            const set = (p: Partial<FixedCost>) => setFixed(fixed.map((x, j) => (j === i ? { ...x, ...p } : x)));
            return (
              <div key={i} className="grid grid-cols-[1fr_90px_56px_28px] items-center gap-2">
                <input className="field" value={f.name} placeholder="Nome" onChange={(e) => set({ name: e.target.value })} />
                <input className="field num" inputMode="decimal" value={money(f.amount)} placeholder="R$" onChange={(e) => set({ amount: toNum(e.target.value) })} />
                <input className="field" inputMode="numeric" value={f.day ?? ""} placeholder="dia" aria-label="Dia" onChange={(e) => set({ day: Number(e.target.value.replace(/\D/g, "")) || null })} />
                <button aria-label="Remover" className="text-soft" onClick={() => setFixed(fixed.filter((_, j) => j !== i))}>✕</button>
                <select className="field col-span-4 text-sm" value={f.category} onChange={(e) => set({ category: e.target.value })}>
                  {categoryNames("out", custom).map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            );
          })}
          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={() => setFixed([...fixed, { name: "", amount: 0, category: "Contas", day: 10 }])}>+ Conta</button>
            <button className="btn btn-primary flex-1" onClick={() => save({ fixed_costs: fixed.filter((f) => f.name && f.amount > 0) }, "Contas salvas")}>Salvar</button>
          </div>
        </div>
      </Section>

      <Section id="orcamentos" title="Orçamentos por categoria" hint="Limite por mês. Você recebe um alerta na tela inicial ao passar de 80%.">
        <div className="grid grid-cols-2 gap-2">
          {categoryNames("out", custom).map((c) => (
            <label key={c} className="text-[13px] text-soft">{c}
              <input className="field mt-1 num" inputMode="decimal" placeholder="sem limite" value={budgets[c] ?? ""} onChange={(e) => setBudgets({ ...budgets, [c]: e.target.value })} />
            </label>
          ))}
        </div>
        <button className="btn btn-primary mt-3 w-full" onClick={() => save({ budgets: Object.fromEntries(Object.entries(budgets).map(([k, v]) => [k, toNum(v)]).filter(([, v]) => (v as number) > 0)) }, "Orçamentos salvos")}>Salvar orçamentos</button>
      </Section>

      <Section title="Suas categorias" hint="Crie categorias além das padrão. Elas passam a aparecer no registro por voz.">
        <div className="mb-2 flex flex-wrap gap-2">
          {custom.map((c) => (
            <span key={c} className="rounded-full bg-card2 px-3 py-1.5 text-sm">{c} <button aria-label={`Remover ${c}`} className="ml-1 text-soft" onClick={() => save({ custom_categories: custom.filter((x) => x !== c) }, "Removida")}>✕</button></span>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = newCat.trim(); if (n && !custom.includes(n)) { save({ custom_categories: [...custom, n] }, "Categoria criada"); setNewCat(""); } }}>
          <input className="field" placeholder="Ex.: Pet, Filhos, Carro" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <button className="btn btn-primary">Criar</button>
        </form>
      </Section>

      <Section title="O que o app aprendeu" hint="Cada vez que você corrige uma categoria, ele cria uma regra e usa nas próximas vezes.">
        {rules.length === 0 ? <p className="text-sm text-soft">Nenhuma regra ainda.</p> : (
          <ul className="text-sm">
            {rules.map((r) => (
              <li key={r.id} className="flex items-center justify-between border-b border-line py-2 last:border-0">
                <span><b>{r.keyword}</b> → {r.category}</span>
                <button className="text-soft" aria-label="Esquecer" onClick={() => deleteRule(r.id)}>✕</button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Importar extrato do banco" hint="Arquivo OFX ou CSV exportado pelo app ou site do seu banco. Lançamentos repetidos são ignorados.">
        <input type="file" accept=".ofx,.csv,.txt,text/csv" className="block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-card2 file:px-3 file:py-2 file:font-semibold" onChange={(e) => onFile(e.target.files?.[0])} />
        {importMsg && <p className="mt-2 text-sm text-soft">{importMsg}</p>}
        {imported && imported.length > 0 && (
          <>
            <ul className="mt-2 max-h-64 overflow-y-auto text-[13px]">
              {imported.map((d, i) => (
                <li key={i} className="flex justify-between gap-2 border-b border-line py-1.5">
                  <span className="min-w-0 truncate">{d.occurred_on.split("-").reverse().join("/")} · {d.place ?? d.description} · <span className="text-soft">{d.category}</span></span>
                  <span className={`num shrink-0 ${d.kind === "in" ? "text-green" : ""}`}>{d.kind === "in" ? "+" : "−"} {brl(d.amount)}</span>
                </li>
              ))}
            </ul>
            <button className="btn btn-primary mt-3 w-full" onClick={async () => { await addTransactions(imported.map((d) => ({ ...d, raw_text: "Importado do extrato" }))); setImportMsg(`${imported.length} lançamentos importados.`); setImported(null); }}>
              Importar {imported.length} lançamentos
            </button>
          </>
        )}
      </Section>

      <Section title="Instalar no celular">
        <p className="text-sm">No <b>Android</b> (Chrome): menu ⋮ → <b>Instalar app</b>. No <b>iPhone</b> (Safari): botão compartilhar → <b>Adicionar à Tela de Início</b>.</p>
      </Section>

      <button className="btn btn-ghost mt-4 w-full text-out" onClick={() => supabase().auth.signOut()}>Sair da conta</button>
    </>
  );
}
