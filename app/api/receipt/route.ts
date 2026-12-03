import { z } from "zod";
import { buildContext, cleanItems, ContextBody, ItemsResult, RECEIPT_SYSTEM } from "@/lib/ai";
import { aiProvider, askAi } from "@/lib/llm";
import { aiFailure, json, requireUser } from "@/lib/server";

const Body = ContextBody.extend({
  image: z.string().max(4_000_000),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export async function POST(req: Request) {
  if (!(await requireUser(req))) return json({ error: "unauthorized" }, 401);
  if (!aiProvider()) return json({ error: "ai_not_configured" }, 503);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { image, mediaType } = parsed.data;

  try {
    const result = await askAi({
      schema: ItemsResult,
      system: RECEIPT_SYSTEM,
      effort: "low",
      image: { data: image, mediaType },
      text: buildContext(parsed.data),
    });
    return json({ items: cleanItems(result.items) });
  } catch (err) {
    return aiFailure(err);
  }
}
