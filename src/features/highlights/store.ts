/**
 * Highlights & private notes. Local-first: everything lives in localStorage (key `vani-highlights`) and works
 * without an account; sync.ts mirrors it to the reader's account when a Supabase session exists.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type HlColor = 1 | 2 | 3 | 4;
export const HL_COLORS: { c: HlColor; name: string }[] = [
  { c: 1, name: "Saffron" }, { c: 2, name: "Teal" }, { c: 3, name: "Indigo" }, { c: 4, name: "Rose" },
];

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
  createdAt: number;
  /** last local edit (ms) — the last-write-wins key when syncing */
  updatedAt: number;
}
export type NewHighlight = Pick<Highlight, "path" | "anchor" | "quote" | "prefix" | "suffix" | "title"> & { color?: HlColor; note?: string };

type Flags = Record<string, 1>;
interface HlState {
  items: Highlight[];
  lastColor: HlColor;
  /* ---- sync bookkeeping (see sync.ts) ---- */
  /** ids edited locally since the last push */
  dirty: Flags;
  /** tombstones: id → time of deletion, kept until the account row is deleted */
  removed: Record<string, number>;
  /** ids known to exist in the account (a synced id missing from the account was deleted on another device) */
  synced: Flags;
  syncedUser: string | null;

  add: (h: NewHighlight) => Highlight;
  update: (id: string, patch: Partial<Pick<Highlight, "color" | "note">>) => void;
  remove: (id: string) => void;
  /** put back highlights that were just deleted (undo) */
  restore: (list: Highlight[]) => void;
  /** merge an exported file: newer `updatedAt` wins per id */
  importMany: (list: Highlight[]) => { added: number; updated: number; unchanged: number };
  clear: () => void;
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
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const time = (v: unknown, fallback: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Validate anything that claims to be a highlight (imported file, account row, old localStorage). */
export function sanitize(raw: unknown): Highlight | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const quote = str(r.quote, 20_000).trim();
  const path = str(r.path, 500);
  if (!quote || !path.startsWith("/")) return null;
  const now = Date.now();
  const createdAt = time(r.createdAt ?? r.created_at, now);
  const c = Number(r.color);
  return {
    id: typeof r.id === "string" && UUID_RE.test(r.id) ? r.id.toLowerCase() : uuid(),
    path, anchor: str(r.anchor, 200) || null, quote,
    prefix: str(r.prefix, 80), suffix: str(r.suffix, 80),
    color: (c === 2 || c === 3 || c === 4 ? c : 1) as HlColor,
    note: str(r.note, 8000), title: str(r.title, 300),
    createdAt, updatedAt: time(r.updatedAt ?? r.updated_at, createdAt),
  };
}

const without = <T,>(o: Record<string, T>, id: string) => { if (!(id in o)) return o; const n = { ...o }; delete n[id]; return n; };

export const useHighlights = create<HlState>()(persist((set, get) => ({
  items: [], lastColor: 1, dirty: {}, removed: {}, synced: {}, syncedUser: null,

  add: (h) => {
    const now = Date.now();
    const color = h.color ?? get().lastColor;
    // the same passage highlighted again: recolour it instead of stacking a duplicate
    const dup = get().items.find((x) => x.path === h.path && x.quote === h.quote && x.prefix === h.prefix && x.suffix === h.suffix);
    if (dup) {
      const next: Highlight = { ...dup, color, note: h.note ?? dup.note, updatedAt: now };
      set((s) => ({ items: s.items.map((x) => (x.id === dup.id ? next : x)), lastColor: color, dirty: { ...s.dirty, [dup.id]: 1 } }));
      return next;
    }
    const item: Highlight = { id: uuid(), path: h.path, anchor: h.anchor, quote: h.quote, prefix: h.prefix, suffix: h.suffix, color, note: h.note ?? "", title: h.title, createdAt: now, updatedAt: now };
    set((s) => ({ items: [...s.items, item], lastColor: color, dirty: { ...s.dirty, [item.id]: 1 } }));
    return item;
  },
  update: (id, patch) => set((s) => {
    const cur = s.items.find((x) => x.id === id);
    if (!cur) return s;
    const next: Highlight = { ...cur, ...patch, updatedAt: Date.now() };
    if (next.color === cur.color && next.note === cur.note) return s;
    return { items: s.items.map((x) => (x.id === id ? next : x)), dirty: { ...s.dirty, [id]: 1 }, lastColor: patch.color ?? s.lastColor };
  }),
  remove: (id) => set((s) => {
    if (!s.items.some((x) => x.id === id)) return s;
    return { items: s.items.filter((x) => x.id !== id), dirty: without(s.dirty, id), removed: { ...s.removed, [id]: Date.now() } };
  }),
  restore: (list) => set((s) => {
    const have = new Set(s.items.map((x) => x.id));
    const back = list.filter((h) => !have.has(h.id)).map((h) => ({ ...h, updatedAt: Date.now() }));
    if (!back.length) return s;
    const removed = { ...s.removed }; const dirty = { ...s.dirty };
    for (const h of back) { delete removed[h.id]; dirty[h.id] = 1; }
    return { items: [...s.items, ...back], removed, dirty };
  }),
  importMany: (list) => {
    let added = 0, updated = 0, unchanged = 0;
    set((s) => {
      const byId = new Map(s.items.map((x) => [x.id, x]));
      const sameSpot = new Map(s.items.map((x) => [`${x.path}\n${x.quote}\n${x.prefix}`, x]));
      const dirty = { ...s.dirty }; const removed = { ...s.removed };
      for (const h of list) {
        const cur = byId.get(h.id) ?? sameSpot.get(`${h.path}\n${h.quote}\n${h.prefix}`);
        if (!cur) { byId.set(h.id, h); dirty[h.id] = 1; delete removed[h.id]; added++; }
        else if (h.updatedAt > cur.updatedAt && (h.note !== cur.note || h.color !== cur.color)) { byId.set(cur.id, { ...cur, note: h.note, color: h.color, updatedAt: h.updatedAt }); dirty[cur.id] = 1; updated++; }
        else unchanged++;
      }
      return { items: [...byId.values()].sort((a, b) => a.createdAt - b.createdAt), dirty, removed };
    });
    return { added, updated, unchanged };
  },
  clear: () => set((s) => {
    const removed = { ...s.removed }; const now = Date.now();
    for (const h of s.items) removed[h.id] = now;
    return { items: [], dirty: {}, removed };
  }),
}), {
  name: "vani-highlights",
  version: 1,
  // never trust what is in localStorage: drop anything malformed instead of crashing every page
  merge: (persisted, current) => {
    const p = (persisted ?? {}) as Partial<HlState>;
    const items = Array.isArray(p.items) ? p.items.map(sanitize).filter((h): h is Highlight => h !== null) : [];
    const obj = <T,>(v: unknown): Record<string, T> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, T>) : {});
    const lc = Number(p.lastColor);
    return { ...current, items, lastColor: (lc === 2 || lc === 3 || lc === 4 ? lc : 1) as HlColor, dirty: obj<1>(p.dirty), removed: obj<number>(p.removed), synced: obj<1>(p.synced), syncedUser: typeof p.syncedUser === "string" ? p.syncedUser : null };
  },
}));

// A second tab changed the highlights: adopt them, so this tab's next write does not undo the other's.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === "vani-highlights" && e.newValue) void useHighlights.persist.rehydrate(); });
}

/** Pathname as stored on a highlight (no trailing slash, no query / hash). */
export const normPath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p) || "/";
/** Link back to the exact place of a highlight. */
export const hlHref = (h: Pick<Highlight, "path" | "anchor">) => `${h.path}${h.anchor ? `#${h.anchor}` : ""}`;
