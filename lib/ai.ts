import "server-only";
import { z } from "zod";

export const Item = z.object({
  kind: z.enum(["in", "out"]).describe("in = entrada de dinheiro, out = saída/gasto"),
  amount: z.number().describe("Valor em reais, positivo, com centavos se houver"),
  category: z.string().describe("Uma das categorias fornecidas"),
  place: z.string().nullable().describe("Onde ou com quem: estabelecimento, pessoa ou serviço, com iniciais maiúsculas; null se não houver"),
  description: z.string().describe("Descrição curta do lançamento"),
  date: z.string().describe("Data no formato YYYY-MM-DD"),
});
export const ItemsResult = z.object({ items: z.array(Item) });

export const ContextBody = z.object({
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categories: z.object({ out: z.array(z.string()).max(60), in: z.array(z.string()).max(60) }),
  rules: z.array(z.object({ keyword: z.string().max(80), category: z.string().max(80) })).max(300),
});

export function buildContext({ today, categories, rules }: z.infer<typeof ContextBody>) {
  const weekday = new Date(today + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" });
  return [
    `Hoje: ${today} (${weekday}).`,
    `Categorias de saída: ${categories.out.join(", ")}.`,
    `Categorias de entrada: ${categories.in.join(", ")}.`,
    rules.length ? `Regras do usuário (palavra-chave -> categoria):\n${rules.map((r) => `- "${r.keyword}" -> ${r.category}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

export const cleanItems = (items: z.infer<typeof Item>[]) =>
  items.filter((i) => i.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(i.date)).map((i) => ({ ...i, amount: Math.round(i.amount * 100) / 100 }));

export const VOICE_SYSTEM = `Você transforma frases faladas em português do Brasil em lançamentos financeiros pessoais.

Regras:
- Uma frase pode ter vários lançamentos ("paguei 120 de luz e 80 de internet" = 2 itens). Se não houver nenhum valor em dinheiro, devolva items vazio.
- kind "out" para gastos, pagamentos, compras e dinheiro guardado em investimento; "in" para salário, vendas, freelas, reembolsos, presentes recebidos.
- Entenda gírias e fala informal: "conto", "pila", "pau" = reais; "15 e 50" = 15,50; "2 mil" = 2000.
- A transcrição automática pode ter erros: interprete pelo sentido ("gastei quinze reais na padaria").
- Datas relativas ("ontem", "sexta passada", "dia 5") são resolvidas a partir da data de hoje informada. Sem menção, use hoje.
- Use exatamente uma das categorias fornecidas. As regras do usuário têm prioridade sobre o seu julgamento.
- Parcelado ("em 3x") registra só o valor da parcela de agora e menciona o parcelamento na descrição.`;

export const RECEIPT_SYSTEM = `Você lê fotos de notas fiscais, cupons e comprovantes brasileiros e devolve lançamentos financeiros.

Regras:
- Normalmente é um único gasto: use o VALOR TOTAL pago (não some itens à parte, não use subtotal antes de desconto).
- Se for um comprovante de recebimento (pix recebido, depósito), kind "in".
- place = nome fantasia do estabelecimento, com iniciais maiúsculas.
- description = resumo curto do que foi comprado.
- date = data impressa no documento; se ilegível, use hoje.
- Use exatamente uma das categorias fornecidas; regras do usuário têm prioridade.
- Se a imagem não for um comprovante legível, devolva items vazio.`;
