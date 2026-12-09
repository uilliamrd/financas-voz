import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMoney, moneyInput } from "./format.ts";

test("parseMoney aceita vírgula e ponto como decimal", () => {
  assert.equal(parseMoney("12,50"), 12.5);
  assert.equal(parseMoney("12.50"), 12.5);
  assert.equal(parseMoney("12,5"), 12.5);
  assert.equal(parseMoney("0,99"), 0.99);
  assert.equal(parseMoney("50"), 50);
  assert.equal(parseMoney("R$ 50,00"), 50);
});

test("parseMoney entende separador de milhar", () => {
  assert.equal(parseMoney("1.234,56"), 1234.56);
  assert.equal(parseMoney("1,234.56"), 1234.56);
  assert.equal(parseMoney("3.200"), 3200);
  assert.equal(parseMoney("1.234.567"), 1234567);
  assert.equal(parseMoney("R$ 1.500,00"), 1500);
});

test("parseMoney tolera digitação em andamento e lixo", () => {
  assert.equal(parseMoney("12,"), 12);
  assert.equal(parseMoney(","), 0);
  assert.equal(parseMoney(""), 0);
  assert.equal(parseMoney("abc"), 0);
});

test("moneyInput mostra vírgula", () => {
  assert.equal(moneyInput(12.5), "12,5");
  assert.equal(moneyInput(0), "");
});
