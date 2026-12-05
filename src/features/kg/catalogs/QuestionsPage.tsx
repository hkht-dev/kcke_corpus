import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CornerDownRight, Loader2, MessageCircleQuestion, Search, X } from "lucide-react";
import { Inline } from "@/components/RichText";
import { nf } from "@/components/ui";
import { kgTo } from "@/lib/kg";
import { fold } from "@/lib/refs";
import { ExplorerShell, useExplorer, type Explorer } from "./Explorer";
import { CardFoot, CardShell, VirtualGrid, useCatalogCtx } from "./parts";
import { contentTokens, pickRandom, tokenize, type Row } from "./lib";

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
        <h3 className="min-w-0 self-center text-pretty font-display text-[1.2rem] font-medium leading-snug text-ink [overflow-wrap:anywhere] sm:text-[1.35rem]">{highlight(it.title, tokens)}</h3>
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2">
          {it.text && (
            <p className="mt-2.5 flex gap-2 font-serif text-[1.03rem] leading-relaxed text-muted">
              <CornerDownRight className="mt-1.5 size-4 shrink-0 text-faint" aria-hidden />
              <span className="min-w-0"><span className="mr-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-faint">In brief</span><Inline text={it.text} /></span>
            </p>
          )}
          <CardFoot row={row} cta="Read the answer in context" />
        </div>
      </div>
    </CardShell>
  );
}

/** The librarian's desk: one large question box, with a line saying how much of the catalogue is already on the table. */
function AskBox({ ex }: { ex: Explorer }) {
  const ref = useRef<HTMLInputElement>(null);
  const L = ex.loaded;
  useEffect(() => { if (window.matchMedia?.("(pointer: fine)").matches && !ex.sp.get("pick")) ref.current?.focus({ preventScroll: true }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  // rotate real questions from the catalogue through the placeholder
  const [hint, setHint] = useState<string | null>(null);
  const has = L.rows.length > 0;
  useEffect(() => {
    if (!has) return;
    // a question that fits the box: about 22 characters on a phone, 64 on a wide screen
    const max = typeof window !== "undefined" && window.innerWidth < 640 ? 22 : 64;
    const next = () => { const short = pickRandom(L.rows.slice(0, 4000).filter((r) => r.it.title.length <= max)); if (short) setHint(short.it.title); };
    next();
    const h = setInterval(next, 6000);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [has, ex.shard]);
  const total = L.order.length;
  const domain = ex.shard ? ex.index?.shards.find((s) => s.key === ex.shard)?.label : null;
  return (
    <section className="mb-5 rounded-3xl border border-line bg-gradient-to-b from-accent-soft/35 to-surface p-4 sm:p-7" aria-label="Ask a question">
      <label htmlFor="kg-ask" className="block font-display text-xl font-semibold text-ink sm:text-2xl">What would you like to understand?</label>
      <p className="mt-1 text-sm text-muted">Type a few words{domain ? <> — searching within <span className="text-ink">{domain}</span></> : null}. Spelling without diacritics is fine.</p>
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-accent" aria-hidden />
        <input id="kg-ask" ref={ref} type="search" value={ex.text} onChange={(e) => ex.setText(e.target.value)} autoComplete="off" enterKeyHint="search"
          placeholder={hint ?? "Ask a question…"}
          className="h-14 w-full rounded-2xl border border-line bg-bg pl-12 pr-12 font-serif text-lg text-ink shadow-sm outline-none placeholder:text-faint focus:border-accent sm:h-16 sm:text-xl [&::-webkit-search-cancel-button]:hidden" />
        {ex.text && <button type="button" onClick={() => { ex.setText(""); ref.current?.focus(); }} aria-label="Clear the question" className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink"><X className="size-4" /></button>}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted" role="status" aria-live="polite">
        {L.busy && <Loader2 className="size-3.5 animate-spin text-accent" />}
        {ex.shard
          ? <>{nf(L.rows.length)} questions on this shelf.</>
          : L.busy
            ? <>{nf(L.rows.length)} questions on the desk from {L.done} of {total} subjects — the rest are being brought from the stacks.</>
            : L.paused
              ? <>{nf(L.rows.length)} questions on the desk from the {L.done} largest of {total} subjects. <button type="button" onClick={L.more} className="text-accent hover:underline">Bring the rest</button></>
              : <>{nf(L.rows.length)} questions on the desk, from all {total} subjects.</>}
      </p>
      {!ex.shard && L.busy && total > 0 && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Subjects loaded" aria-valuemin={0} aria-valuemax={total} aria-valuenow={L.done}>
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(3, ((L.done + L.failed) / total) * 100)}%` }} />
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
  const sample = (rows: Row[], n: number) => {
    if (searching || ex.f.sort !== "rel" || rows.length <= n) return rows.slice(0, n);
    const step = Math.max(1, Math.floor(rows.length / n)), off = Math.floor(seed * step);
    return Array.from({ length: n }, (_, i) => rows[(off + i * step) % rows.length]);
  };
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
              <h2 className="font-display text-xl font-semibold text-ink">{domain(key)}</h2>
              <Link to={`${kgTo.catalog("questions", key)}${ex.text ? `?q=${encodeURIComponent(ex.text)}` : ""}`} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted hover:text-accent">
                {searching ? `${nf(rows.length)} here` : `Browse ${nf(rows.length)}`}<ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {shown.map((r, i) => <QuestionCard key={r.id} row={r} tokens={tokens} className={!searching && i === 3 ? "hidden lg:block" : undefined} />)}
            </div>
            {searching && rows.length > shown.length && (
              <button type="button" onClick={() => setMore((m) => ({ ...m, [key]: (m[key] ?? 0) + 12 }))}
                className="mt-3 rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-muted hover:border-accent hover:text-accent">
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
  // the 4 largest subjects arrive first; the others follow in the background (up to a generous memory budget)
  const ex = useExplorer("questions", { strictTitle: true, eager: 4, budget: 250_000 });
  const tokens = useMemo(() => contentTokens(tokenize(ex.dq)), [ex.dq]);
  return (
    <ExplorerShell ex={ex} search={false} progress={false} rail={!!ex.shard || !ex.view.searched} hero={<AskBox ex={ex} />} card={(r) => <QuestionCard row={r} />}>
      {ex.shard ? (
        <div className="mx-auto max-w-4xl">
          <p className="mb-3 flex items-center gap-2 text-sm text-muted"><MessageCircleQuestion className="size-4 text-accent" />{ex.view.searched ? "Nearest questions first." : "Every question filed under this subject."}</p>
          <VirtualGrid key={ex.viewKey} items={ex.view.list} gap={14} getKey={(r) => r.id}
            estimate={(r) => 250 + Math.ceil((r.it.text?.length ?? 0) / 70) * 27} render={(r) => <QuestionCard row={r} tokens={tokens} />} />
        </div>
      ) : <Grouped ex={ex} tokens={tokens} />}
    </ExplorerShell>
  );
}
