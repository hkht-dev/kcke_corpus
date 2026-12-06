/**
 * One reading plan: where the reader stands today, what today asks for, and the way on ("Continue at Bg. 2.27").
 * What has been read is the progress the site keeps (features/me/store.ts useProgress), on every device of the reader.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, RotateCcw, Trash2 } from "lucide-react";
import { nf } from "@/components/ui";
import { useBooks, useVerseChapter, useVerseToc } from "@/lib/data";
import { BOOK_TITLES, fmtDate, to, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import type { VerseBook, VerseStub } from "@/lib/types";
import { useProgress, useTodayKey } from "@/features/me/store";
import { DAYS_TEXT, dateOfDay, dayOfPlan, evenDays, isProseText, pacesFor, schedule, standing, usePlans, type Plan, type Seg, type Standing } from "./plans";

/** Prose chapters shorter than this are title pages or empty stubs: not a day's reading (as the journeys' plans). */
export const MIN_CHAPTER_WORDS = 20;

const pl = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;
/** The part of a text a verse entry belongs to: "2_13" → "BG_2" (the progress keeps verse ids without their book). */
const divisionOf = (book: string, entry: string) => { const i = entry.lastIndexOf("_"); return i > 0 ? `${book}_${entry.slice(0, i)}` : book; };
const entryOf = (book: string, id: string) => id.slice(book.length + 1);
/** "Bg. 2.13", or "Bg. 1.16–18" for a verse file that holds several */
function stubLabel(v: VerseStub): string {
  const base = verseLabel(v.id);
  if (!/\d/.test(v.label)) return `${base.replace(/\s*\d+$/, "")} ${v.label}`;
  return base.replace(/\d+$/, v.label.split(".").pop() ?? "");
}
/** "Wednesday 9 December" */
const dayName = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const md = (key: string) => key.slice(5);

/** The name of a plan's text. */
export function textTitle(text: string, proseTitles?: Record<string, string>): string {
  if (text === DAYS_TEXT) return "On this day, through a year";
  if (isProseText(text)) return proseTitles?.[text.slice(2)] ?? text.slice(2);
  return BOOK_TITLES[text] ?? text;
}
/** The pace in words: "A chapter a day", "In 90 days", "A canto a month". */
export function paceWords(plan: Pick<Plan, "text" | "pace">): string {
  const offered = pacesFor(plan.text).find((p) => p.pace === plan.pace);
  if (offered) return offered.label.replace(/\s*\(.*\)$/, "");
  const n = evenDays(plan.pace);
  return n ? `In ${pl(n, "day", "days")}` : plan.pace === "ch" ? "A chapter a day" : "A part a month";
}

/* ------------------------------------------------------------------ the parts of each text, in reading order */
interface Parts { segs: Seg[]; unit: [string, string]; read: (books: Record<string, string[]>, plan: Plan) => { total: number; per: Map<string, number> } }
function useParts(plan: Plan): Parts | null {
  const book = !isProseText(plan.text) && plan.text !== DAYS_TEXT ? (plan.text as VerseBook) : undefined;
  const toc = useVerseToc(book);
  const books = useBooks(isProseText(plan.text));
  return useMemo(() => {
    if (book) {
      const tc = toc.data;
      if (!tc) return null;
      const many = tc.groups.length > 1;
      const segs = tc.groups.flatMap((g) => g.divisions.map((d) => ({
        key: d.key, group: g.key, units: d.count,
        label: d.key === book ? (BOOK_TITLES[book] ?? book) : many ? `${g.label}, Chapter ${d.chapter}` : `Chapter ${d.chapter}`,
      })));
      const sizes = new Map(segs.map((s) => [s.key, s.units]));
      return {
        segs, unit: ["verse", "verses"],
        read: (bk) => {
          const per = new Map<string, number>();
          for (const e of new Set(bk[`v:${book}`] ?? [])) { const k = divisionOf(book, e); if (sizes.has(k)) per.set(k, (per.get(k) ?? 0) + 1); }
          let total = 0;
          for (const [k, n] of per) { const c = Math.min(n, sizes.get(k)!); per.set(k, c); total += c; }
          return { total, per };
        },
      };
    }
    if (isProseText(plan.text)) {
      const code = plan.text.slice(2);
      const b = books.data?.find((x) => x.code === code);
      if (!b) return null;
      const segs = b.chapters.filter((c) => c.wc >= MIN_CHAPTER_WORDS).map((c) => ({ key: c.id, group: code, units: 1, label: c.title || c.id }));
      const keys = new Set(segs.map((s) => s.key));
      return {
        segs, unit: ["chapter", "chapters"],
        read: (bk) => { const per = new Map<string, number>(); for (const e of bk[`p:${code}`] ?? []) if (keys.has(e)) per.set(e, 1); return { total: per.size, per }; },
      };
    }
    const n = evenDays(plan.pace) ?? 366;
    const segs = Array.from({ length: n }, (_, i) => ({ key: String(i + 1), group: DAYS_TEXT, units: 1, label: `Day ${i + 1}` }));
    return {
      segs, unit: ["day", "days"],
      read: (_bk, p) => { const per = new Map<string, number>(); for (const d of p.done ?? []) if (d <= n) per.set(String(d), 1); return { total: per.size, per }; },
    };
  }, [book, toc.data, books.data, plan.text, plan.pace]);
}

/* ------------------------------------------------------------------ the card */
export function PlanCard({ plan, proseTitles }: { plan: Plan; proseTitles?: Record<string, string> }) {
  const parts = useParts(plan);
  const progress = useProgress((s) => s.books);
  const today = useTodayKey();
  const [confirm, setConfirm] = useState(false);
  const title = textTitle(plan.text, proseTitles);
  const view = useMemo(() => {
    if (!parts) return null;
    const sch = schedule(plan, parts.segs);
    const { total, per } = parts.read(progress, plan);
    return { sch, per, st: standing(sch, total, dayOfPlan(plan, today)) };
  }, [parts, plan, progress, today]);
  const headingId = `plan-${plan.id}`;

  return (
    <article aria-labelledby={headingId} className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 id={headingId} className="h-card">{title}</h3>
          <p className="mt-0.5 text-sm text-muted">
            {paceWords(plan)} · {view ? dayLine(view.st, view.sch.days, plan) : `began ${fmtDate(plan.start)}`}
          </p>
        </div>
      </div>
      {!view || !parts ? <div aria-hidden className="mt-4 h-16 animate-pulse rounded-xl bg-raised" /> : (
        <>
          <Bar st={view.st} unit={parts.unit} color={plan.text === DAYS_TEXT ? "var(--ink)" : isProseText(plan.text) ? "var(--c-books)" : "var(--c-verses)"} />
          <p className="mt-2 text-sm text-ink" aria-live="polite">{standingWords(view.st, parts.unit, view.sch.days)}</p>
          <div className="mt-3">
            <Next plan={plan} parts={parts} per={view.per} st={view.st} day={view.st.day} />
          </div>
        </>
      )}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
        {view && (view.st.state === "over" || view.st.state === "behind" || view.st.state === "finished") && (
          <button type="button" className="btn btn-sm max-sm:h-11" onClick={() => usePlans.getState().restart(plan.id)}>
            <RotateCcw aria-hidden className="size-4" />Begin again from today
          </button>
        )}
        {confirm ? (
          <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
            Remove this plan? What you have read stays read.
            <button type="button" className="btn btn-sm max-sm:h-11" onClick={() => usePlans.getState().remove(plan.id)}><Trash2 aria-hidden className="size-4" />Remove</button>
            <button type="button" className="btn btn-sm btn-ghost max-sm:h-11" onClick={() => setConfirm(false)}>Keep it</button>
          </span>
        ) : (
          <button type="button" className="btn btn-sm btn-ghost max-sm:h-11" onClick={() => setConfirm(true)}><Trash2 aria-hidden className="size-4" />Remove…</button>
        )}
      </div>
    </article>
  );
}

function dayLine(st: Standing, days: number, plan: Plan): string {
  if (st.state === "not-begun") return `begins ${dayName(plan.start)}`;
  if (st.day > days) return `began ${fmtDate(plan.start)} · its ${pl(days, "day", "days")} are over`;
  return `day ${nf(Math.max(1, st.day))} of ${nf(days)} · began ${fmtDate(plan.start)}`;
}

function standingWords(st: Standing, [one, many]: [string, string], days: number): string {
  const u = (n: number) => pl(n, one, many);
  switch (st.state) {
    case "finished": return `Finished: every ${one} read.`;
    case "not-begun": return `${u(st.read)} of ${nf(st.total)} already read.`;
    case "over": return `${u(st.total - st.read)} still to read. Begin again from today to spread them over ${pl(days, "day", "days")} once more.`;
    case "ahead": return `Today's share is read — ${pl(st.lead, "day", "days")} ahead.`;
    case "on-pace": return st.leftToday ? `On pace. Today: ${nf(st.leftToday)} more ${st.leftToday === 1 ? one : many}.` : "Today's share is read.";
    case "behind": return `${pl(-st.lead, "day", "days")} behind: ${u(st.leftToday)} to read to be on pace by the end of today.`;
  }
}

/** Read so far, on a linear scale, with a mark where the plan stands at the end of today. */
/** `color`: the collection of the text (design rule R2: verses, books; "On this day" belongs to none and is drawn in ink) */
function Bar({ st, unit: [, many], color }: { st: Standing; unit: [string, string]; color: string }) {
  const pct = (n: number) => (st.total ? (n / st.total) * 100 : 0);
  const showDue = st.state !== "finished" && st.state !== "not-begun";
  return (
    <div className="mt-4">
      <div role="img" aria-label={`${nf(st.read)} of ${nf(st.total)} ${many} read${showDue ? `; by the end of today the plan asks for ${nf(st.dueToday)}` : ""}.`}
        className="relative h-2.5 overflow-visible rounded-full bg-raised">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ background: color, width: `${pct(st.read)}%`, minWidth: st.read ? 4 : 0 }} />
        {showDue && <span aria-hidden title="Where the plan stands at the end of today" className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `calc(${pct(st.dueToday)}% - 1px)` }} />}
      </div>
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs tabular-nums text-faint">
        <span>{nf(st.read)} of {nf(st.total)} {many} read</span>
        {showDue && <span><span aria-hidden className="mr-1 inline-block h-2.5 w-0.5 translate-y-0.5 bg-ink" />today's mark: {nf(st.dueToday)}</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ the way on */
const LINK = "inline-flex min-h-8 items-center gap-1 text-sm font-medium text-accent hover:underline max-sm:min-h-11";

function Next({ plan, parts, per, st, day }: { plan: Plan; parts: Parts; per: Map<string, number>; st: Standing; day: number }) {
  if (st.state === "finished") return null;
  if (plan.text === DAYS_TEXT) return <DayLinks plan={plan} per={per} day={day} />;
  const first = parts.segs.find((s) => (per.get(s.key) ?? 0) < s.units);
  if (!first) return null;
  const todays = plan.pace === "ch" && st.state !== "over" && st.state !== "not-begun" ? parts.segs[Math.min(day, parts.segs.length) - 1] : null;
  if (isProseText(plan.text)) {
    const code = plan.text.slice(2);
    return (
      <div className="flex flex-col gap-1">
        {todays && <p className="text-sm text-muted">Today's chapter: <Link to={to.proseChapter(code, todays.key)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current">{todays.label}</Link>{per.get(todays.key) ? " (read)" : ""}</p>}
        <Link to={to.proseChapter(code, first.key)} className={LINK}>Next unread: {first.label}<ArrowRight aria-hidden className="size-3.5" /></Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      {todays && (
        <p className="text-sm text-muted">
          Today's chapter: <Link to={to.chapter(todays.key)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current">{todays.label}</Link>
          {" "}({nf(per.get(todays.key) ?? 0)} of {pl(todays.units, "verse", "verses")} read)
        </p>
      )}
      <NextVerse book={plan.text} seg={first} />
    </div>
  );
}

/** The first verse of a chapter not yet read, once the chapter's list is here; until then the chapter. */
function NextVerse({ book, seg }: { book: string; seg: Seg }) {
  const ch = useVerseChapter(seg.key);
  const read = useProgress((s) => s.books[`v:${book}`]);
  const next = useMemo(() => {
    if (!ch.data || ch.data.key !== seg.key) return null;
    const have = new Set(read ?? []);
    return ch.data.verses.find((v) => !have.has(entryOf(book, v.id))) ?? null;
  }, [ch.data, seg.key, read, book]);
  if (next) return <Link to={to.verse(next.id)} className={LINK}>Next unread: {stubLabel(next)}<ArrowRight aria-hidden className="size-3.5" /></Link>;
  return <Link to={to.chapter(seg.key)} className={LINK}>Next unread: in {seg.label}<ArrowRight aria-hidden className="size-3.5" /></Link>;
}

/** "On this day": today's date, marked when opened from here (or by hand); and the earliest day missed. */
function DayLinks({ plan, per, day }: { plan: Plan; per: Map<string, number>; day: number }) {
  const n = evenDays(plan.pace) ?? 366;
  if (day < 1 || day > n) return null;
  const todayKey = dateOfDay(plan, day);
  const done = per.has(String(day));
  let missed = 0;
  for (let k = 1; k < day; k++) if (!per.has(String(k))) { missed = k; break; }
  const missedCount = Array.from({ length: day - 1 }, (_, i) => i + 1).filter((k) => !per.has(String(k))).length;
  const mark = (d: number, on = true) => usePlans.getState().mark(plan.id, d, on);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to={`${to.today()}?md=${md(todayKey)}`} onClick={() => mark(day)} className={LINK}>On this day: {dayName(todayKey)}<ArrowRight aria-hidden className="size-3.5" /></Link>
        <button type="button" aria-pressed={done} onClick={() => mark(day, !done)}
          className={cn("btn btn-sm max-sm:h-11", done && "bg-accent-soft text-accent")}>
          <Check aria-hidden className="size-4" />{done ? "Read today" : "Mark today as read"}
        </button>
      </div>
      {missed > 0 && (
        <p className="text-sm text-muted">
          {pl(missedCount, "earlier day", "earlier days")} not opened yet ·{" "}
          <Link to={`${to.today()}?md=${md(dateOfDay(plan, missed))}`} onClick={() => mark(missed)} className="text-ink underline decoration-line underline-offset-4 hover:decoration-current">catch up with {dayName(dateOfDay(plan, missed))}</Link>
        </p>
      )}
    </div>
  );
}
