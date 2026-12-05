/**
 * The ONE Supabase client of the app. Nothing else under src/ may call createClient: two clients on the same
 * storage key lose each other's sessions ("Multiple GoTrueClient instances").
 * Hosts that already have a client replace this file — the Lovable deployment re-exports its generated client
 * (lovable/overlay/src/features/me/supabaseClient.ts), because Lovable's managed sign-in sets the session there.
 * Env: VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY (or the older VITE_SUPABASE_ANON_KEY). Absent = null.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || undefined;
const key = ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)) || undefined;

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;
/** Raw REST coordinates, used only for the keepalive flush when the page is being hidden. */
export const supabaseRest: { url: string; key: string } | null = url && key ? { url: url.replace(/\/+$/, ""), key } : null;
