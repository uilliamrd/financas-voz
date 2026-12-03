"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const db = supabase().auth;
    const { data, error } = mode === "in"
      ? await db.signInWithPassword({ email, password })
      : await db.signUp({ email, password, options: { data: { name }, emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) {
      setMsg(/invalid login/i.test(error.message) ? "E-mail ou senha incorretos." : /confirm/i.test(error.message) ? "Confirme seu e-mail pelo link que enviamos antes de entrar." : error.message);
    } else if (mode === "up" && !data.session) {
      setMsg("Conta criada. Abra o link que enviamos para o seu e-mail e depois entre aqui.");
      setMode("in");
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-8">
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-green text-white">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>
        </div>
        <h1 className="text-[34px] font-extrabold leading-[1.05] tracking-tight">Fale o gasto.<br />O app faz o resto.</h1>
        <p className="mt-3 text-soft">Suas finanças organizadas por voz, com gráficos e dicas para chegar nos seus objetivos.</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        {mode === "up" && <input className="field" placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />}
        <input className="field" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <input className="field" type="password" placeholder="Senha (mínimo 6 caracteres)" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === "in" ? "current-password" : "new-password"} />
        {msg && <p className="rounded-xl bg-warnbg p-3 text-sm">{msg}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Aguarde…" : mode === "in" ? "Entrar" : "Criar conta"}</button>
      </form>
      <button className="mt-4 text-sm font-semibold text-green" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
        {mode === "in" ? "Primeira vez? Criar conta" : "Já tenho conta"}
      </button>
    </div>
  );
}
