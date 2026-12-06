import { useEffect, useMemo } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Braces } from "lucide-react";
import { getJSON, indexUrl, useDictShard } from "@/lib/data";
import { BOOK_TITLES, fold, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { hasDevanagari } from "@/features/search/deva";
import { cn } from "@/lib/cn";
import type { DictIndex, DictShard } from "@/lib/types";
import { BOOK_BG, BOOK_TEXT, Gloss, hasEntries, letterName, readQuery, ROMAN_INITIALS, shardOf, squash } from "./shared";

const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"];
/** One word of the index. n = the verses whose word-for-word gives the word (a word given twice in one verse counts
 *  once); m = its meanings with the number of verses that give each (the 12 most frequent); v = verses listed.
 *  `b` — the verses per book, over ALL verses of the word — is written by newer builds of the index
 *  (scripts/build_index.py); without it the page can count books only among the verses listed. */
type Entry = DictShard[string] & { b?: Record<string, number> };
/** The index keeps the 12 most frequent meanings of a word (scripts/build_index.py: most_common(12)). */
const MEANINGS_KEPT = 12;
const versesWord = (n: number) => (n === 1 ? "verse" : "verses");
/** A share for a reader: "23%", "<1%" for something that is there but rounds to nothing. */
const pct = (part: number, whole: number) => { const p = (part / Math.max(1, whole)) * 100; return p > 0 && p < 0.5 ? "<1%" : `${Math.round(p)}%`; };

export default function WordPage() {
  const { word: raw = "" } = useParams();
  const asked = (useLocation().state as { asked?: string } | null)?.asked;
  // /dictionary/धर्म is looked up as dharma: Devanagari is read as IAST, as in the search boxes
  const query = useMemo(() => readQuery(raw), [raw]);
  const word = query.transliterated ? query.text : raw;
  const letter = shardOf(word);
  // A word in Roman letters can begin with 21 letters; their files are asked for at once. For any other first sign
  // ("#", or f q w x z — an English word) the table of letters says whether there is a file: none is asked for in vain.
  const roman = ROMAN_INITIALS.includes(letter);
  const letters = useQuery({
    queryKey: ["index", "dict/index.json"], queryFn: () => getJSON<DictIndex>(indexUrl("dict/index.json")),
    enabled: !!word && !roman, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1,
  });
  const listed = roman || (!!letters.data && hasEntries(letter, letters.data.letters));
  const shard = useDictShard(word && listed ? letter : undefined);

  // exact key first; then the most frequent entry that matches when diacritics are folded (so /dictionary/krsna works);
  // then one that matches when hyphens and spaces are dropped as well (dharmaksetre → dharma-kṣetre)
  const hit = useMemo(() => {
    const d = shard.data as Record<string, Entry> | undefined;
    if (!d) return undefined;
    if (Object.prototype.hasOwnProperty.call(d, word)) return { w: word, e: d[word] };
    const f = fold(word); let best: string | undefined;
    for (const k in d) if (fold(k) === f && (!best || d[k].n > d[best].n)) best = k;
    if (!best) { const s = squash(word); if (s) for (const k in d) if (squash(k) === s && (!best || d[k].n > d[best].n)) best = k; }
    return best ? { w: best, e: d[best] } : undefined;
  }, [shard.data, word]);

  // for a word that is not there: how many words under its letter contain it (what the dictionary's own filter would find)
  const near = useMemo(() => {
    const d = shard.data; const s = squash(word);
    if (!d || hit || s.length < 2) return 0;
    let n = 0; for (const k in d) if (squash(k).includes(s)) n++;
    return n;
  }, [shard.data, hit, word]);

  const related = useMemo(() => {
    const d = shard.data;
    if (!d || !hit) return [];
    const first = squash(hit.w.split(/[-\s]/)[0] || hit.w);
    // drop the last letter of longer stems so case endings (‑aḥ, ‑am, ‑asya…) still match
    const stem = first.length > 4 ? first.slice(0, -1) : first;
    if (stem.length < 3) return [];
    return Object.keys(d).filter((k) => k !== hit.w && squash(k).startsWith(stem))
      .map((k) => ({ w: k, n: d[k].n, top: d[k].m[0]?.[0] ?? "" })).sort((a, b) => b.n - a.n).slice(0, 36);
  }, [shard.data, hit]);

  // Verses per book. From the index when it states them (all verses of the word); otherwise counted in the verses
  // listed — the whole truth only when every verse of the word is listed.
  const books = useMemo(() => {
    const e = hit?.e;
    if (!e) return { rows: [] as { book: string; n: number }[], complete: true, total: 0 };
    const c: Record<string, number> = {};
    if (e.b) for (const b of BOOK_ORDER) c[b] = e.b[b] ?? 0;
    else for (const id of e.v) { const b = verseBook(id); c[b] = (c[b] ?? 0) + 1; }
    const rows = BOOK_ORDER.map((b) => ({ book: b, n: c[b] ?? 0 }));
    return { rows, complete: !!e.b || e.v.length >= e.n, total: rows.reduce((s, r) => s + r.n, 0) };
  }, [hit]);

  useEffect(() => { document.title = `${hit?.w ?? raw} — Sanskrit dictionary — Vāṇī Atlas`; }, [hit, raw]);

  const crumbs = [
    { label: "Sanskrit dictionary", to: to.dictionary() },
    ...(listed ? [{ label: letterName(letter), to: `${to.dictionary()}?l=${letter}` }] : []),
    { label: hit?.w ?? raw },
  ];
  if (shard.isLoading || letters.isLoading) return <Page><Loading label="Looking up the word…" /></Page>;
  const missing = shard.isError && /^404|JSON|Unexpected token/.test(String((shard.error as Error | null)?.message ?? ""));
  if ((shard.isError && !missing) || letters.isError) return <Page><PageHeader crumbs={crumbs} title={raw} /><ErrorState error={shard.error ?? letters.error} /></Page>;
  if (!hit) {
    const text = query.text;
    const enc = encodeURIComponent(raw);
    // A plain English word (the selection toolbar offers the dictionary for any single word): it is not a Sanskrit
    // headword and no headword contains it, so the reader is taken straight to the lookup by meaning.
    const english = /^[a-z][a-z'’-]*$/i.test(raw) && squash(raw).length >= 2;
    if (english && near === 0) return <Navigate replace to={`${to.dictionary()}?q=${enc}&in=meaning`} />;
    const sanskrit = query.transliterated || /[^\u0000-\u007f]/.test(raw);
    return (
      <Page>
        <PageHeader crumbs={crumbs} eyebrow="Sanskrit dictionary" title={hasDevanagari(raw) ? <span lang="sa" className="deva">{raw}</span> : raw} />
        <div className="card">
          <Empty title="Not a word of the dictionary">
            <p>
              “{raw}”{query.transliterated ? <> — read as <span lang="sa-Latn" className="font-serif italic text-ink">{text}</span> —</> : null} is not among the words of
              the word-for-word synonyms of the verse books.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {near > 0 && <Link className="btn btn-sm" to={`${to.dictionary()}?q=${enc}`}>{nf(near)} Sanskrit {near === 1 ? "word" : "words"} with “{text}”</Link>}
              {english && <Link className="btn btn-sm" to={`${to.dictionary()}?q=${enc}&in=meaning`}>Meanings with “{raw}”</Link>}
              {sanskrit && <Link className="btn btn-sm" to={`${to.slokas()}?q=${enc}`}>First lines with “{text}”</Link>}
              <Link className="btn btn-sm" to={to.search(text)}>Search the full text</Link>
            </div>
          </Empty>
        </div>
      </Page>
    );
  }
  // one address per word: /dictionary/krsna and /dictionary/कृष्ण become /dictionary/kṛṣṇa (what was asked for travels along)
  if (hit.w !== raw) return <Navigate replace to={to.word(hit.w)} state={{ asked: raw }} />;

  const { w, e } = hit;
  const rest = Math.max(0, e.n - e.m.reduce((s, m) => s + m[1], 0));   // verses whose meaning is not among those listed
  const cut = e.m.length >= MEANINGS_KEPT;                             // …because the index keeps only the most frequent
  const partial = e.v.length < e.n;                                    // not every verse of the word is listed
  const inBooks = books.rows.filter((b) => b.n > 0);
  const codes = inBooks.map((b) => b.book).join(" · ");

  return (
    <Page>
      <PageHeader crumbs={crumbs} eyebrow="Sanskrit word"
        title={<span lang="sa-Latn" className="italic">{w}</span>}
        lede={e.m[0] ? <>Most often rendered as <span className="font-serif italic text-ink">“<Gloss text={e.m[0][0]} />”</span>.</> : undefined}
        actions={<BookmarkButton kind="word" id={w} title={w} href={to.word(w)} />} />
      {asked && hasDevanagari(asked) && (
        <p role="status" data-translit className="-mt-4 mb-6 text-xs text-muted">
          <span lang="sa" className="deva text-sm text-ink">{asked}</span> read as <b lang="sa-Latn" className="font-semibold text-ink">{w}</b> <span className="text-faint">— transliterated from Devanagari</span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Verses" value={nf(e.n)} sub="whose word-for-word gives this word" />
        <Stat label="Meanings" value={nf(e.m.length)} sub={rest > 0 && cut ? `the most frequent; others in ${nf(rest)} ${versesWord(rest)}` : "distinct renderings"} />
        <Stat label="Verses listed" value={nf(e.v.length)} sub={!partial ? "all of them" : e.b ? `of ${nf(e.n)}` : `of ${nf(e.n)}: the first in the order of the books`} />
        <Stat label="Books" value={books.complete ? nf(inBooks.length) : <>{nf(inBooks.length)}<span className="text-xl text-muted"> or more</span></>}
          sub={books.complete ? codes || "—" : `${codes} — counted in the ${nf(e.v.length)} verses listed`} />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="card p-5 sm:p-6" aria-labelledby="meanings">
          <h2 id="meanings" className="h-section">Meanings</h2>
          <p className="mt-1 text-sm text-muted">How the word-for-word renders this word, and in how many of its {nf(e.n)} {versesWord(e.n)}.</p>
          {e.m.length === 0 ? <p className="mt-4 text-sm text-muted">No meanings recorded.</p> : (
            <ol className="mt-5 space-y-3">
              {e.m.map(([m, n], i) => (
                <li key={`${m}-${i}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-serif text-lg text-ink"><Gloss text={m} /></span>
                    <span className="shrink-0 text-sm tabular-nums text-muted">{nf(n)}<span className="ml-1.5 text-xs text-faint">{pct(n, e.n)}</span></span>
                  </div>
                  {/* the bar is the share of all verses of the word (the same figure as the percentage) */}
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-raised" role="img" aria-label={`${nf(n)} of ${nf(e.n)} ${versesWord(e.n)}`}>
                    <div className={cn("h-full rounded-full", i === 0 ? "bg-accent" : "bg-accent/55")} style={{ width: `max(2px, ${(n / Math.max(1, e.n)) * 100}%)` }} />
                  </div>
                </li>
              ))}
              {rest > 0 && (
                <li data-rest>
                  <div className="flex items-baseline justify-between gap-3">
                    {/* fewer than the index keeps and still a remainder: verses whose word-for-word gives the word without a meaning */}
                    <span className="text-sm text-muted">{cut ? "Other meanings, not listed here" : "No meaning given"}</span>
                    <span className="shrink-0 text-sm tabular-nums text-muted">{nf(rest)}<span className="ml-1.5 text-xs text-faint">{pct(rest, e.n)}</span></span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-raised" role="img" aria-label={`${nf(rest)} of ${nf(e.n)} ${versesWord(e.n)}`}>
                    <div className="h-full rounded-full bg-line-strong" style={{ width: `max(2px, ${(rest / Math.max(1, e.n)) * 100}%)` }} />
                  </div>
                </li>
              )}
            </ol>
          )}
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="dist">
          <h2 id="dist" className="h-section">Where it appears</h2>
          {inBooks.length === 0 ? <p className="mt-4 text-sm text-muted">No verses listed.</p>
            : books.complete && inBooks.length === 1 ? (
              <p className="mt-2 text-sm text-muted">
                {e.n === 1 ? "Its one verse is in " : `All ${nf(e.n)} verses are in `}
                <Link to={to.book(inBooks[0].book)} className="text-accent underline-offset-4 hover:underline">{BOOK_TITLES[inBooks[0].book] ?? inBooks[0].book}</Link>.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-muted">
                  {books.complete
                    ? <>Verses of each book whose word-for-word gives this word; the bar is the share of all {nf(e.n)}.</>
                    : <>Counted in the {nf(e.v.length)} verses listed below only — the first of {nf(e.n)} in the order of the books, so the later books are missing or too small here.</>}
                </p>
                <ul className="mt-5 space-y-4 max-sm:space-y-2">
                  {(books.complete ? books.rows : inBooks).map((b) => (
                    <li key={b.book}>
                      {/* on a phone the row is a 44 px target (its padding is taken from the space between the rows) */}
                      <Link to={to.book(b.book)} className="group block max-sm:py-1" title={`Open ${BOOK_TITLES[b.book] ?? b.book}`}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className={cn("group-hover:text-accent", b.n ? "text-ink" : "text-faint")}>{BOOK_TITLES[b.book] ?? b.book}</span>
                          <span className="tabular-nums text-muted">{b.n ? <>{nf(b.n)} <span className="text-xs text-faint">{versesWord(b.n)}</span></> : <span className="text-faint">none</span>}</span>
                        </div>
                        <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-raised">
                          {b.n > 0 && <div className={cn("h-full rounded-full", BOOK_BG[b.book] ?? "bg-accent")} style={{ width: `max(2px, ${(b.n / Math.max(1, books.total)) * 100}%)` }} />}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
        </section>
      </div>

      <section className="mt-8" aria-labelledby="verses">
        <h2 id="verses" className="h-section">Verses with this word</h2>
        <p className="mt-1 text-sm text-muted">
          {partial ? <>{nf(e.v.length)} of {nf(e.n)} verses are listed{e.b ? "" : " — the first in the order of the books"}. </> : null}
          Select a reference to preview the verse in the side panel, or the arrow to open its page.
        </p>
        {e.v.length === 0 ? <p className="mt-4 text-sm text-muted">No verses listed.</p> : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {e.v.map((id) => (
              <li key={id} className="inline-flex items-center rounded-full border border-line bg-surface text-sm">
                {/* on a phone both halves of the chip are 44 px targets: the reference (side panel) and the arrow (verse page) */}
                <VerseRef id={id} className={cn("inline-flex items-center rounded-l-full py-0.5 pl-3 pr-1 no-underline hover:underline max-sm:min-h-11 max-sm:min-w-11", BOOK_TEXT[verseBook(id)])}>{verseLabel(id)}</VerseRef>
                <Link to={to.verse(id)} aria-label={`Open ${verseLabel(id)}`} className="grid size-7 place-items-center rounded-full text-faint hover:bg-raised hover:text-accent max-sm:size-11"><ArrowUpRight aria-hidden className="size-3.5" /></Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-labelledby="related">
          <h2 id="related" className="h-section">Related words</h2>
          <p className="mt-1 text-sm text-muted">Other entries built on the same stem — inflections and compounds — each with the number of verses that give it.</p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.w}>
                <Link to={to.word(r.w)} className="card flex items-baseline justify-between gap-3 p-4 transition-colors hover:border-accent/60">
                  <span className="min-w-0">
                    <span lang="sa-Latn" className="block truncate font-serif italic text-ink">{r.w}</span>
                    <span className="block truncate text-xs text-muted">{r.top ? <Gloss text={r.top} /> : "—"}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-faint" title={`in ${nf(r.n)} ${versesWord(r.n)}`}>{nf(r.n)}<span className="sr-only"> {versesWord(r.n)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* two links: side by side with a dot between them; on a phone one under the other, each a 44 px target */}
      <p className="mt-10 flex flex-wrap items-center gap-x-2 text-sm text-muted max-sm:gap-x-5">
        <a href={indexUrl(`dict/${letter}.json`)} className="inline-flex items-center gap-1.5 hover:text-accent max-sm:min-h-11" target="_blank" rel="noreferrer"><Braces aria-hidden className="size-4" />View index JSON for this letter</a>
        <span aria-hidden className="text-faint max-sm:hidden">·</span>
        <Link to={to.openData()} className="inline-flex items-center hover:text-accent max-sm:min-h-11">How this dictionary is generated</Link>
      </p>
    </Page>
  );
}
