import type { Draft, Kind } from "./types.ts";
import { addDays, isoDate } from "./format.ts";

/**
 * Parser local (sem IA). Usado quando a IA não está configurada ou falha,
 * e também para aplicar as regras aprendidas do usuário.
 */

const KEYWORDS: [RegExp, string][] = [
  [/\b(padaria|mercado|supermercado|almo[cç]o|jantar|restaurante|ifood|delivery|lanche|lanchonete|caf[eé]|pizza|hamburguer|a[cç]ougue|feira|hortifruti|marmita|sorvete|p[aã]o)\b/, "Alimentação"],
  [/\b(uber|99|taxi|t[aá]xi|gasolina|combust[ií]vel|etanol|[oô]nibus|metr[oô]|estacionamento|ped[aá]gio|passagem|oficina|mec[aâ]nico|ipva)\b/, "Transporte"],
  [/\b(aluguel|condom[ií]nio|iptu|reforma|m[oó]veis?)\b/, "Moradia"],
  [/\b(luz|energia|internet|[aá]gua|celular|telefone|g[aá]s|plano|fatura|boleto)\b/, "Contas"],
  [/\b(farm[aá]cia|rem[eé]dio|m[eé]dico|dentista|consulta|exame|academia|plano de sa[uú]de|terapia)\b/, "Saúde"],
  [/\b(cinema|bar|show|netflix|spotify|streaming|cerveja|festa|viagem|passeio|jogo|ingresso|balada)\b/, "Lazer"],
  [/\b(roupa|loja|shopping|t[eê]nis|presente|sapato|eletr[oô]nico|amazon|shopee|mercado livre)\b/, "Compras"],
  [/\b(curso|livro|faculdade|escola|mensalidade|apostila)\b/, "Educação"],
  [/\b(investi|investimento|tesouro|cdb|a[cç][oõ]es|poupan[cç]a|reserva)\b/, "Investimentos"],
];

const IN_KEYWORDS: [RegExp, string][] = [
  [/\b(sal[aá]rio|holerite|pagamento do m[eê]s)\b/, "Salário"],
  [/\b(freela|freelance|bico|venda|vendi|extra|comiss[aã]o|b[oô]nus)\b/, "Renda extra"],
];

const IN_VERBS = /\b(recebi|ganhei|entrou|caiu|vendi|me pagaram|reembolso|recebimento|depositaram)\b/;

const NUMBER_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, "três": 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80,
  noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
};

const MONEY_RE = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:[,.](\d{1,2}))?(?!\d)\s*(mil\b|k\b)?/;

export function parseAmount(text: string): number | null {
  const s = text.toLowerCase();
  const m = s.match(MONEY_RE);
  if (m) {
    let v = parseFloat(m[1].replace(/\./g, "") + (m[2] ? "." + m[2].padEnd(2, "0") : ""));
    if (m[3]) v *= 1000;
    return v > 0 ? Math.round(v * 100) / 100 : null;
  }
  // números por extenso: "quinze reais", "cinquenta e cinco conto"
  const words = s.split(/\s+/);
  let total = 0;
  let found = false;
  for (const w of words) {
    const clean = w.replace(/[^a-zà-ú]/g, "");
    if (clean in NUMBER_WORDS) { total += NUMBER_WORDS[clean]; found = true; }
    else if (clean === "mil" && found) { total *= 1000; }
    else if (found && clean !== "e") break;
  }
  return found && total > 0 ? total : null;
}

export function parseDate(text: string, today: string = isoDate()): string {
  const s = text.toLowerCase();
  if (/\banteontem\b/.test(s)) return addDays(today, -2);
  if (/\bontem\b/.test(s)) return addDays(today, -1);
  const dia = s.match(/\bdia\s+(\d{1,2})\b/);
  if (dia) {
    const d = Number(dia[1]);
    const [y, m, t] = today.split("-").map(Number);
    if (d >= 1 && d <= 31) {
      const date = d <= t ? new Date(y, m - 1, d) : new Date(y, m - 2, d);
      return isoDate(date);
    }
  }
  return today;
}

const STOP = new Set(["hoje", "ontem", "anteontem", "pelo", "pela", "com", "cartão", "cartao", "pix", "dinheiro", "reais", "real", "conto", "pila", "dia", "agora", "mais", "que", "foi", "e", "no", "na", "de", "do", "da", "em"]);

export function parsePlace(text: string): string | null {
  const s = text.toLowerCase().replace(/r\$\s*[\d.,]+|\d+[\d.,]*/g, " ");
  const re = /\b(?:na|no|nas|nos|em|de|do|da|pro|pra|pela|pelo)\s+([a-zà-ú0-9]+(?:\s+[a-zà-ú0-9]+){0,2})/g;
  let best: string | null = null;
  for (const m of s.matchAll(re)) {
    const words = m[1].split(/\s+/);
    const kept: string[] = [];
    for (const w of words) {
      if (STOP.has(w)) break;
      kept.push(w);
    }
    if (kept.length && !/^(reais|real|conto)$/.test(kept[0])) best = kept.join(" ");
  }
  if (!best) return null;
  return best.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

export interface ParseOptions {
  today?: string;
  rules?: { keyword: string; category: string }[];
}

export function categorize(text: string, kind: Kind, rules: ParseOptions["rules"] = []): string {
  const s = text.toLowerCase();
  for (const r of rules) {
    if (r.keyword && s.includes(r.keyword.toLowerCase())) return r.category;
  }
  const list = kind === "in" ? IN_KEYWORDS : KEYWORDS;
  for (const [re, cat] of list) if (re.test(s)) return cat;
  return kind === "in" ? "Outras entradas" : "Outros";
}

/** Divide "paguei 120 de luz e 80 de internet" em dois trechos. */
export function splitSegments(text: string): string[] {
  const parts = text.split(/\s*(?:;|,(?!\d)|\be\b(?!\s+\d{1,2}\s*(?:centavos)?\s*$)|\bmais\b)\s*/i);
  const out: string[] = [];
  for (const p of parts) {
    if (!p.trim()) continue;
    if (out.length && parseAmount(p) === null) out[out.length - 1] += " e " + p;
    else out.push(p.trim());
  }
  // um trecho sem valor no começo ("no mercado gastei 30") se junta ao seguinte
  if (out.length > 1 && parseAmount(out[0]) === null) {
    out[1] = out[0] + " " + out[1];
    out.shift();
  }
  return out;
}

export function parseLocal(text: string, opts: ParseOptions = {}): Draft[] {
  const today = opts.today ?? isoDate();
  const date = parseDate(text, today);
  const globalKind: Kind = IN_VERBS.test(text.toLowerCase()) ? "in" : "out";
  const drafts: Draft[] = [];
  for (const seg of splitSegments(text)) {
    const amount = parseAmount(seg);
    if (amount === null) continue;
    const segKind: Kind = IN_VERBS.test(seg.toLowerCase())
      ? "in"
      : /\b(gastei|paguei|comprei|torrei)\b/.test(seg.toLowerCase())
        ? "out"
        : globalKind;
    const kindHint = IN_KEYWORDS.some(([re]) => re.test(seg.toLowerCase())) && segKind === "out" && !/\b(gastei|paguei|comprei)\b/.test(seg.toLowerCase()) ? "in" : segKind;
    drafts.push({
      kind: kindHint,
      amount,
      category: categorize(seg, kindHint, opts.rules),
      place: parsePlace(seg),
      description: seg.trim(),
      occurred_on: date,
    });
  }
  return drafts;
}

/** Palavra-chave para uma regra aprendida a partir de uma correção. */
export function ruleKeyword(d: { place: string | null; description: string | null }): string | null {
  const k = (d.place ?? "").trim().toLowerCase();
  return k.length >= 2 ? k : null;
}

export function applyRules<T extends { category: string; place: string | null; description: string | null }>(
  d: T,
  rules: { keyword: string; category: string }[],
): T {
  const hay = `${d.place ?? ""} ${d.description ?? ""}`.toLowerCase();
  const r = rules.find((r) => r.keyword && hay.includes(r.keyword.toLowerCase()));
  return r ? { ...d, category: r.category } : d;
}
