import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { buildContext, cleanItems, ContextBody, ItemsResult, RECEIPT_SYSTEM } from "@/lib/ai";
import { claude, json, MODEL, requireUser } from "@/lib/server";

const Body = ContextBody.extend({
  image: z.string().max(4_000_000),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});

export async function POST(req: Request) {
  if (!(await requireUser(req))) return json({ error: "unauthorized" }, 401);
  const client = claude();
  if (!client) return json({ error: "ai_not_configured" }, 503);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { image, mediaType } = parsed.data;

  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: RECEIPT_SYSTEM,
      output_config: { effort: "low", format: zodOutputFormat(ItemsResult) },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
          { type: "text", text: buildContext(parsed.data) },
        ],
      }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) return json({ error: "no_output" }, 502);
    return json({ items: cleanItems(response.parsed_output.items) });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429);
    if (err instanceof Anthropic.APIError) return json({ error: "ai_error", status: err.status }, 502);
    throw err;
  }
}
