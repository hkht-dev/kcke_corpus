import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { ArrowDownAZ, ArrowDownWideNarrow, ChevronRight } from "lucide-react";
import { getJSON, indexUrl, useDictIndex, useDictShard } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { DictShard } from "@/lib/types";
import { Hit, LETTERS, LetterTabs, SearchBox, shardOf, squash, VirtualList } from "./shared";

interface Row { w: string; key: string; n: number; top: string; meanings: number; hitN?: number }
/** A word prepared for reverse lookup: its meanings with counts, and the same meanings diacritic-folded. */
interface MRow extends Row { m: [string, number][]; mf: string[] }
type Mode = "word" | "meaning";
type Sort = "az" | "freq";

function rowsOf(shard: DictShard): Row[] {
  return Object.entries(shard).map(([w, e]) => ({ w, key: squash(w), n: e.n, top: e.m[0]?.[0] ?? "", meanings: e.m.length }));
}
/** Folding ~300k meanings is the expensive part of reverse lookup — do it once per shard, not per keystroke or per loaded letter. */
const reverseCache = new WeakMap<DictShard, MRow[]>();
function reverseRows(shard: DictShard): MRow[] {
  let rows = reverseCache.get(shard);
  if (!rows) {
    rows = Object.entries(shard).map(([w, e]) => ({ w, key: squash(w), n: e.n, top: e.m[0]?.[0] ?? "", meanings: e.m.length, m: e.m, mf: e.m.map((x) => fold(x[0])) }));
    reverseCache.set(shard, rows);
  }
  return rows;
}
const byAz = (a: Row, b: Row) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.w.localeCompare(b.w));
const byFreq = (a: Row, b: Row) => b.n - a.n || byAz(a, b);

export default function Dictionary() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [tab, setTab] = useState(sp.get("l") ?? "a");
  const [mode, setMode] = useState<Mode>(sp.get("in") === "meaning" ? "meaning" : "word");
  const [sort, setSort] = useState<Sort>("az");
  const index = useDictIndex();

  const sq = squash(q);
  // typing a word whose first letter differs from the open tab loads that letter's shard
  const letter = mode === "word" && sq ? shardOf(q) : tab;
  // letters with no words have no shard file — do not request it
  const exists = !index.data || !!index.data.letters[letter];
  const shard = useDictShard(mode === "word" && exists ? letter : undefined);

  // reverse lookup (English → Sanskrit) needs every letter: load all shards, shared with the per-letter cache
  const allLetters = useMemo(() => (index.data ? Object.keys(index.data.letters) : [...LETTERS, "_"]), [index.data]);
  const all = useQueries({
    queries: allLetters.map((l) => ({
      queryKey: ["index", `dict/${l}.json`], queryFn: () => getJSON<DictShard>(indexUrl(`dict/${l}.json`)),
      staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: mode === "meaning",
    })),
  });
  const allLoaded = all.filter((r) => r.data).length;
  const allDone = all.every((r) => !r.isLoading);

  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (mode === "meaning") next.set("in", "meaning"); else if (letter !== "a") next.set("l", letter);
    if (next.toString() !== sp.toString()) setSp(next, { replace: true, preventScrollReset: true });
  }, [q, letter, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = "Sanskrit dictionary — Vāṇī Atlas"; }, []);

  const base = useMemo(() => (shard.data ? rowsOf(shard.data).sort(byAz) : []), [shard.data]);
  const everything = useMemo(() => {
    if (mode !== "meaning") return [];
    const out: MRow[] = [];
    for (const r of all) if (r.data) for (const row of reverseRows(r.data)) out.push(row);
    return out;
  }, [mode, allLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    if (mode === "meaning") {
      const f = fold(q.trim());
      if (f.length < 2) return [];
      const whole = new RegExp(`(^|[^a-z])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`);
      // rank: 0 a meaning IS the query · 1 the query is a whole word of a meaning · 2 it is part of a word;
      // within a rank, words that are translated this way most often come first
      const hits: { r: Row; rank: number; weight: number }[] = [];
      for (const r of everything) {
        let rank = 3, weight = 0, hit = "", hitN = 0;
        for (let i = 0; i < r.mf.length; i++) {
          const m = r.mf[i];
          if (!m.includes(f)) continue;
          const k = m === f ? 0 : whole.test(m) ? 1 : 2;
          const c = r.m[i][1];
          if (k < rank) { rank = k; weight = c; hit = r.m[i][0]; hitN = c; }
          else if (k === rank) { weight += c; if (c > hitN) { hit = r.m[i][0]; hitN = c; } }
        }
        if (rank < 3) hits.push({ r: { w: r.w, key: r.key, n: r.n, top: hit, meanings: r.meanings, hitN }, rank, weight });
      }
      return hits.sort((a, b) => a.rank - b.rank || b.weight - a.weight || byFreq(a.r, b.r)).map((x) => x.r);
    }
    if (!sq) return sort === "freq" ? [...base].sort(byFreq) : base;
    const exact: Row[] = [], prefix: Row[] = [], inside: Row[] = [];
    for (const r of base) {
      if (r.key === sq) exact.push(r); else if (r.key.startsWith(sq)) prefix.push(r); else if (r.key.includes(sq)) inside.push(r);
    }
    if (sort === "freq") { prefix.sort(byFreq); inside.sort(byFreq); }
    return [...exact, ...prefix, ...inside];
  }, [mode, q, sq, base, everything, sort]);

  const maxN = useMemo(() => rows.reduce((m, r) => Math.max(m, r.n), 1), [rows]);
  const cloud = useMemo(() => {
    const top = (index.data?.top ?? []).slice(0, 70);
    if (!top.length) return [];
    const hi = Math.log(top[0][1]), lo = Math.log(top[top.length - 1][1]);
    return top.map(([w, n], i) => ({ w, n, i, size: 0.85 + ((Math.log(n) - lo) / Math.max(1e-9, hi - lo)) * 1.5 }))
      .sort((a, b) => fold(a.w).localeCompare(fold(b.w)));
  }, [index.data]);

  const pickTab = (l: string) => { setTab(l); if (mode === "word" && sq && shardOf(q) !== l) setQ(""); };
  const loading = mode === "word" ? shard.isLoading : !allDone && everything.length === 0;
  const error = mode === "word" ? shard.error : (allDone && allLoaded === 0 ? all.find((r) => r.error)?.error : null);

  return (
    <Page>
      <PageHeader eyebrow="Language" title="Sanskrit dictionary"
        lede={<>Every word of the word-for-word synonyms in the verse books, with the meanings Śrīla Prabhupāda gave it and the verses where it appears{index.data ? <> — <span className="tabular-nums text-ink">{nf(index.data.total)}</span> words.</> : "."}</>}
        actions={<Link to={to.slokas()} className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted hover:border-accent/60 hover:text-accent">Śloka index</Link>} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <SearchBox value={q} onChange={setQ} label="Search the dictionary"
          placeholder={mode === "word" ? "krsna, dharma, atma… (diacritics optional)" : "soul, devotional service, time…"} />
        <div role="radiogroup" aria-label="Search in" className="flex rounded-2xl border border-line bg-surface p-1 text-sm">
          {(["word", "meaning"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={cn("flex-1 rounded-xl px-4 py-2 transition-colors", mode === m ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-ink")}>
              {m === "word" ? "Sanskrit" : "Meanings"}
            </button>
          ))}
        </div>
      </div>

      {mode === "word" && (
        <div className="mt-4">
          {index.isError ? <p className="mb-2 text-sm text-faint">Letter counts are unavailable (the dictionary index could not be loaded).</p> : null}
          <LetterTabs value={letter} onChange={pickTab} counts={index.data?.letters} label="Dictionary letters" />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <div aria-live="polite">
          {mode === "meaning"
            ? fold(q.trim()).length < 2
              ? <>Reverse lookup across the whole dictionary{!allDone ? <> — loading letters <span className="tabular-nums">{allLoaded}/{allLetters.length}</span>…</> : null}</>
              : <><span className="tabular-nums text-ink">{nf(rows.length)}</span> words with “{q.trim()}” in their meanings{!allDone ? <> (still loading, <span className="tabular-nums">{allLoaded}/{allLetters.length}</span> letters)</> : null}</>
            : shard.data
              ? <><span className="tabular-nums text-ink">{nf(rows.length)}</span> {sq ? <>of {nf(base.length)} </> : null}words under <span className="font-display text-ink">{letter === "_" ? "#" : letter.toUpperCase()}</span></>
              : null}
        </div>
        {mode === "word" && (
          <button type="button" onClick={() => setSort(sort === "az" ? "freq" : "az")} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 hover:text-ink"
            aria-label={sort === "az" ? "Sorted alphabetically. Switch to most frequent first" : "Sorted by frequency. Switch to alphabetical"}>
            {sort === "az" ? <ArrowDownAZ className="size-4" /> : <ArrowDownWideNarrow className="size-4" />}{sort === "az" ? "A–Z" : "Most frequent"}
          </button>
        )}
      </div>

      <div className="mt-3">
        {loading ? <Loading label="Loading words…" />
          : error ? <ErrorState error={error} />
          : rows.length === 0
            ? <div className="card"><Empty>{mode === "meaning" && fold(q.trim()).length < 2 ? "Type at least two letters of an English meaning." : <>No word matches “{q.trim()}”.{mode === "word" ? <> Try the <button type="button" className="text-accent underline" onClick={() => setMode("meaning")}>meanings</button> instead.</> : null}</>}</Empty></div>
            : (
              <VirtualList items={rows} label="Dictionary words" rowHeight={64} row={(r) => (
                <Link to={to.word(r.w)} className="group flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div lang="sa-Latn" className="truncate font-serif text-lg italic text-ink group-hover:text-accent">{mode === "word" ? <Hit text={r.w} q={sq} /> : r.w}</div>
                    <div className="truncate text-sm text-muted">{r.top || "—"}{r.hitN != null ? <span className="text-faint"> · {nf(r.hitN)}×</span> : r.meanings > 1 ? <span className="text-faint"> · +{r.meanings - 1} more</span> : null}</div>
                  </div>
                  <div className="w-20 shrink-0 text-right sm:w-28">
                    <div className="text-sm tabular-nums text-ink">{nf(r.n)}<span className="ml-1 text-xs text-faint">×</span></div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-verses" style={{ width: `${Math.max(3, (Math.log(r.n + 1) / Math.log(maxN + 1)) * 100)}%` }} /></div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-faint group-hover:text-accent" />
                </Link>
              )} />
            )}
      </div>

      {cloud.length > 0 && (
        <section className="mt-12" aria-labelledby="cloud-title">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">At a glance</div>
          <h2 id="cloud-title" className="mt-1 font-display text-2xl font-semibold tracking-tight">The most frequent words</h2>
          <p className="mt-1 text-sm text-muted">Sized by how often each word occurs in the synonyms. Select a word to see its meanings and verses.</p>
          <div className="card mt-4 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1 p-5 sm:p-8">
            {cloud.map((c) => (
              <Link key={c.w} to={to.word(c.w)} lang="sa-Latn" title={`${c.w} — ${nf(c.n)} occurrences`} style={{ fontSize: `${c.size}rem` }}
                className={cn("font-serif italic leading-snug transition-colors hover:text-accent", c.i < 8 ? "text-verses" : c.i < 28 ? "text-ink" : "text-muted")}>
                {c.w}
              </Link>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
