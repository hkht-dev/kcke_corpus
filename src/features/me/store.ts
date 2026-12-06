/**
 * Local-first personal data: reading time, saved items (bookmarks + notes) and reading progress. Synced by ./sync
 * when signed in.
 *
 * Read back with a check of every field: each store's `merge` repairs or leaves out a stored value of the wrong shape
 * (written by hand, by an older version, or cut short when the storage ran full) instead of letting it stop the site,
 * and `migrate` keeps a record saved under another version number instead of dropping it.
 * Written through `safeStorage`: when the browser refuses a write (storage full, or storage blocked) the site goes on
 * from memory and `useStorageHealth` says so, so that the page can tell the reader.
 */
import { create } from "zustand";
import { ACCOUNT_KIND } from "@/features/plans/kind";   // plans (U9): rows of saved_items that are not bookmarks
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

/* ------------------------------------------------------------------ storage that never throws */
export interface StorageHealth {
  /** keys whose last write the browser refused (storage full, or not allowed in this window) */
  failing: string[];
  /** the storage cannot even be read here: nothing of this visit outlasts the window */
  blocked: boolean;
}
export const useStorageHealth = create<StorageHealth>(() => ({ failing: [], blocked: false }));
/** True while what the page shows may not be kept on this device. */
export const storageTrouble = (h: StorageHealth = useStorageHealth.getState()) => h.blocked || h.failing.length > 0;
function noteWrite(key: string, ok: boolean) {
  const s = useStorageHealth.getState();
  const has = s.failing.includes(key);
  if (ok && has) useStorageHealth.setState({ failing: s.failing.filter((k) => k !== key) });
  else if (!ok && !has) useStorageHealth.setState({ failing: [...s.failing, key] });
}
function noteBlocked() { if (!useStorageHealth.getState().blocked) useStorageHealth.setState({ blocked: true }); }
/** localStorage, except that a refusal is noted instead of thrown into whatever the reader was doing. */
export const safeStorage: StateStorage<void> = {
  getItem: (name) => { try { return window.localStorage.getItem(name); } catch { noteBlocked(); return null; } },
  setItem: (name, value) => { try { window.localStorage.setItem(name, value); noteWrite(name, true); } catch { noteWrite(name, false); } },
  removeItem: (name) => { try { window.localStorage.removeItem(name); } catch { /* nothing to remove */ } },
};
/** Write one key of this site's storage; false (and noted) when the browser refused it. */
export function writeKey(key: string, value: string): boolean {
  try { window.localStorage.setItem(key, value); noteWrite(key, true); return true; } catch { noteWrite(key, false); return false; }
}
const jsonStorage = createJSONStorage(() => safeStorage);
/** A record saved under another version is kept and checked field by field in `merge` — never dropped. */
const keepAnyVersion = (persisted: unknown) => persisted;

/* ------------------------------------------------------------------ checks for what is read back */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** strings only, each once, in their order; the newest `max` kept */
function strList(v: unknown, ok: (s: string) => boolean = (s) => s.length > 0, max = 5000): string[] {
  if (!Array.isArray(v)) return [];
  const out = [...new Set(v.filter((x): x is string => typeof x === "string" && ok(x)))];
  return out.length > max ? out.slice(out.length - max) : out;
}
const sameSite = (v: unknown): v is string => typeof v === "string" && v.startsWith("/") && !v.startsWith("//");

/* ------------------------------------------------------------------ sections */
export type Section = "scriptures" | "books" | "talks" | "letters" | "songs" | "qa" | "knowledge" | "explore" | "other";
/** Fixed display order: the five collections (design rule R2), then the other parts of the site. */
export const SECTIONS: Section[] = ["scriptures", "books", "talks", "letters", "songs", "qa", "knowledge", "explore", "other"];
/**
 * Sections the account's database did not know before migration 0005 (its check on reading_time.section): time
 * there is kept on the device and sent once the account takes it (see `heldDays` and ./sync).
 */
export const NEW_SECTIONS: ReadonlySet<Section> = new Set<Section>(["songs", "knowledge"]);
/** What is not a collection has no collection colour (design rule R2): one quiet hue for all of it. */
export const NEUTRAL = "var(--faint)";
/** Colour follows the collection (never the rank); text beside the swatch stays in ink tokens. */
export const SECTION_META: Record<Section, { label: string; color: string; to: string }> = {
  scriptures: { label: "Scriptures", color: "var(--c-verses)", to: "/read" },
  books: { label: "Books", color: "var(--c-books)", to: "/books" },
  talks: { label: "Talks", color: "var(--c-lectures)", to: "/lectures" },
  letters: { label: "Letters", color: "var(--c-letters)", to: "/letters" },
  songs: { label: "Songs", color: "var(--c-songs)", to: "/songs" },
  qa: { label: "Questions people asked", color: NEUTRAL, to: "/qa" },
  knowledge: { label: "Knowledge", color: NEUTRAL, to: "/knowledge" },
  explore: { label: "Explore", color: NEUTRAL, to: "/explore" },
  other: { label: "Other pages", color: NEUTRAL, to: "/" },
};
export const isSection = (s: string): s is Section => (SECTIONS as string[]).includes(s);

/* ------------------------------------------------------------------ dates */
/** Local calendar day, YYYY-MM-DD. */
export const dayKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseDay = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * Today's key, kept current by the tracker's ticker (every five seconds, also while the page is idle): a page that
 * stays open past midnight shows the new day without being touched.
 */
export const useToday = create<{ key: string }>(() => ({ key: dayKey() }));
export const useTodayKey = () => useToday((s) => s.key);
/** Called by the ticker: moves "today" on when the calendar day has changed. */
export function refreshToday(now: Date = new Date()) {
  const k = dayKey(now);
  if (useToday.getState().key !== k) useToday.setState({ key: k });
}

/* ------------------------------------------------------------------ reading time */
export interface DayTime { total: number; bySection: Partial<Record<Section, number>> }
export interface ItemTime {
  title: string; kind: string; seconds: number; last: number;
  /** where to continue in this text: its address with the journey it was read in and the place reached ("#p12") */
  resume?: string;
}
export interface TimeRow { day: string; section: string; seconds: number }
export type SectionTimes = Partial<Record<Section, number>>;
export const DEFAULT_GOAL = 15;
/** a day has no more seconds than this, and the account takes no more for one day and section */
export const DAY_MAX = 86_400;
const MAX_ITEMS = 150;
const sumSections = (b: SectionTimes) => Object.values(b).reduce<number>((a, n) => a + (n ?? 0), 0);

function cleanSections(v: unknown): SectionTimes {
  const out: SectionTimes = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    const x = finite(n);
    if (isSection(k) && x !== null && x > 0) out[k] = Math.round(clamp(x, 0, DAY_MAX));
  }
  return out;
}
function cleanDays(v: unknown): Record<string, DayTime> {
  const out: Record<string, DayTime> = {};
  if (!isObj(v)) return out;
  for (const [k, d] of Object.entries(v)) {
    if (!DAY_RE.test(k) || !isObj(d)) continue;
    const bySection = cleanSections(d.bySection);
    const total = sumSections(bySection);
    if (total > 0) out[k] = { total, bySection };
  }
  return out;
}
function cleanItems(v: unknown): Record<string, ItemTime> {
  if (!isObj(v)) return {};
  const list: [string, ItemTime][] = [];
  for (const [href, it] of Object.entries(v)) {
    if (!sameSite(href) || !isObj(it)) continue;
    const seconds = finite(it.seconds); const last = finite(it.last);
    if (seconds === null || seconds < 0 || last === null) continue;
    const item: ItemTime = { title: typeof it.title === "string" && it.title.trim() ? it.title : href, kind: typeof it.kind === "string" ? it.kind : "", seconds: Math.round(seconds), last };
    if (sameSite(it.resume)) item.resume = it.resume;
    list.push([href, item]);
  }
  list.sort((a, b) => b[1].last - a[1].last);
  return Object.fromEntries(list.slice(0, MAX_ITEMS));
}
function cleanBase(v: unknown, days: string[]): Record<string, SectionTimes> {
  const out: Record<string, SectionTimes> = {};
  if (!isObj(v)) return out;
  for (const d of days) { const b = cleanSections(v[d]); if (Object.keys(b).length) out[d] = b; }
  return out;
}

interface TimeState {
  /** { [YYYY-MM-DD]: { total, bySection } } — seconds of ACTIVE reading per local day */
  days: Record<string, DayTime>;
  /** per item page (keyed by its address): time spent + when last read */
  items: Record<string, ItemTime>;
  goalMinutes: number;
  goalDirty: boolean;
  /** days changed locally since the last successful push */
  dirtyDays: string[];
  /** account the local history was last merged into (the first full sync for that account has been done) */
  syncedUser: string | null;
  /** account this device's record belongs to: claimed as soon as a reader is signed in (see claimDevice in ./sync) */
  owner: string | null;
  /**
   * For each day in `dirtyDays`: what the account was known to hold for it, per section, before the local change.
   * A figure the account no longer holds was deleted there ("Delete my data" on another device); see mergeRemote.
   */
  base: Record<string, SectionTimes>;
  /** days with time on songs or knowledge pages that the account did not take yet (before migration 0005) */
  heldDays: string[];
  /** when the account last refused those sections (0: never); they are offered again a day later */
  refusedAt: number;
  add: (section: Section, seconds: number, item?: { href: string; title: string; kind: string; resume?: string }) => void;
  /**
   * Take in what the account holds, for every day the pull covered (`scope.days`, or every day from `scope.from` on;
   * neither = all days). Per day and section the larger figure is kept — what two devices read without syncing in
   * between counts once — except where the account holds LESS than it was known to hold: that was deleted elsewhere,
   * and only what this device read since its last sync is kept. Returns whether such a deletion was found.
   */
  mergeRemote: (rows: TimeRow[], scope?: { days?: string[]; from?: string }) => { wiped: boolean };
  /** every day to be sent again (first sync for an account; a deletion that may have half failed) */
  markAllDirty: () => void;
  /** a push of these figures went through: days unchanged since are clean, the others now start from what was sent */
  markPushed: (sent: Map<string, SectionTimes>, held: string[]) => void;
  setGoal: (minutes: number, fromRemote?: boolean) => void;
  /** add a restored record (from an export file): per day and section the larger figure; returns what changed */
  restore: (days: Record<string, DayTime>, items: Record<string, ItemTime>) => { days: number; seconds: number };
  reset: () => void;
}
export const useTime = create<TimeState>()(persist((set, get) => ({
  days: {}, items: {}, goalMinutes: DEFAULT_GOAL, goalDirty: false, dirtyDays: [], syncedUser: null, owner: null, base: {}, heldDays: [], refusedAt: 0,
  add: (section, seconds, item) => set((s) => {
    const k = dayKey();
    const d = s.days[k] ?? { total: 0, bySection: {} };
    const bySection = { ...d.bySection, [section]: Math.min(DAY_MAX, (d.bySection[section] ?? 0) + seconds) };
    let items = s.items;
    if (item) {
      const prev = items[item.href];
      const next: ItemTime = { title: item.title, kind: item.kind, seconds: (prev?.seconds ?? 0) + seconds, last: Date.now() };
      const resume = item.resume ?? prev?.resume;
      if (resume) next.resume = resume;
      items = { ...items, [item.href]: next };
      const keys = Object.keys(items);
      if (keys.length > MAX_ITEMS) {
        keys.sort((a, b) => items[a].last - items[b].last).slice(0, keys.length - MAX_ITEMS).forEach((key) => { delete items[key]; });
      }
    }
    // a clean day was in the account as it stands: remember that, so a later pull can tell a deletion from a gap
    const clean = !s.dirtyDays.includes(k);
    const base = clean && Object.keys(d.bySection).length ? { ...s.base, [k]: { ...d.bySection } } : s.base;
    return { days: { ...s.days, [k]: { total: sumSections(bySection), bySection } }, items, base, dirtyDays: clean ? [...s.dirtyDays, k] : s.dirtyDays };
  }),
  mergeRemote: (rows, scope = {}) => {
    const s = get();
    const remote = new Map<string, Map<Section, number>>();
    for (const r of rows) {
      if (!r || typeof r.section !== "string" || !isSection(r.section) || typeof r.day !== "string" || !DAY_RE.test(r.day)) continue;
      const n = Math.round(clamp(Number(r.seconds) || 0, 0, DAY_MAX));
      let m = remote.get(r.day);
      if (!m) { m = new Map(); remote.set(r.day, m); }
      m.set(r.section, Math.max(n, m.get(r.section) ?? 0));
    }
    const asked = scope.days ? new Set(scope.days) : null;
    const covered = (day: string) => (asked ? asked.has(day) : !scope.from || day >= scope.from);
    const dirty = new Set(s.dirtyDays); const held = new Set(s.heldDays);
    const days = { ...s.days }; const base = { ...s.base };
    let wiped = false; let changed = false;
    for (const day of new Set([...Object.keys(days), ...remote.keys()])) {
      if (!covered(day)) continue;
      const local = days[day]?.bySection ?? {};
      const rem = remote.get(day);
      const known = dirty.has(day) ? (base[day] ?? {}) : null;
      const next: SectionTimes = { ...local };
      const nextBase: SectionTimes = {};
      let touched = false;
      for (const sec of SECTIONS) {
        const L = local[sec] ?? 0; const r = rem?.get(sec) ?? 0;
        if (NEW_SECTIONS.has(sec) && held.has(day)) {
          // never reached the account: nothing there to compare with
          if (r > L) { next[sec] = r; touched = true; }
          continue;
        }
        if (known) {
          const k = known[sec] ?? 0;
          if (r < k) { wiped = true; next[sec] = Math.min(DAY_MAX, r + Math.max(0, L - k)); touched = true; }
          else if (r > L) { next[sec] = r; touched = true; }
          if (r > 0) nextBase[sec] = r;
        } else if (r !== L) {
          // a clean day: the account held at least L once, so less (or nothing) now means it was deleted there
          if (r < L) wiped = true;
          next[sec] = r; touched = true;
        }
      }
      if (known) { if (Object.keys(nextBase).length) base[day] = nextBase; else delete base[day]; }
      if (!touched) continue;
      changed = true;
      for (const sec of SECTIONS) if (!next[sec]) delete next[sec];
      const total = sumSections(next);
      if (total > 0) days[day] = { total, bySection: next };
      else { delete days[day]; dirty.delete(day); delete base[day]; held.delete(day); }
    }
    if (changed || Object.keys(base).length !== Object.keys(s.base).length) set({ days, base, dirtyDays: [...dirty], heldDays: [...held] });
    return { wiped };
  },
  markAllDirty: () => set((s) => ({ dirtyDays: Object.keys(s.days), base: {} })),
  markPushed: (sent, held) => set((s) => {
    const dirty: string[] = []; const base = { ...s.base };
    const heldSet = new Set(held);
    for (const day of s.dirtyDays) {
      const pushed = sent.get(day);
      if (!pushed) { dirty.push(day); continue; }
      const now = s.days[day]?.bySection ?? {};
      const same = SECTIONS.every((sec) => (now[sec] ?? 0) === (pushed[sec] ?? 0));
      if (same) { delete base[day]; continue; }
      // read on while the request was out: still to send, starting from what the account now holds
      dirty.push(day);
      const b: SectionTimes = {};
      for (const sec of SECTIONS) {
        const v = NEW_SECTIONS.has(sec) && heldSet.has(day) ? 0 : (pushed[sec] ?? 0);
        if (v > 0) b[sec] = v;
      }
      if (Object.keys(b).length) base[day] = b; else delete base[day];
    }
    return { dirtyDays: dirty, base, heldDays: [...heldSet] };
  }),
  setGoal: (minutes, fromRemote) => set({ goalMinutes: clamp(Math.round(Number.isFinite(minutes) ? minutes : DEFAULT_GOAL), 1, 240), goalDirty: !fromRemote }),
  restore: (inDays, inItems) => {
    const s = get();
    const days = { ...s.days }; const base = { ...s.base }; const dirty = new Set(s.dirtyDays);
    let n = 0; let added = 0;
    for (const [day, d] of Object.entries(cleanDays(inDays))) {
      const cur = days[day]?.bySection ?? {};
      const next: SectionTimes = { ...cur };
      let more = 0;
      for (const sec of SECTIONS) { const v = d.bySection[sec] ?? 0; if (v > (cur[sec] ?? 0)) { more += v - (cur[sec] ?? 0); next[sec] = v; } }
      if (!more) continue;
      // like a local change: a clean day remembers what the account held before it
      if (!dirty.has(day)) { if (Object.keys(cur).length) base[day] = { ...cur }; dirty.add(day); }
      days[day] = { total: sumSections(next), bySection: next };
      n++; added += more;
    }
    const items = { ...s.items };
    for (const [href, it] of Object.entries(cleanItems(inItems))) {
      const cur = items[href];
      if (!cur) items[href] = it;
      else if (it.seconds > cur.seconds || it.last > cur.last) items[href] = { ...cur, seconds: Math.max(cur.seconds, it.seconds), last: Math.max(cur.last, it.last), ...(cur.resume || !it.resume ? {} : { resume: it.resume }) };
    }
    set({ days, base, dirtyDays: [...dirty], items: cleanItems(items) });
    return { days: n, seconds: added };
  },
  reset: () => set({ days: {}, items: {}, goalMinutes: DEFAULT_GOAL, goalDirty: false, dirtyDays: [], base: {}, heldDays: [] }),
}), {
  name: "vani-time", version: 1, storage: jsonStorage, migrate: keepAnyVersion,
  merge: (persisted, current) => {
    const p = isObj(persisted) ? persisted : {};
    const days = cleanDays(p.days);
    const dirtyDays = strList(p.dirtyDays, (d) => DAY_RE.test(d), 20_000);
    const goal = finite(p.goalMinutes);
    return {
      ...current, days, items: cleanItems(p.items),
      goalMinutes: goal === null ? DEFAULT_GOAL : clamp(Math.round(goal), 1, 240), goalDirty: p.goalDirty === true,
      dirtyDays, base: cleanBase(p.base, dirtyDays), heldDays: strList(p.heldDays, (d) => DAY_RE.test(d), 20_000),
      syncedUser: typeof p.syncedUser === "string" ? p.syncedUser : null,
      owner: typeof p.owner === "string" ? p.owner : null,
      refusedAt: finite(p.refusedAt) ?? 0,
    };
  },
}));

/** Flat rows (day × section) for the given days — the shape stored in the account. */
export function timeRows(days: Record<string, DayTime>, keys: string[], only?: (s: Section) => boolean): TimeRow[] {
  const rows: TimeRow[] = [];
  for (const day of keys) {
    const d = days[day];
    if (!d) continue;
    for (const [section, seconds] of Object.entries(d.bySection)) {
      if (!seconds || seconds <= 0 || (only && !only(section as Section))) continue;
      rows.push({ day, section, seconds: Math.min(DAY_MAX, Math.round(seconds)) });
    }
  }
  return rows;
}

/* ------------------------------------------------------------------ saved items (bookmarks, notes) */
export interface SavedItem {
  kind: string; id: string; title: string; href: string; savedAt: number; note?: string;
  /**
   * The note the account held when this device last saw the bookmark there (null: no note); absent while the account
   * has not been seen to hold it. Lets a sync tell an edit made here from one made elsewhere (./sync, mergeNote).
   */
  seen?: string | null;
}
export const savedKey = (kind: string, id: string) => `${kind}:${id}`;
const keyOf = (i: { kind: string; id: string }) => savedKey(i.kind, i.id);
const cap = (a: string[], n = 1000) => (a.length > n ? a.slice(a.length - n) : a);
/** The bookmark as one the account has not been seen to hold. */
const unseen = (i: SavedItem): SavedItem => { const c = { ...i }; delete c.seen; return c; };
/** A note that says nothing is no note. */
export const noteOf = (s: string | null | undefined): string | null => (typeof s === "string" && s.trim() ? s : null);

function cleanSaved(v: unknown): SavedItem[] {
  if (!Array.isArray(v)) return [];
  const have = new Set<string>(); const out: SavedItem[] = [];
  for (const r of v) {
    if (!isObj(r)) continue;
    const kind = typeof r.kind === "string" ? r.kind.trim() : ""; const id = typeof r.id === "string" ? r.id : "";
    if (!kind || !id || kind.length > 60 || id.length > 300 || kind === ACCOUNT_KIND) continue;
    const k = savedKey(kind, id);
    if (have.has(k)) continue;
    have.add(k);
    const savedAt = finite(r.savedAt);
    const item: SavedItem = { kind, id, title: typeof r.title === "string" && r.title.trim() ? r.title : id, href: sameSite(r.href) ? r.href : "/", savedAt: savedAt !== null && savedAt > 0 ? savedAt : 0 };
    const note = noteOf(r.note as string | undefined);
    if (note) item.note = note;
    if (r.seen === null || typeof r.seen === "string") item.seen = noteOf(r.seen as string | null);
    out.push(item);
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

/** Ask the browser once to keep this site's storage when space runs low (after the first bookmark: it now matters). */
let persistAsked = false;
export function askToKeepStorage(): void {
  if (persistAsked) return;
  persistAsked = true;
  try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* not offered */ }
}

interface SavedState {
  items: SavedItem[];
  /** keys changed locally and not yet pushed to the account */
  dirty: string[];
  /** keys removed locally and not yet deleted from the account */
  removed: string[];
  /** returns true when the item is now saved */
  toggle: (t: { kind: string; id: string; title: string; href: string }) => boolean;
  setNote: (kind: string, id: string, note: string) => void;
  remove: (kind: string, id: string) => void;
  /** put back a bookmark that was just removed (undo): same title, note and date; sent again even if its removal was */
  restore: (item: SavedItem) => void;
  /** add bookmarks from an export file: missing ones are added, a note is never replaced by none */
  restoreMany: (list: unknown) => { added: number; notes: number };
  /**
   * every bookmark to be sent again. `asNew`: also forget what the account was seen to hold, so that a bookmark it
   * lacks is put back rather than taken for one deleted elsewhere (after a deletion that may have half failed)
   */
  markAllDirty: (asNew?: boolean) => void;
  markPushed: (pushed: string[], deleted: string[]) => void;
  /** after a sync the account is the truth; keep only local rows that are still unsent */
  replaceFromRemote: (remote: SavedItem[]) => void;
  reset: () => void;
}
export const useSaved = create<SavedState>()(persist((set, get) => ({
  items: [], dirty: [], removed: [],
  toggle: (t) => {
    const k = keyOf(t);
    const exists = get().items.some((i) => keyOf(i) === k);
    if (exists) { get().remove(t.kind, t.id); return false; }
    set((s) => ({
      items: [{ kind: t.kind, id: t.id, title: t.title, href: t.href, savedAt: Date.now() }, ...s.items],
      dirty: cap([...s.dirty.filter((x) => x !== k), k]), removed: s.removed.filter((x) => x !== k),
    }));
    askToKeepStorage();
    return true;
  },
  setNote: (kind, id, note) => set((s) => {
    const k = savedKey(kind, id);
    const text = note.trim() ? note : undefined;
    return { items: s.items.map((i) => (keyOf(i) === k ? { ...i, note: text } : i)), dirty: cap([...s.dirty.filter((x) => x !== k), k]) };
  }),
  remove: (kind, id) => set((s) => {
    const k = savedKey(kind, id);
    return { items: s.items.filter((i) => keyOf(i) !== k), dirty: s.dirty.filter((x) => x !== k), removed: cap([...s.removed.filter((x) => x !== k), k]) };
  }),
  restore: (item) => set((s) => {
    const k = keyOf(item);
    if (s.items.some((i) => keyOf(i) === k)) return s;
    // put back on purpose: sent as new, even if its removal has reached the account
    const items = [...s.items, unseen(item)].sort((a, b) => b.savedAt - a.savedAt);
    return { items, dirty: cap([...s.dirty.filter((x) => x !== k), k]), removed: s.removed.filter((x) => x !== k) };
  }),
  restoreMany: (list) => {
    let added = 0; let notes = 0;
    set((s) => {
      const byKey = new Map(s.items.map((i) => [keyOf(i), i]));
      const dirty = new Set(s.dirty); const removed = new Set(s.removed);
      for (const it of cleanSaved(list)) {
        const k = keyOf(it); const cur = byKey.get(k);
        if (!cur) {
          byKey.set(k, { kind: it.kind, id: it.id, title: it.title, href: it.href, savedAt: it.savedAt || Date.now(), ...(it.note ? { note: it.note } : {}) });
          dirty.add(k); removed.delete(k); added++; if (it.note) notes++;
        } else if (it.note && !cur.note) { byKey.set(k, { ...cur, note: it.note }); dirty.add(k); notes++; }
      }
      return { items: [...byKey.values()].sort((a, b) => b.savedAt - a.savedAt), dirty: cap([...dirty], 5000), removed: [...removed] };
    });
    if (added) askToKeepStorage();
    return { added, notes };
  },
  markAllDirty: (asNew) => set((s) => ({
    dirty: cap(s.items.map(keyOf), 5000),
    items: asNew ? s.items.map(unseen) : s.items,
  })),
  markPushed: (pushed, deleted) => set((s) => ({ dirty: s.dirty.filter((k) => !pushed.includes(k)), removed: s.removed.filter((k) => !deleted.includes(k)) })),
  replaceFromRemote: (remote) => set((s) => {
    const dirty = new Set(s.dirty); const removed = new Set(s.removed);
    const inAccount = new Map(remote.map((r) => [keyOf(r), r]));
    // unsent local edits stay as they are (and now know what the account holds); everything else is the account's
    const kept = s.items.filter((i) => dirty.has(keyOf(i))).map((i) => {
      const r = inAccount.get(keyOf(i));
      return r ? { ...i, seen: noteOf(r.note) } : i;
    });
    const items = [...kept, ...remote.filter((r) => !dirty.has(keyOf(r)) && !removed.has(keyOf(r))).map((r) => ({ ...r, seen: noteOf(r.note) }))];
    items.sort((a, b) => b.savedAt - a.savedAt);
    return { items };
  }),
  reset: () => set({ items: [], dirty: [], removed: [] }),
}), {
  name: "vani-saved", version: 1, storage: jsonStorage, migrate: keepAnyVersion,
  merge: (persisted, current) => {
    const p = isObj(persisted) ? persisted : {};
    return { ...current, items: cleanSaved(p.items), dirty: strList(p.dirty), removed: strList(p.removed) };
  },
}));

/**
 * Kinds of saved item. `color` is set only for the five collections (design rule R2: verses, talks, letters, books,
 * songs); everything else is neutral. `group` is the filter the kind falls under on /me, in the order of SAVED_GROUPS.
 * The kind strings of the knowledge layer are the ones saved by src/features/kg (ConceptPage and CATALOGS[...].kind).
 */
export type SavedGroup = "verses" | "chapters" | "talks" | "letters" | "books" | "songs" | "questions" | "knowledge" | "people" | "places" | "words" | "days" | "other";
export const SAVED_GROUPS: { id: SavedGroup; label: string }[] = [
  { id: "verses", label: "Verses" }, { id: "chapters", label: "Chapters" }, { id: "talks", label: "Talks" }, { id: "letters", label: "Letters" },
  { id: "books", label: "Books" }, { id: "songs", label: "Songs" }, { id: "questions", label: "Questions asked" }, { id: "knowledge", label: "Knowledge" },
  { id: "people", label: "People" }, { id: "places", label: "Places" }, { id: "words", label: "Words" }, { id: "days", label: "Days" }, { id: "other", label: "Other" },
];
export interface KindMeta { label: string; plural: string; color: string; group: SavedGroup; /** from the AI-extracted knowledge layer */ kg?: boolean }
export const KIND_META: Record<string, KindMeta> = {
  verse: { label: "Verse", plural: "Verses", color: "var(--c-verses)", group: "verses" },
  chapter: { label: "Chapter", plural: "Chapters", color: "var(--c-verses)", group: "chapters" },
  lecture: { label: "Talk", plural: "Talks", color: "var(--c-lectures)", group: "talks" },
  letter: { label: "Letter", plural: "Letters", color: "var(--c-letters)", group: "letters" },
  song: { label: "Song", plural: "Songs", color: "var(--c-songs)", group: "songs" },
  qa: { label: "Question asked", plural: "Questions asked", color: NEUTRAL, group: "questions" },
  word: { label: "Word", plural: "Words", color: NEUTRAL, group: "words" },
  place: { label: "Place", plural: "Places", color: NEUTRAL, group: "places" },
  person: { label: "Person", plural: "People", color: NEUTRAL, group: "people" },
  day: { label: "Day", plural: "Days", color: NEUTRAL, group: "days" },
  concept: { label: "Concept", plural: "Concepts", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-question": { label: "Question", plural: "Questions", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-analogy": { label: "Analogy", plural: "Analogies", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-view": { label: "View answered", plural: "Views answered", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-process": { label: "Process", plural: "Processes", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-instruction": { label: "Instruction", plural: "Instructions", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-story": { label: "Story", plural: "Stories", color: NEUTRAL, group: "knowledge", kg: true },
};
/** A chapter of a prose book is saved with the same kind as a chapter of scripture; the address tells them apart. */
const BOOK_CHAPTER: KindMeta = { label: "Book chapter", plural: "Book chapters", color: "var(--c-books)", group: "books" };
/** A kind this table does not know yet still reads as words, never as a code: "kg-new_thing" → "New thing". */
const plainKind = (kind: string) => {
  const s = kind.replace(/^kg-/, "").replace(/[-_]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "Saved";
};
export const kindMeta = (kind: string, href?: string): KindMeta => {
  if (kind === "chapter" && href?.startsWith("/books/")) return BOOK_CHAPTER;
  if (Object.prototype.hasOwnProperty.call(KIND_META, kind)) return KIND_META[kind];
  const label = plainKind(kind);
  const kg = kind.startsWith("kg-");
  return { label, plural: label, color: NEUTRAL, group: kg ? "knowledge" : "other", kg };
};

/* ------------------------------------------------------------------ reading progress */
/**
 * Compact per-book sets of what has been opened. Keys:
 *   v:BG  verse ids of a scripture (book prefix stripped: "02_13")      c:BG  division keys opened as a chapter page
 *   p:POY chapter stems of a prose book        lectures / letters / songs        ids of talks, letters and songs read
 */
interface ProgressState {
  books: Record<string, string[]>;
  dirty: string[];
  /** for each book in `dirty`: how many of its first entries the account is known to hold (the rest is still to send) */
  base: Record<string, number>;
  add: (book: string, entry: string) => void;
  /**
   * Take in what the account holds (every book). The union is kept — progress only grows — except where the account
   * lacks entries it was known to hold: those were deleted there and leave this device too. Returns whether that
   * happened.
   */
  mergeRemote: (rows: { book: string; items: unknown }[]) => { wiped: boolean };
  markAllDirty: () => void;
  /** these books went out with this many entries each */
  markPushed: (sent: Map<string, number>) => void;
  /** add entries from an export file; returns how many were new */
  restore: (books: unknown) => number;
  reset: () => void;
}
function cleanBooks(v: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!isObj(v)) return out;
  for (const [book, list] of Object.entries(v)) {
    if (!book || book.length > 40) continue;
    const l = strList(list, (s) => s.length > 0 && s.length < 200, 100_000);
    if (l.length) out[book] = l;
  }
  return out;
}
export const useProgress = create<ProgressState>()(persist((set, get) => ({
  books: {}, dirty: [], base: {},
  add: (book, entry) => {
    const cur = get().books[book];
    if (cur?.includes(entry)) return;
    set((s) => {
      const list = s.books[book] ?? [];
      const clean = !s.dirty.includes(book);
      return {
        books: { ...s.books, [book]: [...list, entry] },
        dirty: clean ? [...s.dirty, book] : s.dirty,
        // a clean book is in the account as it stands: only what follows is new
        base: clean ? { ...s.base, [book]: list.length } : s.base,
      };
    });
  },
  mergeRemote: (rows) => {
    const s = get();
    const remote = new Map<string, string[]>();
    for (const r of rows) {
      if (!r || typeof r.book !== "string" || !Array.isArray(r.items)) continue;
      remote.set(r.book, (r.items as unknown[]).filter((x): x is string => typeof x === "string"));
    }
    const books = { ...s.books }; const dirty = new Set(s.dirty); const base = { ...s.base };
    let wiped = false; let changed = false;
    for (const book of new Set([...Object.keys(books), ...remote.keys()])) {
      const local = books[book] ?? []; const R = remote.get(book) ?? []; const inAccount = new Set(R);
      const isDirty = dirty.has(book);
      const n = isDirty ? Math.min(base[book] ?? 0, local.length) : local.length;
      const synced = local.slice(0, n); const unsent = local.slice(n);
      const lost = synced.some((x) => !inAccount.has(x));
      if (lost) wiped = true;
      const keep = lost ? synced.filter((x) => inAccount.has(x)) : synced;
      const have = new Set([...keep, ...unsent]);
      const extra = R.filter((x) => !have.has(x));
      if (!lost && !extra.length) continue;
      changed = true;
      const next = [...keep, ...extra, ...unsent];
      if (!next.length) { delete books[book]; dirty.delete(book); delete base[book]; continue; }
      books[book] = next;
      if (isDirty) base[book] = keep.length + extra.length;
    }
    if (changed) set({ books, dirty: [...dirty], base });
    return { wiped };
  },
  markAllDirty: () => set((s) => ({ dirty: Object.keys(s.books), base: {} })),
  markPushed: (sent) => set((s) => {
    const dirty: string[] = []; const base = { ...s.base };
    for (const book of s.dirty) {
      const n = sent.get(book);
      if (n === undefined) { dirty.push(book); continue; }
      if ((s.books[book]?.length ?? 0) === n) { delete base[book]; continue; }
      dirty.push(book); base[book] = n;    // opened more while the request was out: the first n are in the account
    }
    return { dirty, base };
  }),
  restore: (inBooks) => {
    let added = 0;
    set((s) => {
      const books = { ...s.books }; const dirty = new Set(s.dirty); const base = { ...s.base };
      for (const [book, list] of Object.entries(cleanBooks(inBooks))) {
        const cur = books[book] ?? []; const have = new Set(cur);
        const extra = list.filter((x) => !have.has(x));
        if (!extra.length) continue;
        if (!dirty.has(book)) { base[book] = cur.length; dirty.add(book); }
        books[book] = [...cur, ...extra]; added += extra.length;
      }
      return { books, dirty: [...dirty], base };
    });
    return added;
  },
  reset: () => set({ books: {}, dirty: [], base: {} }),
}), {
  name: "vani-progress", version: 1, storage: jsonStorage, migrate: keepAnyVersion,
  merge: (persisted, current) => {
    const p = isObj(persisted) ? persisted : {};
    const books = cleanBooks(p.books);
    const dirty = strList(p.dirty).filter((b) => b in books);
    const base: Record<string, number> = {};
    if (isObj(p.base)) for (const b of dirty) { const n = finite(p.base[b]); if (n !== null && n > 0) base[b] = Math.min(Math.floor(n), books[b].length); }
    return { ...current, books, dirty, base };
  },
}));

/* ------------------------------------------------------------------ reading traces kept by other features */
/**
 * Kept in this browser only, by other parts of the site (never synced). They say what a reader was reading, so
 * "Delete my data" removes these keys too, "Export my data" includes them and a change of account on this device
 * removes them (see ./mydata and ./sync).
 */
export const DEVICE_TRACES: { key: string; what: string }[] = [
  { key: "vani-last", what: "the last text you opened" },
  { key: "vani-reader-pos", what: "the verse you reached in each chapter" },
  { key: "vani-talk-pos", what: "the passage you reached in each talk" },
  { key: "vani-journeys", what: "the stops you visited on guided journeys" },
  { key: "vani-palette-recent", what: "the pages you last opened from quick search" },
  { key: "vani-continue", what: "where you stopped on your other devices, as last read from your account" },   // plans (U9)
  { key: "vani-plans", what: "your reading plans (they are also kept in your account)" },   // plans (U9)
];

/* ------------------------------------------------------------------ a last resort for the error screen */
/** the reading record itself: every field is checked when it is read back (see the head of this file), so it can stay */
const RECORD_KEYS = /^vani-(time|saved|progress|highlights)$/;
/** the note that lets this device in (features/me/access.ts): never removed here */
const ACCESS_KEYS = /^vani-(access|return)$/;
/**
 * Remove what this site stored in this browser (review finding A7b-08), for the error screen to offer after the
 * reader confirms, followed by a reload. `keepRecord` (the default) keeps reading time, bookmarks, notes, progress and
 * highlights and removes everything else: settings, places reached, recent pages, the state of other features. Without
 * it the record goes too — what had reached the account comes back at the next sync, the rest is lost.
 * The sign-in and the access note stay. Returns how many keys were removed.
 */
export function resetSiteStorage({ keepRecord = true }: { keepRecord?: boolean } = {}): number {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("vani-") && !ACCESS_KEYS.test(k) && !(keepRecord && RECORD_KEYS.test(k))) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
    return keys.length;
  } catch { return 0; }
}

/* ------------------------------------------------------------------ formatting */
/**
 * One rule for every figure of reading time: time that has been read is counted in WHOLE minutes completed (5 min 41 s
 * reads "5 min"), time still to go is rounded up — so "5 min read" and "10 min to go" always add up to the goal.
 */
/** compact, for the header: 0m · 12m · 1h 05m */
export function fmtDur(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}
/** hours and whole minutes read: { h: 1, m: 5 } */
export const splitDur = (seconds: number) => { const m = Math.floor(Math.max(0, seconds) / 60); return { h: Math.floor(m / 60), m: m % 60 }; };
/** "42 sec" · "12 min" · "1 h 5 min" — time read, in words */
export function fmtLong(seconds: number): string {
  if (seconds < 60) return `${Math.floor(Math.max(0, seconds))} sec`;
  const { h, m } = splitDur(seconds);
  return h ? `${h} h ${m} min` : `${m} min`;
}
/** "10 min" · "1 h 5 min" — time still to go, rounded up to the minute */
export function fmtLeft(seconds: number): string {
  const m = Math.ceil(Math.max(0, seconds) / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
