import type { Kind } from "./types.ts";

export interface Category {
  name: string;
  color: string;
  kind: Kind;
  emoji: string;
}

export const DEFAULT_CATEGORIES: Category[] = [
  { name: "Alimentação", color: "#f08c2e", kind: "out", emoji: "Al" },
  { name: "Transporte", color: "#3b82f6", kind: "out", emoji: "Tr" },
  { name: "Moradia", color: "#8b5cf6", kind: "out", emoji: "Mo" },
  { name: "Contas", color: "#0ea5a4", kind: "out", emoji: "Co" },
  { name: "Saúde", color: "#ec4899", kind: "out", emoji: "Sa" },
  { name: "Lazer", color: "#eab308", kind: "out", emoji: "La" },
  { name: "Compras", color: "#64748b", kind: "out", emoji: "Cp" },
  { name: "Educação", color: "#6366f1", kind: "out", emoji: "Ed" },
  { name: "Investimentos", color: "#0f766e", kind: "out", emoji: "In" },
  { name: "Outros", color: "#94a3b8", kind: "out", emoji: "Ou" },
  { name: "Salário", color: "#12a660", kind: "in", emoji: "$" },
  { name: "Renda extra", color: "#22c55e", kind: "in", emoji: "+" },
  { name: "Outras entradas", color: "#84cc16", kind: "in", emoji: "+" },
];

const EXTRA_COLORS = ["#d946ef", "#f43f5e", "#14b8a6", "#a16207", "#0284c7", "#7c3aed"];

export function allCategories(custom: string[] = []): Category[] {
  const base = [...DEFAULT_CATEGORIES];
  custom.forEach((name, i) => {
    if (!base.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      base.push({ name, color: EXTRA_COLORS[i % EXTRA_COLORS.length], kind: "out", emoji: name.slice(0, 2) });
    }
  });
  return base;
}

export function categoryColor(name: string, custom: string[] = []): string {
  return allCategories(custom).find((c) => c.name === name)?.color ?? "#94a3b8";
}

export function categoryNames(kind: Kind, custom: string[] = []): string[] {
  return allCategories(custom).filter((c) => c.kind === kind).map((c) => c.name);
}
