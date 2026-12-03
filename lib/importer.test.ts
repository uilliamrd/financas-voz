import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCSV, parseOFX } from "./importer.ts";

test("CSV estilo Nubank (vírgula, valor positivo = gasto na fatura negativo no extrato)", () => {
  const csv = "Data,Valor,Identificador,Descrição\n03/12/2026,-15.00,abc,Compra no débito - Padaria Pão Quente\n01/12/2026,3200.00,def,Transferência recebida - Empresa X";
  const ds = parseCSV(csv);
  assert.equal(ds.length, 2);
  assert.equal(ds[0].kind, "out");
  assert.equal(ds[0].amount, 15);
  assert.equal(ds[0].occurred_on, "2026-12-03");
  assert.equal(ds[0].category, "Alimentação");
  assert.equal(ds[1].kind, "in");
});

test("CSV com ponto e vírgula e decimal brasileiro", () => {
  const csv = "Data;Histórico;Valor\n02/12/2026;UBER TRIP;-48,90\n";
  const [d] = parseCSV(csv);
  assert.equal(d.amount, 48.9);
  assert.equal(d.category, "Transporte");
});

test("OFX", () => {
  const ofx = "<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261202000000[-3:BRT]<TRNAMT>-120.00<MEMO>CONTA DE LUZ ENEL</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261201<TRNAMT>3200.00<MEMO>SALARIO</STMTTRN></OFX>";
  const ds = parseOFX(ofx);
  assert.deepEqual(ds.map((d) => [d.occurred_on, d.kind, d.amount, d.category]), [
    ["2026-12-02", "out", 120, "Contas"],
    ["2026-12-01", "in", 3200, "Salário"],
  ]);
});
