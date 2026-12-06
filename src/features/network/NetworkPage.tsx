/* The people network (menu, tab, heading, buttons and breadcrumb all call it "Network").

   The view lives in the address — replaced, never pushed — so a reload, Back from a person's page, or a shared link
   shows the same picture. Each parameter is left out while it has its default:
     p         the chosen person (slug)            with   a second person: the talks the two speak in together
     w         "linked when together in N+ talks"   from, to   the period, when it was set on this page (years)
     sort      the order of the table of recipients ("first")
     by        "letters": the ties are "written to together" (one letter addressed to both) instead of "spoke together"
   Without from/to the period follows the global time lens. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, ChevronRight, Orbit, RotateCcw, Search, X } from "lucide-react";
import { ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { usePlaces } from "@/lib/data";
import { fmtDate, fold, to } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { cn } from "@/lib/cn";
import type { LectureStub, LetterStub } from "@/lib/types";
import { talkDateLabel } from "@/features/lectures/lib";
import { useFilters } from "@/features/letters/lib";
import { ForceGraph, type FGHandle, type FGLink, type FGNode } from "./ForceGraph";
import { letterNet, sharedLetters, sharedTalks, toConstellation, useCorrespondence, useLecturesWhen, useLettersWhen, useRecordingNet, yearOf, type CorrRow, type NetLink, type NetNode, type PeopleNet } from "./lib";

const key = (s: string, t: string) => `${s}|${t}`;
const LETTERS = "--c-letters", TALKS = "--c-lectures";
const THRESHOLDS = [2, 3, 4, 6, 10, 20];
/** The two kinds of tie (A2b-33). Letters to several people at once are fewer than shared talks: their lines start at 2. */
type By = "talks" | "letters";
const DEFAULT_W: Record<By, number> = { talks: 4, letters: 2 };
const yearParam = (v: string | null) => (v && /^\d{4}$/.test(v) ? Number(v) : null);
const talks = (n: number) => `${nf(n)} ${n === 1 ? "talk" : "talks"}`;
const letters = (n: number) => `${nf(n)} ${n === 1 ? "letter" : "letters"}`;
const dual = "pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-accent [&::-moz-range-track]:bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-accent max-sm:[&::-webkit-slider-thumb]:size-6 max-sm:[&::-moz-range-thumb]:size-6 [&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-ink [&:focus-visible::-moz-range-thumb]:ring-2 [&:focus-visible::-moz-range-thumb]:ring-ink";

/** Two-thumb year scrubber with a little histogram of activity per year behind the track. */
function YearRange({ min, max, value, onChange, hist }: { min: number; max: number; value: [number, number]; onChange: (v: [number, number]) => void; hist: Map<number, number> }) {
  const [a, b] = value;
  const span = Math.max(1, max - min);
  const pct = (y: number) => ((y - min) / span) * 100;
  const top = Math.max(1, ...hist.values());
  const years = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="min-w-0">
      <div className="flex h-8 items-end gap-px px-2" aria-hidden>
        {years.map((y) => (
          <div key={y} className={cn("flex-1 rounded-t-[3px]", y >= a && y <= b ? "bg-accent/50" : "bg-line")} style={{ height: `${Math.max(6, ((hist.get(y) ?? 0) / top) * 100)}%` }} />
        ))}
      </div>
      <div className="relative mx-2 h-6 max-sm:h-11">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${pct(a)}%`, right: `${100 - pct(b)}%` }} />
        <input type="range" aria-label="From year" min={min} max={max} step={1} value={a} onChange={(e) => onChange([Math.min(Number(e.target.value), b), b])} className={dual} />
        <input type="range" aria-label="To year" min={min} max={max} step={1} value={b} onChange={(e) => onChange([a, Math.max(Number(e.target.value), a)])} className={dual} />
      </div>
      <div className="flex justify-between px-1 text-[11px] tabular-nums text-faint" aria-hidden>
        {/* every year keeps its place, so each label stands under its own year; a phone writes every other one and the last */}
        {years.map((y) => <span key={y} className={cn(y !== min && y !== max && ((y - min) % 2 === 1 || max - y < 2) && "max-sm:invisible", y >= a && y <= b && "text-muted")}>{`’${String(y).slice(2)}`}</span>)}
      </div>
    </div>
  );
}

/** A person with a number: one button that chooses the person. With `onCount` the number is a second button (the talks
    behind the tie), so the row is two controls side by side. */
function PersonRow({ name, sub, value, max, color, onClick, onCount, countLabel }: {
  name: string; sub?: string; value: number; max: number; color: string; onClick: () => void; onCount?: () => void; countLabel?: string;
}) {
  const count = <>{nf(value)}{sub && <span className="block text-[11px] text-faint max-sm:text-xs">{sub}</span>}</>;
  return (
    <li className={cn(onCount && "flex items-stretch gap-0.5")}>
      <button type="button" onClick={onClick} className={cn("group flex items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-raised max-sm:min-h-11", onCount ? "min-w-0 flex-1" : "w-full")}>
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(${color})` }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink [overflow-wrap:anywhere] group-hover:text-accent">{name}</span>
          <span className="mt-1 block h-1 overflow-hidden rounded-full bg-raised" aria-hidden><span className="block h-full rounded-full bg-muted/60" style={{ width: `${Math.max(4, (value / Math.max(1, max)) * 100)}%` }} /></span>
        </span>
        {!onCount && <span className="shrink-0 text-right text-xs tabular-nums text-muted">{count}</span>}
      </button>
      {onCount && (
        <button type="button" onClick={onCount} aria-label={countLabel} title={countLabel}
          className="flex shrink-0 items-center gap-0.5 rounded-lg pl-2 pr-1 text-right text-xs tabular-nums text-muted hover:bg-raised hover:text-accent max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-end">
          <span>{count}</span><ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden />
        </button>
      )}
    </li>
  );
}

/* ---------------------------------------------------------------- everyone in the graph, as a list */
type ListSort = "name" | "letters" | "talks" | "ties";
const LIST_COLS: { key: ListSort; label: string; title: string }[] = [
  { key: "name", label: "Name", title: "Sort by name" },
  { key: "letters", label: "Letters", title: "Letters received: most first" },
  { key: "talks", label: "Talks", title: "Recorded talks spoken in: most first" },
  { key: "ties", label: "Ties", title: "People joined to this one in the graph: most first" },
];

/** The graph is a picture; this is the same people as a list that a keyboard, a screen reader and a small screen can
    walk: every person, with the numbers the circles are drawn from. Choosing a name chooses the person in the graph. */
function AllPeople({ nodes, ties, minW, unit, sel, onChoose }: { nodes: NetNode[]; ties: Map<string, number>; minW: number; unit: string; sel: string | null; onChoose: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<ListSort>("name");
  const rows = useMemo(() => {
    if (!open) return [];
    const r = nodes.map((n) => ({ n, ties: ties.get(n.id) ?? 0, k: fold(n.name) }));
    const byName = (x: { k: string }, y: { k: string }) => (x.k < y.k ? -1 : x.k > y.k ? 1 : 0);
    if (sort === "name") r.sort(byName);
    else r.sort((x, y) => (sort === "ties" ? y.ties - x.ties : y.n[sort] - x.n[sort]) || byName(x, y));
    return r;
  }, [open, nodes, ties, sort]);
  return (
    <details className="card group mt-4" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer list-none rounded-2xl px-4 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="flex flex-wrap items-center gap-x-3 gap-y-0.5 max-sm:min-h-11">
          <ChevronRight className="size-4 shrink-0 text-faint transition-transform group-open:rotate-90" aria-hidden />
          <span className="h-card">All {nf(nodes.length)} people</span>
          <span className="font-sans text-sm font-normal text-muted">everyone in the graph as a list; choose a name to see that person</span>
        </h2>
      </summary>
      {open && (
        <div className="border-t border-line">
          <div className="scrollbar-thin max-h-[30rem] overflow-auto">
            <table className="w-full max-w-3xl border-separate border-spacing-0 text-sm">
              <caption className="sr-only">Everyone in the network: letters received, recorded talks spoken in, and ties in the graph</caption>
              <thead>
                <tr>
                  {LIST_COLS.map((c) => (
                    <th key={c.key} scope="col" aria-sort={sort === c.key ? (c.key === "name" ? "ascending" : "descending") : undefined}
                      className={cn("sticky top-0 z-10 border-b border-line bg-surface p-0 font-normal", c.key === "name" ? "text-left" : "w-16 text-right sm:w-24")}>
                      <button type="button" onClick={() => setSort(c.key)} title={c.title}
                        className={cn("label inline-flex min-h-9 items-center gap-1 px-2 hover:text-accent max-sm:min-h-11 max-sm:px-1", c.key === "name" && "!pl-4", sort === c.key && "!text-accent")}>
                        {c.label}{sort === c.key && (c.key === "name" ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ n, ties: t }) => (
                  <tr key={n.id} className={cn(n.id === sel && "bg-accent-soft")}>
                    <th scope="row" className="max-w-0 border-b border-line/50 p-0 text-left font-normal">
                      <button type="button" onClick={() => onChoose(n.id)} aria-current={n.id === sel ? "true" : undefined}
                        className="flex min-h-9 w-full items-center pl-4 pr-2 text-left text-ink hover:text-accent max-sm:min-h-11 max-sm:py-1"><span className="min-w-0 [overflow-wrap:anywhere]">{n.name}</span></button>
                    </th>
                    <td className="border-b border-line/50 px-2 text-right tabular-nums text-muted max-sm:px-1.5">{nf(n.letters)}</td>
                    <td className="border-b border-line/50 px-2 text-right tabular-nums text-muted max-sm:px-1.5">{nf(n.talks)}</td>
                    <td className="border-b border-line/50 px-2 text-right tabular-nums text-muted max-sm:px-1.5">{nf(t)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-4 py-2.5 text-xs text-faint">
            Letters received and recorded talks spoken in, over the whole record. Ties: the people each one is joined to in the graph as it is set now ({minW} or more {unit}).
          </p>
        </div>
      )}
    </details>
  );
}

function NetworkView({ net, lectures, perFile }: { net: PeopleNet; lectures?: LectureStub[]; perFile: boolean }) {
  const graph = useRef<FGHandle>(null);
  const panel = useRef<HTMLElement>(null);
  const lens = useTimeLens();
  const [sp, setParams] = useFilters();
  const [q, setQ] = useState("");
  const [reveal, setReveal] = useState(0);

  // which kind of tie the lines are: spoke in the same talks (the default), or written to in the same letter (A2b-33)
  const by: By = sp.get("by") === "letters" ? "letters" : "talks";
  const byLetters = by === "letters";
  const lettersQ = useLettersWhen(byLetters);
  const letterList = lettersQ.data;
  const tieLinks = useMemo<NetLink[]>(() => {
    if (!byLetters) return net.links;
    if (letterList) return letterNet(letterList, new Set(net.nodes.map((n) => n.id)));
    return lettersQ.isError ? net.letterLinks ?? [] : [];
  }, [byLetters, net, letterList, lettersQ.isError]);
  const unit = byLetters ? "letters" : "talks";
  const count = byLetters ? letters : talks;

  const { yMin, yMax, hist, byId } = useMemo(() => {
    const hist = new Map<number, number>();
    for (const l of tieLinks) for (const [y, n] of Object.entries(l.years)) hist.set(Number(y), (hist.get(Number(y)) ?? 0) + n);
    const ys = [...hist.keys()];
    return { yMin: ys.length ? Math.min(...ys) : 1966, yMax: ys.length ? Math.max(...ys) : 1977, hist, byId: new Map(net.nodes.map((n) => [n.id, n])) };
  }, [net, tieLinks]);

  // what the address says
  const wParam = Number(sp.get("w"));
  const minW = THRESHOLDS.includes(wParam) ? wParam : DEFAULT_W[by];
  const pParam = sp.get("p"), withParam = sp.get("with");
  const sel = pParam && byId.has(pParam) ? pParam : null;
  const other = sel && withParam && withParam !== sel && byId.has(withParam) ? withParam : null;
  const pf = yearParam(sp.get("from")), pt = yearParam(sp.get("to"));

  // the period set on this page travels in the address; without it the scrubber follows the global time lens
  const lf = yearOf(lens.from), lt = yearOf(lens.to);
  const lensOn = !!(lens.from || lens.to);
  const clampY = (y: number) => Math.min(yMax, Math.max(yMin, y));
  const local = useMemo<[number, number] | null>(() => {
    if (pf == null && pt == null) return null;
    const x = Math.min(yMax, Math.max(yMin, pf ?? yMin)), y = Math.min(yMax, Math.max(yMin, pt ?? yMax));
    return x <= y ? [x, y] : [y, x];
  }, [pf, pt, yMin, yMax]);
  const setLocal = useCallback((v: [number, number] | null) => {
    // every year, with no lens to depart from, is the default: nothing to write
    if (!v || (!lensOn && v[0] <= yMin && v[1] >= yMax)) setParams({ from: null, to: null });
    else setParams({ from: String(v[0]), to: String(v[1]) });
  }, [setParams, lensOn, yMin, yMax]);
  // a change of the global lens takes the scrubber back to it — a change, not the lens the page opened with (a link may name its own period)
  const lensKey = `${lens.from ?? ""}|${lens.to ?? ""}`;
  const lensSeen = useRef(lensKey);
  useEffect(() => { if (lensSeen.current === lensKey) return; lensSeen.current = lensKey; setParams({ from: null, to: null }); }, [lensKey, setParams]);
  // the thumbs always sit on the scale; the period itself may reach beyond it (a lens on, say, 1950–60)
  const [a, b] = local ?? [clampY(lf ?? yMin), clampY(lt ?? yMax)];
  const lo = local ? (a <= yMin ? -Infinity : a) : lf ?? -Infinity;
  const hi = local ? (b >= yMax ? Infinity : b) : lt ?? Infinity;
  const full = lo <= yMin && hi >= yMax;

  const colorOf = useCallback((n: NetNode) => (n.letters > n.talks ? LETTERS : TALKS), []);
  const nodes = useMemo<FGNode[]>(() => net.nodes.map((n) => ({
    id: n.id, label: n.name, r: 4 + Math.sqrt(n.letters + n.talks) * 0.8, color: colorOf(n),
    sub: `${nf(n.letters)} letters · ${nf(n.talks)} talks`,
  })), [net, colorOf]);
  const links = useMemo<FGLink[]>(() => tieLinks.filter((l) => l.w >= minW).map((l) => ({ s: l.s, t: l.t, w: l.w })), [tieLinks, minW]);
  /** the lines drawn from each person at the present setting */
  const ties = useMemo(() => { const m = new Map<string, number>(); for (const l of links) { m.set(l.s, (m.get(l.s) ?? 0) + 1); m.set(l.t, (m.get(l.t) ?? 0) + 1); } return m; }, [links]);

  /** weights inside the chosen period (open-ended at the ends of the scale, so undated talks count when nothing is cut off) */
  const period = useMemo(() => {
    const w = new Map<string, number>();
    const degree = new Map<string, number>();
    const active = new Set<string>();
    for (const l of tieLinks) {
      let n = 0;
      if (full) n = l.w; else for (const [y, c] of Object.entries(l.years)) { const yy = Number(y); if (yy >= lo && yy <= hi) n += c; }
      if (!n) continue;
      w.set(key(l.s, l.t), n);
      degree.set(l.s, (degree.get(l.s) ?? 0) + n); degree.set(l.t, (degree.get(l.t) ?? 0) + n);
    }
    for (const n of net.nodes) {
      const f = yearOf(n.first) ?? -Infinity, l = yearOf(n.last) ?? Infinity;
      if (full || (f <= hi && l >= lo)) active.add(n.id);
    }
    return { w, degree, active };
  }, [net, tieLinks, lo, hi, full]);

  const nodeAlpha = useCallback((id: string) => (period.active.has(id) ? 1 : 0.1), [period]);
  const linkAlpha = useCallback((l: FGLink) => { const n = period.w.get(key(l.s, l.t)) ?? 0; return n ? 0.1 + 0.5 * Math.min(1, Math.sqrt(n / 40)) : 0.02; }, [period]);

  const matches = useMemo(() => {
    const f = fold(q.trim());
    return f.length < 2 ? [] : net.nodes.filter((n) => fold(n.name).includes(f)).slice(0, 8);
  }, [q, net]);
  const choose = (id: string) => { setParams({ p: id, with: null }); setQ(""); graph.current?.focus(id); };
  // An action that replaces what the panel shows (a name in it, the talks behind a tie, back, close, or a name chosen in
  // the list under the graph or in the search's list) takes the panel into view and the keyboard to it: the control that
  // was pressed is gone. Enter in the search field keeps the keyboard there; the line read out below says who was chosen.
  const toPanel = () => setReveal((n) => n + 1);
  const chooseAndShow = (id: string) => { choose(id); toPanel(); };
  const setAndShow = (patch: Record<string, string | null>) => { setParams(patch); toPanel(); };
  useEffect(() => {
    const el = panel.current;
    if (!reveal || !el) return;
    // the page moves only when the panel's head is out of sight (under the sticky header, or below the screen)
    const top = el.getBoundingClientRect().top;
    if (top < 72 || top > window.innerHeight - 160) el.scrollIntoView({ block: "start" });
    el.focus({ preventScroll: true });
  }, [reveal]);

  const person = sel ? byId.get(sel) : undefined;
  const partners = useMemo(() => {
    if (!sel) return [];
    const out: { n: NetNode; all: number; inPeriod: number }[] = [];
    for (const l of tieLinks) {
      if (l.s !== sel && l.t !== sel) continue;
      const o = byId.get(l.s === sel ? l.t : l.s);
      if (o) out.push({ n: o, all: l.w, inPeriod: period.w.get(key(l.s, l.t)) ?? 0 });
    }
    return out.sort((x, y) => y.inPeriod - x.inPeriod || y.all - x.all);
  }, [sel, tieLinks, byId, period]);
  const hubs = useMemo(() => [...period.degree.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([id, d]) => ({ n: byId.get(id)!, d })).filter((h) => h.n), [period, byId]);
  const shown = partners.filter((p) => full || p.inPeriod > 0).slice(0, 14);
  const fmtP = (x: number, y: number) => (x === y ? String(x) : `${x}–${String(y).slice(2)}`);
  const periodLabel = !local && lensOn ? fmtP(lf ?? Math.min(yMin, lt ?? yMin), lt ?? Math.max(yMax, lf ?? yMax)) : fmtP(a, b);

  // what is behind a tie: the recordings in which the chosen person and one other both speak, or the letters to both
  const second = other ? byId.get(other) : undefined;
  type TieItem = { year: number | null } & ({ talk: LectureStub; letter?: undefined } | { letter: LetterStub; talk?: undefined });
  const source = byLetters ? letterList : lectures;
  const tie = useMemo<TieItem[] | null>(() => (!sel || !other ? null : byLetters ? (letterList ? sharedLetters(letterList, sel, other) : null) : lectures ? sharedTalks(lectures, sel, other) : null),
    [sel, other, byLetters, letterList, lectures]);
  const tieIn = tie?.filter((x) => full || (x.year != null && x.year >= lo && x.year <= hi)) ?? [];
  const tieOut = tie && !full ? tie.filter((x) => !(x.year != null && x.year >= lo && x.year <= hi)) : [];
  // what a screen reader hears when the panel changes (the panel itself is not a live region)
  const status = !person ? "" : second && tie ? `${person.name} and ${second.name}: ${byLetters ? `${letters(tie.length)} addressed to both` : `${talks(tie.length)} in which both speak`}.`
    : `${person.name}: ${nf(person.letters)} letters received, ${talks(person.talks)} spoken in.`;
  const tieRow = (x: TieItem) => x.letter ? (
    <li key={x.letter.id}>
      <Link to={to.letter(x.letter.id)} className="group block rounded-lg px-2 py-1.5 hover:bg-raised max-sm:flex max-sm:min-h-11 max-sm:flex-col max-sm:justify-center">
        <span className="block text-sm text-ink [overflow-wrap:anywhere] group-hover:text-accent">To {x.letter.to}</span>
        <span className="block text-xs text-muted [overflow-wrap:anywhere]">{x.letter.d ? fmtDate(x.letter.d, { year: "numeric", month: "short", day: "numeric" }) : x.letter.dp ?? "Undated"}{x.letter.loc ? ` · ${x.letter.loc}` : ""}</span>
      </Link>
    </li>
  ) : talkRow(x.talk!);
  const talkRow = (talk: LectureStub) => (
    <li key={talk.id}>
      <Link to={to.lecture(talk.id)} className="group block rounded-lg px-2 py-1.5 hover:bg-raised max-sm:flex max-sm:min-h-11 max-sm:flex-col max-sm:justify-center">
        <span className="block text-sm text-ink [overflow-wrap:anywhere] group-hover:text-accent">{talk.t}</span>
        <span className="block text-xs text-muted [overflow-wrap:anywhere]">{talkDateLabel(talk, "short")}{talk.loc ? ` · ${talk.loc}` : ""}</span>
      </Link>
    </li>
  );

  return (
    <>
      <div className="card mb-4 grid grid-cols-1 gap-x-6 gap-y-4 p-4 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)_auto] lg:items-end">
        <div className="relative">
          <label htmlFor="net-q" className="label mb-1.5 block">Find a person</label>
          {/* the field's own outline is off; the box around it carries the ring of every other text field (.input) */}
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-1.5 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
            <Search className="size-4 shrink-0 text-faint" aria-hidden />
            <input id="net-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Tamāla Kṛṣṇa" autoComplete="off"
              onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) choose(matches[0].id); if (e.key === "Escape") setQ(""); }}
              className="h-10 w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-faint max-sm:h-11" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="grid size-7 shrink-0 place-items-center rounded-full text-faint hover:text-ink max-sm:size-11"><X className="size-4" /></button>}
          </div>
          {q.trim().length >= 2 && (
            <ul className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-raised p-1 shadow-e3">
              {matches.length === 0 && <li className="px-3 py-2 text-sm text-muted">No one by that name in the network.</li>}
              {matches.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => chooseAndShow(n.id)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-sm hover:bg-surface max-sm:min-h-11">
                    <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{n.name}</span><span className="shrink-0 text-xs tabular-nums text-faint">{nf(n.letters)} letters · {nf(n.talks)} talks</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex min-h-6 flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-baseline gap-2"><span className="label">Period</span><span className="text-sm font-semibold tabular-nums text-ink">{periodLabel}</span></span>
            <span className="flex items-center gap-2 text-muted">
              {lensOn && !local && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">following the time lens</span>}
              {((lensOn && local) || (!lensOn && !full)) && <button type="button" onClick={() => setLocal(null)} className="inline-flex items-center gap-1 hover:text-accent max-sm:min-h-11"><RotateCcw className="size-3" />{lensOn ? "Back to the lens" : "All years"}</button>}
              {local && lensOn && !full && <button type="button" onClick={() => setLocal([yMin, yMax])} className="hover:text-accent max-sm:min-h-11">All years</button>}
            </span>
          </div>
          <YearRange min={yMin} max={yMax} value={[a, b]} onChange={setLocal} hist={hist} />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div>
            <label htmlFor="net-by" className="label mb-1.5 block">Lines join people who</label>
            {/* a change of kind starts its own threshold again (the two kinds are not equally frequent) */}
            <select id="net-by" value={by} onChange={(e) => setParams({ by: e.target.value === "letters" ? "letters" : null, w: null, with: null })} className="input w-auto rounded-full text-sm">
              <option value="talks">spoke together</option>
              <option value="letters">were written to together</option>
            </select>
          </div>
          <div>
            <label htmlFor="net-w" className="label mb-1.5 block">Linked when together in</label>
            <select id="net-w" value={minW} onChange={(e) => setParams({ w: Number(e.target.value) === DEFAULT_W[by] ? null : e.target.value })} className="input w-auto rounded-full text-sm">
              {THRESHOLDS.map((t) => <option key={t} value={t}>{t}+ {unit}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card relative overflow-hidden">
          <ForceGraph ref={graph} nodes={nodes} links={links} selectedId={sel} nodeAlpha={nodeAlpha} linkAlpha={linkAlpha} labelTop={12} labelMinR={17}
            onNodeClick={(id) => setParams({ p: sel === id ? null : id, with: null })}
            ariaLabel={`Network of ${net.nodes.length} people: circles sized by letters received plus talks spoken in, joined when ${byLetters ? "one letter was addressed to both of them" : "two people spoke in the same recorded talks"}. The twelve largest circles carry their names. The panel beside the graph lists the most connected people, “Find a person” reaches any of them by name, and the list “All ${net.nodes.length} people” under the graph holds every one.`}
            className="h-[62vh] min-h-[420px] w-full lg:h-[70vh] lg:max-h-[780px]" />
          <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-lectures" />Mostly in talks</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-letters" />Mostly letters</span>
            <span className="flex items-center gap-1.5"><span className="flex items-end gap-0.5"><span className="size-1.5 rounded-full bg-faint" /><span className="size-3 rounded-full bg-faint" /></span>letters + talks</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 rounded bg-muted" />{byLetters ? "written to together" : "spoke together"}</span>
          </div>
        </div>

        {/* beside the graph the panel is exactly as tall as the graph (the same three heights), so neither card ends in an empty band */}
        <aside ref={panel} tabIndex={-1} aria-label={person ? `${person.name} in the network` : "The network"} className="card flex max-h-[70vh] min-h-0 scroll-mt-20 flex-col overflow-hidden lg:h-[70vh] lg:min-h-[420px] lg:max-h-[780px]">
          {person && second && tie ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => setAndShow({ with: null })} className="-ml-1 inline-flex min-w-0 items-center gap-1 rounded-md px-1 text-sm text-muted hover:text-accent max-sm:min-h-11">
                    <ArrowLeft className="size-4 shrink-0" aria-hidden /><span className="min-w-0 [overflow-wrap:anywhere]">{person.name}</span>
                  </button>
                  <button type="button" aria-label="Close person panel" onClick={() => setAndShow({ p: null, with: null })} className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink max-sm:size-11"><X className="size-4" /></button>
                </div>
                <div className="label mt-2">{byLetters ? "Written to together" : "In the same talks"}</div>
                <h2 className="h-card mt-0.5 text-balance">{person.name} and {second.name}</h2>
                <p className="mt-2 text-sm text-muted">
                  {tie.length === 0 ? (byLetters ? "No letter addressed to both." : "No recorded talk in which both speak.")
                    : byLetters ? <>{letters(tie.length)} addressed to both{full ? "" : `; ${nf(tieIn.length)} of them in ${periodLabel}`}, the oldest first.</>
                      : <>{talks(tie.length)} in which both speak{full ? "" : `; ${nf(tieIn.length)} of them in ${periodLabel}`}. Each recording stands once, the oldest first.</>}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => chooseAndShow(second.id)} className="btn btn-sm max-sm:h-11">See {second.name} in the network</button>
                </div>
              </div>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-2">
                {!full && tie.length > 0 && <h3 className="label px-2 pb-1 pt-2">In {periodLabel} · {nf(tieIn.length)}</h3>}
                {!full && tie.length > 0 && tieIn.length === 0 && <p className="px-2 pb-2 text-sm text-muted">None in this period.</p>}
                <ul>{tieIn.map(tieRow)}</ul>
                {tieOut.length > 0 && <><h3 className="label px-2 pb-1 pt-4">Outside this period · {nf(tieOut.length)}</h3><ul>{tieOut.map(tieRow)}</ul></>}
              </div>
            </div>
          ) : person ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="label">Person</div>
                    <h2 className="h-card mt-0.5 [overflow-wrap:anywhere]">{person.name}</h2>
                  </div>
                  <button type="button" aria-label="Close person panel" onClick={() => setAndShow({ p: null, with: null })} className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink max-sm:size-11"><X className="size-4" /></button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Stat size="sm" label="Letters received" value={nf(person.letters)} tone="letters" />
                  <Stat size="sm" label="Talks spoken in" value={nf(person.talks)} tone="lectures" />
                </div>
                <p className="mt-2 text-xs text-muted">In the record from {fmtDate(person.first, { year: "numeric", month: "short" })} to {fmtDate(person.last, { year: "numeric", month: "short" })}.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={to.person(person.id)} className="btn btn-primary btn-sm max-sm:h-11">Open page<ArrowUpRight className="size-4" /></Link>
                  <Link to={toConstellation("person", person.id)} className="btn btn-sm max-sm:h-11"><Orbit className="size-4" />Constellation</Link>
                </div>
              </div>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-2">
                <h3 className="label px-2 pb-1 pt-2">{byLetters ? "Most often written to together" : "Most often in the same talks"}{full ? "" : ` · ${periodLabel}`}</h3>
                {shown.length === 0
                  ? <p className="px-2 py-3 text-sm text-muted">{byLetters ? (partners.length ? "No shared letters in this period." : !letterList && !lettersQ.isError ? "Counting the letters…" : "No letter to this person was also addressed to someone else of the network, twice or more.")
                      : partners.length ? "No shared talks in this period." : person.talks ? "No one shared two or more talks with this person." : "Known from letters only — no recorded conversations."}</p>
                  : (
                    <>
                      <ul>
                        {shown.map((p) => {
                          const n = full ? p.all : p.inPeriod;
                          return <PersonRow key={p.n.id} name={p.n.name} value={n} max={full ? shown[0].all : shown[0].inPeriod} color={colorOf(p.n)} sub={unit} onClick={() => chooseAndShow(p.n.id)}
                            onCount={source ? () => setAndShow({ with: p.n.id }) : undefined} countLabel={`List the ${count(n)} ${byLetters ? "addressed to both" : `with ${p.n.name}`}`} />;
                        })}
                      </ul>
                      {source && <p className="px-2 pb-1 pt-2 text-xs text-faint">A name chooses that person; the number lists the {byLetters ? "letters addressed to both" : "talks the two share"}.</p>}
                    </>
                  )}
              </div>
            </div>
          ) : (
            <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-4">
              <h2 className="h-card">Who was in the room</h2>
              {pParam && !sel && (
                <p role="status" className="mt-2 rounded-xl bg-raised/60 p-3 text-sm text-muted">
                  The address names “{pParam}”, who is not in the network: it holds the people with at least three letters and talks. <Link to={to.person(pParam)} className="text-accent underline">Open that person’s page</Link>
                </p>
              )}
              <p className="mt-2 text-sm text-muted">
                {nf(net.nodes.length)} people who appear at least three times in the letters and conversations. {byLetters
                  ? <>A line joins two people to whom one letter was addressed together, in {minW} or more letters; {nf(links.length)} such ties are drawn. Most letters have one recipient, so most people drift at the rim.</>
                  : <>A line joins two people who spoke in the same recorded talks; {nf(links.length)} such ties are drawn. Correspondents who were never recorded in conversation drift at the rim.</>}
              </p>
              <p className="mt-2 text-xs text-faint">
                {byLetters ? (lettersQ.isError ? "The list of letters could not be loaded: the ties are those of the generated index, and the letters behind a tie cannot be listed." : "A letter addressed to several people ties each two of them; every letter counts once.")
                  : perFile
                  ? "Talks are counted per transcript file here; a recording that is kept in two files counts twice."
                  : "A recording that the archive keeps in two transcript files counts once, with the speakers of either file."}
              </p>
              <p className="mt-2 text-sm text-muted">Select a circle for that person’s details. To zoom, use the buttons, pinch, or hold Ctrl (⌘ on a Mac) while scrolling; drag the background to move the picture and a circle to pull the web. On a touch screen, two fingers move and zoom.</p>
              <h3 className="label mb-1 mt-5 px-2">Most connected · {periodLabel}</h3>
              {hubs.length === 0 ? <p className="px-2 text-sm text-muted">{byLetters ? (!letterList && !lettersQ.isError ? "Counting the letters…" : "No shared letters in this period.") : "No shared conversations in this period."}</p>
                : <ul>{hubs.map((h) => <PersonRow key={h.n.id} name={h.n.name} value={h.d} max={hubs[0].d} color={colorOf(h.n)} sub="shared" onClick={() => chooseAndShow(h.n.id)} />)}</ul>}
            </div>
          )}
        </aside>
      </div>

      <p className="sr-only" aria-live="polite">{status}</p>
      <AllPeople nodes={net.nodes} ties={ties} minW={minW} unit={`${unit} together`} sel={sel} onChoose={chooseAndShow} />
    </>
  );
}

/* ---------------------------------------------------------------- correspondence heat-strip */
type Tip = { x: number; y: number; name: string; year: number; n: number } | null;
/** Letters to one person in one year, in five steps (the most in the index is 49). The lightest step is 40 % of the letters colour. */
const HEAT: { from: number; label: string; pct: number }[] = [
  { from: 1, label: "1", pct: 40 }, { from: 2, label: "2–4", pct: 54 }, { from: 5, label: "5–9", pct: 68 }, { from: 10, label: "10–19", pct: 84 }, { from: 20, label: "20 or more", pct: 100 },
];
const heatOf = (n: number) => { let p = HEAT[0].pct; for (const h of HEAT) if (n >= h.from) p = h.pct; return `color-mix(in oklab, var(--c-letters) ${p}%, var(--raised))`; };

const StripRow = memo(function StripRow({ row, rank, years, lo, hi, place, onTip, onOpen }: {
  row: CorrRow; rank: number; years: number[]; lo: number; hi: number; place?: string;
  onTip: (t: Tip) => void; onOpen: (slug: string) => void;
}) {
  return (
    <tr className="group cursor-pointer" onClick={() => onOpen(row.slug)}>
      <th scope="row" className="py-0.5 pr-2 text-left font-normal">
        <div className="flex items-baseline gap-2 max-sm:items-center">
          {/* a phone gives the place of the rank to the name */}
          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-faint max-sm:hidden">{rank}</span>
          <span className="min-w-0 flex-1">
            {/* on a phone the link is a flex box (44 px high); the name sits in a box of its own and wraps — never cut, also with wider text spacing (WCAG 1.4.12) */}
            <Link to={to.person(row.slug)} onClick={(e) => e.stopPropagation()} title={row.name} className="block text-sm text-ink hover:text-accent group-hover:text-accent max-sm:flex max-sm:min-h-11 max-sm:items-center">
              <span className="block min-w-0 [overflow-wrap:anywhere]">{row.name}</span>
            </Link>
            {place && <span className="hidden text-xs text-faint [overflow-wrap:anywhere] lg:block">mostly from {place}</span>}
          </span>
        </div>
      </th>
      {years.map((y) => {
        const n = row.byYear[String(y)] ?? 0;
        const inside = y >= lo && y <= hi;
        return (
          <td key={y} className="p-0">
            <div
              onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); onTip({ x: r.left + r.width / 2, y: r.top, name: row.name, year: y, n }); }}
              onMouseLeave={() => onTip(null)}
              className={cn("h-6 rounded-[4px] transition-opacity max-sm:h-11", !n && "bg-raised/50", !inside && "opacity-25")}
              style={n ? { background: heatOf(n) } : undefined}
            />
            <span className="sr-only">{n} in {y}</span>
          </td>
        );
      })}
      <td className="py-0.5 pl-2 text-right text-sm tabular-nums text-muted">{nf(row.total)}</td>
    </tr>
  );
});

function CorrespondenceStrip({ rows }: { rows: CorrRow[] }) {
  const navigate = useNavigate();
  const lens = useTimeLens();
  const places = usePlaces();
  const [sp, setParams] = useFilters();
  const sort: "total" | "first" = sp.get("sort") === "first" ? "first" : "total";
  const setSort = (s: "total" | "first") => setParams({ sort: s === "first" ? "first" : null });
  const [tip, setTip] = useState<Tip>(null);
  const years = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const r of rows) for (const y of Object.keys(r.byYear)) { lo = Math.min(lo, Number(y)); hi = Math.max(hi, Number(y)); }
    return lo <= hi ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : [];
  }, [rows]);
  const placeName = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p.name])), [places.data]);
  const sorted = useMemo(() => {
    const r = [...rows];
    if (sort === "first") r.sort((x, y) => (x.first ?? "9999").localeCompare(y.first ?? "9999") || y.total - x.total);
    else r.sort((x, y) => y.total - x.total || x.name.localeCompare(y.name));
    return r;
  }, [rows, sort]);
  const lo = yearOf(lens.from) ?? -Infinity, hi = yearOf(lens.to) ?? Infinity;
  const open = useCallback((slug: string) => navigate(to.person(slug)), [navigate]);
  const loose = rows.reduce((s, r) => s + r.undated, 0);

  return (
    <section className="mt-14" aria-labelledby="corr-h">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="corr-h" className="h-section">Who was written to, when, and how often</h2>
          <p className="mt-2 max-w-3xl text-muted">The {rows.length} people who received the most letters. Each cell is one year; the deeper the colour, the more letters that year.</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-1" role="group" aria-label="Sort recipients">
          <button type="button" aria-pressed={sort === "total"} onClick={() => setSort("total")} className={cn("tab max-sm:min-h-11", sort === "total" && "is-active")}>Most letters</button>
          <button type="button" aria-pressed={sort === "first"} onClick={() => setSort("first")} className={cn("tab max-sm:min-h-11", sort === "first" && "is-active")}>First letter</button>
        </div>
      </div>
      <div className="card p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
          <span className="label">Letters in a year</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-raised/50 ring-1 ring-inset ring-line" aria-hidden />none</span>
          {HEAT.map((h) => <span key={h.from} className="flex items-center gap-1.5 tabular-nums"><span className="size-3 rounded-[3px]" style={{ background: heatOf(h.from) }} aria-hidden />{h.label}</span>)}
          {(lens.from || lens.to) && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">years outside the time lens are dimmed</span>}
        </div>
        <table className="w-full table-fixed border-separate border-spacing-x-0.5 border-spacing-y-0.5">
          <caption className="sr-only">Letters per year to the {rows.length} most written-to people</caption>
          <thead>
            <tr className="text-xs text-faint">
              <th scope="col" className="w-[40%] pb-1 text-left font-normal sm:w-56">Recipient</th>
              {/* a phone has room for every other year ('67 '69 …): two-digit years side by side ran together */}
              {years.map((y) => (
                <th key={y} scope="col" className="pb-1 text-center font-normal tabular-nums">
                  <span className="sr-only">{y}</span>
                  <span aria-hidden className={cn("sm:hidden", (y - years[0]) % 2 === 1 && "invisible")}>{`’${String(y).slice(2)}`}</span>
                  <span aria-hidden className="hidden sm:inline">{y}</span>
                </th>
              ))}
              <th scope="col" className="w-11 pb-1 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => <StripRow key={r.slug} row={r} rank={i + 1} years={years} lo={lo} hi={hi} place={r.places[0] ? placeName.get(r.places[0][0]) : undefined} onTip={setTip} onOpen={open} />)}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-faint">
          A letter addressed to several of these people counts in the row of each.
          {loose > 0 && <> The totals include the letters without a full date ({nf(loose)} across these rows); those stand in no year.</>}
        </p>
      </div>
      {tip && (
        <div role="presentation" className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-e2" style={{ left: tip.x, top: tip.y - 6 }}>
          <div className="font-medium text-ink">{tip.name} · {tip.year}</div>
          <div className="tabular-nums text-muted">{tip.n === 0 ? "No letters" : `${tip.n} letter${tip.n === 1 ? "" : "s"}`}</div>
        </div>
      )}
    </section>
  );
}

export default function NetworkPage() {
  const net = useRecordingNet();
  const lectures = useLecturesWhen(true).data;
  const corr = useCorrespondence();
  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Letters", to: to.letters() }, { label: "People", to: to.people() }, { label: "Network" }]}
        eyebrow="People"
        title="Network"
        lede="The network of conversation and correspondence around Śrīla Prabhupāda, drawn from the record itself: who spoke in the same recorded talks, who received his letters, and how both changed from year to year."
        actions={<Link to={toConstellation()} className="btn max-sm:h-11"><Orbit className="size-4" />Constellation</Link>}
      />
      {net.isLoading ? <Loading label="Drawing the network…" /> : net.error || !net.data ? <ErrorState error={net.error ?? "The network index has not been generated yet (run scripts/build_graph.py)."} /> : <NetworkView net={net.data} lectures={lectures} perFile={net.perFile} />}
      {corr.data && corr.data.length > 0 && <CorrespondenceStrip rows={corr.data} />}
      {corr.error != null && !corr.isLoading && <div className="mt-10"><ErrorState error={corr.error} /></div>}
    </Page>
  );
}
