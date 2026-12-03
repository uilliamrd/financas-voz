import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryTrends, dailyAllowance, goalPlan, monthSummary, projection, recurring } from "./insights.ts";
import type { Transaction } from "./types.ts";

let n = 0;
const tx = (occurred_on: string, kind: "in" | "out", amount: number, category: string, place: string | null = null): Transaction => ({
  id: String(n++), kind, amount, category, place, description: null, occurred_on, raw_text: null, created_at: occurred_on,
});

const txs: Transaction[] = [
  tx("2026-12-01", "in", 3200, "Salário"),
  tx("2026-12-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-12-02", "out", 150, "Alimentação", "Ifood"),
  tx("2026-11-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-11-02", "out", 40, "Alimentação", "Ifood"),
  tx("2026-10-01", "out", 1200, "Moradia", "Aluguel"),
  tx("2026-10-02", "out", 50, "Alimentação", "Ifood"),
];

test("resumo do mês", () => {
  const s = monthSummary(txs, "2026-12");
  assert.equal(s.income, 3200);
  assert.equal(s.out, 1350);
  assert.equal(s.balance, 1850);
  assert.equal(s.byCategory[0].category, "Moradia");
});

test("tendência detecta alta em Alimentação", () => {
  const t = categoryTrends(txs, "2026-12-03").find((c) => c.category === "Alimentação")!;
  assert.equal(t.now, 150);
  assert.equal(t.avg, 45);
  assert.ok(t.change > 2);
});

test("aluguel é recorrente", () => {
  const r = recurring(txs, "2026-12-03");
  assert.equal(r[0].name, "Aluguel");
  assert.equal(r[0].amount, 1200);
});

test("plano do objetivo", () => {
  const p = goalPlan({ id: "g", name: "Reserva", target: 6000, saved: 1800, deadline: "2027-12-31", created_at: "" }, "2026-12-03");
  assert.equal(p.monthsLeft, 12);
  assert.equal(p.perMonth, 350);
});

test("valor diário livre considera objetivos", () => {
  const a = dailyAllowance(txs, null, [{ id: "g", name: "Reserva", target: 6000, saved: 1800, deadline: "2027-12-31", created_at: "" }], "2026-12-03");
  assert.equal(a.free, 3200 - 1350 - 350);
  assert.equal(a.daysLeft, 29);
});

test("aluguel não conta como alta de categoria nem infla a projeção", () => {
  const trends = categoryTrends(txs, "2026-12-03");
  assert.equal(trends.find((t) => t.category === "Moradia"), undefined);
  assert.equal(projection(txs, "2026-12-03"), null);
  const p = projection(txs, "2026-12-10")!;
  // 1200 fixo + 150 variável em 10 dias -> 1200 + 15*31
  assert.equal(p, 1200 + 465);
});
