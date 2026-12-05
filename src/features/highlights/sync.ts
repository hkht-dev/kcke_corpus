/**
 * Account sync for highlights (table `public.highlights`, see supabase/migrations/0002_highlights.sql).
 * Only runs when Supabase is configured AND a session exists; otherwise this file does nothing and the
 * highlights simply live in localStorage.
 *
 *   push  — rows edited locally are upserted, locally deleted rows are deleted
 *   pull  — on login / when the tab comes back: merge by id, the newer `updated_at` wins
 *   a row the account no longer has, but which this device had synced before, was deleted elsewhere → drop it here
 */
import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitize, useHighlights, type Highlight } from "./store";

interface SyncStatus { configured: boolean; signedIn: boolean; syncing: boolean; lastSyncAt: number | null; error: string | null }
export const useHlSync = create<SyncStatus>(() => ({ configured: false, signedIn: false, syncing: false, lastSyncAt: null, error: null }));

const TABLE = "highlights";
const COLS = "id,path,anchor,quote,prefix,suffix,color,note,title,created_at,updated_at";
const PULL_EVERY = 5 * 60_000;
const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e));

/** The "me" feature owns the Supabase client; reuse it (one client = one auth session). It is optional by design. */
let clientPromise: Promise<SupabaseClient | null> | null = null;
function client(): Promise<SupabaseClient | null> {
  clientPromise ??= import("@/features/me/supabase").then((m) => (m.supabase as SupabaseClient | null) ?? null, () => null);
  return clientPromise;
}

const toRow = (h: Highlight, uid: string) => ({
  id: h.id, user_id: uid, path: h.path, anchor: h.anchor, quote: h.quote, prefix: h.prefix, suffix: h.suffix, color: h.color, note: h.note, title: h.title,
  created_at: new Date(h.createdAt).toISOString(), updated_at: new Date(h.updatedAt).toISOString(),
});

async function pull(sb: SupabaseClient): Promise<void> {
  const remote: Highlight[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await sb.from(TABLE).select(COLS).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) { const h = sanitize(r); if (h) remote.push(h); }
    if (!data || data.length < 1000) break;
  }
  // merge against the state as it is NOW (the reader may have highlighted something while the request was in flight)
  useHighlights.setState((s) => {
    const next = new Map(s.items.map((h) => [h.id, h]));
    const dirty = { ...s.dirty }; const removed = { ...s.removed }; const synced: Record<string, 1> = {};
    const seen = new Set<string>();
    for (const r of remote) {
      seen.add(r.id); synced[r.id] = 1;
      const tomb = removed[r.id];
      if (tomb != null) {
        if (r.updatedAt > tomb) { delete removed[r.id]; next.set(r.id, r); }      // edited elsewhere after we deleted it: the edit wins
        continue;                                                                  // otherwise the push below deletes the account row
      }
      const l = next.get(r.id);
      if (!l || r.updatedAt > l.updatedAt) { next.set(r.id, r); delete dirty[r.id]; }
      else if (r.updatedAt < l.updatedAt) dirty[r.id] = 1;
      else delete dirty[r.id];
    }
    for (const l of s.items) {
      if (seen.has(l.id)) continue;
      if (s.synced[l.id] && !dirty[l.id]) next.delete(l.id);                       // deleted on another device
      else dirty[l.id] = 1;                                                        // never uploaded (or edited since): push it
    }
    return { items: [...next.values()].sort((a, b) => a.createdAt - b.createdAt), dirty, removed, synced };
  });
}

async function push(sb: SupabaseClient, uid: string): Promise<void> {
  const st = useHighlights.getState();
  const rows = st.items.filter((h) => st.dirty[h.id]);
  const gone = Object.keys(st.removed);
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb.from(TABLE).upsert(rows.slice(i, i + 200).map((h) => toRow(h, uid)), { onConflict: "id" });
    if (error) throw error;
  }
  for (let i = 0; i < gone.length; i += 100) {
    const { error } = await sb.from(TABLE).delete().in("id", gone.slice(i, i + 100));
    if (error) throw error;
  }
  if (!rows.length && !gone.length) return;
  const sent = new Map(rows.map((h) => [h.id, h.updatedAt]));
  useHighlights.setState((s) => {
    const dirty = { ...s.dirty }; const synced = { ...s.synced }; const removed = { ...s.removed };
    const now = new Map(s.items.map((h) => [h.id, h.updatedAt]));
    for (const [id, at] of sent) {
      synced[id] = 1;
      if (!now.has(id) || now.get(id) === at) delete dirty[id];                    // stays dirty when edited again mid-request
    }
    for (const id of gone) { if (s.removed[id] === st.removed[id]) delete removed[id]; delete synced[id]; }
    for (const id of Object.keys(dirty)) if (!now.has(id)) delete dirty[id];
    return { dirty, synced, removed };
  });
}

let busy = false;
let again = false;
let lastPull = 0;
/** Push local changes and (when due or asked) merge the account. A no-op when signed out or not configured. */
export async function syncHighlights(opts: { pull?: boolean } = {}): Promise<void> {
  const sb = await client();
  if (!sb) return;
  if (busy) { again = true; return; }
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  busy = true;
  try {
    const { data } = await sb.auth.getSession();
    const uid = data.session?.user.id;
    useHlSync.setState({ configured: true, signedIn: !!uid });
    if (!uid) return;
    let wantPull = !!opts.pull || Date.now() - lastPull > PULL_EVERY;
    const st = useHighlights.getState();
    if (st.syncedUser !== uid) {
      // first sync of this account on this device: everything local is merged into it
      useHighlights.setState({ syncedUser: uid, synced: {}, removed: {}, dirty: Object.fromEntries(st.items.map((h) => [h.id, 1 as const])) });
      wantPull = true;
    }
    const cur = useHighlights.getState();
    if (!wantPull && !Object.keys(cur.dirty).length && !Object.keys(cur.removed).length) return;
    useHlSync.setState({ syncing: true });
    if (wantPull) { await pull(sb); lastPull = Date.now(); }
    await push(sb, uid);
    useHlSync.setState({ syncing: false, lastSyncAt: Date.now(), error: null });
  } catch (e) {
    useHlSync.setState({ syncing: false, error: msg(e) });
  } finally {
    busy = false;
    if (again) { again = false; void syncHighlights(); }
  }
}

/** Wire the sync to the app's lifecycle. Returns a cleanup. Safe to call when Supabase is not configured. */
export function startHighlightSync(): () => void {
  let stopped = false;
  let timer = 0;
  const cleanups: (() => void)[] = [];
  const soon = (ms: number, pullToo = false) => { window.clearTimeout(timer); timer = window.setTimeout(() => void syncHighlights({ pull: pullToo }), ms); };

  void client().then((sb) => {
    if (!sb || stopped) return;
    useHlSync.setState({ configured: true });
    // never call back into supabase from inside the auth callback — defer
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      useHlSync.setState({ signedIn: !!session });
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) soon(400, true);
    });
    cleanups.push(() => data.subscription.unsubscribe());
    cleanups.push(useHighlights.subscribe((s, prev) => {
      if ((s.items !== prev.items || s.removed !== prev.removed) && useHlSync.getState().signedIn) soon(1500);
    }));
    const onVisible = () => { if (document.visibilityState === "visible" && useHlSync.getState().signedIn) soon(600); };
    const onOnline = () => { if (useHlSync.getState().signedIn) soon(600); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    cleanups.push(() => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("online", onOnline); });
    soon(800, true);
  });
  return () => { stopped = true; window.clearTimeout(timer); cleanups.forEach((f) => f()); };
}
