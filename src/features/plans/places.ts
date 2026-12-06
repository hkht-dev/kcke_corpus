/**
 * "Continue where you stopped" (roadmap U9, part 2): the last place per book, per chapter of a scripture or a book,
 * per talk, letter and song — with when, and on which device.
 *
 * Nothing new is recorded on this device for it: the tracker already keeps, for each of the last 150 texts read, the
 * address of the place reached and when (features/me/store.ts `useTime.items`, `resume` and `last`). This device's
 * places are read from there. Each device sends its own list to the account (./account.ts, one row per device), and
 * reads the other devices' lists back; for every book, chapter and talk the newest place wins.
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { BOOK_SHORT, BOOK_TITLES, divisionKey, divisionLabel, verseLabel } from "@/lib/refs";
import { safeStorage, type ItemTime } from "@/features/me/store";
import { deviceName, useDevice } from "./device";

/** "book:BG" · "book:POY" · "ch:BG_2" · "ch:SB_1_02" · "ch:POY_CH05" · "talk:<id>" · "letter:<id>" · "song:<id>" */
export type Unit = string;
export type UnitKind = "book" | "ch" | "talk" | "letter" | "song";
export const unitKind = (u: Unit) => u.slice(0, u.indexOf(":")) as UnitKind;
export const unitId = (u: Unit) => u.slice(u.indexOf(":") + 1);

const VERSE_BOOKS = new Set(["BG", "SB", "CC", "ISO", "NOI"]);
export const isScripture = (code: string) => VERSE_BOOKS.has(code);
const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
const pathOf = (href: string) => href.split(/[?#]/)[0];
/** the place inside the text: "p12", "v-BG_2_13", "S07", "st3" (or "") */
const anchorOf = (href: string) => dec(href.includes("#") ? href.slice(href.indexOf("#") + 1) : "");

/** The book, chapter, talk, letter or song a page belongs to (the address of the page, as the tracker keys it). */
export function unitsOf(href: string): Unit[] {
  const p = pathOf(href).split("/").filter(Boolean).map(dec);
  if (p[0] === "verse" && p[1]) {
    const book = p[1].split("_")[0];
    return VERSE_BOOKS.has(book) ? [`book:${book}`, `ch:${divisionKey(p[1])}`] : [];
  }
  if (p[0] === "read" && p[1] && p[2] && VERSE_BOOKS.has(p[1])) return [`book:${p[1]}`, `ch:${p[2]}`];
  if (p[0] === "books" && p[1] && p[2]) return [`book:${p[1]}`, `ch:${p[2]}`];
  if (p[0] === "lectures" && p[1]) return [`talk:${p[1]}`];
  if (p[0] === "letters" && p[1]) return [`letter:${p[1]}`];
  if (p[0] === "songs" && p[1]) return [`song:${p[1]}`];
  return [];
}

/** One place: where a device stopped in one unit. `device` null = this device. */
export interface Place {
  unit: Unit;
  /** the address that returns to the place: the text, its journey or song book, and the place reached ("#p12") */
  href: string;
  /** the name of the text that was open there ("Bg. 2.13", the talk's title …) */
  title: string;
  at: number;
  device: { id: string; name: string; chosen: boolean } | null;
}

/** How many places of each kind a device keeps and sends (every book, the newest of the rest). */
const KEEP: Record<UnitKind, number> = { book: 40, ch: 24, talk: 24, letter: 10, song: 10 };

/** This device's places, from what the tracker keeps: per unit, the newest page read in it. */
export function localPlaces(items: Record<string, ItemTime>): Place[] {
  const best = new Map<Unit, Place>();
  for (const [page, it] of Object.entries(items)) {
    if (!it || !Number.isFinite(it.last)) continue;
    const href = typeof it.resume === "string" && it.resume.startsWith(page) ? it.resume : page;
    for (const unit of unitsOf(page)) {
      const had = best.get(unit);
      if (!had || it.last > had.at) best.set(unit, { unit, href, title: it.title || page, at: it.last, device: null });
    }
  }
  return keepNewest([...best.values()]);
}
function keepNewest(list: Place[]): Place[] {
  const by = new Map<UnitKind, Place[]>();
  for (const p of list) { const k = unitKind(p.unit); const a = by.get(k); if (a) a.push(p); else by.set(k, [p]); }
  const out: Place[] = [];
  for (const [k, a] of by) out.push(...a.sort((x, y) => y.at - x.at).slice(0, KEEP[k] ?? 10));
  return out.sort((x, y) => y.at - x.at);
}

/* ------------------------------------------------------------------ what the account told about the other devices */
export interface OtherDevice { name: string; chosen: boolean; at: number; places: Place[] }
interface AccountPlacesState {
  /** the other devices of this account, by id, as last read from the account */
  devices: Record<string, OtherDevice>;
  /** what this device last sent (to send only what changed), and whether the account held this device's row then */
  sentSig: string | null;
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const sameSite = (v: unknown): v is string => typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !/[\\\s]/.test(v) && v.length <= 600;
/** Places read back (from storage or the account): anything of the wrong shape is left out. */
export function cleanPlaces(v: unknown, device: Place["device"]): Place[] {
  if (!Array.isArray(v)) return [];
  const out: Place[] = [];
  for (const e of v.slice(0, 200)) {
    if (!Array.isArray(e)) continue;
    const [unit, href, title, at] = e as unknown[];
    if (typeof unit !== "string" || !/^(book|ch|talk|letter|song):[\p{L}\p{N}_.-]{1,120}$/u.test(unit) || !sameSite(href)) continue;
    if (typeof at !== "number" || !Number.isFinite(at) || at <= 0) continue;
    out.push({ unit, href, title: typeof title === "string" && title.trim() ? title.slice(0, 160) : unitId(unit), at, device });
  }
  return out;
}
export const useAccountPlaces = create<AccountPlacesState>()(persist((): AccountPlacesState => ({ devices: {}, sentSig: null }), {
  name: "vani-continue", version: 1, storage: createJSONStorage(() => safeStorage),
  migrate: (p) => p as AccountPlacesState,
  merge: (persisted, current) => {
    const p = isObj(persisted) ? persisted : {};
    const devices: Record<string, OtherDevice> = {};
    if (isObj(p.devices)) {
      for (const [id, d] of Object.entries(p.devices)) {
        if (!isObj(d) || typeof d.name !== "string" || !/^[a-z0-9]{6,24}$/.test(id)) continue;
        const dev = { id, name: d.name.slice(0, 60), chosen: d.chosen === true };
        devices[id] = { name: dev.name, chosen: dev.chosen, at: typeof d.at === "number" ? d.at : 0, places: cleanPlaces((d as { list?: unknown }).list, dev) };
      }
    }
    return { ...current, devices, sentSig: typeof p.sentSig === "string" ? p.sentSig : null };
  },
  // stored compactly: the places of each device as rows, the way the account holds them
  partialize: (s) => ({
    sentSig: s.sentSig,
    devices: Object.fromEntries(Object.entries(s.devices).map(([id, d]: [string, OtherDevice]) => [id, { name: d.name, chosen: d.chosen, at: d.at, list: d.places.map(toRow) }])),
  }) as unknown as AccountPlacesState,
}));
/** A place as the account stores it: [unit, href, title, at]. */
export const toRow = (p: Place): [string, string, string, number] => [p.unit, p.href, p.title.slice(0, 120), Math.round(p.at)];

/** Every place this reader has — this device's and the other devices' — the newest per unit, newest first. */
export function mergePlaces(local: Place[], others: Record<string, OtherDevice>): Place[] {
  const best = new Map<Unit, Place>();
  const take = (p: Place) => { const had = best.get(p.unit); if (!had || p.at > had.at) best.set(p.unit, p); };
  local.forEach(take);
  const me = useDevice.getState().id;
  for (const [id, d] of Object.entries(others)) if (id !== me) d.places.forEach(take);
  return [...best.values()].sort((a, b) => b.at - a.at);
}

/* ------------------------------------------------------------------ words */
const num = (s: string) => String(parseInt(s, 10));
/** Where in its text a place is: "Bg. 2.13", "Chapter 2", "paragraph 12", "segment 7", "stanza 3" (or ""). */
export function placeLabel(href: string): string {
  const p = pathOf(href).split("/").filter(Boolean).map(dec);
  const a = anchorOf(href);
  if (p[0] === "verse" && p[1]) return verseLabel(p[1]) + (/^p\d+$/.test(a) ? `, paragraph ${num(a.slice(1))} of the purport` : "");
  if (p[0] === "read" && p[2]) return a.startsWith("v-") ? verseLabel(a.slice(2)) : divisionLabel(p[2]);
  if (/^p\d+$/.test(a)) return `paragraph ${num(a.slice(1))}`;
  if (/^S\d+$/i.test(a)) return `segment ${num(a.slice(1))}`;
  if (/^st\d+$/.test(a)) return `stanza ${num(a.slice(2))}`;
  return "";
}
/** A verse label without its book: "2.13" of "Bg. 2.13" (for a line that already names the book). */
export const shortVerse = (label: string, book: string) => (BOOK_SHORT[book] && label.startsWith(`${BOOK_SHORT[book]} `) ? label.slice(BOOK_SHORT[book].length + 1) : label);

/** The work a unit belongs to, for a list: the book's title, or the text's own name. */
export function workTitle(unit: Unit, title: string, proseTitles?: Record<string, string>): string {
  const id = unitId(unit);
  switch (unitKind(unit)) {
    case "book": return BOOK_TITLES[id] ?? proseTitles?.[id] ?? title;
    case "ch": return isScripture(id.split("_")[0]) ? `${BOOK_TITLES[id.split("_")[0]] ?? id} · ${divisionLabel(id)}` : title;
    default: return title;
  }
}

/** "just now" · "5 minutes ago" · "2 hours ago" · "yesterday" · "3 days ago" · "on 2 November" */
export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, (now - at) / 1000);
  if (s < 90) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? "an hour ago" : `${h} hours ago`;
  const d0 = new Date(now); const d1 = new Date(at);
  const days = Math.round((new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime() - new Date(d1.getFullYear(), d1.getMonth(), d1.getDate()).getTime()) / 86_400_000);
  if (days <= 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return `on ${d1.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(d1.getFullYear() !== d0.getFullYear() ? { year: "numeric" } : {}) })}`;
}

/** The name and the kind of the device a place was left on, as this device knows it now. */
export const thisDevice = () => ({ id: useDevice.getState().id, name: deviceName(), chosen: !!useDevice.getState().chosen });
