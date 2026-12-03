import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLocal, parseAmount, parseDate, splitSegments } from "./parse.ts";

const today = "2026-12-03";

test("saída simples com categoria e local", () => {
  const [d] = parseLocal("Gastei 15 reais na padaria", { today });
  assert.equal(d.kind, "out");
  assert.equal(d.amount, 15);
  assert.equal(d.category, "Alimentação");
  assert.equal(d.place, "Padaria");
  assert.equal(d.occurred_on, today);
});

test("valores com centavos e milhar", () => {
  assert.equal(parseAmount("paguei 48,90 de uber"), 48.9);
  assert.equal(parseAmount("R$ 1.200 de aluguel"), 1200);
  assert.equal(parseAmount("recebi 3 mil"), 3000);
  assert.equal(parseAmount("quinze reais"), 15);
  assert.equal(parseAmount("cinquenta e cinco conto"), 55);
});

test("entrada", () => {
  const [d] = parseLocal("Recebi 3200 de salário", { today });
  assert.equal(d.kind, "in");
  assert.equal(d.category, "Salário");
  const [f] = parseLocal("recebi 600 de freela", { today });
  assert.equal(f.category, "Renda extra");
});

test("uma frase, vários lançamentos", () => {
  const ds = parseLocal("paguei 120 de luz e 80 de internet", { today });
  assert.equal(ds.length, 2);
  assert.deepEqual(ds.map((d) => [d.amount, d.category]), [[120, "Contas"], [80, "Contas"]]);
});

test("e sem valor não divide", () => {
  assert.equal(splitSegments("gastei 50 no mercado e na padaria").length, 1);
});

test("datas relativas", () => {
  assert.equal(parseDate("ontem gastei 10", today), "2026-12-02");
  assert.equal(parseDate("anteontem", today), "2026-12-01");
  assert.equal(parseDate("dia 28 paguei", today), "2026-11-28");
  assert.equal(parseDate("dia 2 paguei", today), "2026-12-02");
});

test("regras do usuário têm prioridade", () => {
  const [d] = parseLocal("gastei 30 no Zé", { today, rules: [{ keyword: "zé", category: "Lazer" }] });
  assert.equal(d.category, "Lazer");
});

test("vírgula decimal não divide o lançamento", () => {
  const ds = parseLocal("gastei 15 reais na padaria e 48,90 de uber", { today });
  assert.deepEqual(ds.map((d) => [d.amount, d.category, d.place]), [[15, "Alimentação", "Padaria"], [48.9, "Transporte", "Uber"]]);
});
