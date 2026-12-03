import { z } from "zod";
import { buildContext, cleanItems, ContextBody, ItemsResult, VOICE_SYSTEM } from "@/lib/ai";
import { aiProvider, askAi } from "@/lib/llm";
import { aiFailure, json, requireUser } from "@/lib/server";

const Body = ContextBody.extend({ text: z.string().min(1).max(1000) });

export async function POST(req: Request) {
  if (!(await requireUser(req))) return json({ error: "unauthorized" }, 401);
  if (!aiProvider()) return json({ error: "ai_not_configured" }, 503);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  try {
    const result = await askAi({
      schema: ItemsResult,
      system: VOICE_SYSTEM,
      effort: "low",
      text: `${buildContext(parsed.data)}\n\nFrase: """${parsed.data.text}"""`,
    });
    return json({ items: cleanItems(result.items) });
  } catch (err) {
    return aiFailure(err);
  }
}
