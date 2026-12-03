import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { claude, json, MODEL, requireUser } from "@/lib/server";

const Tip = z.object({
  title: z.string().describe("Título curto, até 6 palavras"),
  body: z.string().describe("Uma ou duas frases com números reais do resumo e uma ação concreta"),
  impact: z.string().describe("Impacto curto, como '+ R$ 120/mês' ou '3 meses antes'"),
  action: z.enum(["budget", "goal", "reminder", "none"]),
});
const Result = z.object({ tips: z.array(Tip) });

const SYSTEM = `Você é um consultor de finanças pessoais que escreve em português do Brasil, de forma direta, gentil e prática.
Recebe um resumo em JSON das finanças de uma pessoa (gastos por categoria, tendências, gastos recorrentes, dias da semana, objetivos, renda) e escreve de 3 a 5 dicas.

Prioridades da pessoa, nesta ordem:
1. Controlar e otimizar gastos e entradas.
2. Montar a reserva de emergência (3 a 6 meses de gastos).
3. Começar a investir depois que a reserva estiver encaminhada.

Regras:
- Cada dica usa números do resumo (valores em R$, porcentagens, datas) e termina numa ação que a pessoa pode fazer esta semana.
- Mostre o impacto em dinheiro ou em tempo para os objetivos sempre que possível.
- Nada de recomendar produto financeiro específico de uma instituição; fale de tipos de investimento (Tesouro Selic, CDB com liquidez diária) só quando a reserva estiver completa ou quase.
- Se houver poucos dados, diga isso numa dica e incentive registrar tudo por algumas semanas.
- Não repita a mesma ideia em duas dicas.`;

export async function POST(req: Request) {
  if (!(await requireUser(req))) return json({ error: "unauthorized" }, 401);
  const client = claude();
  if (!client) return json({ error: "ai_not_configured" }, 503);
  const body = await req.json().catch(() => null);
  if (!body?.summary) return json({ error: "bad_request" }, 400);

  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: "medium", format: zodOutputFormat(Result) },
      messages: [{ role: "user", content: `Resumo das minhas finanças:\n${JSON.stringify(body.summary).slice(0, 20000)}` }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) return json({ error: "no_output" }, 502);
    return json({ tips: response.parsed_output.tips.slice(0, 5) });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429);
    if (err instanceof Anthropic.APIError) return json({ error: "ai_error", status: err.status }, 502);
    throw err;
  }
}
