/**
 * Lovable deployment: the app's one Supabase client IS Lovable's generated client, so the managed Google sign-in
 * (src/integrations/lovable → supabase.auth.setSession on that client) and the app see the same session.
 * This file replaces src/features/me/supabaseClient.ts when the overlay is applied (files under overlay/ win).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as lovableClient } from "@/integrations/supabase/client";

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase: SupabaseClient | null = url && key ? (lovableClient as unknown as SupabaseClient) : null;
export const supabaseRest = url && key ? { url: String(url).replace(/\/+$/, ""), key: String(key) } : null;
