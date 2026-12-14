export const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const brlShort = (v: number) =>
  Math.abs(v) >= 1000
    ? "R$ " + (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil"
    : "R$ " + Math.round(v).toLocaleString("pt-BR");

/** Local date as YYYY-MM-DD (not UTC). */
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}

export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MONTHS_FULL = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function dayLabel(iso: string, today: string = isoDate()): string {
  if (iso === today) return "Hoje";
  if (iso === addDays(today, -1)) return "Ontem";
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

export const monthKey = (iso: string) => iso.slice(0, 7);

/**
 * Lê um valor digitado em reais, aceitando vírgula ou ponto como decimal:
 * "12,50", "12.50", "1.234,56", "1,234.56", "1.234", "R$ 50" e "12," (digitação em andamento).
 * Regra: o último separador seguido de 1–2 dígitos (ou nada) é o decimal; um único ponto
 * ou vírgula seguido de exatamente 3 dígitos é separador de milhar.
 */
export function parseMoney(raw: string): number {
  const s = raw.replace(/r\$/i, "").replace(/[\s ]/g, "").replace(/[^\d.,-]/g, "");
  const seps = s.match(/[.,]/g) ?? [];
  let num = s;
  if (seps.length) {
    const mixed = s.includes(",") && s.includes(".");
    const lastSep = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
    const intPart = s.slice(0, lastSep).replace(/[.,]/g, "");
    const dec = s.slice(lastSep + 1);
    const onlyThousands = !mixed && (seps.length > 1 || dec.length === 3);
    num = onlyThousands ? intPart + dec : intPart + "." + dec;
  }
  const v = parseFloat(num);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
}

/** Valor numérico para mostrar num campo editável: 12.5 -> "12,5", 0 -> "". */
export const moneyInput = (v: number | null | undefined) => (v ? String(v).replace(".", ",") : "");
