import "server-only";
import { createClient } from "@supabase/supabase-js";
import { AiError } from "@/lib/llm";

/** Confere o token do Supabase enviado pelo app. Retorna o id do usuário ou null. */
export async function requireUser(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Resposta padrão para falhas da IA (o app cai no interpretador local). */
export function aiFailure(err: unknown) {
  if (err instanceof AiError) return json({ error: err.code, status: err.status }, err.code === "rate_limited" ? 429 : 502);
  throw err;
}
