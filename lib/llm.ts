import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { extractJson } from "@/lib/json";

/**
 * Uma camada só para falar com a IA. Usa a API do Claude se ANTHROPIC_API_KEY existir;
 * senão usa o OpenRouter se OPENROUTER_API_KEY existir; senão a IA fica desligada
 * e o app usa o interpretador local.
 */

export const CLAUDE_MODEL = "claude-opus-5-5";
const OPENROUTER_DEFAULT_MODEL = "openrouter/free";

export type Image = { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };
export type Ask<T extends z.ZodType> = {
  schema: T;
  system: string;
  text: string;
  image?: Image;
  effort: "low" | "medium";
};

export class AiError extends Error {
  constructor(public code: "rate_limited" | "ai_error" | "no_output", public status?: number) {
    super(code);
  }
}

export function aiProvider(): "anthropic" | "openrouter" | null {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENROUTER_API_KEY) return "openrouter";
  return null;
}

/** Pergunta à IA e devolve a resposta já validada pelo schema. Lança AiError em falha. */
export async function askAi<T extends z.ZodType>(ask: Ask<T>): Promise<z.infer<T>> {
  return aiProvider() === "anthropic" ? askClaude(ask) : askOpenRouter(ask);
}

let anthropic: Anthropic | null = null;

async function askClaude<T extends z.ZodType>({ schema, system, text, image, effort }: Ask<T>): Promise<z.infer<T>> {
  anthropic ??= new Anthropic();
  try {
    const response = await anthropic.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      system,
      output_config: { effort, format: zodOutputFormat(schema) },
      messages: [{
        role: "user",
        content: image
          ? [
              { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
              { type: "text", text },
            ]
          : text,
      }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) throw new AiError("no_output");
    return response.parsed_output as z.infer<T>;
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) throw new AiError("rate_limited", 429);
    if (err instanceof Anthropic.APIError) throw new AiError("ai_error", err.status);
    throw err;
  }
}

async function askOpenRouter<T extends z.ZodType>({ schema, system, text, image }: Ask<T>): Promise<z.infer<T>> {
  const model = process.env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL;
  const instructions = `${system}

Responda SOMENTE com um objeto JSON válido, sem texto antes ou depois e sem bloco de código, seguindo este JSON Schema:
${JSON.stringify(z.toJSONSchema(schema))}`;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "Financas por voz",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        { role: "system", content: instructions },
        {
          role: "user",
          content: image
            ? [
                { type: "image_url", image_url: { url: `data:${image.mediaType};base64,${image.data}` } },
                { type: "text", text },
              ]
            : text,
        },
      ],
    }),
  }).catch(() => null);

  if (!res) throw new AiError("ai_error");
  if (res.status === 429) throw new AiError("rate_limited", 429);
  if (!res.ok) throw new AiError("ai_error", res.status);
  const body = await res.json().catch(() => null);
  const content: unknown = body?.choices?.[0]?.message?.content;
  const parsed = schema.safeParse(extractJson(typeof content === "string" ? content : ""));
  if (!parsed.success) throw new AiError("no_output");
  return parsed.data;
}
