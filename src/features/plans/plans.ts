/**
 * Reading plans (roadmap U9, part 3) as plain data: a text, a pace and the day it began. Nothing else is kept — what has
 * been read comes from the progress the site already records (features/me/store.ts `useProgress`: the verses and the
 * chapters of books opened, on any of the reader's devices). The one exception is "On this day" through a year, whose
 * days are marked when they are opened from the plan (the site keeps no other record of them).
 *
 * The plans travel with the account in one row of `saved_items` (./kind.ts, ./account.ts); a plan removed on one device
 * leaves the others (a tombstone, `gone`, kept for half a year).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addDays, dayKey, parseDay, safeStorage } from "@/features/me/store";

/** "BG" … "NOI" (a scripture, read verse by verse) · "p:POY" (a prose book, chapter by chapter) · "days" (On this day) */
export type PlanText = string;
/**
 * The pace: "d90" the text spread evenly over 90 days · "ch" a chapter a day · "mo" a part (canto, līlā) a calendar month.
 */
export type Pace = string;
export interface Plan {
  id: string;
  text: PlanText;
  pace: Pace;
  /** the first day, YYYY-MM-DD (the reader's calendar) */
  start: string;
  /** when the plan was made or last changed (ms): the newer copy wins between devices */
  at: number;
  /** "On this day" only: the days (1 = the first) opened from the plan */
  done?: number[];
}

export const SCRIPTURES = ["BG", "SB", "CC", "ISO", "NOI"] as const;
export const isScriptureText = (t: PlanText) => (SCRIPTURES as readonly string[]).includes(t);
export const isProseText = (t: PlanText) => /^p:[A-Za-z0-9_]{1,40}$/.test(t);
export const DAYS_TEXT = "days";
export const MAX_PLANS = 12;
/** a year of "On this day": every calendar date once, 29 February included */
export const YEAR_DAYS = 366;
const GONE_KEEP = 183 * 86_400_000;

/** The paces offered for each text (the first is the one suggested). The reader may also choose any number of days. */
export const PACES: Record<string, { pace: Pace; label: string }[]> = {
  BG: [{ pace: "ch", label: "A chapter a day (18 days)" }, { pace: "d30", label: "In 30 days" }, { pace: "d90", label: "In 90 days" }, { pace: "d365", label: "In a year" }],
  SB: [{ pace: "mo", label: "A canto a month" }, { pace: "d365", label: "In a year" }, { pace: "d730", label: "In two years" }],
  CC: [{ pace: "ch", label: "A chapter a day" }, { pace: "d365", label: "In a year" }, { pace: "d730", label: "In two years" }],
  ISO: [{ pace: "d7", label: "In a week" }, { pace: "d19", label: "A mantra a day (19 days)" }],
  NOI: [{ pace: "d11", label: "A text a day (11 days)" }],
  prose: [{ pace: "ch", label: "A chapter a day" }, { pace: "d30", label: "In 30 days" }, { pace: "d90", label: "In 90 days" }],
  [DAYS_TEXT]: [{ pace: "d366", label: "Every day for a year" }],
};
export const pacesFor = (text: PlanText) => PACES[isProseText(text) ? "prose" : text] ?? [];
/** "d90" → 90; anything else → null */
export const evenDays = (pace: Pace): number | null => { const m = /^d(\d{1,4})$/.exec(pace); return m ? Number(m[1]) : null; };
export const isPace = (pace: unknown): pace is Pace => typeof pace === "string" && (pace === "ch" || pace === "mo" || (evenDays(pace) ?? 0) >= 1);
const okDays = (n: number) => n >= 1 && n <= 3660;

/* ------------------------------------------------------------------ the schedule */
/** One part of a text in reading order: a chapter of a scripture (its verses), a chapter of a book, a day of the year. */
export interface Seg { key: string; label: string; units: number; group: string }
export interface Schedule {
  total: number;
  /** how many days the plan runs */
  days: number;
  /** units to have been read by the END of day d (d = 0 … days; 0 before the first day) */
  by: (d: number) => number;
  /** the part of the text a day is given to ("ch" plans), else null */
  segOf: (d: number) => Seg | null;
}
const daysBetween = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
const addMonths = (d: Date, n: number) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
};
export function schedule(plan: Pick<Plan, "pace" | "start">, segs: Seg[]): Schedule {
  const total = segs.reduce((a, s) => a + s.units, 0);
  const n = evenDays(plan.pace);
  if (plan.pace === "ch") {
    const cum: number[] = [0];
    for (const s of segs) cum.push(cum[cum.length - 1] + s.units);
    return { total, days: segs.length, by: (d) => cum[Math.max(0, Math.min(d, segs.length))], segOf: (d) => (d >= 1 && d <= segs.length ? segs[d - 1] : null) };
  }
  if (plan.pace === "mo") {
    // one group (canto, līlā) a calendar month: within the month its verses are spread evenly
    const groups: { units: number }[] = [];
    let last = "";
    for (const s of segs) { if (s.group !== last || !groups.length) { groups.push({ units: 0 }); last = s.group; } groups[groups.length - 1].units += s.units; }
    const start = parseDay(plan.start);
    const bounds = groups.map((_, k) => daysBetween(start, addMonths(start, k)));
    bounds.push(daysBetween(start, addMonths(start, groups.length)));
    return {
      total, days: bounds[groups.length],
      by: (d) => {
        let sum = 0;
        groups.forEach((g, k) => { const a = bounds[k]; const b = bounds[k + 1]; sum += g.units * Math.max(0, Math.min(1, (d - a) / Math.max(1, b - a))); });
        return Math.min(total, Math.ceil(sum - 1e-9));
      },
      segOf: () => null,
    };
  }
  const days = n && okDays(n) ? n : 30;
  return { total, days, by: (d) => Math.min(total, Math.ceil((total * Math.max(0, Math.min(d, days))) / days - 1e-9)), segOf: () => null };
}

/** Which day of the plan today is (1 = its first day; 0 or less: it has not begun). */
export const dayOfPlan = (plan: Pick<Plan, "start">, today: string = dayKey()) => daysBetween(parseDay(plan.start), parseDay(today)) + 1;
/** The calendar date of day d of a plan, YYYY-MM-DD. */
export const dateOfDay = (plan: Pick<Plan, "start">, d: number) => dayKey(addDays(parseDay(plan.start), d - 1));

export interface Standing {
  /** today's day of the plan, kept within 1 … days (0: not begun; days + 1: its days are over) */
  day: number;
  read: number;
  total: number;
  /** what the plan asks for by the end of today */
  dueToday: number;
  /** what is still to read today to be on pace (0: today's share is read) */
  leftToday: number;
  /** whole days ahead (+) or behind (−) of the pace, compared with the end of yesterday (ahead counts from the end of today) */
  lead: number;
  state: "finished" | "not-begun" | "ahead" | "on-pace" | "behind" | "over";
}
/** Where the reader stands in a plan today. */
export function standing(sch: Schedule, read: number, day: number): Standing {
  const total = sch.total;
  const r = Math.min(read, total);
  const base = { read: r, total };
  if (total > 0 && r >= total) return { ...base, day: Math.min(Math.max(day, 0), sch.days + 1), dueToday: total, leftToday: 0, lead: 0, state: "finished" };
  if (day < 1) return { ...base, day: 0, dueToday: 0, leftToday: 0, lead: 0, state: "not-begun" };
  if (day > sch.days) return { ...base, day: sch.days + 1, dueToday: total, leftToday: total - r, lead: 0, state: "over" };
  // the last day of the plan whose share is read
  let pos = 0;
  for (let k = 1; k <= sch.days; k++) { if (sch.by(k) <= r) pos = k; else break; }
  const dueToday = sch.by(day);
  if (r >= dueToday) return { ...base, day, dueToday, leftToday: 0, lead: pos - day, state: pos > day ? "ahead" : "on-pace" };
  if (r >= sch.by(day - 1)) return { ...base, day, dueToday, leftToday: dueToday - r, lead: 0, state: "on-pace" };
  return { ...base, day, dueToday, leftToday: dueToday - r, lead: pos - (day - 1), state: "behind" };
}

/* ------------------------------------------------------------------ checks for what is read back */
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9]{4,24}$/;
const okText = (t: unknown): t is PlanText => typeof t === "string" && (isScriptureText(t) || isProseText(t) || t === DAYS_TEXT);
export function cleanPlan(v: unknown): Plan | null {
  if (!isObj(v)) return null;
  const { id, text, pace, start, at } = v;
  if (typeof id !== "string" || !ID_RE.test(id) || !okText(text) || !isPace(pace) || typeof start !== "string" || !DAY_RE.test(start)) return null;
  if (pace === "mo" && text !== "SB" && text !== "CC") return null;
  const n = evenDays(pace);
  if (n !== null && !okDays(n)) return null;
  const plan: Plan = { id, text, pace, start, at: typeof at === "number" && Number.isFinite(at) && at > 0 ? at : 0 };
  if (text === DAYS_TEXT) plan.done = Array.isArray(v.done) ? [...new Set(v.done.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 3660))].sort((a, b) => a - b) : [];
  return plan;
}
export function cleanPlans(v: unknown): Plan[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(); const out: Plan[] = [];
  for (const x of v) { const p = cleanPlan(x); if (p && !seen.has(p.id)) { seen.add(p.id); out.push(p); } }
  return out.slice(0, MAX_PLANS);
}
export function cleanGone(v: unknown, now = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [id, at] of Object.entries(v)) if (ID_RE.test(id) && typeof at === "number" && Number.isFinite(at) && now - at < GONE_KEEP) out[id] = at;
  return out;
}

/** What the account row holds: the plans and the plans removed (id → when). */
export interface PlansDoc { plans: Plan[]; gone: Record<string, number> }
/**
 * Two copies of the plans, put together: every plan of either, the newer copy where both have it ("On this day": the
 * days opened on either device are joined when the plan began on the same day), and a plan removed on one side after
 * its last change on the other stays removed.
 */
export function mergeDocs(a: PlansDoc, b: PlansDoc): PlansDoc {
  const gone: Record<string, number> = { ...a.gone };
  for (const [id, at] of Object.entries(b.gone)) gone[id] = Math.max(gone[id] ?? 0, at);
  const by = new Map<string, Plan>();
  for (const p of [...a.plans, ...b.plans]) {
    const had = by.get(p.id);
    if (!had) { by.set(p.id, p); continue; }
    const [newer, older] = p.at > had.at ? [p, had] : [had, p];
    const next = { ...newer };
    if (newer.text === DAYS_TEXT && newer.start === older.start) next.done = [...new Set([...(newer.done ?? []), ...(older.done ?? [])])].sort((x, y) => x - y);
    by.set(p.id, next);
  }
  const plans = [...by.values()].filter((p) => !(gone[p.id] !== undefined && gone[p.id] >= p.at)).sort((x, y) => x.at - y.at);
  return { plans: plans.slice(-MAX_PLANS), gone };
}
/** One signature for a copy (to tell whether two copies say the same). */
export const docSig = (d: PlansDoc) => JSON.stringify([d.plans.map((p) => [p.id, p.text, p.pace, p.start, p.at, p.done ?? null]), Object.entries(d.gone).sort()]);

/* ------------------------------------------------------------------ the store */
function newId(): string {
  const a = new Uint8Array(6);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return Array.from(a, (x) => (x % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);
}
interface PlansState extends PlansDoc {
  /** changed here since the account last took the plans */
  dirty: boolean;
  /** the account was seen to hold the plans (sent or read): a row gone from it later was deleted there */
  held: boolean;
  add: (text: PlanText, pace: Pace, start?: string) => Plan | null;
  remove: (id: string) => void;
  /** begin again from today */
  restart: (id: string) => void;
  /** "On this day": mark day d of the plan as opened (or not) */
  mark: (id: string, d: number, on?: boolean) => void;
  /** take in the account's copy; returns whether the account lacks something this device holds */
  takeRemote: (doc: PlansDoc) => boolean;
  /** the account took this copy: clean unless changed again meanwhile */
  markSent: (sig: string) => void;
  reset: () => void;
}
const stamp = (prev: number) => Math.max(Date.now(), prev + 1);
export const usePlans = create<PlansState>()(persist((set, get) => ({
  plans: [], gone: {}, dirty: false, held: false,
  add: (text, pace, start = dayKey()) => {
    const plan = cleanPlan({ id: newId(), text, pace, start, at: Date.now(), ...(text === DAYS_TEXT ? { done: [] } : {}) });
    if (!plan || get().plans.length >= MAX_PLANS) return null;
    set((s) => ({ plans: [...s.plans, plan], dirty: true }));
    return plan;
  },
  remove: (id) => set((s) => ({ plans: s.plans.filter((p) => p.id !== id), gone: { ...s.gone, [id]: stamp(s.plans.find((p) => p.id === id)?.at ?? 0) }, dirty: true })),
  restart: (id) => set((s) => ({ plans: s.plans.map((p) => (p.id === id ? { ...p, start: dayKey(), at: stamp(p.at), ...(p.text === DAYS_TEXT ? { done: [] } : {}) } : p)), dirty: true })),
  mark: (id, d, on = true) => set((s) => ({
    plans: s.plans.map((p) => {
      if (p.id !== id || p.text !== DAYS_TEXT) return p;
      const has = (p.done ?? []).includes(d);
      if (has === on) return p;
      return { ...p, at: stamp(p.at), done: on ? [...(p.done ?? []), d].sort((a, b) => a - b) : (p.done ?? []).filter((x) => x !== d) };
    }),
    dirty: true,
  })),
  takeRemote: (doc) => {
    const s = get();
    const mine: PlansDoc = { plans: s.plans, gone: cleanGone(s.gone) };
    const merged = mergeDocs(mine, { plans: cleanPlans(doc.plans), gone: cleanGone(doc.gone) });
    const changed = docSig(merged) !== docSig(mine);
    if (changed) set({ plans: merged.plans, gone: merged.gone });
    // the account must be told when the merged copy holds more than it does
    const behind = docSig(merged) !== docSig({ plans: cleanPlans(doc.plans), gone: cleanGone(doc.gone) });
    set({ held: true, ...(behind && !s.dirty ? { dirty: true } : {}) });
    return behind;
  },
  markSent: (sig) => { const s = get(); set({ held: true, ...(docSig({ plans: s.plans, gone: s.gone }) === sig ? { dirty: false } : {}) }); },
  reset: () => set({ plans: [], gone: {}, dirty: false, held: false }),
}), {
  name: "vani-plans", version: 1, storage: createJSONStorage(() => safeStorage),
  migrate: (p) => p as PlansState,
  merge: (persisted, current) => {
    const p = isObj(persisted) ? persisted : {};
    return { ...current, plans: cleanPlans(p.plans), gone: cleanGone(p.gone), dirty: p.dirty === true, held: p.held === true };
  },
  partialize: (s) => ({ plans: s.plans, gone: s.gone, dirty: s.dirty, held: s.held }) as unknown as PlansState,
}));
