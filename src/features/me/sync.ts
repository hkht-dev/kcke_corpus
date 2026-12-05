/**
 * Account sync (only when Supabase is configured AND the reader is signed in). Local storage stays the
 * source of truth for the UI; the account is merged monotonically so several devices never lose data:
 *   reading_time      → greatest(existing, new) per day/section (RPC)
 *   reading_progress  → set union per book (RPC)
 *   saved_items       → push local edits/removals, then adopt the account's list
 */
import { create } from "zustand";
import { getSession, supabase, supabaseRest } from "./supabase";
import { DEFAULT_GOAL, DEVICE_TRACES, savedKey, timeRows, useProgress, useSaved, useTime, type SavedItem, type TimeRow } from "./store";

interface SyncStatus { syncing: boolean; lastSyncAt: number | null; error: string | null }
export const useSyncStatus = create<SyncStatus>(() => ({ syncing: false, lastSyncAt: null, error: null }));

const PULL_EVERY = 10 * 60_000;
let busy = false;
let lastPull = 0;
const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e));

async function pushTime(): Promise<void> {
  const st = useTime.getState();
  const days = [...st.dirtyDays];
  if (!days.length) return;
  const snapshot = new Map(days.map((d) => [d, st.days[d]?.total ?? 0]));
  const rows = timeRows(st.days, days);
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    const { error } = await supabase!.rpc("upsert_reading_time_batch", { p_rows: chunk });
    if (error) {
      // older schema without the batch function: fall back to the single-row RPC
      for (const r of chunk) {
        const one = await supabase!.rpc("upsert_reading_time", { p_day: r.day, p_section: r.section, p_seconds: r.seconds });
        if (one.error) throw one.error;
      }
    }
  }
  // a day stays dirty if more time was added while the request was in flight
  const now = useTime.getState();
  useTime.setState({ dirtyDays: now.dirtyDays.filter((d) => !snapshot.has(d) || (now.days[d]?.total ?? 0) !== snapshot.get(d)) });
}

async function pullTime(): Promise<void> {
  const rows: TimeRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabase!.from("reading_time").select("day,section,seconds").order("day", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as TimeRow[]));
    if (!data || data.length < 1000) break;
  }
  useTime.getState().mergeRemote(rows);
}

async function syncSaved(uid: string, pull: boolean): Promise<void> {
  const st = useSaved.getState();
  const removed = [...st.removed]; const dirty = [...st.dirty];
  for (const k of removed) {
    const i = k.indexOf(":");
    const { error } = await supabase!.from("saved_items").delete().eq("user_id", uid).eq("kind", k.slice(0, i)).eq("item_id", k.slice(i + 1));
    if (error) throw error;
  }
  const rows = st.items.filter((it) => dirty.includes(savedKey(it.kind, it.id))).map((it) => ({
    user_id: uid, kind: it.kind, item_id: it.id, title: it.title, href: it.href, note: it.note ?? null, saved_at: new Date(it.savedAt).toISOString(),
  }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase!.from("saved_items").upsert(rows.slice(i, i + 200), { onConflict: "user_id,kind,item_id" });
    if (error) throw error;
  }
  // only clear the flags for rows that were not edited again while the request was in flight
  const after = useSaved.getState();
  const unchanged = dirty.filter((k) => {
    const a = st.items.find((it) => savedKey(it.kind, it.id) === k); const b = after.items.find((it) => savedKey(it.kind, it.id) === k);
    return a === b;
  });
  after.markPushed(unchanged, removed);
  if (!pull && !rows.length && !removed.length) return;
  const remote: SavedItem[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabase!.from("saved_items").select("kind,item_id,title,href,note,saved_at").order("saved_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    for (const r of (data ?? []) as { kind: string; item_id: string; title: string | null; href: string | null; note: string | null; saved_at: string }[]) {
      remote.push({ kind: r.kind, id: r.item_id, title: r.title ?? r.item_id, href: r.href ?? "/", note: r.note ?? undefined, savedAt: Date.parse(r.saved_at) || Date.now() });
    }
    if (!data || data.length < 1000) break;
  }
  useSaved.getState().replaceFromRemote(remote);
}

async function syncProgress(uid: string, pull: boolean): Promise<void> {
  const st = useProgress.getState();
  const dirty = [...st.dirty];
  const sizes = new Map(dirty.map((b) => [b, st.books[b]?.length ?? 0]));
  for (const book of dirty) {
    const items = st.books[book] ?? [];
    const { error } = await supabase!.rpc("merge_reading_progress", { p_book: book, p_items: items });
    if (error) {
      const up = await supabase!.from("reading_progress").upsert({ user_id: uid, book, items, updated_at: new Date().toISOString() }, { onConflict: "user_id,book" });
      if (up.error) throw up.error;
    }
  }
  const after = useProgress.getState();
  after.markPushed(dirty.filter((b) => (after.books[b]?.length ?? 0) === sizes.get(b)));
  if (!pull) return;
  const { data, error } = await supabase!.from("reading_progress").select("book,items");
  if (error) throw error;
  useProgress.getState().mergeRemote((data ?? []) as { book: string; items: string[] }[]);
}

async function syncGoal(uid: string, pull: boolean): Promise<void> {
  const st = useTime.getState();
  if (st.goalDirty) {
    const { error } = await supabase!.from("profiles").upsert({ id: uid, daily_goal_minutes: st.goalMinutes }, { onConflict: "id" });
    if (error) throw error;
    if (useTime.getState().goalMinutes === st.goalMinutes) useTime.setState({ goalDirty: false });
  } else if (pull) {
    const { data, error } = await supabase!.from("profiles").select("daily_goal_minutes").eq("id", uid).maybeSingle();
    if (error) throw error;
    const g = (data as { daily_goal_minutes: number | null } | null)?.daily_goal_minutes;
    if (typeof g === "number" && g > 0 && g !== st.goalMinutes) useTime.getState().setGoal(g, true);
  }
}

/** Push what changed locally and (when due or asked) pull the account. Safe to call often; it is a no-op when signed out. */
export async function syncNow(opts: { pull?: boolean } = {}): Promise<void> {
  const session = getSession();
  if (!supabase || !session || busy) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  const uid = session.user.id;
  const previous = useTime.getState().syncedUser;
  const firstForUser = previous !== uid;
  if (firstForUser && previous) {
    // what is on this device belongs to ANOTHER account (it could not be synced before that reader signed out):
    // it must never be merged into this one
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    useTime.setState({ syncedUser: null });
    try { localStorage.removeItem("vani-last"); } catch { /* ignore */ }
  }
  // first sync for this account on this device: merge the whole local history into it
  if (firstForUser) {
    useTime.setState((s) => ({ dirtyDays: Object.keys(s.days), goalDirty: s.goalDirty }));
    useSaved.getState().markAllDirty();
    useProgress.getState().markAllDirty();
  }
  const pull = opts.pull || firstForUser || Date.now() - lastPull > PULL_EVERY;
  const nothingToPush = !useTime.getState().dirtyDays.length && !useSaved.getState().dirty.length && !useSaved.getState().removed.length
    && !useProgress.getState().dirty.length && !useTime.getState().goalDirty;
  if (!pull && nothingToPush) return;

  busy = true;
  useSyncStatus.setState({ syncing: true });
  const errors: string[] = [];
  const step = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { errors.push(msg(e)); } };
  await step(pushTime);
  if (pull) await step(pullTime);
  await step(() => syncSaved(uid, pull));
  await step(() => syncProgress(uid, pull));
  await step(() => syncGoal(uid, pull));
  if (!errors.length) {
    if (pull) lastPull = Date.now();
    if (firstForUser) useTime.setState({ syncedUser: uid });
  }
  busy = false;
  useSyncStatus.setState({ syncing: false, lastSyncAt: errors.length ? useSyncStatus.getState().lastSyncAt : Date.now(), error: errors[0] ?? null });
}

/**
 * Last-moment flush when the tab is hidden or closed: a keepalive request survives the page going away.
 * The days stay marked dirty, so the regular sync re-sends them (harmless: the RPC takes the greatest value).
 */
export function flushBeacon(): void {
  const session = getSession();
  if (!supabaseRest || !session) return;
  const st = useTime.getState();
  const rows = timeRows(st.days, st.dirtyDays.slice(-7));
  if (!rows.length) return;
  try {
    void fetch(`${supabaseRest.url}/rest/v1/rpc/upsert_reading_time_batch`, {
      method: "POST", keepalive: true,
      headers: { apikey: supabaseRest.key, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_rows: rows }),
    }).catch(() => undefined);
  } catch { /* ignore */ }
}

export interface DeleteResult {
  /**
   * deleted  gone from the account and from this device
   * skipped  no account in use: gone from this device
   * partial  everything but the highlights is gone; the highlights could not be deleted from the account and are still here
   * failed   the account could not be reached: NOTHING was deleted, here or there
   */
  remote: "deleted" | "skipped" | "partial" | "failed";
  error?: string;
}
/**
 * "Delete my data". With an account it is all or nothing: the account is emptied first, and this device only after
 * that worked — a device cleared while the account still holds everything would simply fill up again at the next sync.
 * What it removes is listed in ./mydata (the synced record and the reading traces other features keep in this browser);
 * the look of the site and books saved for offline are not personal data and stay.
 */
export async function deleteAllData(): Promise<DeleteResult> {
  let remote: DeleteResult["remote"] = "skipped"; let error: string | undefined;
  // let a sync that is under way finish, and keep new ones out: rows it fetched before the delete must not come back
  for (let i = 0; busy && i < 80; i++) await new Promise((r) => setTimeout(r, 100));
  busy = true;
  try {
    const session = getSession();
    if (supabase && session) {
      const uid = session.user.id;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return { remote: "failed", error: "this device is offline" };
      let rpcError: unknown = null;
      try { rpcError = (await supabase.rpc("delete_my_data")).error; } catch (e) { rpcError = e; }
      if (rpcError) {
        // older database without the function: delete table by table, and put the goal back as the function does
        try {
          const res = await Promise.all([
            supabase.from("reading_time").delete().eq("user_id", uid),
            supabase.from("saved_items").delete().eq("user_id", uid),
            supabase.from("reading_progress").delete().eq("user_id", uid),
            supabase.from("profiles").upsert({ id: uid, daily_goal_minutes: DEFAULT_GOAL }, { onConflict: "id" }),
          ]);
          const failed = res.find((r) => r.error);
          if (failed?.error) error = msg(failed.error);
        } catch (e) { error = msg(e); }
        if (error) {
          // some tables may have been emptied before the failure: send everything again at the next sync, so that
          // "nothing was deleted" stays true for the account as well
          useTime.setState((s) => ({ dirtyDays: Object.keys(s.days), goalDirty: true }));
          useSaved.getState().markAllDirty(); useProgress.getState().markAllDirty();
          return { remote: "failed", error };
        }
      }
      remote = "deleted";
      // Highlights and their notes are personal data too. Deleted here as well as in delete_my_data()
      // (migration 0004), so the promise holds whichever version of the function the database runs.
      try {
        const hl = await supabase.from("highlights").delete().eq("user_id", uid);
        if (hl.error) { remote = "partial"; error = msg(hl.error); }
      } catch (e) { remote = "partial"; error = msg(e); }
    }
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    for (const { key } of DEVICE_TRACES) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
    try {
      // the journeys keep their progress in a store of their own: empty it in memory too, or it would be written back
      const { useProgress: journeys } = await import("@/features/journeys/progress");
      journeys.setState({ p: {} });
    } catch { /* the feature is not part of this build */ }
    try {
      // another feature's store: emptied directly — its clear() would queue account deletions that were just done above
      const { useHighlights } = await import("@/features/highlights/store");
      if (remote !== "partial") useHighlights.setState({ items: [], dirty: {}, removed: {}, synced: {}, syncedUser: null });
    } catch { /* the feature is not part of this build */ }
    return { remote, error };
  } finally {
    busy = false;
  }
}
