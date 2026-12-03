"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Reconhecimento de voz do próprio navegador (Chrome, Edge, Safari 14.5+). Gratuito, em pt-BR. */
type Rec = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function ctor(): (new () => Rec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeech(onFinal: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const finalText = useRef("");
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => setSupported(!!ctor()), []);

  const start = useCallback(() => {
    const C = ctor();
    if (!C) return;
    rec.current?.abort();
    const r = new C();
    r.lang = "pt-BR";
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    finalText.current = "";
    setText("");
    setError(null);
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText.current += res[0].transcript;
        else interim += res[0].transcript;
      }
      setText((finalText.current + " " + interim).trim());
    };
    r.onerror = (e) => {
      setError(e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "Permita o uso do microfone para este site nas configurações do navegador."
        : e.error === "no-speech" ? "Não ouvi nada. Toque no microfone e fale de novo." : "Não consegui ouvir. Tente de novo ou digite.");
    };
    r.onend = () => {
      setListening(false);
      const t = finalText.current.trim();
      if (t) cb.current(t);
    };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); }
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);
  const abort = useCallback(() => { rec.current?.abort(); setListening(false); }, []);

  useEffect(() => () => rec.current?.abort(), []);
  return { supported, listening, text, error, start, stop, abort, setText };
}
