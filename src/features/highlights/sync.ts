/**
 * Account sync for highlights (table `public.highlights`, see supabase/migrations/0002_highlights.sql).
 * Only runs when Supabase is configured AND a session exists; otherwise this file does nothing and the
 * highlights simply live in localStorage.
 *
 *   push  — rows edited locally are upserted, locally deleted rows are deleted
 *   pull  — on login / when the tab comes back: merge by id, the newer `updated_at` wins
 *   a row the account no longer has, but which this device had synced before, was deleted elsewhere → drop it here
 *
 * Only the signed-in reader's own highlights are ever sent: before every sync the store is bound to that account
 * (store.ts, switchAccount), so what another account left on this device is never pushed into this one.
 * Kind, section and citation travel inside the `anchor` column (store.ts, packAnchor): no database change.
 */
import { create } from "zustand";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/features/me/supabase";
import { packAnchor, sanitize, useHighlights, uuid, type Highlight } from "./store";

interface SyncStatus { configured: boolean; signedIn: boolean; syncing: boolean; lastSyncAt: number | null; error: string | null }
export const useHlSync = create<SyncStatus>(() => ({ configured: supabase !== null, signedIn: false, syncing: false, lastSyncAt: null, error: null }));

const TABLE = "highlights";
const COLS = "id,path,anchor,quote,prefix,suffix,color,note,title,created_at,updated_at";
const PULL_EVERY = 5 * 60_000;
const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e));
/** Row security said no: the id is already a row of another account (a file imported from another reader, or a device shared before highlights were tied to their account). */
const refused = (e: unknown) => {
  const x = e as { code?: unknown; message?: unknown } | null;
  return !!x && (x.code === "42501" || /row-level security/i.test(String(x.message ?? "")));
};
/** The store no longer holds this account's highlights (another reader signed in meanwhile): stop. */
class AccountChanged extends Error { constructor() { super("another account signed in"); } }
const stillFor = (uid: string) => { if (useHighlights.getState().syncedUser !== uid) throw new AccountChanged(); };

const toRow = (h: Highlight, uid: string) => ({
  id: h.id, user_id: uid, path: h.path, anchor: packAnchor(h), quote: h.quote, prefix: h.prefix, suffix: h.suffix, color: h.color, note: h.note, title: h.title,
  created_at: new Date(h.createdAt).toISOString(), updated_at: new Date(h.updatedAt).toISOString(),
});

async function pull(sb: SupabaseClient, uid: string): Promise<void> {
  const remote: Highlight[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await sb.from(TABLE).select(COLS).order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) { const h = sanitize(r); if (h) remote.push(h); }
    if (!data || data.length < 1000) break;
  }
  stillFor(uid);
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

async function upsert(sb: SupabaseClient, rows: Highlight[], uid: string): Promise<unknown> {
  const { error } = await sb.from(TABLE).upsert(rows.map((h) => toRow(h, uid)), { onConflict: "id" });
  return error ?? null;
}

async function push(sb: SupabaseClient, uid: string): Promise<void> {
  stillFor(uid);
  const st = useHighlights.getState();
  const rows = st.items.filter((h) => st.dirty[h.id]);
  const gone = Object.keys(st.removed);
  const sent = new Map<string, number>();
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200);
    const error = await upsert(sb, batch, uid);
    if (!error) { for (const h of batch) sent.set(h.id, h.updatedAt); continue; }
    if (!refused(error)) throw error;
    // One row of the batch is another account's id, and row security refuses the whole batch for it. Send the rows one
    // by one: such a row becomes this reader's own copy under a new id, and it no longer holds back the others.
    for (const h of batch) {
      const one = await upsert(sb, [h], uid);
      if (!one) { sent.set(h.id, h.updatedAt); continue; }
      if (!refused(one)) throw one;
      const id = uuid();
      const again = await upsert(sb, [{ ...h, id }], uid);
      if (again) throw again;
      stillFor(uid);
      if (useHighlights.getState().items.some((x) => x.id === h.id)) useHighlights.getState().rekey(h.id, id);
      else useHighlights.setState((s) => ({ removed: { ...s.removed, [id]: Date.now() } }));     // deleted meanwhile: delete the copy too
      sent.set(id, h.updatedAt);
    }
  }
  for (let i = 0; i < gone.length; i += 100) {
    const { error } = await sb.from(TABLE).delete().in("id", gone.slice(i, i + 100));
    if (error) throw error;
  }
  if (!sent.size && !gone.length) return;
  stillFor(uid);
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
/*
 * When the account was last read in full, shared by every window and page load of this browser (finding A15-02): a page
 * load pulls only if no window did in the last PULL_EVERY, or the account is not the one last pulled for. Times and
 * the account's id only. As soon as the highlights on the device stop being that account's (another reader, sign-out,
 * the store emptied), the record goes, so that the next sign-in reads the account again.
 */
const PULL_KEY = "vani-hl-sync-at";
let memo: { uid: string; at: number } | null = null;              // when localStorage is unavailable
function lastPullFor(uid: string): number {
  let rec = memo;
  try { const v = JSON.parse(localStorage.getItem(PULL_KEY) ?? "null") as { uid?: unknown; at?: unknown } | null; rec = v && typeof v.uid === "string" && typeof v.at === "number" ? { uid: v.uid, at: v.at } : null; } catch { /* storage off */ }
  return rec && rec.uid === uid ? rec.at : 0;
}
function notePull(uid: string): void {
  memo = { uid, at: Date.now() };
  try { localStorage.setItem(PULL_KEY, JSON.stringify(memo)); } catch { /* storage off */ }
}
function forgetPull(): void {
  memo = null;
  try { localStorage.removeItem(PULL_KEY); } catch { /* storage off */ }
}
useHighlights.subscribe((s, prev) => {
  if (prev.syncedUser && (s.syncedUser !== prev.syncedUser || (s.items.length === 0 && prev.items.length > 0 && !Object.keys(s.removed).length))) forgetPull();
});
/** Push local changes and (when due or asked) merge the account. A no-op when signed out or not configured. */
export async function syncHighlights(opts: { pull?: boolean } = {}): Promise<void> {
  const sb = supabase;
  if (!sb) return;
  if (busy) { again = true; return; }
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  busy = true;
  try {
    const { data } = await sb.auth.getSession();
    const uid = data.session?.user.id;
    useHlSync.setState({ configured: true, signedIn: !!uid });
    if (!uid) return;
    // the highlights on screen and in the push are this reader's own — never another account's (store.ts)
    useHighlights.getState().switchAccount(uid);
    const wantPull = !!opts.pull || Date.now() - lastPullFor(uid) > PULL_EVERY;
    const cur = useHighlights.getState();
    if (!wantPull && !Object.keys(cur.dirty).length && !Object.keys(cur.removed).length) return;
    useHlSync.setState({ syncing: true });
    if (wantPull) { await pull(sb, uid); notePull(uid); }
    await push(sb, uid);
    useHlSync.setState({ syncing: false, lastSyncAt: Date.now(), error: null });
  } catch (e) {
    useHlSync.setState({ syncing: false, error: e instanceof AccountChanged ? null : msg(e) });
  } finally {
    busy = false;
    if (again) { again = false; void syncHighlights(); }
  }
}

/** Wire the sync to the app's lifecycle. Returns a cleanup. Safe to call when Supabase is not configured. */
export function startHighlightSync(): () => void {
  const sb = supabase;
  if (!sb) return () => undefined;
  let timer = 0;
  const cleanups: (() => void)[] = [];
  const soon = (ms: number, pullToo = false) => { window.clearTimeout(timer); timer = window.setTimeout(() => void syncHighlights({ pull: pullToo }), ms); };
  useHlSync.setState({ configured: true });
  // never call back into supabase from inside the auth callback — defer
  const { data } = sb.auth.onAuthStateChange((event, session) => {
    useHlSync.setState({ signedIn: !!session });
    // a page load pulls only when due (see PULL_KEY); "Sync now" on the list always pulls
    if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) soon(400);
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
  soon(800);
  return () => { window.clearTimeout(timer); cleanups.forEach((f) => f()); };
}
