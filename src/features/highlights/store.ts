/**
 * Highlights & private notes. Local-first: everything lives in localStorage (key `vani-highlights`) and works
 * without an account; sync.ts mirrors it to the reader's account when a Supabase session exists.
 *
 * What the words are (`kind`). "text" is a passage of the source text; "kg" is AI-extracted study notes (the knowledge
 * layer). Study notes are never listed, copied, exported or shared as a quotation, and wherever they go they carry
 * "AI-extracted, pending review" (CLAUDE.md rule 7).
 *
 * Whose they are (`syncedUser`). The highlights on a device belong to one account at a time (null = made without an
 * account) and are shown only while that account is the one signed in. When another account signs in here, the earlier
 * reader's highlights are neither shown to it nor sent to its account: whatever of them had not yet reached their own
 * account is put aside under that account (`parked`) and comes back only when the same account signs in here again; the
 * rest is already safe in the account and leaves the device. While the device does not yet know who is signed in, an
 * account's highlights stay put aside — hidden, but nothing is lost.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getSession, onUserChange, supabaseConfigured } from "@/features/me/supabase";

export type HlColor = 1 | 2 | 3 | 4;
/** The reader's four inks. Their hues are not the collection colours (paint.ts), so a mark never reads as "a talk". */
export const HL_COLORS: { c: HlColor; name: string }[] = [
  { c: 1, name: "Yellow" }, { c: 2, name: "Green" }, { c: 3, name: "Blue" }, { c: 4, name: "Magenta" },
];
/** "text": a passage of the source text. "kg": AI-extracted study notes (the knowledge layer) — never a quotation. */
export type HlKind = "text" | "kg";

export interface Highlight {
  /** uuid — also the primary key of the account row */
  id: string;
  /** pathname of the page the passage is on */
  path: string;
  /** nearest element id around the start of the passage (e.g. "p3", "S04"), or null */
  anchor: string | null;
  quote: string;
  /** ≈32 characters of the text just before / after the quote, to re-find it when the page changes */
  prefix: string;
  suffix: string;
  color: HlColor;
  note: string;
  /** the page's <h1> at the time of highlighting */
  title: string;
  /** a passage of the source text, or AI-extracted study notes */
  kind: HlKind;
  /** where on the page, in a reader's words ("purport", "segment 4", "stanza 3, reference translation"), or null */
  section: string | null;
  /** the full source line for a citation ("Life Comes from Life, The Second Morning Walk: April 19, 1973"), or null */
  cite: string | null;
  createdAt: number;
  /** last local edit (ms) — the last-write-wins key when syncing */
  updatedAt: number;
}
export type NewHighlight = Pick<Highlight, "path" | "anchor" | "quote" | "prefix" | "suffix" | "title">
  & { color?: HlColor; note?: string; kind?: HlKind; section?: string | null; cite?: string | null };

type Flags = Record<string, 1>;
/** One account's highlights with their sync bookkeeping (see sync.ts). */
export interface HlSet {
  items: Highlight[];
  /** ids edited locally since the last push */
  dirty: Flags;
  /** tombstones: id → time of deletion, kept until the account row is deleted */
  removed: Record<string, number>;
  /** ids known to exist in the account (a synced id missing from the account was deleted on another device) */
  synced: Flags;
}
interface HlState extends HlSet {
  lastColor: HlColor;
  /** the account the highlights above belong to; null = made on this device without an account */
  syncedUser: string | null;
  /** other accounts' highlights that had not reached their account when that reader left: never shown, restored only for that account */
  parked: Record<string, HlSet>;
  /** "Open in context" did not find the words on their page (id → when) — kept on this device only */
  missing: Record<string, number>;
  /** the signed-in account as this device knows it: a user id, null = nobody, undefined = not known yet (never stored) */
  account: string | null | undefined;

  add: (h: NewHighlight) => Highlight;
  update: (id: string, patch: Partial<Pick<Highlight, "color" | "note" | "kind" | "section" | "cite">>) => void;
  remove: (id: string) => void;
  /** put back highlights that were just deleted (undo) */
  restore: (list: Highlight[]) => void;
  /** merge an exported file: newer `updatedAt` wins per id */
  importMany: (list: Highlight[]) => { added: number; updated: number; unchanged: number };
  clear: () => void;
  setMissing: (id: string, missing: boolean) => void;
  /** who is signed in now (sign-in, sign-out, another account): only that account's highlights are shown */
  switchAccount: (uid: string | null) => void;
  /** the same highlight under a new id (an account row that belongs to another account refused the old one — sync.ts) */
  rekey: (from: string, to: string) => void;
}

export const uuid = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** element ids a highlight may point at (the same shape dom.ts takes them in) */
const ANCHOR_RE = /^[A-Za-z][\w.-]{0,119}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const line = (v: unknown, max: number) => str(v, max * 2).replace(/\s+/g, " ").trim().slice(0, max);
const time = (v: unknown, fallback: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Pathname as stored on a highlight (no trailing slash, no query / hash). */
export const normPath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p) || "/";
/** Link back to the exact place of a highlight. */
export const hlHref = (h: Pick<Highlight, "path" | "anchor">) => `${h.path}${h.anchor ? `#${h.anchor}` : ""}`;
/** Pages whose text is the knowledge layer itself: whatever is highlighted there is AI-extracted. */
export const KG_PAGE = /^\/(knowledge|stage4)(\/|$)/;
/** AI-extracted study notes, not a passage of the source: show with <KgNotice/>, never as a quotation (rule 7). */
export const isAiHighlight = (h: Pick<Highlight, "kind">): boolean => h.kind === "kg";

/**
 * An address of a page of this site, or null. One leading slash followed by neither a slash nor a backslash (so
 * "//host/x" and "/\host" — which a browser reads as another site — never pass), no backslash, space, control
 * character, query or fragment anywhere, and the same origin once resolved.
 */
export function sitePath(raw: unknown): string | null {
  const p = str(raw, 500);
  // eslint-disable-next-line no-control-regex
  if (!/^\/(?![/\\])[^\\\s?#\u0000-\u001f\u007f]*$/.test(p)) return null;
  try {
    const origin = typeof window !== "undefined" && window.location.origin !== "null" ? window.location.origin : "http://localhost";
    if (new URL(p, origin).origin !== origin) return null;
  } catch { return null; }
  return normPath(p);
}

/*
 * The account row has no columns for kind, section and cite (supabase/migrations/0002_highlights.sql). They travel in
 * its `anchor` column after the element id: "p3|s=purport", "|k=kg", "S04|s=segment+4&c=…" (URLSearchParams after the
 * first "|"; element ids never contain one). An older row is just the id. No database change is needed.
 */
export function packAnchor(h: Pick<Highlight, "anchor" | "kind" | "section" | "cite">): string | null {
  const q = new URLSearchParams();
  if (h.kind === "kg") q.set("k", "kg");
  if (h.section) q.set("s", h.section);
  if (h.cite) q.set("c", h.cite);
  const extra = q.toString();
  return extra ? `${h.anchor ?? ""}|${extra}` : h.anchor;
}
function unpackAnchor(raw: string): { anchor: string; kind: HlKind | null; section: string; cite: string } {
  const i = raw.indexOf("|");
  if (i < 0) return { anchor: raw, kind: null, section: "", cite: "" };
  let q: URLSearchParams;
  try { q = new URLSearchParams(raw.slice(i + 1)); } catch { q = new URLSearchParams(); }
  return { anchor: raw.slice(0, i), kind: q.get("k") === "kg" ? "kg" : null, section: q.get("s") ?? "", cite: q.get("c") ?? "" };
}

/** Validate anything that claims to be a highlight (imported file, account row, old localStorage). */
export function sanitize(raw: unknown): Highlight | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const quote = str(r.quote, 20_000).trim();
  const path = sitePath(r.path);
  if (!quote || !path) return null;
  const now = Date.now();
  const createdAt = time(r.createdAt ?? r.created_at, now);
  const c = Number(r.color);
  const packed = unpackAnchor(str(r.anchor, 1200));
  const anchor = ANCHOR_RE.test(packed.anchor) ? packed.anchor : null;
  return {
    id: typeof r.id === "string" && UUID_RE.test(r.id) ? r.id.toLowerCase() : uuid(),
    path, anchor, quote,
    prefix: str(r.prefix, 80), suffix: str(r.suffix, 80),
    color: (c === 2 || c === 3 || c === 4 ? c : 1) as HlColor,
    note: str(r.note, 8000), title: line(r.title, 300),
    kind: r.kind === "kg" || packed.kind === "kg" || KG_PAGE.test(path) ? "kg" : "text",
    section: line(r.section, 120) || line(packed.section, 120) || null,
    cite: line(r.cite, 300) || line(packed.cite, 300) || null,
    createdAt, updatedAt: time(r.updatedAt ?? r.updated_at, createdAt),
  };
}

const without = <T,>(o: Record<string, T>, id: string) => { if (!(id in o)) return o; const n = { ...o }; delete n[id]; return n; };
const allFlags = (list: Highlight[]): Flags => Object.fromEntries(list.map((h) => [h.id, 1 as const]));
const byCreated = (a: Highlight, b: Highlight) => a.createdAt - b.createdAt;

/* ───────────────────────────── whose highlights (see the head of this file) ───────────────────────────── */
const EMPTY: HlSet = { items: [], dirty: {}, removed: {}, synced: {} };
const nonEmpty = (w: HlSet) => w.items.length > 0 || Object.keys(w.removed).length > 0;
/** Only what has not reached the account yet: highlights edited here since the last push, and deletions still to send. */
function unsent(w: HlSet): HlSet {
  const items = w.items.filter((h) => w.dirty[h.id]);
  return { items, dirty: allFlags(items), removed: { ...w.removed }, synced: {} };
}
/** Two sets of one account: the newer edit of a highlight wins. */
function joinSets(a: HlSet, b: HlSet): HlSet {
  const byId = new Map(a.items.map((h) => [h.id, h]));
  for (const h of b.items) { const cur = byId.get(h.id); if (!cur || h.updatedAt >= cur.updatedAt) byId.set(h.id, h); }
  return { items: [...byId.values()].sort(byCreated), dirty: { ...a.dirty, ...b.dirty }, removed: { ...a.removed, ...b.removed }, synced: { ...a.synced, ...b.synced } };
}
/** Every put-aside set but `keep`'s: only what has not reached its account stays on the device. */
function reduceParked(parked: Record<string, HlSet>, keep: string | null): Record<string, HlSet> {
  let out = parked;
  for (const [uid, set] of Object.entries(parked)) {
    if (uid === keep) continue;
    if (!Object.keys(set.synced).length && set.items.every((h) => set.dirty[h.id])) continue;    // nothing to let go
    const rest = unsent(set);
    if (out === parked) out = { ...parked };
    if (nonEmpty(rest)) out[uid] = rest; else delete out[uid];
  }
  return out;
}
/** The state once `acct` is the reader: a user id, null (nobody signed in) — or undefined: not known yet. */
function bindTo(s: HlState, acct: string | null | undefined): Partial<HlState> {
  const owner = s.syncedUser;
  let parked = s.parked;
  let work: HlSet = { items: s.items, dirty: s.dirty, removed: s.removed, synced: s.synced };
  if (owner !== null && owner !== acct) {
    // another account's highlights: aside, for that account alone. While the reader is not known it may be that same
    // account, so nothing is let go; once someone else is known, what already reached the account leaves the device.
    const keep = acct === undefined ? work : unsent(work);
    const joined = parked[owner] ? joinSets(parked[owner], keep) : keep;
    parked = without(parked, owner);
    if (nonEmpty(joined)) parked = { ...parked, [owner]: joined };
    work = EMPTY;
  }
  if (acct === undefined) return { account: acct, ...work, syncedUser: null, parked };
  parked = reduceParked(parked, acct);
  if (acct === null) return { account: acct, ...work, syncedUser: null, parked };
  const mine = parked[acct];
  if (owner === acct && !mine) return { account: acct, parked };
  // the reader's own highlights come back; anything made here without an account joins them (sent at the next sync)
  const here: HlSet = owner === acct ? work : { items: work.items, dirty: allFlags(work.items), removed: {}, synced: {} };
  const next = mine ? joinSets(mine, here) : here;
  return { account: acct, ...next, syncedUser: acct, parked: without(parked, acct) };
}
/** The state with its highlights bound to the reader who is known to be signed in now (before anything is added). */
const owned = (s: HlState): HlState => (s.account && s.syncedUser !== s.account ? { ...s, ...bindTo(s, s.account) } : s);
/** Who is signed in as far as this device knows at this moment (see `account`). */
function knownAccount(): string | null | undefined {
  if (!supabaseConfigured) return null;               // a build without accounts
  const session = getSession();
  return session ? session.user.id : undefined;       // signed out and "not known yet" look alike here: nothing of an account is shown
}

export const useHighlights = create<HlState>()(persist((set, get) => ({
  items: [], lastColor: 1, dirty: {}, removed: {}, synced: {}, syncedUser: null, parked: {}, missing: {}, account: knownAccount(),

  add: (h) => {
    const s = owned(get());
    const now = Date.now();
    const color = h.color ?? s.lastColor;
    // the same passage highlighted again: recolour it instead of stacking a duplicate
    const dup = s.items.find((x) => x.path === h.path && x.quote === h.quote && x.prefix === h.prefix && x.suffix === h.suffix);
    if (dup) {
      const next: Highlight = { ...dup, color, note: h.note ?? dup.note, updatedAt: now };
      set({ ...s, items: s.items.map((x) => (x.id === dup.id ? next : x)), lastColor: color, dirty: { ...s.dirty, [dup.id]: 1 } });
      return next;
    }
    const item: Highlight = {
      id: uuid(), path: h.path, anchor: h.anchor, quote: h.quote, prefix: h.prefix, suffix: h.suffix, color, note: h.note ?? "", title: h.title,
      kind: h.kind ?? "text", section: h.section ?? null, cite: h.cite ?? null, createdAt: now, updatedAt: now,
    };
    set({ ...s, items: [...s.items, item], lastColor: color, dirty: { ...s.dirty, [item.id]: 1 } });
    return item;
  },
  update: (id, patch) => set((s) => {
    const cur = s.items.find((x) => x.id === id);
    if (!cur) return s;
    const next: Highlight = { ...cur, ...patch, updatedAt: Date.now() };
    if (next.color === cur.color && next.note === cur.note && next.kind === cur.kind && next.section === cur.section && next.cite === cur.cite) return s;
    return { items: s.items.map((x) => (x.id === id ? next : x)), dirty: { ...s.dirty, [id]: 1 }, lastColor: patch.color ?? s.lastColor };
  }),
  remove: (id) => set((s) => {
    if (!s.items.some((x) => x.id === id)) return s;
    return { items: s.items.filter((x) => x.id !== id), dirty: without(s.dirty, id), removed: { ...s.removed, [id]: Date.now() }, missing: without(s.missing, id) };
  }),
  restore: (list) => set((s0) => {
    const s = owned(s0);
    const have = new Set(s.items.map((x) => x.id));
    const back = list.filter((h) => !have.has(h.id)).map((h) => ({ ...h, updatedAt: Date.now() }));
    if (!back.length) return s;
    const removed = { ...s.removed }; const dirty = { ...s.dirty };
    for (const h of back) { delete removed[h.id]; dirty[h.id] = 1; }
    return { ...s, items: [...s.items, ...back], removed, dirty };
  }),
  importMany: (list) => {
    let added = 0, updated = 0, unchanged = 0;
    set((s0) => {
      const s = owned(s0);
      const byId = new Map(s.items.map((x) => [x.id, x]));
      const sameSpot = new Map(s.items.map((x) => [`${x.path}\n${x.quote}\n${x.prefix}`, x]));
      const dirty = { ...s.dirty }; const removed = { ...s.removed }; const missing = { ...s.missing };
      for (const h of list) {
        const cur = byId.get(h.id) ?? sameSpot.get(`${h.path}\n${h.quote}\n${h.prefix}`);
        // new from a file: "imported — not yet found in the text" until its page has shown it once (SelectionToolbar)
        if (!cur) { byId.set(h.id, h); dirty[h.id] = 1; delete removed[h.id]; missing[h.id] = 0; added++; }
        else if (h.updatedAt > cur.updatedAt && (h.note !== cur.note || h.color !== cur.color)) { byId.set(cur.id, { ...cur, note: h.note, color: h.color, updatedAt: h.updatedAt }); dirty[cur.id] = 1; updated++; }
        else unchanged++;
      }
      return { ...s, items: [...byId.values()].sort(byCreated), dirty, removed, missing };
    });
    return { added, updated, unchanged };
  },
  clear: () => set((s) => {
    const removed = { ...s.removed }; const now = Date.now();
    for (const h of s.items) removed[h.id] = now;
    return { items: [], dirty: {}, removed, missing: {} };
  }),
  setMissing: (id, missing) => set((s) => {
    if (missing === (id in s.missing)) return s;
    return { missing: missing ? { ...s.missing, [id]: Date.now() } : without(s.missing, id) };
  }),
  switchAccount: (uid) => set((s) => (s.account === uid && s.syncedUser === uid ? s : bindTo(s, uid))),
  rekey: (from, to) => set((s) => {
    const cur = s.items.find((x) => x.id === from);
    if (!cur || s.items.some((x) => x.id === to)) return s;
    const dirty = { ...without(s.dirty, from), [to]: 1 as const };
    const missing = from in s.missing ? { ...without(s.missing, from), [to]: s.missing[from] } : s.missing;
    return { items: s.items.map((x) => (x.id === from ? { ...x, id: to } : x)), dirty, synced: without(s.synced, from), missing };
  }),
}), {
  name: "vani-highlights",
  version: 1,
  // Version 1 added kind / section / cite and the put-aside sets. Whatever an earlier version stored is taken as it is:
  // `merge` below checks every field. (Without this, zustand would drop the reader's highlights on a version change.)
  migrate: (persisted) => persisted as HlState,
  // `account` is this tab's knowledge of who is signed in, never stored
  partialize: (s) => ({ items: s.items, lastColor: s.lastColor, dirty: s.dirty, removed: s.removed, synced: s.synced, syncedUser: s.syncedUser, parked: s.parked, missing: s.missing }),
  // never trust what is in localStorage: drop anything malformed instead of crashing every page
  merge: (persisted, current) => {
    const p = (persisted ?? {}) as Partial<HlState>;
    const obj = <T,>(v: unknown): Record<string, T> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, T>) : {});
    const list = (v: unknown) => (Array.isArray(v) ? v.map(sanitize).filter((h): h is Highlight => h !== null) : []);
    const parked: Record<string, HlSet> = {};
    for (const [uid, v] of Object.entries(obj<Partial<HlSet>>(p.parked))) {
      const one: HlSet = { items: list(v?.items), dirty: obj<1>(v?.dirty), removed: obj<number>(v?.removed), synced: obj<1>(v?.synced) };
      if (UUID_RE.test(uid) && nonEmpty(one)) parked[uid] = one;
    }
    const lc = Number(p.lastColor);
    const state: HlState = {
      ...current, items: list(p.items), lastColor: (lc === 2 || lc === 3 || lc === 4 ? lc : 1) as HlColor,
      dirty: obj<1>(p.dirty), removed: obj<number>(p.removed), synced: obj<1>(p.synced), parked, missing: obj<number>(p.missing),
      syncedUser: typeof p.syncedUser === "string" ? p.syncedUser : null,
    };
    // never show the highlights of an account that is not (known to be) the reader now
    return { ...state, ...bindTo(state, current.account) };
  },
}));

// A second tab changed the highlights: adopt them, so this tab's next write does not undo the other's.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === "vani-highlights" && e.newValue) void useHighlights.persist.rehydrate(); });
}
// Another reader signs in (or the reader signs out): from that moment only that account's highlights are on screen.
if (supabaseConfigured) onUserChange((uid) => useHighlights.getState().switchAccount(uid));
