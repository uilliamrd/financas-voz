import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJson } from "./json.ts";

test("extractJson lê JSON puro, com ``` e com texto em volta", () => {
  assert.deepEqual(extractJson('{"items":[]}'), { items: [] });
  assert.deepEqual(extractJson('```json\n{"items":[{"amount":15}]}\n```'), { items: [{ amount: 15 }] });
  assert.deepEqual(extractJson('Claro! Aqui está: {"tips":[]} Espero ajudar.'), { tips: [] });
  assert.equal(extractJson("não sei"), null);
});
