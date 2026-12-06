/**
 * /meaning — search by meaning. A thought in the reader's own words; passages from the verses and purports, the talks,
 * the letters and the books ranked four fifths by the words of the thought they use and one fifth by related words,
 * computed in this browser from the files of /index/sem (src/features/sem/engine.ts; method and measurements in
 * docs/SEM_NOTES.md). The address carries the thought (?q=) and the collections (?kind=verse,talk): every search is a
 * step of the browser's history.
 *
 * What the page promises is what was measured (review of 6 Dec 2026): the first sentence says how the ranking is made;
 * a thought of which no passage holds half says "No close passage" instead of "closest first", and every card names
 * the reader's words it has; a work appears once (its other passages fold under its card) and the collections take
 * turns while they are about equally close; the excerpt is one continuous piece around the closest sentence; a card
 * opens its text at that sentence (arrive.ts).
 */
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { ErrorState, Page, PageHeader, Skeleton, Spinner, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { corpusUrl, getJSON } from "@/lib/data";
import { to } from "@/lib/refs";
import { usePageTitle } from "@/features/shell/title";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { useLensFilter } from "@/features/shell/TimeLens";
import { withMark } from "./arrive";
import { arrange, cardKey, closestSentences, KINDS, unitsOf, type Card, type Excerpt, type Manifest, type SemKind } from "./core";
import { describe, isMissing, loadLeads, loadManifest, loadSearch, loadUnits, search, textOf, type SearchCore, type SearchResult, type UnitInfo } from "./engine";
import CloseInMeaning from "./CloseInMeaning";
import { Emph, KIND_META, KindBadge, NeighbourList, NeighbourSkeleton, subLine, useInView, useNeighbours } from "./ui";

/** Thoughts that show what the page is for (each checked against the shipped files: its first passages are on it). */
const EXAMPLES = [
  "pleasure and pain come and go like summer and winter",
  "why do I keep failing to control my mind",
  "two drunken brothers who attacked a holy man and were forgiven",
  "is it wrong to kill animals for food",
  "should people move out of the big towns and grow their own food",
  "how tiny is the spark of life inside us",
];
const STEP = 10;
const MAX = 50;
/** A phone: the on-screen keyboard leaves a short window (375 × 450 in the review, finding A13-13). */
const phone = () => window.matchMedia("(max-width: 639.98px)").matches;

const readKinds = (sp: URLSearchParams): SemKind[] => {
  const v = (sp.get("kind") ?? "").toLowerCase().split(",").map((s) => s.trim().replace(/s$/, ""));
  return KINDS.filter((k) => v.includes(k));
};
/** ?like=verse:BG_2_13 · talk:<id> · talk:<id>#3 · letter:<id> · book:<chapter stem> — the passages close to one text. */
function readLike(v: string | null): { kind: SemKind; id: string; seg: number | null } | null {
  const m = /^(verse|talk|letter|book):([^#]+)(?:#(\d+))?$/.exec((v ?? "").trim());
  return m ? { kind: m[1] as SemKind, id: m[2], seg: m[3] ? Number(m[3]) : null } : null;
}
const mb = (bytes: number) => (bytes / 1e6).toFixed(1);
const pct = (x: unknown) => (typeof x === "number" ? `${Math.round(x * 100)}%` : "—");
const wordSearch = (q: string) => `/search${q ? `?q=${encodeURIComponent(q)}` : ""}`;

type Run =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; res: SearchResult; core: SearchCore }
  | { status: "error"; error: unknown };

/** The searches of this visit (at most RECENT, the oldest goes first), with how many of their passages were shown.
 *  Coming back to a list (Back) draws it from here in the first render, as tall as it was, so the browser returns to
 *  the place the reader left; a search run again would leave the page short for a moment and that place would be lost. */
const RECENT = 12;
const recent = new Map<string, { res: SearchResult; core: SearchCore; shown: number }>();
function remember(key: string, res: SearchResult, core: SearchCore) {
  const shown = recent.get(key)?.shown ?? STEP;
  recent.delete(key);
  recent.set(key, { res, core, shown });
  while (recent.size > RECENT) recent.delete(recent.keys().next().value as string);
}

/** The search for the thought in the address; the last finished one stays on screen while the next one runs. */
function useMeaning(q: string, kinds: SemKind[], warm: boolean) {
  const [run, setRun] = useState<Run>({ status: "idle" });
  const [core, setCore] = useState<SearchCore | null>(null);
  const [attempt, setAttempt] = useState(0);
  const kindKey = kinds.join(",");
  const key = `${q}|${kindKey}`;
  // the files are fetched from the reader's first keystroke (or with the thought an address carries), so they are
  // usually here by the time a thought has been typed — a reader who only looks at the page downloads nothing
  useEffect(() => {
    if (!warm) return;
    let live = true;
    loadSearch().then((c) => { if (live) setCore(c); }, () => undefined);
    return () => { live = false; };
  }, [attempt, warm]);
  useEffect(() => {
    if (!q) { setRun({ status: "idle" }); return; }
    const kept = recent.get(key);
    if (kept) { setCore(kept.core); setRun({ status: "ready", res: kept.res, core: kept.core }); return; }
    let live = true;
    setRun((r) => (r.status === "ready" ? r : { status: "loading" }));
    Promise.all([search(q, { kinds: kindKey ? (kindKey.split(",") as SemKind[]) : undefined, k: MAX }), loadSearch()]).then(
      ([res, c]) => { if (live) { remember(key, res, c); setCore(c); setRun({ status: "ready", res, core: c }); } },
      (error: unknown) => { if (live) setRun({ status: "error", error }); },
    );
    return () => { live = false; };
  }, [q, kindKey, key, attempt]);
  // a search of this visit is drawn in the same render as the address that asks for it (see `recent`)
  const kept = q ? recent.get(key) : undefined;
  const now: Run = (run.status === "ready" && run.res.query === q && run.res.kinds === kindKey) || !kept ? run : { status: "ready", res: kept.res, core: kept.core };
  const busy = !!q && !(now.status === "ready" && now.res.query === q && now.res.kinds === kindKey) && now.status !== "error";
  return { run: now, core: core ?? kept?.core ?? null, busy, retry: () => setAttempt((a) => a + 1) };
}

/** The keys this page handles itself, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [
  { keys: ["/"], label: "Go to the search box" },
  { keys: ["↓"], label: "Next result" }, { keys: ["↑"], label: "Previous result" }, { keys: ["Esc"], label: "Back to the search box" },
];

export default function SemPage() {
  const [sp, setSp] = useSearchParams();
  const urlQ = (sp.get("q") ?? "").trim();
  const kinds = useMemo(() => readKinds(sp), [sp]);
  const like = useMemo(() => readLike(sp.get("like")), [sp]);
  const [text, setText] = useState(urlQ);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const lens = useLensFilter();
  const { run, core, busy, retry } = useMeaning(urlQ, kinds, !!urlQ || !!text.trim());
  const man = useQuery({ queryKey: ["sem", "manifest"], queryFn: loadManifest, staleTime: Infinity, retry: (n, e) => !isMissing(e) && n < 1 });
  const missing = isMissing(man.error) || (run.status === "error" && isMissing(run.error));

  usePageTitle(urlQ && `“${urlQ}”`, "Search by meaning");

  // address → box (back / forward); a new thought or another choice of collections starts at the top of the list, one
  // of this visit (Back) with as many passages shown as when the reader left it
  const kindKey = kinds.join(",");
  const listKey = `${urlQ}|${kindKey}`;
  const [shownBy, setShownBy] = useState<Record<string, number>>({});
  const shown = shownBy[listKey] ?? recent.get(listKey)?.shown ?? STEP;
  const showMore = () => {
    const n = shown + STEP;
    setShownBy((m) => ({ ...m, [listKey]: n }));
    const r = recent.get(listKey);
    if (r) r.shown = n;
  };
  useEffect(() => { setText(urlQ); }, [urlQ]);
  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);
  // "/" focuses the box from anywhere on the page
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable))) { e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /** A new thought is a new step in the browser's history (back returns to the previous thought). On a phone the page
   *  stays where the box was lifted to (below), so that the first passages show above the keyboard; elsewhere a new
   *  thought starts at the top. */
  const submit = (q: string) => {
    const next = q.trim().replace(/\s+/g, " ");
    setText(next);
    if (next === urlQ) return;
    setSp((prev) => { const n = new URLSearchParams(prev); n.delete("like"); if (next) n.set("q", next); else n.delete("q"); return n; }, { preventScrollReset: phone() });
  };
  // the collections narrow the same list: the page keeps its place
  const setKinds = (ks: SemKind[]) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    if (ks.length && ks.length < KINDS.length) n.set("kind", ks.join(",")); else n.delete("kind");
    return n;
  }, { replace: true, preventScrollReset: true });
  /** On a phone, a tap in the box lifts it to just under the header, so that the count and the first passages show
   *  above the keyboard (finding A13-13; the same as /search). On every tap, not on focus: the box takes the focus by
   *  itself when the page opens, so the reader's first tap brings no focus event. */
  const lift = () => {
    if (!phone()) return;
    window.setTimeout(() => {
      const el = boxRef.current;
      if (!el) return;
      const head = document.querySelector('[data-shell="header"]')?.getBoundingClientRect().bottom ?? 56;
      const top = el.getBoundingClientRect().top + window.scrollY - Math.max(0, head) - 8;
      if (top > window.scrollY + 4) window.scrollTo({ top, behavior: "auto" });
    }, 250);
  };
  const toggleKind = (k: SemKind) => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : KINDS.filter((x) => x === k || kinds.includes(x)));

  // keyboard: ↓ from the box to the first passage, ↑/↓ between passages, Esc back to the box, Enter opens (a link)
  const focusItem = (i: number) => {
    const items = listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]");
    if (!items?.length) return;
    if (i < 0) { inputRef.current?.focus(); return; }
    items[Math.min(i, items.length - 1)].focus();
  };
  const onBoxKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); focusItem(0); }
    else if (e.key === "Escape" && text) { e.preventDefault(); setText(""); }
  };
  const onListKey = (e: ReactKeyboardEvent<HTMLOListElement>) => {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      // at the last passage shown: show the next ten and move on once they are drawn
      if (i === items.length - 1 && run.status === "ready" && shown < run.res.hits.length) { showMore(); setTimeout(() => focusItem(i + 1), 0); }
      else focusItem(i + 1);
    }
    else if (e.key === "ArrowUp") { e.preventDefault(); focusItem(i - 1); }
    else if (e.key === "Escape") { e.preventDefault(); inputRef.current?.focus(); }
  };

  const ready = run.status === "ready" ? run : null;
  const firstBytes = man.data?.first_query.gzip;
  // on a phone the lede gives way to the box and the first passages (A13-13); the note under the box still says how
  // the ranking is made
  const header = (
    <PageHeader eyebrow="Discover" title="Search by meaning" className="mb-4 sm:mb-8 max-sm:[&>p]:hidden"
      lede="Type a thought in your own words. Passages from the verses and purports, the talks, the letters and the books come back ranked mostly by the words of your thought that they use, and a little by related words." />
  );

  // the index is not on the server yet: say so, and ask for nothing more
  // the two search pages are one section and keep one width (R1, finding A9d-01); the passages keep their measure
  if (missing) {
    return (
      <Page wide>
        {header}
        <div role="status" className="card p-5 text-sm text-muted sm:p-6" data-sem-missing>
          <p className="font-medium text-ink">Search by meaning is being prepared.</p>
          <p className="mt-1">Until it is ready, <Link to={wordSearch(urlQ)} className="text-accent underline-offset-4 hover:underline">word search</Link> finds passages by their words.</p>
        </div>
      </Page>
    );
  }

  return (
    <Page wide>
      {header}

      <form ref={boxRef} role="search" aria-label="Search by meaning" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface pl-4 pr-2 shadow-e1 transition-colors focus-within:border-accent">
          {busy ? <Loader2 aria-hidden className="size-5 shrink-0 animate-spin text-accent" /> : <Search aria-hidden className="size-5 shrink-0 text-faint" />}
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onBoxKey} onClick={lift}
            type="search" inputMode="search" enterKeyHint="search" autoComplete="off" autoFocus
            aria-label="A thought, in your own words" placeholder="A thought, in your own words"
            className="h-14 w-full min-w-0 bg-transparent text-lg text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" />
          {text && (
            <button type="button" aria-label="Clear" onClick={() => { setText(""); inputRef.current?.focus(); }}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink sm:size-9">
              <X aria-hidden className="size-4" />
            </button>
          )}
          <button type="submit" className="btn btn-primary h-11 shrink-0 px-4">Search</button>
        </div>
      </form>

      <p className="measure mt-2 text-sm text-muted" data-sem-note>
        Four fifths of the ranking is how many of your words a passage uses (or words of the same root), one fifth is
        related words learnt from these texts — a statistical ranking computed on this device, not an interpretation.
        For exact words, names and phrases, and for letters, <Link to={wordSearch(urlQ)} className="text-accent underline-offset-4 hover:underline">word search</Link> is
        better.
      </p>
      {/* the time lens is declined here, and said so (finding A13-25): verses and book passages carry no date */}
      {lens.active && (
        <p className="measure mt-1 text-sm text-muted" data-sem-lens>
          Search by meaning covers all years; the time lens ({lens.label}) does not narrow it.
        </p>
      )}

      {(urlQ || !like) && (
        <div role="group" aria-label="Collections" className="scrollbar-thin -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          <button type="button" aria-pressed={!kinds.length} onClick={() => setKinds([])} className={chip(!kinds.length)} data-kind-chip="all">All</button>
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kinds.includes(k)} onClick={() => toggleKind(k)} className={chip(kinds.includes(k))} data-kind-chip={k}>
              <span aria-hidden className={cn("size-2 rounded-full", KIND_META[k].dot)} />{KIND_META[k].plural}
            </button>
          ))}
        </div>
      )}

      <section aria-label="Passages" className="mt-6 min-h-[50dvh]">
        {!urlQ && like && <Like like={like} />}
        {!urlQ && !like && <Welcome onPick={(q) => submit(q)} man={man.data} />}

        {urlQ && run.status === "loading" && (
          core
            ? <Loading label="Searching…" />
            : (
              <div role="status" className="card flex items-start gap-3 p-5 text-sm text-muted" data-sem-loading>
                <Spinner className="mt-0.5" />
                <span>Loading the meaning index{firstBytes ? <> — about {mb(firstBytes)} MB, once per visit</> : null}. The ranking is then computed on this device.</span>
              </div>
            )
        )}

        {urlQ && run.status === "error" && <div data-sem-error><ErrorState error={run.error} title="Search by meaning could not run." onRetry={retry} /></div>}

        {urlQ && ready && <Results key={`${ready.res.query}|${ready.res.kinds}`} res={ready.res} core={ready.core} shown={shown} more={showMore} listRef={listRef} onListKey={onListKey} stale={busy} />}
      </section>
    </Page>
  );
}

const chip = (on: boolean) => cn(
  "flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent sm:h-9",
  on ? "border-accent/50 bg-accent-soft text-accent [&_.text-faint]:text-muted" : "border-line bg-surface text-muted hover:text-ink",
);

function Loading({ label }: { label: string }) {
  return <div role="status" className="flex items-center gap-2.5 py-10 text-sm text-muted"><Spinner />{label}</div>;
}

/* ------------------------------------------------------------------------------------------------ ?like= */
function Like({ like }: { like: { kind: SemKind; id: string; seg: number | null } }) {
  const units = useQuery({ queryKey: ["sem", "units"], queryFn: loadUnits, staleTime: Infinity, retry: (n, e) => !isMissing(e) && n < 1 });
  const src = useMemo(() => {
    if (!units.data) return null;
    const us = unitsOf(units.data.table, like.kind, like.id, like.seg);
    return us.length ? describe(units.data.table, us[0]) : null;
  }, [units.data, like]);
  if (units.isError) return <ErrorState error={units.error} title="Search by meaning could not run." onRetry={() => void units.refetch()} />;
  if (units.isSuccess && !src) return <p className="card p-5 text-sm text-muted">This text is not in the meaning index.</p>;
  return (
    <div className="space-y-3" data-sem-like>
      <p className="text-sm text-muted">
        Passages close in meaning to{" "}
        {src
          ? <Link to={src.href} className="font-medium text-accent underline-offset-4 hover:underline">{src.title}{like.kind === "talk" && like.seg ? ` (part ${like.seg})` : ""}</Link>
          : <span className="skeleton inline-block h-3.5 w-40 align-middle" />}
      </p>
      <CloseInMeaning kind={like.kind} id={like.id} seg={like.seg} limit={8} standalone />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ before a search */
function Welcome({ onPick, man }: { onPick: (q: string) => void; man?: Manifest }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="label mb-2">Try a thought</h2>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((q) => <button key={q} type="button" className="btn btn-sm h-auto min-h-11 max-w-full whitespace-normal py-1.5 text-left leading-snug sm:min-h-8" onClick={() => onPick(q)} data-example>{q}</button>)}
        </div>
      </div>
      <HowItWorks man={man} open />
      <p className="text-sm text-muted">
        <Link to={to.meaningMap()} className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0" data-map-link>Map by meaning →</Link>{" "}
        every passage as a dot, placed near the passages that share its words.
      </p>
    </div>
  );
}

type Eval = {
  question?: { n?: number; by_ranker?: Record<string, Partial<Record<"all" | SemKind, { r10?: number }>>> };
  paraphrase?: { n?: number; by_ranker?: Record<string, { p10?: number }>; meaning_vs_words_p10?: { won?: number; lost?: number } };
};

function HowItWorks({ man, open }: { man?: Manifest; open?: boolean }) {
  const ev = man?.eval as Eval | undefined;
  const p = ev?.paraphrase, qn = ev?.question;
  return (
    <details className="card p-4 text-sm text-muted sm:p-5" open={open} data-sem-how>
      <summary className="cursor-pointer font-medium text-ink max-sm:-my-3 max-sm:py-3">How this works</summary>
      <div className="measure mt-3 space-y-2.5">
        <p>
          Each passage gets two scores. The first counts the words of your thought that it uses, or words of the same
          root, weighted by how rare they are. The second compares its vocabulary with yours through word associations
          learnt from these texts alone — no outside model or service is involved. The ranking takes 80 % of the first and
          20 % of the second: passages that use your words still come first, and passages that say the same thing in
          related words move up.
        </p>
        {p?.by_ranker && qn?.by_ranker && (
          <p>
            Measured on {p.n} thoughts written in everyday words that avoid the texts’ own terms: {pct(p.by_ranker.meaning?.p10)} of
            the ten closest passages were on the thought, against {pct(p.by_ranker.words?.p10)} for a word search over the same
            passages (better for {p.meaning_vs_words_p10?.won} thoughts, worse for {p.meaning_vs_words_p10?.lost}). On {nf(qn.n)} questions
            taken from the texts, which share their words, it is about level with word search: {pct(qn.by_ranker.meaning?.all?.r10)} against {pct(qn.by_ranker.words?.all?.r10)} find
            their passage among the first ten. By collection, this search against word search: {KINDS.map((k, n) => (
              <Fragment key={k}>{n > 0 && ", "}{KIND_META[k].plural.toLowerCase()} {pct(qn.by_ranker?.meaning?.[k]?.r10)} against {pct(qn.by_ranker?.words?.[k]?.r10)}</Fragment>
            ))} — better for the verses, about level for talks and books, worse for the letters, whose names and particulars
            word search finds better.
          </p>
        )}
        <p>
          A talk or a chapter appears once, with its closest passage; its other passages are listed under it. When
          passages of several collections are about equally close, the collections take turns. When no passage holds
          half of your thought, the page says “No close passage” — the passages listed then only share single words
          with it — and every passage names the words of yours that it has.
        </p>
        <p data-sem-weight>
          The ranking is computed on this device from files of this site; your words are not sent to any service.
          {man ? <> The index is downloaded once per visit, from your first keystroke: about {mb(man.first_query.gzip)} MB. Each search then fetches one
            small file for each of its words{man.first_query.postings_file_max ? <> (up to {Math.round(man.first_query.postings_file_max / 1000)} kB each)</> : null} and
            the texts of the passages it shows.</> : null}{" "}
          The verses are searched in translation and purport; songs are not included.
        </p>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------------------------------------ results */
function Results({ res, core, shown, more, listRef, onListKey, stale }: {
  res: SearchResult; core: SearchCore; shown: number; more: () => void;
  listRef: RefObject<HTMLOListElement | null>; onListKey: (e: ReactKeyboardEvent<HTMLOListElement>) => void; stale: boolean;
}) {
  const { parsed, hits } = res;
  // one card per work, the collections in turn while about equally close (core.arrange)
  const cards = useMemo(() => arrange(hits, (i) => cardKey(core.table, i), (i) => core.table.kind[i]), [hits, core]);
  const unknown = parsed.unknown.length > 0 && (
    <p className="mt-1 text-sm text-muted" data-unknown>
      Not in the texts, so not used: {parsed.unknown.map((w, k) => <Fragment key={w}>{k > 0 && ", "}<b className="font-semibold text-ink">{w}</b></Fragment>)}
    </p>
  );

  if (!parsed.known.length) {
    return (
      <div className="card p-6 text-center sm:p-8" data-sem-empty="unknown">
        <p className="font-display text-xl text-ink">None of these words occur in the texts</p>
        {unknown}
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Try other words, or another spelling (diacritics are optional: krsna finds Kṛṣṇa).</p>
      </div>
    );
  }
  if (!parsed.stems.some((s) => res.weight(s) > 0)) {
    return (
      <div className="card p-6 text-center sm:p-8" data-sem-empty="common">
        <p className="font-display text-xl text-ink">These words are too common to tell passages apart</p>
        {unknown}
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Say a little more: a whole thought works best.</p>
      </div>
    );
  }
  if (!hits.length) {
    return (
      <div className="card p-6 text-center sm:p-8" data-sem-empty="none">
        <p className="font-display text-xl text-ink">No passage found in the chosen collections</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Choose “All”, or try other words.</p>
      </div>
    );
  }
  return (
    <div className={cn("transition-opacity", stale && "opacity-60")} data-sem-results={res.query} data-stale={stale ? "1" : "0"} data-sem-close={res.close ? "1" : "0"}>
      {res.close
        ? (
          <p className="text-sm text-muted" aria-live="polite" data-sem-status>
            <b className="font-semibold tabular-nums text-ink">{nf(hits.length)}</b> passages from <b className="font-semibold tabular-nums text-ink">{nf(cards.length)}</b> texts, closest first <span className="tabular-nums text-faint">· {Math.max(1, Math.round(res.ms))} ms</span>
          </p>
        )
        : (
          <div className="card measure p-4 text-sm text-muted" role="status" data-sem-status data-sem-far>
            <p className="font-display text-lg text-ink">No close passage</p>
            <p className="mt-1">
              No passage holds even half of this thought. The {nf(cards.length)} texts below are the nearest by single words — each says which
              of your words it has. Other words may find more, or <Link to={wordSearch(res.query)} className="text-accent underline-offset-4 hover:underline">word search</Link>.
            </p>
          </div>
        )}
      {unknown}
      <ol ref={listRef} onKeyDown={onListKey} className="mt-3 space-y-3">
        {cards.slice(0, shown).map((c, k) => <li key={c.head.i}><ResultCard card={c} res={res} core={core} first={k === 0} /></li>)}
      </ol>
      {shown < cards.length
        ? <div className="flex justify-center py-6"><button type="button" className="btn h-11" onClick={more}>Show {Math.min(STEP, cards.length - shown)} more</button></div>
        : (
          <p className="py-6 text-center text-sm text-faint">
            These are the {nf(hits.length)} nearest passages. For every passage with particular words, use <Link to={wordSearch(res.query)} className="text-accent underline-offset-4 hover:underline">word search</Link>.
          </p>
        )}
      <HowItWorks man={core.man} />
    </div>
  );
}

const WORDS_SHOWN = 8;

/** Which of the reader's words the passage has — the reason it is listed, and how much of the thought it holds. */
function WordsHere({ i, res }: { i: number; res: SearchResult }) {
  const all = res.terms.length;
  if (all < 2 && !res.parsed.unknown.length) return null;      // one word: every passage listed has it
  const has = (res.found.get(i) ?? []).map((k) => res.terms[k].word);
  return (
    <p className="mt-2 text-xs text-faint" data-words={`${has.length}/${all}`}>
      {has.length === 0
        ? "None of your words is in this passage; it is listed for related words."
        : has.length === all
          ? `Has all ${all} of your words that count.`
          : <>Has {has.length} of your {all} words: <span className="text-muted">{has.slice(0, WORDS_SHOWN).join(", ")}{has.length > WORDS_SHOWN ? " …" : ""}</span></>}
    </p>
  );
}

function ResultCard({ card, res, core, first }: { card: Card; res: SearchResult; core: SearchCore; first: boolean }) {
  const u = useMemo(() => describe(core.table, card.head.i), [core, card]);
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, "300px");
  const raw = useQuery({ queryKey: ["raw", u.file], queryFn: () => getJSON<unknown>(corpusUrl(u.file)), enabled: seen || first, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const ex = useMemo(
    () => (raw.data ? closestSentences(textOf(u, raw.data), res.parsed, core.words, core.wv, res.qv, res.weight, core.man.model.fusion.lexical, 5, 360, 520, u.kind === "talk") : null),
    [raw.data, u, res, core],
  );
  const [more, setMore] = useState(false);
  const sub = subLine(u);
  return (
    <article ref={ref} className="card p-4 sm:p-5" data-unit={u.i} data-kind={u.kind}>
      {/* the link carries the closest sentence: the text opens at it, marked (arrive.ts) */}
      <Link to={withMark(u.href, ex?.best)} data-hit className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={u.kind} />
          <h2 className="h-card min-w-0 flex-1 basis-40 leading-snug group-hover:text-accent">{u.title}</h2>
        </div>
        {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
        <Passage ex={ex} loading={raw.isPending} failed={raw.isError} />
      </Link>
      <WordsHere i={u.i} res={res} />
      {card.more.length > 0 && <MoreOfThisWork card={card} core={core} kind={u.kind} />}
      <div className="mt-1 flex">
        <button type="button" className="btn btn-ghost btn-sm -ml-2 min-h-11 sm:min-h-8" aria-expanded={more} onClick={() => setMore((m) => !m)} data-more>
          {more ? "Hide passages like this" : "More like this"}
        </button>
      </div>
      {more && <MoreLikeThis i={u.i} />}
    </article>
  );
}

const PARTS_SHOWN = 6;

/** The other passages of the same talk or chapter that are among the nearest: listed under its one card. */
function MoreOfThisWork({ card, core, kind }: { card: Card; core: SearchCore; kind: SemKind }) {
  const book = kind === "book";
  // a passage of a book is linked by its first words (leads.json, fetched once when such a line is shown)
  const leads = useQuery({ queryKey: ["sem", "leads"], queryFn: loadLeads, enabled: book, staleTime: Infinity, retry: 0 });
  const parts = card.more.slice(0, PARTS_SHOWN).map((h) => describe(core.table, h.i));
  const n = card.more.length;
  return (
    <p className="mt-2 text-sm text-muted" data-more-parts={n}>
      {n} more {book ? (n === 1 ? "passage" : "passages") : (n === 1 ? "part" : "parts")} of this {book ? "chapter" : "talk"}:{" "}
      {parts.map((p, k) => (
        <Fragment key={p.i}>
          {k > 0 && " · "}
          <Link to={book && leads.data ? withMark(p.href, leads.data.lead[p.i - leads.data.first]) : p.href}
            className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0">
            {book ? `passage ${core.table.part[p.i] + 1}` : `part ${p.seg}`}
          </Link>
        </Fragment>
      ))}
      {n > PARTS_SHOWN && <> · and {n - PARTS_SHOWN} more</>}
    </p>
  );
}

/** The sentence closest to the thought with the sentences around it — one continuous piece, exactly as written, the
 *  closest one marked; in a talk, under the speaker mark of the transcript it stands under. */
function Passage({ ex, loading, failed }: { ex: Excerpt | null; loading: boolean; failed: boolean }) {
  if (failed) return <p className="mt-3 text-sm text-faint">This passage could not be loaded.</p>;
  if (loading || !ex) return <Skeleton lines={3} className="mt-3.5" />;
  if (!ex.parts.length) return null;
  return (
    <blockquote className="measure mt-3 font-serif text-[1.02rem] leading-relaxed text-muted" data-excerpt>
      {ex.speaker && <span className="mr-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-faint" data-speaker>{ex.speaker}</span>}
      {ex.gapBefore[0] && <span aria-hidden className="text-faint">… </span>}
      {ex.parts.map((p, k) => (
        <Fragment key={k}>
          {p.br && <br />}
          {p.best
            ? <mark className="rounded bg-accent-soft px-0.5 text-ink" data-best><Emph text={p.text} /></mark>
            : <Emph text={p.text} />}
          {" "}
        </Fragment>
      ))}
      {ex.gapAfter && <span aria-hidden className="text-faint">…</span>}
    </blockquote>
  );
}

function MoreLikeThis({ i }: { i: number }) {
  const nb = useNeighbours({ units: [i] }, 6, true);
  return (
    <div className="mt-1 border-t border-line pt-3" data-more-list>
      <h3 className="label">Close in meaning to this passage</h3>
      {nb.isPending
        ? <NeighbourSkeleton rows={4} />
        : nb.isError
          ? <p className="py-2 text-sm text-faint">Passages close in meaning could not be loaded.</p>
          : nb.data.length
            ? <NeighbourList items={nb.data} />
            : <p className="py-2 text-sm text-faint">No other passage is close enough.</p>}
    </div>
  );
}
