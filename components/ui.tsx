"use client";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { brl } from "@/lib/format";
import { allCategories } from "@/lib/categories";

// Folhas podem abrir uma sobre a outra (detalhe da categoria → editar lançamento).
const sheetStack: object[] = [];

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-card rounded-3xl p-4 ${className}`}>{children}</div>;
}

export function Header({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-3">
      <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
      {right}
    </div>
  );
}

export function Money({ value, kind, className = "" }: { value: number; kind?: "in" | "out"; className?: string }) {
  const color = kind === "in" ? "text-green" : kind === "out" ? "text-ink" : "";
  const sign = kind === "in" ? "+ " : kind === "out" ? "− " : value < 0 ? "− " : "";
  return <span className={`num whitespace-nowrap ${color} ${className}`}>{sign}{brl(Math.abs(value))}</span>;
}

export function CatIcon({ name, custom = [] }: { name: string; custom?: string[] }) {
  const c = allCategories(custom).find((x) => x.name === name);
  return (
    <div className="w-10 h-10 rounded-xl grid place-items-center text-white text-[13px] font-bold shrink-0" style={{ background: c?.color ?? "#94a3b8" }}>
      {c?.emoji ?? name.slice(0, 2)}
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const me = {};
    sheetStack.push(me);
    const k = (e: KeyboardEvent) => e.key === "Escape" && sheetStack.at(-1) === me && closeRef.current();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      sheetStack.splice(sheetStack.indexOf(me), 1);
      if (!sheetStack.length) document.body.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div role="dialog" aria-label={title} className="bg-card w-full max-w-lg rounded-t-[28px] p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] max-h-[92dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        {title && <h2 className="text-lg font-bold mb-3">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Bar({ pct, color = "var(--green)" }: { pct: number; color?: string }) {
  return (
    <div className="h-3 rounded-full bg-line overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, pct * 100))}%`, background: color }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-soft text-sm text-center py-6">{children}</p>;
}

/** Escolha entre renda fixa (salário) e variável (autônomo). */
export function IncomeTypePicker({ value, onChange }: { value: "fixed" | "variable"; onChange: (v: "fixed" | "variable") => void }) {
  const opt = (v: "fixed" | "variable", title: string, sub: string) => (
    <button type="button" onClick={() => onChange(v)} aria-pressed={value === v}
      className={`rounded-2xl border p-3 text-left ${value === v ? "border-green bg-greenbg" : "border-line bg-card"}`}>
      <span className="block text-sm font-bold">{title}</span>
      <span className="block text-xs text-soft">{sub}</span>
    </button>
  );
  return <div className="grid grid-cols-2 gap-2">{opt("fixed", "Fixa", "Salário, cai todo mês")}{opt("variable", "Variável", "Autônomo, muda todo mês")}</div>;
}
