import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CornerDownRight, Loader2, MessageCircleQuestion, Search, X } from "lucide-react";
import { Inline } from "@/components/RichText";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getJSON } from "@/lib/data";
import { kgTo, kgUrl, type CatalogItem } from "@/lib/kg";
import { fold } from "@/lib/refs";
import { QuestionSwitch } from "@/features/lectures/QuestionSwitch";
import { useSeen } from "../asked/viz";
import { ExplorerShell, useExplorer, type Explorer } from "./Explorer";
import { CardFoot, CardShell, CardTitle, VirtualGrid, useCatalogCtx } from "./parts";
import { contentTokens, pickRandom, rowsOf, tokenize, type Row, type ShardInfo } from "./lib";

/** Mark the typed words inside a title, ignoring diacritics (so "krsna" lights up "Kṛṣṇa"). */
function highlight(text: string, tokens: string[]): ReactNode {
  if (!tokens.length) return text;
  let folded = ""; const at: number[] = [];
  for (let i = 0; i < text.length; i++) { const f = fold(text[i]); for (let j = 0; j < f.length; j++) at.push(i); folded += f; }
  const hits: [number, number][] = [];
  for (const t of tokens) { let from = 0; for (;;) { const i = folded.indexOf(t, from); if (i < 0) break; hits.push([at[i], at[i + t.length - 1] + 1]); from = i + t.length; } }
  if (!hits.length) return text;
  hits.sort((a, b) => a[0] - b[0]);
  const out: ReactNode[] = []; let pos = 0;
  hits.forEach(([s, e], n) => {
    if (e <= pos) return;
    const start = Math.max(s, pos);
    if (start > pos) out.push(text.slice(pos, start));
    out.push(<mark key={n} className="rounded bg-accent-soft px-0.5 text-ink">{text.slice(start, e)}</mark>);
    pos = e;
  });
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

/** A question with the gist of the answer and the way to the passage. The gist is an AI summary — the answer itself is in the source. */
export function QuestionCard({ row, tokens = [], className }: { row: Row; tokens?: string[]; className?: string }) {
  const { it } = row;
  return (
    <CardShell className={className}>
      {/* the mark and the question share the first line; on a phone the answer and the way to the source take the full
          width of the card below them, on wider screens they stay in the question's column */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-lg font-semibold text-accent" aria-hidden>?</span>
        {/* a question is a sentence: the reading serif, as in the Question atlas (design rule R9) */}
        <CardTitle sentence className="min-w-0 self-center text-pretty">{highlight(it.title, tokens)}</CardTitle>
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
          {it.text && (
            <p className="mt-2.5 flex gap-2 font-serif text-base leading-relaxed text-muted">
              <CornerDownRight className="mt-1.5 size-4 shrink-0 text-faint" aria-hidden />
              <span className="min-w-0"><span className="label mr-1.5 font-sans">In brief</span><Inline text={it.text} /></span>
            </p>
          )}
          <CardFoot row={row} cta="Read the answer in context" />
        </div>
      </div>
    </CardShell>
  );
}

/** The librarian's desk: one large question box, with a line saying how much of the catalogue is already on the table. */
function AskBox({ ex, samples }: { ex: Explorer; samples: Map<string, Row[]> }) {
  const ref = useRef<HTMLInputElement>(null);
  const L = ex.loaded;
  useEffect(() => { if (window.matchMedia?.("(pointer: fine)").matches && !ex.sp.get("pick")) ref.current?.focus({ preventScroll: true }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  // rotate real questions from the catalogue through the placeholder
  const [hint, setHint] = useState<string | null>(null);
  // from the questions on the desk; before any subject is read, from the few the index carries
  const pool = L.rows.length ? L.rows : [...samples.values()].flat();
  const has = pool.length > 0;
  useEffect(() => {
    if (!has) return;
    // a question that fits the box: about 22 characters on a phone, 64 on a wide screen
    const max = typeof window !== "undefined" && window.innerWidth < 640 ? 22 : 64;
    const next = () => { const short = pickRandom(pool.slice(0, 4000).filter((r) => r.it.title.length <= max)); if (short) setHint(short.it.title); };
    next();
    const h = setInterval(next, 6000);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has, ex.shard]);
  const total = L.order.length;
  const domain = ex.domain?.label ?? null;
  return (
    <section className="card mb-5 bg-gradient-to-b from-accent-soft/35 to-surface p-4 sm:p-6" aria-label="Ask a question">
      <label htmlFor="kg-ask" className="h-section block">What would you like to understand?</label>
      <p className="mt-1 text-sm text-muted">Type a few words{domain ? <> — searching within <span className="text-ink">{domain}</span></> : null}. Spelling without diacritics is fine.</p>
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-accent" aria-hidden />
        <input id="kg-ask" ref={ref} type="search" value={ex.text} onChange={(e) => ex.setText(e.target.value)} autoComplete="off" enterKeyHint="search"
          placeholder={hint ?? "Ask a question…"}
          className="h-14 w-full rounded-2xl border border-line bg-bg pl-12 pr-12 font-serif text-lg text-ink shadow-e1 outline-none placeholder:text-faint focus:border-accent sm:h-16 sm:text-xl [&::-webkit-search-cancel-button]:hidden" />
        {ex.text && <button type="button" onClick={() => { ex.setText(""); ref.current?.focus(); }} aria-label="Clear the question" className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink sm:right-3 sm:size-8"><X className="size-4" /></button>}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted" role="status" aria-live="polite">
        {L.busy && <Loader2 className="size-3.5 animate-spin text-accent motion-reduce:animate-none" aria-hidden />}
        {/* every figure here is the one the rest of the screen shows: counted from the files that are read, from the
            index for the others (review finding A5b-02); the subjects are read when they are needed (A9c-04) */}
        {ex.shard
          ? (L.done > 0 ? <>{nf(L.rows.length)} questions on this shelf.</> : L.busy ? <>Bringing this shelf from the stacks…</> : null)
          : L.complete
            ? <>{nf(L.rows.length)} questions on the desk, from all {total} subjects.</>
            : ex.needAll
              ? <>{nf(L.rows.length)} questions on the desk from {L.done} of {total} subjects — the rest are being brought from the stacks.</>
              : <>{nf(L.total)} questions in {total} subjects{L.done > 0 ? <>; {nf(L.rows.length)} of them on the desk, from {L.done} {L.done === 1 ? "subject" : "subjects"}</> : null}. Ask, and the others are brought from the stacks.{" "}
                  <button type="button" onClick={L.more} className="inline-flex min-h-11 items-center text-accent hover:underline sm:min-h-6">Bring them all now</button></>}
      </p>
      {!ex.shard && ex.needAll && L.busy && total > 0 && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Subjects loaded" aria-valuemin={0} aria-valuemax={total} aria-valuenow={L.done}>
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(3, ((L.done + L.failed) / total) * 100)}%` }} />
        </div>
      )}
    </section>
  );
}

/** A handful spread over a list, starting somewhere else on every visit (`seed`), rather than its first rows. */
function spread(rows: Row[], n: number, seed: number): Row[] {
  if (rows.length <= n) return rows;
  const step = Math.max(1, Math.floor(rows.length / n)), off = Math.floor(seed * step);
  return Array.from({ length: n }, (_, i) => rows[(off + i * step) % rows.length]);
}

/** The first view: the twelve largest subjects with four questions each. A subject's file is read when its section
    comes near the screen — and not at all where the index itself carries a few of its questions (review finding
    A9c-04: this page used to read all 34 files, 1.66 MB compressed, to show these 48 questions). */
function Subjects({ ex, samples, hold }: { ex: Explorer; samples: Map<string, Row[]>; /** the file of samples is on its way: no domain file is asked for meanwhile */ hold: boolean }) {
  const seed = useRef(Math.random()).current;
  const L = ex.loaded;
  const byShard = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of L.rows) { const g = m.get(r.shard); if (g) g.push(r); else m.set(r.shard, [r]); }
    return m;
  }, [L.rows]);
  return (
    <div className="space-y-9">
      <p className="text-sm text-muted">Not sure where to begin? Here are a few questions from each of the larger subjects.</p>
      {L.order.slice(0, 12).map((s) => <Subject key={s.key} ex={ex} s={s} rows={byShard.get(s.key) ?? samples.get(s.key)} seed={seed} hold={hold} />)}
    </div>
  );
}
function Subject({ ex, s, rows, seed, hold }: { ex: Explorer; s: ShardInfo; rows: Row[] | undefined; seed: number; hold: boolean }) {
  const { want, retry, status, countOf } = ex.loaded;
  const have = !!rows?.length;
  const reading = status.get(s.key) === "load";   // its file is on the way (a section further down is not asked for yet)
  const [ref, seen] = useSeen<HTMLElement>("250px");
  useEffect(() => { if (seen && !have && !hold) want(s.key); }, [seen, have, hold, want, s.key]);
  return (
    <section ref={ref} aria-label={s.label}>
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h2 className="h-section">{s.label}</h2>
        <Link to={kgTo.catalog("questions", s.key)} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs text-muted hover:text-accent sm:min-h-6">
          Browse {nf(countOf(s.key))}<ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {have ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {spread(rows!, 4, seed).map((r, i) => <QuestionCard key={r.id} row={r} className={i === 3 ? "hidden lg:block" : undefined} />)}
        </div>
      ) : status.get(s.key) === "err" ? (
        <p role="alert" className="py-6 text-sm text-muted">The questions of this subject could not be read. <button type="button" onClick={retry} className="inline-flex min-h-11 items-center text-accent hover:underline sm:min-h-6">Try again</button></p>
      ) : (
        /* placeholders as tall as the cards they stand for, so that only the sections really near the screen are read */
        <div role={reading ? "status" : undefined} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {reading && <span className="sr-only">Bringing the questions of {s.label}…</span>}
          {[0, 1, 2, 3].map((i) => <div key={i} aria-hidden className={cn("card h-64 animate-pulse bg-raised/40 motion-reduce:animate-none lg:h-60", i === 3 && "hidden lg:block")} />)}
        </div>
      )}
    </section>
  );
}

const STEP = 4;
function Grouped({ ex, tokens }: { ex: Explorer; tokens: string[] }) {
  const { domain } = useCatalogCtx();
  const searching = ex.view.searched;
  const [more, setMore] = useState<Record<string, number>>({});
  useEffect(() => { setMore({}); }, [ex.viewKey]);
  const seed = useRef(Math.random()).current;
  const groups = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const r of ex.view.list) { const g = m.get(r.shard); if (g) g.push(r); else m.set(r.shard, [r]); }
    // while searching: subjects with the best match first; otherwise the catalogue's own order
    return [...m.entries()];
  }, [ex.view.list]);
  // without a query, show a different handful from each shelf on every visit rather than the first rows of the file
  const sample = (rows: Row[], n: number) => (searching || ex.f.sort !== "rel" ? rows.slice(0, n) : spread(rows, n, seed));
  const shownGroups = searching ? groups : groups.slice(0, 12);
  return (
    <div className="space-y-9">
      <p className="text-sm text-muted" aria-live="polite">
        {searching
          ? ex.view.relaxed
            ? <>No question on the desk uses all of those words, so here are the nearest ones, by subject.</>
            : <>{nf(ex.view.list.length)} {ex.view.list.length === 1 ? "question touches" : "questions touch"} on this, across {nf(groups.length)} {groups.length === 1 ? "subject" : "subjects"} — nearest first.</>
          : <>Not sure where to begin? Here are a few questions from each of the larger subjects.</>}
      </p>
      {shownGroups.map(([key, rows]) => {
        // without a query: four from each subject on a two-column screen (no orphan card), three on one column
        const n = searching ? STEP + (more[key] ?? 0) : 4;
        const shown = sample(rows, n);
        return (
          <section key={key} aria-label={domain(key)}>
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <h2 className="h-section">{domain(key)}</h2>
              <Link to={`${kgTo.catalog("questions", key)}${ex.text ? `?q=${encodeURIComponent(ex.text)}` : ""}`} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs text-muted hover:text-accent sm:min-h-0">
                {searching ? `${nf(rows.length)} here` : `Browse ${nf(rows.length)}`}<ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {shown.map((r, i) => <QuestionCard key={r.id} row={r} tokens={tokens} className={!searching && i === 3 ? "hidden lg:block" : undefined} />)}
            </div>
            {searching && rows.length > shown.length && (
              <button type="button" onClick={() => setMore((m) => ({ ...m, [key]: (m[key] ?? 0) + 12 }))}
                className="btn btn-sm mt-3 max-sm:h-11">
                Show more from {domain(key)} ({nf(rows.length - shown.length)} left)
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function QuestionsPage() {
  // nothing is read at once: a subject when its section is near the screen, all of them when the reader asks or filters
  const ex = useExplorer("questions", { strictTitle: true, eager: 0 });
  const tokens = useMemo(() => contentTokens(tokenize(ex.dq)), [ex.dq]);
  const subjects = !ex.shard && !ex.needAll;
  /** a few questions of each of the larger subjects, in a small file the index may name (asked of the generator, request
      A9c-04): with it the first view reads no domain file at all; without it a subject's file is read when its section is near */
  /* the generator's shape: `sample` in each entry of the index's `shards` (read with the index, nothing more to fetch) */
  const inline = useMemo(() => {
    const m = new Map<string, Row[]>();
    for (const s of ex.index?.shards ?? []) if (Array.isArray(s.sample) && s.sample.length) { const rows = rowsOf(s.sample, s.key); if (rows.length) m.set(s.key, rows); }
    return m;
  }, [ex.index]);
  const named = ex.index?.samples;
  const samplesPath = !inline.size && typeof named === "string" && /^[a-z0-9_-]+\.json$/.test(named) ? `catalog/questions/${named}` : null;
  const samplesQ = useQuery({ queryKey: ["kg", samplesPath], queryFn: () => getJSON<Record<string, CatalogItem[]>>(kgUrl(samplesPath!)), enabled: !!samplesPath && subjects, staleTime: Infinity, retry: 0 });
  const fromFile = useMemo(() => {
    const m = new Map<string, Row[]>();
    const d = samplesQ.data;
    if (d && typeof d === "object") for (const [key, items] of Object.entries(d)) if (Array.isArray(items) && items.length) { const rows = rowsOf(items, key); if (rows.length) m.set(key, rows); }
    return m;
  }, [samplesQ.data]);
  const samples = inline.size ? inline : fromFile;
  return (
    <ExplorerShell ex={ex} search={false} progress={false} rail={!!ex.shard || !ex.view.searched} hero={<>{/* the three lists of questions, told apart (talks-ui, A10b-16) */}<QuestionSwitch here="answered" carry={{ q: ex.sp.get("q") }} className="mb-5" /><AskBox ex={ex} samples={samples} /></>} card={(r) => <QuestionCard row={r} />}
      bare={subjects} heading={!!ex.shard}>
      {ex.shard ? (
        <div className="mx-auto max-w-4xl">
          <p className="mb-3 flex items-center gap-2 text-sm text-muted"><MessageCircleQuestion className="size-4 text-accent" />{ex.view.searched ? "Nearest questions first." : "Every question filed under this subject."}</p>
          <VirtualGrid key={ex.viewKey} items={ex.view.list} gap={14} getKey={(r) => r.id}
            estimate={(r) => 250 + Math.ceil((r.it.text?.length ?? 0) / 70) * 27} render={(r) => <QuestionCard row={r} tokens={tokens} />} />
        </div>
      ) : subjects ? <Subjects ex={ex} samples={samples} hold={!!samplesPath && samplesQ.isLoading} /> : <Grouped ex={ex} tokens={tokens} />}
    </ExplorerShell>
  );
}
