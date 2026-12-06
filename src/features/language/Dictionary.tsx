import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { ArrowDownAZ, ArrowDownWideNarrow, ChevronRight } from "lucide-react";
import { getJSON, indexUrl, useDictIndex, useDictShard } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { DictEntry, DictShard } from "@/lib/types";
import { firstLetter, Gloss, hasEntries, Hit, letterName, LetterTabs, letterTabId, LooseNote, looseKeys, looseTyped, plainGloss, readQuery, ROMAN_INITIALS, SearchBox, shardOfTyped, squash, TranslitNote, VirtualList } from "./shared";

/** n = the number of verses whose word-for-word gives the word (a word given twice in one verse counts once);
 *  meanings = how many meanings it has (`mn` where the index lists fewer than there are); hitN = the count of the
 *  meaning found by the reverse lookup — in uses when `byUse` (the word's meanings are counted in uses, `u`), else in verses. */
interface Row { w: string; key: string; n: number; top: string; meanings: number; byUse: boolean; hitN?: number }
/** A word prepared for reverse lookup: its meanings with counts, and the same meanings diacritic-folded. */
interface MRow extends Row { m: [string, number][]; mf: string[] }
type Mode = "word" | "meaning";
type Sort = "az" | "freq";
const MODES: Mode[] = ["word", "meaning"];
const PANEL = "dict-panel";

const rowOf = (w: string, e: DictEntry): Row => ({ w, key: squash(w), n: e.n, top: e.m[0]?.[0] ?? "", meanings: e.mn ?? e.m.length, byUse: !!e.u });
function rowsOf(shard: DictShard): Row[] {
  return Object.entries(shard).map(([w, e]) => rowOf(w, e));
}
/** Folding ~300k meanings is the expensive part of reverse lookup — do it once per shard, not per keystroke or per loaded letter. */
const reverseCache = new WeakMap<DictShard, MRow[]>();
function reverseRows(shard: DictShard): MRow[] {
  let rows = reverseCache.get(shard);
  if (!rows) {
    rows = Object.entries(shard).map(([w, e]) => ({ ...rowOf(w, e), m: e.m, mf: e.m.map((x) => fold(plainGloss(x[0]))) }));
    reverseCache.set(shard, rows);
  }
  return rows;
}
const byAz = (a: Row, b: Row) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.w.localeCompare(b.w));
const byFreq = (a: Row, b: Row) => b.n - a.n || byAz(a, b);
const verses = (n: number) => (n === 1 ? "verse" : "verses");
/** How often the meaning found is given: "in 3 verses", or "12 times" where the word's meanings are counted in uses. */
const hitCount = (r: Row) => (r.hitN == null ? "" : r.byUse ? `${nf(r.hitN)} ${r.hitN === 1 ? "time" : "times"}` : `in ${nf(r.hitN)} ${verses(r.hitN)}`);

/** "Search in": one Tab stop, the arrow keys move the choice (a radio group). */
function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const group = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    onChange(next);
    group.current?.querySelector<HTMLButtonElement>(`[data-mode="${next}"]`)?.focus();
  };
  return (
    <div ref={group} role="radiogroup" aria-label="Search in" onKeyDown={onKeyDown} className="flex rounded-2xl border border-line bg-surface p-1 text-sm">
      {MODES.map((m) => (
        <button key={m} type="button" role="radio" data-mode={m} aria-checked={mode === m} tabIndex={mode === m ? 0 : -1} onClick={() => onChange(m)}
          className="tab flex-1 justify-center rounded-xl px-4 py-2 max-sm:min-h-11">
          {m === "word" ? "Sanskrit" : "Meanings"}
        </button>
      ))}
    </div>
  );
}

export default function Dictionary() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [tab, setTab] = useState((sp.get("l") ?? "a").toLowerCase());
  const [mode, setMode] = useState<Mode>(sp.get("in") === "meaning" ? "meaning" : "word");
  const [sort, setSort] = useState<Sort>("az");
  const index = useDictIndex();
  const counts = index.data?.letters;
  const settled = !!counts || index.isError;                  // the table of letters is here — or will not come

  const query = useMemo(() => readQuery(q), [q]);             // Devanagari is read as IAST: कृष्ण is searched as kṛṣṇa
  const sq = query.key;
  // A typed word opens the letter it begins with (an everyday spelling such as "Brindavan": the letter of the texts'
  // spelling, V). Without one the chosen letter is open — or, when that letter has no words (an unknown ?l= in the
  // address), the first letter that has.
  const letter = mode === "word" && sq ? shardOfTyped(query.text) : hasEntries(tab, counts) || !settled ? tab : firstLetter(counts);
  // The file of a letter is asked for only when it can exist: by the table of letters, and until that is here by the alphabet.
  const open = hasEntries(letter, counts);
  const undecided = !open && !settled;
  const shard = useDictShard(mode === "word" && open ? letter : undefined);

  // reverse lookup (English → Sanskrit) needs every letter: load all shards, shared with the per-letter cache
  const allLetters = useMemo(() => (counts ? Object.keys(counts).filter((l) => hasEntries(l, counts)) : index.isError ? ROMAN_INITIALS.split("") : []), [counts, index.isError]);
  const all = useQueries({
    queries: allLetters.map((l) => ({
      queryKey: ["index", `dict/${l}.json`], queryFn: () => getJSON<DictShard>(indexUrl(`dict/${l}.json`)),
      staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: mode === "meaning",
    })),
  });
  const allLoaded = all.filter((r) => r.data).length;
  const allDone = settled && all.every((r) => !r.isLoading);

  useEffect(() => {
    if (undecided) return;                                    // which letter is open is not known yet
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (mode === "meaning") next.set("in", "meaning"); else if (letter !== "a") next.set("l", letter);
    if (next.toString() !== sp.toString()) setSp(next, { replace: true, preventScrollReset: true });
  }, [q, letter, mode, undecided]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = "Sanskrit dictionary — Vāṇī Atlas"; }, []);

  const base = useMemo(() => (shard.data ? rowsOf(shard.data).sort(byAz) : []), [shard.data]);
  const everything = useMemo(() => {
    if (mode !== "meaning") return [];
    const out: MRow[] = [];
    for (const r of all) if (r.data) for (const row of reverseRows(r.data)) out.push(row);
    return out;
  }, [mode, allLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const f = fold(query.text);                                 // what the meanings are searched for
  // loose: nothing is written as typed, and the list shows what reads like it in the spelling of the texts
  const { rows, loose } = useMemo((): { rows: Row[]; loose: boolean } => {
    const list = (found: Row[], wide = false) => ({ rows: found, loose: wide });
    if (mode === "meaning") {
      if (f.length < 2) return list([]);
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
        if (rank < 3) hits.push({ r: { w: r.w, key: r.key, n: r.n, top: hit, meanings: r.meanings, byUse: r.byUse, hitN }, rank, weight });
      }
      return list(hits.sort((a, b) => a.rank - b.rank || b.weight - a.weight || byFreq(a.r, b.r)).map((x) => x.r));
    }
    if (query.unreadable) return list([]);                    // nothing of what was typed can be looked up: no list, a message
    if (!sq) return list(sort === "freq" ? [...base].sort(byFreq) : base);
    const exact: Row[] = [], prefix: Row[] = [], inside: Row[] = [];
    for (const r of base) {
      if (r.key === sq) exact.push(r); else if (r.key.startsWith(sq)) prefix.push(r); else if (r.key.includes(sq)) inside.push(r);
    }
    // Of the words that match once diacritics, hyphens and spaces are dropped, the word typed exactly comes first, then
    // the same letters in another case, then the same letters with other punctuation: "nṝṇām" before "nṛṇām",
    // "dekhi'" before "dekhi", "Viṣṇudāsa" before "viṣṇudāsa" (Array.sort keeps the order of the list among equals).
    const typed = query.text.normalize("NFC"), lower = typed.toLowerCase(), folded = fold(typed);
    const nearness = (r: Row) => (r.w === typed ? 0 : r.w.toLowerCase() === lower ? 1 : fold(r.w) === folded ? 2 : 3);
    exact.sort((a, b) => nearness(a) - nearness(b) || (sort === "freq" ? byFreq(a, b) : 0));
    if (sort === "freq") { prefix.sort(byFreq); inside.sort(byFreq); }
    if (exact.length || prefix.length || inside.length) return list([...exact, ...prefix, ...inside]);
    // Nothing under the letter is written as typed: compare in the forgiving key of search (A1b-19), so that an everyday
    // spelling finds the word as the texts spell it ("Krishna" kṛṣṇa, "shastra" śāstra, "Vrindavan" vṛndāvana): first
    // the words that read exactly like it, the most frequent first (kṛṣṇa before kṛṣṇā), then those that begin with it.
    const want = looseTyped(query.text);
    if (!want.length) return list([]);
    const keys = looseKeys(base, (r) => r.w);
    const same: Row[] = [], starts: Row[] = [], holds: Row[] = [];
    base.forEach((r, i) => {
      const k = keys[i];
      if (want.includes(k)) same.push(r); else if (want.some((t) => k.startsWith(t))) starts.push(r); else if (want.some((t) => k.includes(t))) holds.push(r);
    });
    same.sort(byFreq);
    if (sort === "freq") { starts.sort(byFreq); holds.sort(byFreq); }
    const found = [...same, ...starts, ...holds];
    return list(found, found.length > 0);
  }, [mode, f, sq, query.text, query.unreadable, base, everything, sort]);

  const maxN = useMemo(() => rows.reduce((m, r) => Math.max(m, r.n), 1), [rows]);
  const cloud = useMemo(() => {
    const top = (index.data?.top ?? []).slice(0, 70);
    if (!top.length) return [];
    const hi = Math.log(top[0][1]), lo = Math.log(top[top.length - 1][1]);
    return top.map(([w, n], i) => ({ w, n, i, size: 0.85 + ((Math.log(n) - lo) / Math.max(1e-9, hi - lo)) * 1.5 }))
      .sort((a, b) => fold(a.w).localeCompare(fold(b.w)));
  }, [index.data]);

  // choosing a letter clears a typed word that does not belong under it
  const pickTab = (l: string) => { setTab(l); if (mode === "word" && q && (!sq || shardOfTyped(query.text) !== l)) setQ(""); };
  // a letter the alphabet allows but the index has no file for (only possible while the table of letters is missing)
  const missing = mode === "word" && shard.isError && /^404\b/.test(String((shard.error as Error | null)?.message ?? ""));
  const loading = mode === "word" ? undecided || shard.isLoading : !allDone && everything.length === 0;
  const error = mode === "word" ? (missing ? null : shard.error) : (allDone && allLoaded === 0 ? all.find((r) => r.error)?.error : null);
  const name = letterName(letter);
  const fullText = <Link className="text-accent underline" to={to.search(query.text)}>search the full text</Link>;
  const tryMeanings = <button type="button" className="text-accent underline" onClick={() => setMode("meaning")}>meanings</button>;
  const empty: ReactNode = mode === "meaning"
    ? f.length < 2 ? "Type at least two letters of an English meaning."
      : <>No word has “{query.text}” in its meanings. You can also {fullText}.</>
    : query.unreadable ? <>Nothing in “{query.typed}” can be looked up here: the dictionary is searched in Roman letters — diacritics are optional — or in Devanagari.</>
    : !open || missing ? <>No Sanskrit word in the dictionary begins with “{name}”.{sq ? <> Try the {tryMeanings} instead, or {fullText}.</> : null}</>
    : <>No word under {name} matches “{query.text}”. Try the {tryMeanings} instead, or {fullText}.</>;

  return (
    <Page>
      <PageHeader eyebrow={index.data ? <>Language · <span className="tabular-nums">{nf(index.data.total)}</span> words</> : "Language"} title="Sanskrit dictionary"
        lede="Every word of the word-for-word synonyms in the verse books, with the meanings Śrīla Prabhupāda gave it and the verses where it appears."
        actions={<Link to={to.slokas()} className="btn">Śloka index</Link>} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <SearchBox value={q} onChange={setQ} label="Search the dictionary"
          placeholder={mode === "word" ? "krsna, dharma, atma… (diacritics optional)" : "soul, devotional service, time…"} />
        <ModeSwitch mode={mode} onChange={setMode} />
      </div>
      <TranslitNote query={query} />
      {loose && <LooseNote typed={query.text} />}

      {mode === "word" && (
        <div className="mt-4">
          {index.isError ? <p className="mb-2 text-sm text-faint">Letter counts are unavailable (the dictionary index could not be loaded).</p> : null}
          <LetterTabs value={letter} onChange={pickTab} counts={counts} counting={!index.isError} label="Dictionary letters" noun={["word", "words"]} panelId={PANEL} />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <div aria-live="polite">
          {mode === "meaning"
            ? f.length < 2
              ? <>Reverse lookup across the whole dictionary{!allDone && allLetters.length ? <> — loading letters <span className="tabular-nums">{allLoaded}/{allLetters.length}</span>…</> : null}</>
              : <><span className="tabular-nums text-ink">{nf(rows.length)}</span> words with “{query.text}” in their meanings{!allDone && allLetters.length ? <> (still loading, <span className="tabular-nums">{allLoaded}/{allLetters.length}</span> letters)</> : null}</>
            : query.unreadable || undecided ? null
              : shard.data ? <><span className="tabular-nums text-ink">{nf(rows.length)}</span> {sq ? <>of {nf(base.length)} </> : null}words under <span className="font-display text-ink">{name}</span></>
                : !open || missing ? <>No words under <span className="font-display text-ink">{name}</span></>
                  : null}
        </div>
        {mode === "word" && (
          <button type="button" onClick={() => setSort(sort === "az" ? "freq" : "az")} className="btn btn-sm max-sm:h-11"
            title={sort === "az" ? "Switch to most frequent first" : "Switch to alphabetical order"}>
            {sort === "az" ? <ArrowDownAZ aria-hidden className="size-4" /> : <ArrowDownWideNarrow aria-hidden className="size-4" />}
            <span><span className="sr-only">Sorted: </span>{sort === "az" ? "A–Z" : "Most frequent"}</span>
          </button>
        )}
      </div>

      <div className="mt-3" id={PANEL} role={mode === "word" ? "tabpanel" : undefined} aria-labelledby={mode === "word" ? letterTabId(PANEL, letter) : undefined}>
        {loading ? <Loading label="Loading words…" />
          : error ? <ErrorState error={error} />
          : rows.length === 0
            ? <div className="card"><Empty>{empty}</Empty></div>
            : (
              <VirtualList items={rows} label="Dictionary words" rowHeight={64} row={(r) => (
                <Link to={to.word(r.w)} className="group flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div lang="sa-Latn" className="truncate font-serif text-lg italic text-ink group-hover:text-accent">{mode === "word" ? <Hit text={r.w} q={sq} /> : r.w}</div>
                    <div className="truncate text-sm text-muted">{r.top ? <Gloss text={r.top} /> : "—"}{r.hitN != null ? <span className="text-faint"> · {hitCount(r)}</span> : r.meanings > 1 ? <span className="text-faint"> · +{nf(r.meanings - 1)} more</span> : null}</div>
                  </div>
                  <div className="w-24 shrink-0 text-right sm:w-28">
                    <div className="text-sm tabular-nums text-ink">{nf(r.n)}<span className="ml-1 text-xs text-faint">{verses(r.n)}</span></div>
                    {/* the bar is the word's share of the most frequent word in the list (linear) */}
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-verses" style={{ width: `max(2px, ${(r.n / maxN) * 100}%)` }} /></div>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />
                </Link>
              )} />
            )}
      </div>

      {/* drawn once the list above is here: drawn under its loading line, it would be pushed down when the list arrives */}
      {cloud.length > 0 && !loading && (
        <section className="mt-12" aria-labelledby="cloud-title">
          <div className="eyebrow">At a glance</div>
          <h2 id="cloud-title" className="h-section mt-1">The most frequent words</h2>
          <p className="mt-1 text-sm text-muted">Sized by the number of verses whose word-for-word gives the word. Select a word to see its meanings and verses.</p>
          <div className="card mt-4 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1 p-6">
            {cloud.map((c) => (
              <Link key={c.w} to={to.word(c.w)} lang="sa-Latn" title={`${c.w} — in ${nf(c.n)} ${verses(c.n)}`} style={{ fontSize: `${c.size}rem` }}
                className={cn("font-serif italic leading-snug transition-colors hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center",
                  c.i < 8 ? "font-semibold text-ink" : c.i < 28 ? "text-ink" : "text-muted")}>
                {c.w}
              </Link>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
