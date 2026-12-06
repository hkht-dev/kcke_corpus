/**
 * Account sync (only when Supabase is configured AND the reader is signed in). The device shows what it holds; the
 * account is where the reader's devices meet.
 *   reading_time      per day and section the larger figure: greatest() in the account, the larger of the two here.
 *                     The same reading is never counted twice; what two devices read without syncing in between counts
 *                     once (the larger figure). The account's figure for a day is read before the day is sent, and when
 *                     the reader comes back to a window, so that moving from one device to another adds up.
 *   reading_progress  set union per book; a device sends only the entries the account has not had from it
 *   saved_items       edits and removals made here are sent, then the account's list is shown; a note changed here and
 *                     elsewhere since this device last saw it keeps both texts (mergeNote)
 *   profiles          the daily goal
 * "Delete my data" on another device is recognised by figures and entries the account no longer holds: this device then
 * lets go of the same record, and of its reading traces, instead of sending it back (store.ts mergeRemote).
 * The record on a device belongs to one account (claimDevice): when another account signs in here, the earlier one's
 * record leaves the device; it is never merged into the new account.
 */
import { create } from "zustand";
import { getSession, onUserChange, supabase, supabaseRest } from "./supabase";
import {
  addDays, dayKey, DEFAULT_GOAL, DEVICE_TRACES, NEW_SECTIONS, noteOf, parseDay, savedKey, timeRows,
  useProgress, useSaved, useTime, type SavedItem, type Section, type SectionTimes, type TimeRow,
} from "./store";
import { ACCOUNT_KIND } from "@/features/plans/kind";   // plans (U9): rows of saved_items that are not bookmarks

interface SyncStatus { syncing: boolean; lastSyncAt: number | null; error: string | null }
export const useSyncStatus = create<SyncStatus>(() => ({ syncing: false, lastSyncAt: null, error: null }));

/** the whole account is read at most this often (and at sign-in, and when asked) */
const PULL_EVERY = 10 * 60_000;
/** a look at today's and yesterday's figures when the reader comes back to a window: at most this often */
const FRESH_EVERY = 30_000;
/** time on songs and knowledge pages that the account refused is offered again after this long */
const RETRY_NEW_AFTER = 24 * 60 * 60_000;
const PAGE = 1000;
/** about six years of reading in every section */
const MAX_ROWS = 20_000;

let busy = false;
let lastPull = 0;
let lastFresh = 0;

/**
 * When this browser last read the account in full, last looked at today's and yesterday's figures, and last synced
 * without an error — whichever window or page load did it. A page load, or a second window, does not read the account
 * again within PULL_EVERY / FRESH_EVERY (finding A15-02: every page load used to read every table). The marks hold
 * times only; they count for the account whose first sync on this device is done (`syncedUser`), as any other account
 * is read in full at its first sync here anyway.
 */
const MARKS_KEY = "vani-sync-at";
interface Marks { pulled: number; looked: number; synced: number }
function readMarks(): Marks {
  const at = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 && x <= Date.now() + 60_000 ? x : 0);
  try {
    const v = JSON.parse(localStorage.getItem(MARKS_KEY) ?? "null") as Partial<Marks> | null;
    return { pulled: at(v?.pulled), looked: at(v?.looked), synced: at(v?.synced) };
  } catch { return { pulled: 0, looked: 0, synced: 0 }; }
}
function noteMarks(m: Partial<Marks>): void {
  try { localStorage.setItem(MARKS_KEY, JSON.stringify({ ...readMarks(), ...m })); } catch { /* not kept: the next page load reads again */ }
}
/** whether the account took time on songs and knowledge pages in this session (null: not tried yet) */
let newAccepted: boolean | null = null;
/** moves on when the record on this device is replaced (another account; "Delete my data") */
let epoch = 0;

/** One sync, for one account: what it brings back is applied only while that account's record is still the one here. */
interface Run { uid: string; epoch: number }
class Stale extends Error {}
function check(run: Run): void {
  if (run.epoch !== epoch || getSession()?.user.id !== run.uid || useTime.getState().owner !== run.uid) throw new Stale("the account changed");
}

const msg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e));
const codeOf = (e: unknown) => (e && typeof e === "object" && "code" in e ? String((e as { code: unknown }).code) : "");
/** the account's check on reading_time.section refused a section it does not know yet (before migration 0005) */
const refusedSection = (e: unknown) => codeOf(e) === "23514" || /check constraint|reading_time_section/i.test(msg(e));
/** an older database without this function */
const missingFunction = (e: unknown) => codeOf(e) === "PGRST202" || codeOf(e) === "42883" || /could not find the function|function .* does not exist/i.test(msg(e));
const isNew = (s: Section) => NEW_SECTIONS.has(s);
const hasNew = (b: SectionTimes | undefined) => !!b && [...NEW_SECTIONS].some((s) => (b[s] ?? 0) > 0);
const mayTryNew = (refusedAt: number) => newAccepted === true || Date.now() - refusedAt > RETRY_NEW_AFTER;

/* ------------------------------------------------------------------ whose record this is */
/**
 * What other parts of the site keep in this browser about what was read: their keys (DEVICE_TRACES), the journeys'
 * visited stops (a store of their own, emptied in memory too, or it would be written back) and the texts the service
 * worker kept because they were opened (offline.ts clearKept; books saved for offline stay).
 */
async function forgetTraces(): Promise<void> {
  for (const { key } of DEVICE_TRACES) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
  try {
    const { useProgress: journeys } = await import("@/features/journeys/progress");
    journeys.setState({ p: {} });
  } catch { /* the feature is not part of this build */ }
  try { const { clearKept } = await import("./offline"); await clearKept(); } catch { /* ignore */ }
  try { (await import("@/features/plans/account")).forgetContinue(); } catch { /* plans (U9): the other devices' places and the plans go too */ }
}

/**
 * The record on this device belongs to one account, claimed as soon as a reader is known to be signed in (on every
 * change of account, below, and by the tracker). Another account's record — what it could not send before that reader
 * signed out — leaves the device with the traces that would tell what that reader read; it is never merged into this
 * account. A record made without an account is claimed by the first account that signs in, and merged into it.
 * Highlights keep their own per-account bookkeeping (features/highlights/store.ts).
 */
export function claimDevice(uid: string): "same" | "claimed" | "switched" {
  const t = useTime.getState();
  const owner = t.owner ?? t.syncedUser;   // a device from before `owner` was kept: the account it last merged into
  if (owner === uid) { if (t.owner !== uid) useTime.setState({ owner: uid }); return "same"; }
  if (owner) {
    epoch++;   // a sync still under way for the other account applies nothing it brings back
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    useTime.setState({ owner: uid, syncedUser: null, refusedAt: 0 });
    void forgetTraces();
    return "switched";
  }
  useTime.setState({ owner: uid });
  return "claimed";
}
// at once, before any page shows the earlier reader's record to the new one
if (supabase) onUserChange((id) => { if (id) claimDevice(id); });

/* ------------------------------------------------------------------ reading time */
/**
 * Before days are sent, what the account holds for them now: a figure it no longer holds was deleted elsewhere and is
 * not sent back, and what another device added meanwhile is taken in (store.ts mergeRemote). Only days the account
 * held something for are looked at — and, when the reader comes back to the window (`fresh`), today and yesterday.
 */
async function lookAtDays(run: Run, fresh: boolean): Promise<{ wiped: boolean }> {
  const t = useTime.getState();
  const days = new Set(t.dirtyDays.filter((d) => t.base[d]));
  if (fresh) { const now = new Date(); days.add(dayKey(now)); days.add(dayKey(addDays(now, -1))); }
  if (!days.size) return { wiped: false };
  const list = [...days].sort();
  const rows: TimeRow[] = [];
  for (let i = 0; i < list.length; i += 100) {
    const { data, error } = await supabase!.from("reading_time").select("day,section,seconds").eq("user_id", run.uid).in("day", list.slice(i, i + 100));
    if (error) throw error;
    rows.push(...((data ?? []) as TimeRow[]));
  }
  check(run);
  if (fresh) { lastFresh = Date.now(); noteMarks({ looked: lastFresh }); }
  return useTime.getState().mergeRemote(rows, { days: list });
}

async function sendRows(rows: TimeRow[]): Promise<void> {
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    const { error } = await supabase!.rpc("upsert_reading_time_batch", { p_rows: chunk });
    if (!error) continue;
    if (!missingFunction(error)) throw error;
    // older schema without the batch function: one row at a time
    for (const r of chunk) {
      const one = await supabase!.rpc("upsert_reading_time", { p_day: r.day, p_section: r.section, p_seconds: r.seconds });
      if (one.error) throw one.error;
    }
  }
}

/**
 * Send the days changed here. Time on songs and knowledge pages goes in a request of its own: an account that does not
 * know these sections yet (its check before migration 0005) refuses it. It then stays on this device, held, and is
 * offered again a day later; the rest of the day is sent all the same.
 */
async function pushTime(run: Run): Promise<void> {
  const t = useTime.getState();
  const dirty = [...t.dirtyDays];
  const tryNew = mayTryNew(t.refusedAt);
  const newDays = tryNew ? [...new Set([...dirty, ...t.heldDays])] : [];
  if (!dirty.length && !newDays.length) return;
  const sent = new Map<string, SectionTimes>(dirty.map((d) => [d, { ...(t.days[d]?.bySection ?? {}) }]));
  await sendRows(timeRows(t.days, dirty, (s) => !isNew(s)));
  let held: string[];
  const newRows = timeRows(t.days, newDays, isNew);
  if (!tryNew) held = [...new Set([...t.heldDays, ...dirty.filter((d) => hasNew(t.days[d]?.bySection))])];
  else if (!newRows.length) held = [];
  else {
    try { await sendRows(newRows); newAccepted = true; held = []; }
    catch (e) {
      if (!refusedSection(e)) throw e;
      newAccepted = false;
      useTime.setState({ refusedAt: Date.now() });
      held = [...new Set(newRows.map((r) => r.day))];
    }
  }
  check(run);
  useTime.getState().markPushed(sent, held);
}

/** Everything the account holds (newest first; at most MAX_ROWS rows). */
async function pullTime(run: Run): Promise<{ wiped: boolean }> {
  const rows: TimeRow[] = [];
  let complete = false;
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    // ordered on the whole key, so that no row falls between two pages (a missing row would read as deleted)
    const { data, error } = await supabase!.from("reading_time").select("day,section,seconds").eq("user_id", run.uid)
      .order("day", { ascending: false }).order("section", { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as TimeRow[]));
    if (!data || data.length < PAGE) { complete = true; break; }
  }
  check(run);
  if (complete) return useTime.getState().mergeRemote(rows);
  // cut off: the oldest day read may be incomplete and older days were not read; neither may count as deleted
  const oldest = rows[rows.length - 1]?.day;
  if (!oldest) return { wiped: false };
  const from = dayKey(addDays(parseDay(oldest), 1));
  return useTime.getState().mergeRemote(rows.filter((r) => r.day >= from), { from });
}

/* ------------------------------------------------------------------ bookmarks and notes */
/**
 * The note to keep when a bookmark's note may have changed here and in the account. `seen` is the note the account
 * held when this device last saw it there (undefined: never seen there). The side that changed wins; when both did, both
 * texts are kept, the account's first — nothing a reader wrote is replaced unseen, and a removed note stays removed
 * unless the other side wrote a new one.
 */
function mergeNote(local: string | null, acct: string | null, seen: string | null | undefined): string | null {
  if (local === acct) return local;
  const localChanged = seen === undefined ? local !== null : local !== seen;
  const acctChanged = seen === undefined ? acct !== null : acct !== seen;
  if (!acctChanged) return local;
  if (!localChanged || local === null) return acct;
  if (acct === null || local.includes(acct)) return local;
  if (acct.includes(local)) return acct;
  return `${acct}\n\n${local}`;
}

interface SavedRow { kind: string; item_id: string; title: string | null; href: string | null; note: string | null; saved_at: string }
async function fetchSaved(run: Run): Promise<SavedItem[]> {
  const out: SavedItem[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await supabase!.from("saved_items").select("kind,item_id,title,href,note,saved_at").eq("user_id", run.uid)
      .order("saved_at", { ascending: false }).order("kind", { ascending: true }).order("item_id", { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of (data ?? []) as SavedRow[]) {
      if (r.kind === ACCOUNT_KIND) continue;   // plans (U9): "where you stopped" and the reading plans, synced by features/plans/account.ts
      const note = noteOf(r.note);
      out.push({ kind: r.kind, id: r.item_id, title: r.title ?? r.item_id, href: r.href ?? "/", savedAt: Date.parse(r.saved_at) || Date.now(), ...(note ? { note } : {}) });
    }
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/**
 * Removals are sent; then, against what the account holds now, each bookmark changed here: its note merged (mergeNote),
 * the earlier of the two dates kept. A bookmark the account held and no longer holds was deleted elsewhere: unless
 * this device changed its note since, it leaves this device too instead of being put back. Then the account's list
 * is what this device shows (with edits made while the requests were out kept, to be sent next).
 */
async function syncSaved(run: Run, pull: boolean): Promise<void> {
  const st = useSaved.getState();
  const removed = [...st.removed]; const dirty = new Set(st.dirty);
  const local = st.items.filter((it) => dirty.has(savedKey(it.kind, it.id)));
  if (!pull && !local.length && !removed.length) return;
  for (const k of removed) {
    const i = k.indexOf(":");
    const { error } = await supabase!.from("saved_items").delete().eq("user_id", run.uid).eq("kind", k.slice(0, i)).eq("item_id", k.slice(i + 1));
    if (error) throw error;
  }
  const remote = await fetchSaved(run);
  check(run);
  const inAccount = new Map(remote.map((r) => [savedKey(r.kind, r.id), r]));
  const done: string[] = []; const sent = new Map<string, SavedItem>();
  for (const it of local) {
    const k = savedKey(it.kind, it.id);
    const acct = inAccount.get(k);
    const mine = noteOf(it.note);
    if (!acct && it.seen !== undefined && mine === noteOf(it.seen)) { done.push(k); continue; }   // deleted elsewhere
    const note = acct ? mergeNote(mine, noteOf(acct.note), it.seen) : mine;
    const savedAt = acct && acct.savedAt > 0 && acct.savedAt < it.savedAt ? acct.savedAt : it.savedAt || Date.now();
    sent.set(k, { kind: it.kind, id: it.id, title: it.title, href: it.href, savedAt, ...(note ? { note } : {}) });
  }
  const rows = [...sent.values()].map((it) => ({
    user_id: run.uid, kind: it.kind, item_id: it.id, title: it.title, href: it.href, note: it.note ?? null, saved_at: new Date(it.savedAt).toISOString(),
  }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase!.from("saved_items").upsert(rows.slice(i, i + 200), { onConflict: "user_id,kind,item_id" });
    if (error) throw error;
  }
  check(run);
  // flags off only for bookmarks not changed again while the requests were out
  const before = new Map(st.items.map((i) => [savedKey(i.kind, i.id), i]));
  const after = useSaved.getState();
  const now = new Map(after.items.map((i) => [savedKey(i.kind, i.id), i]));
  after.markPushed([...done, ...sent.keys()].filter((k) => before.get(k) === now.get(k)), removed);
  for (const k of removed) inAccount.delete(k);
  for (const [k, it] of sent) inAccount.set(k, it);
  useSaved.getState().replaceFromRemote([...inAccount.values()]);
}

/* ------------------------------------------------------------------ what was opened */
/** Add entries to a book's list in the account: always the union, never an overwrite. */
async function mergeBook(run: Run, book: string, items: string[]): Promise<void> {
  const { error } = await supabase!.rpc("merge_reading_progress", { p_book: book, p_items: items });
  if (!error) return;
  if (!missingFunction(error)) throw error;
  // older database without the function: read the account's list and write back the union
  const cur = await supabase!.from("reading_progress").select("items").eq("user_id", run.uid).eq("book", book).maybeSingle();
  if (cur.error) throw cur.error;
  const held = (cur.data as { items?: unknown } | null)?.items;
  const have = Array.isArray(held) ? held.filter((x): x is string => typeof x === "string") : [];
  const up = await supabase!.from("reading_progress").upsert({ user_id: run.uid, book, items: [...new Set([...have, ...items])], updated_at: new Date().toISOString() }, { onConflict: "user_id,book" });
  if (up.error) throw up.error;
}

/** Send only what the account has not had from this device (the rest it holds, or deleted on purpose); then read it. */
async function syncProgress(run: Run, pull: boolean): Promise<{ wiped: boolean }> {
  const st = useProgress.getState();
  const sent = new Map<string, number>();
  for (const book of [...st.dirty]) {
    const list = st.books[book] ?? [];
    const tail = list.slice(Math.min(st.base[book] ?? 0, list.length));
    if (tail.length) await mergeBook(run, book, tail);
    sent.set(book, list.length);
  }
  check(run);
  useProgress.getState().markPushed(sent);
  if (!pull) return { wiped: false };
  const { data, error } = await supabase!.from("reading_progress").select("book,items").eq("user_id", run.uid);
  if (error) throw error;
  check(run);
  return useProgress.getState().mergeRemote((data ?? []) as { book: string; items: unknown }[]);
}

/* ------------------------------------------------------------------ the daily goal */
async function syncGoal(run: Run, pull: boolean): Promise<void> {
  const st = useTime.getState();
  if (st.goalDirty) {
    const { error } = await supabase!.from("profiles").upsert({ id: run.uid, daily_goal_minutes: st.goalMinutes }, { onConflict: "id" });
    if (error) throw error;
    check(run);
    if (useTime.getState().goalMinutes === st.goalMinutes) useTime.setState({ goalDirty: false });
  } else if (pull) {
    const { data, error } = await supabase!.from("profiles").select("daily_goal_minutes").eq("id", run.uid).maybeSingle();
    if (error) throw error;
    check(run);
    const g = (data as { daily_goal_minutes: number | null } | null)?.daily_goal_minutes;
    const now = useTime.getState();
    if (typeof g === "number" && g > 0 && g !== now.goalMinutes && !now.goalDirty) now.setGoal(g, true);
  }
}

/* ------------------------------------------------------------------ one sync */
/**
 * Push what changed here and (when due or asked) read the account. Safe to call often; it does nothing when signed out.
 * `pull`: read the whole account now. `fresh`: the reader came back to this window — read today's and yesterday's
 * figures first (another device may have read meanwhile).
 */
export async function syncNow(opts: { pull?: boolean; fresh?: boolean } = {}): Promise<void> {
  const session = getSession();
  if (!supabase || !session || busy) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  const uid = session.user.id;
  claimDevice(uid);
  const firstForUser = useTime.getState().syncedUser !== uid;
  if (firstForUser) {
    // first sync for this account on this device: the whole record here goes into it
    useTime.getState().markAllDirty(); useSaved.getState().markAllDirty(); useProgress.getState().markAllDirty();
  }
  const started = Date.now();
  // what this browser already read for this account, in this window or another, or before this page was loaded
  const marks: Marks = firstForUser ? { pulled: 0, looked: 0, synced: 0 } : readMarks();
  if (marks.synced && useSyncStatus.getState().lastSyncAt === null) useSyncStatus.setState({ lastSyncAt: marks.synced });
  const pulledAt = Math.max(lastPull, marks.pulled);
  let pull = !!opts.pull || firstForUser || started - pulledAt > PULL_EVERY;
  const fresh = !pull && !!opts.fresh && started - Math.max(lastFresh, marks.looked, pulledAt) > FRESH_EVERY;
  const t = useTime.getState(); const s = useSaved.getState(); const p = useProgress.getState();
  const retryHeld = t.heldDays.length > 0 && mayTryNew(t.refusedAt);
  const nothingToPush = !t.dirtyDays.length && !t.goalDirty && !retryHeld && !s.dirty.length && !s.removed.length && !p.dirty.length;
  if (!pull && !fresh && nothingToPush) return;

  busy = true;
  useSyncStatus.setState({ syncing: true });
  const run: Run = { uid, epoch };
  const errors: string[] = [];
  let stale = false; let wiped = false;
  const step = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (stale) return undefined;
    try { return await fn(); } catch (e) { if (e instanceof Stale) stale = true; else errors.push(msg(e)); return undefined; }
  };
  try {
    const look = await step(() => lookAtDays(run, fresh));
    if (look) {
      if (look.wiped) { wiped = true; pull = true; }
      await step(() => pushTime(run));     // never before the look: it could send back what was deleted elsewhere
      if (pull && (await step(() => pullTime(run)))?.wiped) wiped = true;
    }
    await step(() => syncSaved(run, pull));
    if ((await step(() => syncProgress(run, pull)))?.wiped) wiped = true;
    await step(() => syncGoal(run, pull));
    if (wiped && !stale) {
      // the record was deleted elsewhere ("Delete my data" on another device): what only this device kept of it goes too
      useTime.setState({ items: {} });
      await forgetTraces();
    }
    await step(async () => (await import("@/features/plans/account")).syncContinue(uid, pull || fresh, () => check(run)));   // plans (U9): places per device, reading plans
    if (!errors.length && !stale) {
      const at = Date.now();
      if (pull) lastPull = at;
      noteMarks(pull ? { pulled: at, synced: at } : { synced: at });
      if (firstForUser) useTime.setState({ syncedUser: uid });
    }
  } finally {
    busy = false;
    if (stale) useSyncStatus.setState({ syncing: false });
    else useSyncStatus.setState({ syncing: false, lastSyncAt: errors.length ? useSyncStatus.getState().lastSyncAt : Date.now(), error: errors[0] ?? null });
  }
}

/**
 * Last-moment flush when the tab is hidden or closed: a keepalive request survives the page going away.
 * The days stay marked dirty, so the regular sync sends them again (harmless: the account keeps the larger figure).
 * Time on songs and knowledge pages goes along only once the account has taken it in this session (see pushTime).
 */
export function flushBeacon(): void {
  const session = getSession();
  if (!supabaseRest || !session) return;
  const st = useTime.getState();
  if (st.owner !== session.user.id) return;
  const rows = timeRows(st.days, st.dirtyDays.slice(-7), newAccepted === true ? undefined : (s) => !isNew(s));
  if (!rows.length) return;
  try {
    void fetch(`${supabaseRest.url}/rest/v1/rpc/upsert_reading_time_batch`, {
      method: "POST", keepalive: true,
      headers: { apikey: supabaseRest.key, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_rows: rows }),
    }).catch(() => undefined);
  } catch { /* ignore */ }
}

/* ------------------------------------------------------------------ "Delete my data" */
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
 * Other devices let go of the same record at their next sync (they find it gone from the account; see syncNow).
 * What it removes is listed in ./mydata: the synced record, the name the account was given at sign-up, the reading
 * traces other features keep in this browser and the texts kept because they were opened. The look of the site and
 * books saved for offline are not personal data and stay.
 */
export async function deleteAllData(): Promise<DeleteResult> {
  let remote: DeleteResult["remote"] = "skipped"; let error: string | undefined;
  // let a sync that is under way finish, and keep new ones out: rows it fetched before the delete must not come back
  for (let i = 0; busy && i < 80; i++) await new Promise((r) => setTimeout(r, 100));
  busy = true;
  epoch++;   // and if one is still out, it applies nothing it brings back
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
          // some tables may have been emptied before the failure: send everything again at the next sync, as new, so
          // that "nothing was deleted" stays true for the account as well
          useTime.getState().markAllDirty(); useTime.setState({ goalDirty: true });
          useSaved.getState().markAllDirty(true); useProgress.getState().markAllDirty();
          return { remote: "failed", error };
        }
      }
      remote = "deleted";
      // the name the sign-up gave the profile (the reader's name, or the part of the e-mail address before the @): the
      // site never shows it, so it goes too — here, and in the database function once migration 0005 is in
      try { await supabase.from("profiles").update({ display_name: null }).eq("id", uid); } catch { /* left to the function */ }
      // Highlights and their notes are personal data too. Deleted here as well as in delete_my_data()
      // (migration 0004), so the promise holds whichever version of the function the database runs.
      try {
        const hl = await supabase.from("highlights").delete().eq("user_id", uid);
        if (hl.error) { remote = "partial"; error = msg(hl.error); }
      } catch (e) { remote = "partial"; error = msg(e); }
    }
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    await forgetTraces();
    try {
      // another feature's store: emptied directly — its clear() would queue account deletions that were just done above
      const { useHighlights } = await import("@/features/highlights/store");
      // (other accounts' highlights put aside on this device are theirs, not this reader's: they stay)
      if (remote !== "partial") useHighlights.setState({ items: [], dirty: {}, removed: {}, synced: {}, missing: {} });
    } catch { /* the feature is not part of this build */ }
    return { remote, error };
  } finally {
    busy = false;
  }
}
