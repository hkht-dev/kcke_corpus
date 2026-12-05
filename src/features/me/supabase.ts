/**
 * Sign-in state on top of the Supabase client (Lovable Cloud). Without Supabase env vars `supabase` is null and
 * every caller falls back to local-only storage. The client itself is created in ./supabaseClient.ts — the only
 * place that may do so (the Lovable deployment swaps that one file for its generated client).
 */
import type { Session, User } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase, supabaseRest } from "./supabaseClient";

export { supabase, supabaseRest };
export const supabaseConfigured = supabase !== null;

interface AuthState { session: Session | null; loading: boolean }
const useAuth = create<AuthState>(() => ({ session: null, loading: supabase !== null }));

if (supabase) {
  supabase.auth.getSession().then(
    ({ data }) => useAuth.setState({ session: data.session, loading: false }),
    () => useAuth.setState({ loading: false }),
  );
  supabase.auth.onAuthStateChange((_event, session) => useAuth.setState({ session, loading: false }));
}

/** Current session without subscribing (for timers and unload handlers). */
export const getSession = (): Session | null => useAuth.getState().session;
/** Calls `fn` whenever the signed-in user changes (sign-in, sign-out, another account). Returns the unsubscribe. */
export function onUserChange(fn: (userId: string | null) => void): () => void {
  let last = useAuth.getState().session?.user.id ?? null;
  return useAuth.subscribe((st) => {
    const id = st.session?.user.id ?? null;
    if (id !== last) { last = id; fn(id); }
  });
}

export interface SessionInfo { session: Session | null; user: User | null; loading: boolean; configured: boolean }
/** Auth state. `configured` is false when Supabase env vars are absent (login UI then shows "not configured yet"). */
export function useSession(): SessionInfo {
  const session = useAuth((s) => s.session);
  const loading = useAuth((s) => s.loading);
  return { session, user: session?.user ?? null, loading, configured: supabaseConfigured };
}

export function displayName(user: User | null): string {
  if (!user) return "";
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return String(meta.full_name ?? meta.name ?? user.email ?? "Reader");
}
