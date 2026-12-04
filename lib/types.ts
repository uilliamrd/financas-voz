export type Kind = "in" | "out";

export interface Transaction {
  id: string;
  kind: Kind;
  amount: number;
  category: string;
  place: string | null;
  description: string | null;
  occurred_on: string; // YYYY-MM-DD
  raw_text: string | null;
  created_at: string;
  /** done = já aconteceu; pending = a receber (occurred_on é o vencimento). */
  status?: "done" | "pending";
}

export interface Draft {
  kind: Kind;
  amount: number;
  category: string;
  place: string | null;
  description: string | null;
  occurred_on: string;
}

export interface Rule {
  id: string;
  keyword: string;
  category: string;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline: string | null;
  created_at: string;
}

export interface FixedCost {
  name: string;
  amount: number;
  category: string;
  day?: number | null;
}

export interface Profile {
  id: string;
  name: string | null;
  monthly_income: number;
  payday: number | null;
  fixed_costs: FixedCost[];
  custom_categories: string[];
  onboarded: boolean;
  budgets: Record<string, number>;
  /** fixed = salário; variable = autônomo, renda muda todo mês */
  income_type: "fixed" | "variable";
  /** Renda variável: % de cada entrada que vai para os objetivos */
  goal_percent: number;
}

export interface Tip {
  title: string;
  body: string;
  impact: string;
  action: "budget" | "goal" | "reminder" | "none";
}

export interface TipBatch {
  id: string;
  content: { tips: Tip[]; source: "ai" | "local" };
  created_at: string;
}
