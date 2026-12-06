/**
 * Figures that /me shows, derived from what the tracker has already recorded (./store). Pure functions: nothing here
 * records anything. One place for the arithmetic, so the page, the charts and the confirmations all say the same.
 */
import { fmtDate } from "@/lib/refs";
import { addDays, dayKey, parseDay, type DayTime, type ItemTime } from "./store";

/** a day counts towards a streak with at least a minute of reading */
export const ACTIVE_DAY = 60;

export interface Streaks {
  /** consecutive days ending today — or yesterday, while today has not reached a minute yet */
  current: number;
  longest: number;
  /** days with at least a minute of reading, ever */
  activeDays: number;
  /** today already has its minute */
  todayCounts: boolean;
}
export function streaks(days: Record<string, DayTime>, now: Date = new Date()): Streaks {
  const active = (k: string) => (days[k]?.total ?? 0) >= ACTIVE_DAY;
  const todayCounts = active(dayKey(now));
  let current = 0;
  let d = todayCounts ? now : addDays(now, -1);
  while (active(dayKey(d))) { current++; d = addDays(d, -1); }
  const keys = Object.keys(days).filter(active).sort();
  let longest = 0; let run = 0; let prev: string | null = null;
  for (const k of keys) {
    run = prev && dayKey(addDays(parseDay(prev), 1)) === k ? run + 1 : 1;
    longest = Math.max(longest, run); prev = k;
  }
  return { current, longest: Math.max(longest, current), activeDays: keys.length, todayCounts };
}

/** Monday of the week `d` falls in — the calendar's weeks run Monday to Sunday. */
export const weekStart = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
/** seconds read from `from` to `to`, both days included */
export function sumDays(days: Record<string, DayTime>, from: Date, to: Date): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) n += days[dayKey(d)]?.total ?? 0;
  return n;
}
export interface Totals { today: number; week: number; lastWeek: number; allTime: number; firstDay: string | null }
export function totals(days: Record<string, DayTime>, now: Date = new Date()): Totals {
  const monday = weekStart(now);
  const keys = Object.keys(days).filter((k) => (days[k]?.total ?? 0) > 0).sort();
  return {
    today: days[dayKey(now)]?.total ?? 0,
    week: sumDays(days, monday, now),
    lastWeek: sumDays(days, addDays(monday, -7), addDays(monday, -1)),
    allTime: Object.values(days).reduce((a, d) => a + (d?.total ?? 0), 0),
    firstDay: keys[0] ?? null,
  };
}

/* ------------------------------------------------------------------ the places a reader has been */
export interface Place {
  href: string; title: string; kind: string; seconds: number; last: number;
  /** where to continue: the address with the journey it was read in and the place reached ("#p12"), when known */
  resume?: string;
}
/** Every page with counted reading time, most recent first. */
export const places = (items: Record<string, ItemTime>): Place[] =>
  Object.entries(items).map(([href, it]) => ({ href, ...it })).sort((a, b) => b.last - a.last);

/** The last text that was opened (written by the tracker a moment after arriving, so it can be newer than any counted time). */
export function readLast(): { title: string; href: string; kind: string; at: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem("vani-last") ?? "null") as { title?: unknown; href?: unknown; kind?: unknown; at?: unknown } | null;
    if (!v || typeof v.href !== "string" || !v.href.startsWith("/") || typeof v.title !== "string" || !v.title) return null;
    return { title: v.title, href: v.href, kind: typeof v.kind === "string" ? v.kind : "", at: typeof v.at === "number" ? v.at : 0 };
  } catch { return null; }
}

/* ------------------------------------------------------------------ what an id says about its text */
const validDate = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1900;
/**
 * The date a talk or a letter carries in its id ("660219_BG_…" → 19 February 1966, "LTR_19470712_…" → 12 July 1947),
 * for lists that hold only a title. Null when the id has no full date.
 */
export function dateOfId(kind: string, id: string): string | null {
  const last = id.split("/").pop() ?? id;
  if (kind === "lecture" || kind === "qa") {
    const m = last.match(/^(\d{2})(\d{2})(\d{2})(?=_|$)/);
    if (!m) return null;
    const [y, mo, d] = [1900 + Number(m[1]), Number(m[2]), Number(m[3])];
    return validDate(y, mo, d) ? fmtDate(`${y}-${m[2]}-${m[3]}`) : null;
  }
  if (kind === "letter") {
    const m = last.match(/^LTR_(\d{4})(\d{2})(\d{2})(?=_|$)/);
    if (!m) return null;
    return validDate(Number(m[1]), Number(m[2]), Number(m[3])) ? fmtDate(`${m[1]}-${m[2]}-${m[3]}`) : null;
  }
  return null;
}

/**
 * Some pages save a bookmark's title cut at a fixed number of characters, in the middle of a word. Shown as it is,
 * that reads like a mistake; this ends such a title at the last whole word and says that it goes on.
 */
export function tidyTitle(title: string, cutAt = 90): { head: string; tail: string } {
  const i = title.indexOf(" — ");
  const head = i > 0 ? title.slice(0, i) : title;
  const tail = i > 0 ? title.slice(i + 3) : "";
  const fix = (s: string) => {
    // a title that was cut is exactly `cutAt` characters long; anything else is the title as its page gave it
    if (s.length !== cutAt || /[.!?…”"’')\]]$/.test(s)) return s;
    const cut = s.lastIndexOf(" ");
    return `${(cut > 40 ? s.slice(0, cut) : s).replace(/[\s,;:—–-]+$/, "")}…`;
  };
  return i > 0 ? { head, tail: fix(tail) } : { head: fix(head), tail: "" };
}
