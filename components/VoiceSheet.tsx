"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./ui";
import { DraftEditor } from "./DraftEditor";
import { useSpeech } from "./useSpeech";
import { useStore } from "./store";
import { api } from "@/lib/supabase";
import { applyRules, parseLocal, ruleKeyword } from "@/lib/parse";
import { categoryNames } from "@/lib/categories";
import { brl, isoDate } from "@/lib/format";
import type { Draft } from "@/lib/types";

type AiItem = { kind: "in" | "out"; amount: number; category: string; place: string | null; description: string; date: string };
type Phase = "listen" | "thinking" | "confirm";
const AUTO_SAVE_MS = 4000;

async function resizeImage(file: File): Promise<{ data: string; type: "image/jpeg" }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.82);
  return { data: url.split(",")[1], type: "image/jpeg" };
}

export function VoiceSheet({ open, onClose, startWith }: { open: boolean; onClose: () => void; startWith?: "voice" | "photo" }) {
  const { rules, profile, addTransactions, learnRule } = useStore();
  const custom = profile?.custom_categories ?? [];
  const [phase, setPhase] = useState<Phase>("listen");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [suggested, setSuggested] = useState<string[]>([]);
  const [raw, setRaw] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const context = () => ({
    today: isoDate(),
    categories: { out: categoryNames("out", custom), in: categoryNames("in", custom) },
    rules: rules.slice(0, 300).map((r) => ({ keyword: r.keyword, category: r.category })),
  });

  const show = (ds: Draft[], source: string) => {
    if (!ds.length) {
      setNote(`Não encontrei nenhum valor em "${source}". Tente algo como "gastei 15 reais na padaria".`);
      setPhase("listen");
      return;
    }
    const withRules = ds.map((d) => applyRules(d, rules));
    setDrafts(withRules);
    setSuggested(withRules.map((d) => d.category));
    setPhase("confirm");
    setCountdown(AUTO_SAVE_MS);
  };

  const fromAi = (items: AiItem[]): Draft[] => items.map((i) => ({
    kind: i.kind, amount: i.amount, category: i.category, place: i.place, description: i.description, occurred_on: i.date,
  }));

  const interpret = useCallback(async (text: string) => {
    setRaw(text);
    setNote(null);
    setPhase("thinking");
    try {
      const { items } = await api<{ items: AiItem[] }>("/api/interpret", { text, ...context() });
      show(fromAi(items), text);
    } catch {
      show(parseLocal(text, { rules }), text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules, custom]);

  const speech = useSpeech(interpret);

  const reset = useCallback(() => {
    setPhase("listen"); setDrafts([]); setRaw(""); setTyped(""); setNote(null); setCountdown(null); speech.setText("");
  }, [speech]);

  useEffect(() => {
    if (!open) { speech.abort(); reset(); return; }
    if (startWith === "photo") fileRef.current?.click();
    else if (speech.supported) speech.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, speech.supported]);

  const save = useCallback(async () => {
    if (saving) return;
    setCountdown(null);
    setSaving(true);
    try {
      const valid = drafts.filter((d) => d.amount > 0);
      await addTransactions(valid.map((d) => ({ ...d, raw_text: raw || null })));
      await Promise.all(valid.map((d, i) => {
        const k = ruleKeyword(d);
        return k && d.category !== suggested[i] ? learnRule(k, d.category) : null;
      }));
      onClose();
    } catch {
      setNote("Não consegui salvar. Confira sua internet e tente de novo.");
    } finally {
      setSaving(false);
    }
  }, [drafts, raw, suggested, addTransactions, learnRule, onClose, saving]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) { save(); return; }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 100)), 100);
    return () => clearTimeout(t);
  }, [countdown, save]);

  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    setNote(null);
    setRaw("Foto de comprovante");
    setPhase("thinking");
    try {
      const img = await resizeImage(f);
      const { items } = await api<{ items: AiItem[] }>("/api/receipt", { image: img.data, mediaType: img.type, ...context() });
      show(fromAi(items), "na foto");
    } catch {
      setNote("Não consegui ler a foto. A leitura de notas precisa da IA configurada. Você pode digitar o gasto.");
      setPhase("listen");
    }
  };

  const total = drafts.reduce((a, d) => a + (d.kind === "out" ? -d.amount : d.amount), 0);

  return (
    <Sheet open={open} onClose={onClose} title={phase === "confirm" ? (drafts.length > 1 ? `${drafts.length} lançamentos` : "Confira o lançamento") : "Registrar"}>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />

      {phase !== "confirm" && (
        <div className="text-center">
          {phase === "thinking" ? (
            <p className="py-10 text-soft">Entendendo “{raw}”…</p>
          ) : (
            <>
              <button type="button" aria-label={speech.listening ? "Parar" : "Falar"}
                onClick={() => (speech.listening ? speech.stop() : speech.start())}
                disabled={!speech.supported}
                className={`mx-auto my-3 grid h-20 w-20 place-items-center rounded-full text-white shadow-lg ${speech.listening ? "bg-out" : "bg-green"} disabled:opacity-40`}>
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>
              </button>
              {speech.listening ? (
                <div className="wave flex h-12 items-center justify-center gap-1" aria-hidden>
                  {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}
                </div>
              ) : (
                <p className="text-sm text-soft">{speech.supported ? "Toque e fale: “gastei 15 reais na padaria”" : "Seu navegador não tem reconhecimento de voz. Use o teclado do celular (ele tem microfone) ou digite."}</p>
              )}
              <p className="min-h-[56px] py-2 text-xl font-bold">{speech.text && `“${speech.text}”`}</p>
              {(speech.error || note) && <p className="mb-3 rounded-xl bg-warnbg p-3 text-sm">{note ?? speech.error}</p>}
            </>
          )}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { speech.abort(); interpret(typed.trim()); } }}>
            <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ou digite: paguei 50 de gasolina" enterKeyHint="send" />
            <button className="btn btn-primary" disabled={!typed.trim() || phase === "thinking"}>Ok</button>
          </form>
          <button type="button" className="btn btn-ghost mt-3 w-full" onClick={() => fileRef.current?.click()} disabled={phase === "thinking"}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="4" /></svg>
            Foto da nota fiscal
          </button>
        </div>
      )}

      {phase === "confirm" && (
        <div onPointerDown={() => setCountdown(null)} onFocusCapture={() => setCountdown(null)}>
          {raw && <p className="mb-3 text-sm text-soft">“{raw}”</p>}
          <div className="space-y-4">
            {drafts.map((d, i) => (
              <div key={i} className="rounded-2xl border border-line p-3">
                <DraftEditor draft={d} custom={custom} onChange={(nd) => setDrafts((cur) => cur.map((x, j) => (j === i ? nd : x)))} />
                {drafts.length > 1 && (
                  <button type="button" className="mt-2 text-sm text-out" onClick={() => { setDrafts((c) => c.filter((_, j) => j !== i)); setSuggested((c) => c.filter((_, j) => j !== i)); }}>Remover este</button>
                )}
              </div>
            ))}
          </div>
          {drafts.length > 1 && <p className="mt-3 text-right text-sm">Total: <b className="num">{brl(Math.abs(total))}</b></p>}
          {countdown !== null && (
            <div className="mt-3 h-1 overflow-hidden rounded bg-line"><div className="h-full bg-green" style={{ width: `${(countdown / AUTO_SAVE_MS) * 100}%` }} /></div>
          )}
          {note && <p className="mt-3 rounded-xl bg-warnbg p-3 text-sm">{note}</p>}
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn btn-ghost flex-1" onClick={reset}>Refazer</button>
            <button type="button" className="btn btn-primary flex-1" onClick={save} disabled={saving || !drafts.length}>{saving ? "Salvando…" : "Confirmar"}</button>
          </div>
          {countdown !== null && <p className="mt-2 text-center text-xs text-soft">Salva sozinho em {Math.ceil(countdown / 1000)} s. Toque em qualquer campo para corrigir.</p>}
        </div>
      )}
    </Sheet>
  );
}
