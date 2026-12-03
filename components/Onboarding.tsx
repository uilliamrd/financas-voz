"use client";
import { useState } from "react";
import { useStore } from "./store";
import { IncomeTypePicker } from "./ui";
import { categoryNames } from "@/lib/categories";
import { brl, isoDate } from "@/lib/format";
import type { FixedCost } from "@/lib/types";

const PRESETS: FixedCost[] = [
  { name: "Aluguel", amount: 0, category: "Moradia", day: 5 },
  { name: "Condomínio", amount: 0, category: "Moradia", day: 10 },
  { name: "Luz", amount: 0, category: "Contas", day: 10 },
  { name: "Água", amount: 0, category: "Contas", day: 10 },
  { name: "Internet", amount: 0, category: "Contas", day: 15 },
  { name: "Celular", amount: 0, category: "Contas", day: 15 },
  { name: "Academia", amount: 0, category: "Saúde", day: 5 },
  { name: "Streaming", amount: 0, category: "Lazer", day: 20 },
];

const toNum = (s: string) => { const v = parseFloat(s.replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };

export function Onboarding() {
  const { profile, saveProfile, saveGoal } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.name ?? "");
  const [income, setIncome] = useState("");
  const [payday, setPayday] = useState("5");
  const [incomeType, setIncomeType] = useState<"fixed" | "variable">("fixed");
  const [fixed, setFixed] = useState<FixedCost[]>([]);
  const [goals, setGoals] = useState({ reserve: true, invest: true, reserveTarget: "", investTarget: "" });
  const [busy, setBusy] = useState(false);

  const incomeN = toNum(income);
  const fixedTotal = fixed.reduce((a, f) => a + f.amount, 0);
  const monthlyCost = Math.max(fixedTotal, incomeN * 0.7);
  const suggestedReserve = Math.round(monthlyCost * 6 / 100) * 100;

  async function finish() {
    setBusy(true);
    try {
      const d = new Date();
      const in12 = isoDate(new Date(d.getFullYear() + 1, d.getMonth(), 1));
      if (goals.reserve) await saveGoal({ name: "Reserva de emergência", target: toNum(goals.reserveTarget) || suggestedReserve || 6000, saved: 0, deadline: in12 });
      if (goals.invest) await saveGoal({ name: "Começar a investir", target: toNum(goals.investTarget) || 1000, saved: 0, deadline: in12 });
      await saveProfile({ name: name || null, monthly_income: incomeN, payday: incomeType === "fixed" ? Number(payday) || null : null, income_type: incomeType, goal_percent: 10, fixed_costs: fixed.filter((f) => f.amount > 0), onboarded: true });
    } finally {
      setBusy(false);
    }
  }

  const steps = ["Você", "Contas fixas", "Objetivos"];
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[calc(env(safe-area-inset-top,0px)+24px)] pb-8">
      <div className="mb-6 flex gap-2">{steps.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-green" : "bg-line"}`} />)}</div>

      {step === 0 && (
        <div className="space-y-4">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Vamos conhecer sua rotina</h1>
          <p className="text-soft">Leva um minuto. Dá para mudar tudo depois em Ajustes.</p>
          <label className="block text-sm font-semibold">Como posso te chamar?<input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="text-sm font-semibold">Sua renda é<div className="mt-1"><IncomeTypePicker value={incomeType} onChange={setIncomeType} /></div></div>
          <label className="block text-sm font-semibold">{incomeType === "fixed" ? "Renda mensal aproximada (R$)" : "Quanto entra num mês normal, em média (R$)"}<input className="field mt-1 num" inputMode="decimal" placeholder="3.200" value={income} onChange={(e) => setIncome(e.target.value)} /></label>
          {incomeType === "fixed"
            ? <label className="block text-sm font-semibold">Dia em que o salário cai<input className="field mt-1" inputMode="numeric" value={payday} onChange={(e) => setPayday(e.target.value.replace(/\D/g, "").slice(0, 2))} /></label>
            : <p className="rounded-2xl bg-greenbg p-3 text-[13px]">Sem problema ter meses bons e fracos. A cada dinheiro que entrar, eu mostro quanto separar para as contas do mês e para os seus objetivos.</p>}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Quais contas você paga todo mês?</h1>
          <p className="text-soft">Toque para adicionar e informe o valor. Eu lembro você antes do vencimento.</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.filter((p) => !fixed.some((f) => f.name === p.name)).map((p) => (
              <button key={p.name} className="rounded-full border border-line bg-card px-3 py-2 text-sm font-medium" onClick={() => setFixed([...fixed, { ...p }])}>+ {p.name}</button>
            ))}
            <button className="rounded-full border border-dashed border-line px-3 py-2 text-sm" onClick={() => setFixed([...fixed, { name: "", amount: 0, category: "Contas", day: 10 }])}>+ Outra</button>
          </div>
          <div className="space-y-2">
            {fixed.map((f, i) => {
              const set = (patch: Partial<FixedCost>) => setFixed(fixed.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return (
                <div key={i} className="grid grid-cols-[1fr_100px_64px_32px] items-center gap-2 rounded-2xl bg-card p-2">
                  <input className="field" placeholder="Nome" value={f.name} onChange={(e) => set({ name: e.target.value })} />
                  <input className="field num" inputMode="decimal" placeholder="R$" value={f.amount ? String(f.amount).replace(".", ",") : ""} onChange={(e) => set({ amount: toNum(e.target.value) })} />
                  <input className="field" inputMode="numeric" aria-label="Dia do vencimento" placeholder="dia" value={f.day ?? ""} onChange={(e) => set({ day: Number(e.target.value.replace(/\D/g, "")) || null })} />
                  <button aria-label="Remover" className="text-soft" onClick={() => setFixed(fixed.filter((_, j) => j !== i))}>✕</button>
                  <select className="field col-span-4 text-sm" value={f.category} onChange={(e) => set({ category: e.target.value })}>
                    {categoryNames("out").map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              );
            })}
          </div>
          {fixedTotal > 0 && <p className="text-sm text-soft">Total fixo: <b className="num text-ink">{brl(fixedTotal)}</b> por mês{incomeN > 0 && ` (${Math.round((fixedTotal / incomeN) * 100)}% da renda)`}</p>}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">Seus objetivos</h1>
          <p className="text-soft">Primeiro controlar os gastos, depois montar a reserva e então investir. As dicas vão seguir essa ordem.</p>
          <label className="flex gap-3 rounded-2xl bg-card p-4">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--green)]" checked={goals.reserve} onChange={(e) => setGoals({ ...goals, reserve: e.target.checked })} />
            <span className="flex-1">
              <b>Reserva de emergência</b>
              <span className="block text-sm text-soft">6 meses dos seus gastos. Sugestão: {brl(suggestedReserve || 6000)} em 12 meses.</span>
              {goals.reserve && <input className="field mt-2 num" inputMode="decimal" placeholder={`Meta (padrão ${brl(suggestedReserve || 6000)})`} value={goals.reserveTarget} onChange={(e) => setGoals({ ...goals, reserveTarget: e.target.value })} />}
            </span>
          </label>
          <label className="flex gap-3 rounded-2xl bg-card p-4">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--green)]" checked={goals.invest} onChange={(e) => setGoals({ ...goals, invest: e.target.checked })} />
            <span className="flex-1">
              <b>Começar a investir</b>
              <span className="block text-sm text-soft">Um primeiro valor investido depois da reserva.</span>
              {goals.invest && <input className="field mt-2 num" inputMode="decimal" placeholder="Meta (padrão R$ 1.000)" value={goals.investTarget} onChange={(e) => setGoals({ ...goals, investTarget: e.target.value })} />}
            </span>
          </label>
          <p className="text-sm text-soft">Você pode criar outros objetivos depois, como uma viagem ou um notebook.</p>
        </div>
      )}

      <div className="mt-auto flex gap-2 pt-8">
        {step > 0 && <button className="btn btn-ghost flex-1" onClick={() => setStep(step - 1)}>Voltar</button>}
        {step < 2
          ? <button className="btn btn-primary flex-1" onClick={() => setStep(step + 1)}>Continuar</button>
          : <button className="btn btn-primary flex-1" disabled={busy} onClick={finish}>{busy ? "Salvando…" : "Começar a usar"}</button>}
      </div>
    </div>
  );
}
