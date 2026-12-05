/**
 * Optional Supabase client (Lovable Cloud). The site works fully without it: when the env vars are absent
 * `supabase` is null and every caller falls back to local-only storage.
 * Env: VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY (or the older VITE_SUPABASE_ANON_KEY).
 */
import { createClient, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import { create } from "zustand";

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || undefined;
const key = ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)) || undefined;

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;
export const supabaseConfigured = supabase !== null;
/** Raw REST coordinates, used only for the keepalive flush when the page is being hidden. */
export const supabaseRest: { url: string; key: string } | null = url && key ? { url: url.replace(/\/+$/, ""), key } : null;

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
