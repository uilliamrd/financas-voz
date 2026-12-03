import { z } from "zod";
import { aiProvider, askAi } from "@/lib/llm";
import { aiFailure, json, requireUser } from "@/lib/server";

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
- Não repita a mesma ideia em duas dicas.
- Se profile.income_type for "variable", a pessoa é autônoma e a renda muda todo mês: não fale em "salário" nem em valor fixo por mês. Use income_base (média e mês mais fraco) para planejar pelo mês fraco, fale em guardar uma porcentagem de cada entrada (goal_percent_of_each_income), em separar primeiro o que falta das contas do mês e em ter um colchão de um mês de contas fixas antes da reserva completa (para autônomo, reserva de 6 a 12 meses de gastos).`;

export async function POST(req: Request) {
  if (!(await requireUser(req))) return json({ error: "unauthorized" }, 401);
  if (!aiProvider()) return json({ error: "ai_not_configured" }, 503);
  const body = await req.json().catch(() => null);
  if (!body?.summary) return json({ error: "bad_request" }, 400);

  try {
    const result = await askAi({
      schema: Result,
      system: SYSTEM,
      effort: "medium",
      text: `Resumo das minhas finanças:\n${JSON.stringify(body.summary).slice(0, 20000)}`,
    });
    return json({ tips: result.tips.slice(0, 5) });
  } catch (err) {
    return aiFailure(err);
  }
}
