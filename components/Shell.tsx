"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StoreProvider, useStore } from "./store";
import { VoiceSheet } from "./VoiceSheet";
import { Login } from "./Login";
import { Onboarding } from "./Onboarding";

const VoiceCtx = createContext<(mode?: "voice" | "photo") => void>(() => {});
export const useVoice = () => useContext(VoiceCtx);

const TABS = [
  { href: "/", label: "Início", icon: "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { href: "/graficos", label: "Gráficos", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  null,
  { href: "/objetivos", label: "Objetivos", icon: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z" },
  { href: "/dicas", label: "Dicas", icon: "M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0012 3z" },
];

function Inner({ children }: { children: ReactNode }) {
  const { session, loading, profile, error } = useStore();
  const path = usePathname();
  const [voice, setVoice] = useState<null | "voice" | "photo">(null);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    const q = new URLSearchParams(window.location.search);
    if (q.get("registrar") === "1") setVoice("voice");
    // No plano grátis a Netlify desenha o selo "Powered by Netlify" no canto de baixo;
    // sobe a barra de navegação para o selo não cobrir Objetivos e Dicas.
    if (window.location.hostname.endsWith(".netlify.app")) document.documentElement.style.setProperty("--badge-space", "60px");
  }, []);

  if (loading) return <div className="grid min-h-dvh place-items-center text-soft">Carregando…</div>;
  if (!session) return <Login />;
  if (!profile) return <div className="grid min-h-dvh place-items-center p-6 text-center text-soft">{error ?? "Preparando sua conta…"}</div>;
  if (!profile.onboarded) return <Onboarding />;

  return (
    <VoiceCtx.Provider value={(m = "voice") => setVoice(m)}>
      <main className="mx-auto max-w-lg px-4 pb-safe">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 backdrop-blur pb-[calc(env(safe-area-inset-bottom,0px)+var(--badge-space,0px))]">
        <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-center">
          {TABS.map((t, i) => t ? (
            <Link key={t.href} href={t.href} className={`flex flex-col items-center gap-1 text-[11px] font-medium ${path === t.href ? "text-green" : "text-soft"}`}>
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={t.icon} /></svg>
              {t.label}
            </Link>
          ) : (
            <button key={i} aria-label="Registrar por voz" onClick={() => setVoice("voice")}
              className="-mt-8 grid h-16 w-16 place-items-center justify-self-center rounded-full bg-green text-white shadow-[0_8px_20px_rgba(18,166,96,.45)]">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>
            </button>
          ))}
        </div>
      </nav>
      <VoiceSheet open={voice !== null} startWith={voice ?? undefined} onClose={() => setVoice(null)} />
    </VoiceCtx.Provider>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return <StoreProvider><Inner>{children}</Inner></StoreProvider>;
}
