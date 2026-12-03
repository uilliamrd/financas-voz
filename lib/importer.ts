import type { Draft } from "./types.ts";
import { categorize, parsePlace } from "./parse.ts";

/** Importa extratos bancários em OFX ou CSV (formato comum dos bancos brasileiros). */

function toIso(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})/); // OFX: 20261203120000
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

function toNumber(raw: string): number | null {
  let s = raw.trim().replace(/r\$\s*/i, "").replace(/\s/g, "");
  if (!s) return null;
  const neg = /^-|^\(|-$|d$/i.test(s);
  s = s.replace(/[()\-+dc]/gi, "");
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const v = parseFloat(s);
  return Number.isFinite(v) ? (neg ? -v : v) : null;
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()).trim();

function draftFrom(date: string, value: number, desc: string, rules: { keyword: string; category: string }[]): Draft {
  const kind = value < 0 ? "out" : "in";
  const clean = desc.replace(/\s+/g, " ").trim();
  return {
    kind,
    amount: Math.round(Math.abs(value) * 100) / 100,
    category: categorize(clean, kind, rules),
    place: parsePlace(clean) ?? (titleCase(clean.replace(/^(compra|pagamento|pix|transf\w*|debito|débito|credito|crédito)\s+(enviad[oa]|recebid[oa]|no|com|a|de)?\s*/i, "")).slice(0, 40) || null),
    description: clean.slice(0, 200),
    occurred_on: date,
  };
}

export function parseOFX(text: string, rules: { keyword: string; category: string }[] = []): Draft[] {
  const out: Draft[] = [];
  for (const block of text.split(/<STMTTRN>/i).slice(1)) {
    const get = (tag: string) => block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";
    const date = toIso(get("DTPOSTED"));
    const value = toNumber(get("TRNAMT").replace(".", ","));
    const desc = get("MEMO") || get("NAME");
    if (date && value) out.push(draftFrom(date, value, desc, rules));
  }
  return out;
}

export function parseCSV(text: string, rules: { keyword: string; category: string }[] = []): Draft[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const split = (l: string) => l.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const idx = (re: RegExp) => head.findIndex((h) => re.test(h));
  let iDate = idx(/data|date/);
  let iDesc = idx(/descri|hist[oó]rico|lan[cç]amento|estabelecimento|memo|title|t[ií]tulo/);
  let iVal = idx(/valor|value|amount|quantia/);
  const hasHeader = iDate >= 0 && iVal >= 0;
  if (!hasHeader) { iDate = 0; iDesc = 1; iVal = 2; }
  const out: Draft[] = [];
  for (const line of lines.slice(hasHeader ? 1 : 0)) {
    const cols = split(line);
    const date = toIso(cols[iDate] ?? "");
    const value = toNumber(cols[iVal] ?? "");
    if (!date || !value) continue;
    out.push(draftFrom(date, value, cols[iDesc] ?? "", rules));
  }
  return out;
}

export function parseStatement(name: string, text: string, rules: { keyword: string; category: string }[] = []): Draft[] {
  return /\.ofx$/i.test(name) || /<OFX>/i.test(text) ? parseOFX(text, rules) : parseCSV(text, rules);
}
