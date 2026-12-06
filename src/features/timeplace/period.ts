/* The address and the name of a period (the page /period/:range, review finding A3a-24).
   A period is a first and a last day, both inclusive. Its address takes the shortest exact form:
     "1972"  ·  "1970..1971"  ·  "1972-03"  ·  "1972-03..1972-06"  ·  "1973-12-01..1974-01-31"
   (either end may be a year, a month or a day: "1970..1971-06" runs from 1 January 1970 to 30 June 1971). */
import { fmtDate } from "@/lib/refs";
import { addDays, dayNum, fmtRange, isIso, pad2, partialSpan } from "./shared";

export interface Period { from: string; to: string }
/** The years the collection's records fall in; a period is looked at only inside them. */
const FIRST = 1947, LAST = 1977;

/** The first and the last day of one end as written — a year, a month or a day —, or null. */
function end(s: string): [string, string] | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return isIso(s) ? [s, s] : null;
  if (/^\d{4}-\d{2}$/.test(s)) return +s.slice(5) >= 1 && +s.slice(5) <= 12 ? partialSpan(s) : null;
  if (/^\d{4}$/.test(s)) return partialSpan(s);
  return null;
}
/** "1970..1971" → 1 January 1970 to 31 December 1971; null when the address is not a period (or runs backwards). */
export function parsePeriod(range: string): Period | null {
  const parts = range.trim().split("..");
  if (parts.length > 2) return null;
  const a = end(parts[0]), b = end(parts[parts.length - 1]);
  if (!a || !b || a[0] > b[1]) return null;
  return { from: a[0], to: b[1] };
}

const lastOfMonth = (d: string) => partialSpan(d.slice(0, 7))[1] === d;
/** whole calendar years */
export const wholeYears = (p: Period) => p.from.endsWith("-01-01") && p.to.endsWith("-12-31");
/** whole calendar months */
export const wholeMonths = (p: Period) => p.from.endsWith("-01") && lastOfMonth(p.to);

/** The address of a period, in its shortest exact form. */
export function periodPath(from: string, to: string): string {
  const p = { from, to };
  const [a, b] = wholeYears(p) ? [from.slice(0, 4), to.slice(0, 4)] : wholeMonths(p) ? [from.slice(0, 7), to.slice(0, 7)] : [from, to];
  return `/period/${a === b ? a : `${a}..${b}`}`;
}

/** "1972" · "1970–1971" · "March 1972" · "March – June 1972" · "12–18 March 1972" */
export function periodLabel(p: Period): string {
  if (wholeYears(p)) { const a = p.from.slice(0, 4), b = p.to.slice(0, 4); return a === b ? a : `${a}–${b}`; }
  if (wholeMonths(p)) {
    const a = fmtDate(p.from, { month: "long", year: "numeric" }), b = fmtDate(p.to, { month: "long", year: "numeric" });
    if (a === b) return a;
    return p.from.slice(0, 4) === p.to.slice(0, 4) ? `${fmtDate(p.from, { month: "long" })} – ${b}` : `${a} – ${b}`;
  }
  return fmtRange(p.from, p.to);
}

/** The period of the same length just before (-1) or after (1): the year before, the two months after… */
export function shiftPeriod(p: Period, dir: -1 | 1): Period {
  if (wholeYears(p)) {
    const n = +p.to.slice(0, 4) - +p.from.slice(0, 4) + 1, y = +p.from.slice(0, 4) + dir * n;
    return { from: `${y}-01-01`, to: `${y + n - 1}-12-31` };
  }
  if (wholeMonths(p)) {
    const m = (d: string) => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;
    const ym = (k: number) => `${Math.floor(k / 12)}-${pad2((k % 12) + 1)}`;
    const n = m(p.to) - m(p.from) + 1, s = m(p.from) + dir * n;
    return { from: `${ym(s)}-01`, to: partialSpan(ym(s + n - 1))[1] };
  }
  const n = dayNum(p.to) - dayNum(p.from) + 1;
  return { from: addDays(p.from, dir * n), to: addDays(p.to, dir * n) };
}

/** Does the period touch the years of the collection (1947–1977)? */
export const inCollection = (p: Period) => p.to >= `${FIRST}-01-01` && p.from <= `${LAST}-12-31`;
/** The years of the period that the collection's records can fall in. */
export function periodYears(p: Period): number[] {
  const out: number[] = [];
  for (let y = Math.max(FIRST, +p.from.slice(0, 4)); y <= Math.min(LAST, +p.to.slice(0, 4)); y++) out.push(y);
  return out;
}
