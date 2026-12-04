"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Draft, Goal, Profile, Rule, TipBatch, Transaction } from "@/lib/types";
import { isoDate } from "@/lib/format";
import { shiftMonth } from "@/lib/insights";

interface Store {
  session: Session | null;
  loading: boolean;
  profile: Profile | null;
  txs: Transaction[];
  /** Entradas a receber: não entram em saldo, gráficos nem dicas até serem marcadas como recebidas. */
  pending: Transaction[];
  rules: Rule[];
  goals: Goal[];
  tips: TipBatch | null;
  error: string | null;
  reload: () => Promise<void>;
  addTransactions: (drafts: (Draft & { raw_text?: string | null })[]) => Promise<void>;
  updateTransaction: (id: string, patch: Partial<Draft>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addPending: (drafts: Draft[]) => Promise<void>;
  markReceived: (id: string, on?: string) => Promise<void>;
  learnRule: (keyword: string, category: string) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  saveGoal: (g: Partial<Goal> & { name: string; target: number }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  saveProfile: (patch: Partial<Profile>) => Promise<void>;
  saveTips: (content: TipBatch["content"]) => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore fora do provider");
  return s;
}

const byDue = (a: Transaction, b: Transaction) => a.occurred_on.localeCompare(b.occurred_on) || a.created_at.localeCompare(b.created_at);
const byRecent = (a: Transaction, b: Transaction) => b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at);

const num = <T extends object>(row: T, keys: (keyof T)[]) => {
  const r = { ...row };
  keys.forEach((k) => { (r[k] as unknown) = Number(r[k] ?? 0); });
  return r;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const db = supabase();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [pending, setPending] = useState<Transaction[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tips, setTips] = useState<TipBatch | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fail = (e: { message: string } | null) => { if (e) { setError(e.message); throw new Error(e.message); } };

  const reload = useCallback(async () => {
    const since = shiftMonth(isoDate().slice(0, 7), -12) + "-01";
    const [p, t, r, g, tp] = await Promise.all([
      db.from("profiles").select("*").maybeSingle(),
      db.from("transactions").select("*").or(`occurred_on.gte.${since},status.eq.pending`).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
      db.from("rules").select("id,keyword,category").order("created_at", { ascending: false }),
      db.from("goals").select("*").order("created_at"),
      db.from("tips").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const err = p.error ?? t.error ?? r.error ?? g.error ?? tp.error;
    if (err) setError(err.message);
    setProfile(p.data ? (num(p.data, ["monthly_income"]) as Profile) : null);
    const all = (t.data ?? []).map((x) => num(x, ["amount"]) as Transaction);
    setTxs(all.filter((x) => x.status !== "pending"));
    setPending(all.filter((x) => x.status === "pending").sort(byDue));
    setRules((r.data ?? []) as Rule[]);
    setGoals((g.data ?? []).map((x) => num(x, ["target", "saved"]) as Goal));
    setTips((tp.data as TipBatch) ?? null);
  }, [db]);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [db]);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    reload().finally(() => setLoading(false));
  }, [userId, reload]);

  const value = useMemo<Store>(() => ({
    session, loading, profile, txs, pending, rules, goals, tips, error, reload,
    async addTransactions(drafts) {
      if (!drafts.length) return;
      const { data, error } = await db.from("transactions").insert(drafts.map((d) => ({
        kind: d.kind, amount: d.amount, category: d.category, place: d.place, description: d.description,
        occurred_on: d.occurred_on, raw_text: d.raw_text ?? null,
      }))).select();
      fail(error);
      setTxs((cur) => [...(data ?? []).map((x) => num(x, ["amount"]) as Transaction), ...cur]
        .sort((a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at)));
    },
    async updateTransaction(id, patch) {
      const { data, error } = await db.from("transactions").update(patch).eq("id", id).select().single();
      fail(error);
      const row = num(data, ["amount"]) as Transaction;
      if (row.status === "pending") setPending((cur) => cur.map((t) => (t.id === id ? row : t)).sort(byDue));
      else setTxs((cur) => cur.map((t) => (t.id === id ? row : t)).sort(byRecent));
    },
    async deleteTransaction(id) {
      const { error } = await db.from("transactions").delete().eq("id", id);
      fail(error);
      setTxs((cur) => cur.filter((t) => t.id !== id));
      setPending((cur) => cur.filter((t) => t.id !== id));
    },
    async addPending(drafts) {
      if (!drafts.length) return;
      const { data, error } = await db.from("transactions").insert(drafts.map((d) => ({
        kind: "in", amount: d.amount, category: d.category, place: d.place, description: d.description,
        occurred_on: d.occurred_on, status: "pending",
      }))).select();
      fail(error);
      setPending((cur) => [...cur, ...(data ?? []).map((x) => num(x, ["amount"]) as Transaction)].sort(byDue));
    },
    async markReceived(id, on = isoDate()) {
      const { data, error } = await db.from("transactions").update({ status: "done", occurred_on: on }).eq("id", id).select().single();
      fail(error);
      setPending((cur) => cur.filter((t) => t.id !== id));
      setTxs((cur) => [num(data, ["amount"]) as Transaction, ...cur].sort(byRecent));
    },
    async learnRule(keyword, category) {
      const k = keyword.trim().toLowerCase();
      if (k.length < 2) return;
      const { data, error } = await db.from("rules").upsert({ keyword: k, category, user_id: userId }, { onConflict: "user_id,keyword" }).select("id,keyword,category").single();
      fail(error);
      setRules((cur) => [data as Rule, ...cur.filter((r) => r.keyword !== k)]);
    },
    async deleteRule(id) {
      const { error } = await db.from("rules").delete().eq("id", id);
      fail(error);
      setRules((cur) => cur.filter((r) => r.id !== id));
    },
    async saveGoal(g) {
      const row = { name: g.name, target: g.target, saved: g.saved ?? 0, deadline: g.deadline || null };
      const q = g.id ? db.from("goals").update(row).eq("id", g.id) : db.from("goals").insert(row);
      const { data, error } = await q.select().single();
      fail(error);
      const saved = num(data, ["target", "saved"]) as Goal;
      setGoals((cur) => (g.id ? cur.map((x) => (x.id === g.id ? saved : x)) : [...cur, saved]));
    },
    async deleteGoal(id) {
      const { error } = await db.from("goals").delete().eq("id", id);
      fail(error);
      setGoals((cur) => cur.filter((g) => g.id !== id));
    },
    async saveProfile(patch) {
      const { data, error } = await db.from("profiles").update(patch).eq("id", userId!).select().single();
      fail(error);
      setProfile(num(data, ["monthly_income"]) as Profile);
    },
    async saveTips(content) {
      const { data, error } = await db.from("tips").insert({ content }).select().single();
      fail(error);
      setTips(data as TipBatch);
    },
  }), [session, loading, profile, txs, pending, rules, goals, tips, error, reload, db, userId]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
