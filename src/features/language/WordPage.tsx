import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Braces } from "lucide-react";
import { indexUrl, useDictShard } from "@/lib/data";
import { BOOK_TITLES, fold, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { BOOK_BG, BOOK_TEXT, shardOf, squash } from "./shared";

const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"];

export default function WordPage() {
  const { word = "" } = useParams();
  const letter = shardOf(word);
  const shard = useDictShard(word ? letter : undefined);

  // exact key first; otherwise the most frequent entry that matches when diacritics are folded (so /dictionary/krsna works)
  const hit = useMemo(() => {
    const d = shard.data;
    if (!d) return undefined;
    if (d[word]) return { w: word, e: d[word] };
    const f = fold(word); let best: string | undefined;
    for (const k in d) if (fold(k) === f && (!best || d[k].n > d[best].n)) best = k;
    return best ? { w: best, e: d[best] } : undefined;
  }, [shard.data, word]);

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

  const byBook = useMemo(() => {
    const c: Record<string, number> = {};
    for (const id of hit?.e.v ?? []) { const b = verseBook(id); c[b] = (c[b] ?? 0) + 1; }
    return BOOK_ORDER.filter((b) => c[b]).map((b) => ({ book: b, n: c[b] }));
  }, [hit]);

  useEffect(() => { document.title = `${hit?.w ?? word} — Sanskrit dictionary — Vāṇī Atlas`; }, [hit, word]);

  const crumbs = [{ label: "Sanskrit dictionary", to: to.dictionary() }, { label: letter === "_" ? "#" : letter.toUpperCase(), to: `${to.dictionary()}?l=${letter}` }, { label: hit?.w ?? word }];
  if (shard.isLoading) return <Page><Loading label="Looking up the word…" /></Page>;
  const missing = shard.isError && /^404|JSON|Unexpected token/.test(String((shard.error as Error | null)?.message ?? ""));
  if (shard.isError && !missing) return <Page><PageHeader crumbs={crumbs} title={word} /><ErrorState error={shard.error} /></Page>;
  if (!hit) {
    return (
      <Page>
        <PageHeader crumbs={crumbs} eyebrow="Sanskrit dictionary" title={<span lang="sa-Latn" className="italic">{word}</span>} />
        <div className="card"><Empty>This word is not in the synonyms index. <Link className="text-accent underline" to={`${to.dictionary()}?q=${encodeURIComponent(word)}`}>Search the dictionary for “{word}”</Link>.</Empty></div>
      </Page>
    );
  }

  const { w, e } = hit;
  const maxM = e.m[0]?.[1] ?? 1;
  const sumM = e.m.reduce((s, m) => s + m[1], 0);
  const maxB = byBook.reduce((m, b) => Math.max(m, b.n), 1);
  const sampled = e.v.length < e.n;

  return (
    <Page>
      <PageHeader crumbs={crumbs} eyebrow="Sanskrit word"
        title={<span lang="sa-Latn" className="italic">{w}</span>}
        lede={e.m[0] ? <>Most often rendered as <span className="font-serif italic text-ink">“{e.m[0][0]}”</span>.</> : undefined}
        actions={<BookmarkButton kind="word" id={w} title={w} href={to.word(w)} />} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Occurrences" value={nf(e.n)} sub="in the word-for-word synonyms" />
        <Stat label="Meanings" value={nf(e.m.length)} sub={e.m.length >= 12 ? "the 12 most frequent" : "distinct renderings"} />
        <Stat label="Verses listed" value={nf(e.v.length)} sub={sampled ? `of ${nf(e.n)} occurrences` : "all occurrences"} />
        <Stat label="Books" value={nf(byBook.length)} sub={byBook.map((b) => b.book).join(" · ") || "—"} />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="card p-5 sm:p-6" aria-labelledby="meanings">
          <h2 id="meanings" className="font-display text-xl font-semibold">Meanings</h2>
          <p className="mt-1 text-sm text-muted">How this word is translated in the synonyms, by frequency.</p>
          {e.m.length === 0 ? <p className="mt-4 text-sm text-muted">No meanings recorded.</p> : (
            <ol className="mt-5 space-y-3">
              {e.m.map(([m, n], i) => (
                <li key={`${m}-${i}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-serif text-lg text-ink">{m}</span>
                    <span className="shrink-0 text-sm tabular-nums text-muted">{nf(n)}<span className="ml-1.5 text-xs text-faint">{Math.round((n / Math.max(1, sumM)) * 100)}%</span></span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-raised" role="img" aria-label={`${n} of ${sumM} listed uses`}>
                    <div className={cn("h-full rounded-full", i === 0 ? "bg-accent" : "bg-accent/55")} style={{ width: `${Math.max(2, (n / maxM) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="dist">
          <h2 id="dist" className="font-display text-xl font-semibold">Where it appears</h2>
          <p className="mt-1 text-sm text-muted">
            Distribution across the verse books{sampled ? <>, based on the {nf(e.v.length)} verses listed for this word</> : null}.
          </p>
          {byBook.length === 0 ? <p className="mt-4 text-sm text-muted">No verses listed.</p> : (
            <ul className="mt-5 space-y-4">
              {byBook.map((b) => (
                <li key={b.book}>
                  <Link to={to.book(b.book)} className="group block" title={`Open ${BOOK_TITLES[b.book] ?? b.book}`}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-ink group-hover:text-accent">{BOOK_TITLES[b.book] ?? b.book}</span>
                      <span className="tabular-nums text-muted">{nf(b.n)} <span className="text-xs text-faint">verse{b.n === 1 ? "" : "s"}</span></span>
                    </div>
                    <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-raised">
                      <div className={cn("h-full rounded-full transition-all", BOOK_BG[b.book] ?? "bg-accent")} style={{ width: `${Math.max(3, (b.n / maxB) * 100)}%` }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-8" aria-labelledby="verses">
        <h2 id="verses" className="font-display text-xl font-semibold">Verses with this word</h2>
        <p className="mt-1 text-sm text-muted">Select a reference to preview the verse in the side panel, or the arrow to open its page.</p>
        {e.v.length === 0 ? <p className="mt-4 text-sm text-muted">No verses listed.</p> : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {e.v.map((id) => (
              <li key={id} className="inline-flex items-center rounded-full border border-line bg-surface pl-3 text-sm">
                <VerseRef id={id} className={cn("no-underline hover:underline", BOOK_TEXT[verseBook(id)])}>{verseLabel(id)}</VerseRef>
                <Link to={to.verse(id)} aria-label={`Open ${verseLabel(id)}`} className="ml-1 grid size-7 place-items-center rounded-full text-faint hover:bg-raised hover:text-accent"><ArrowUpRight className="size-3.5" /></Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-labelledby="related">
          <h2 id="related" className="font-display text-xl font-semibold">Related words</h2>
          <p className="mt-1 text-sm text-muted">Other entries built on the same stem — inflections and compounds.</p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.w}>
                <Link to={to.word(r.w)} className="card flex items-baseline justify-between gap-3 px-4 py-2.5 transition-colors hover:border-accent/60">
                  <span className="min-w-0">
                    <span lang="sa-Latn" className="block truncate font-serif italic text-ink">{r.w}</span>
                    <span className="block truncate text-xs text-muted">{r.top || "—"}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-faint">{nf(r.n)}×</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-sm text-muted">
        <a href={indexUrl(`dict/${letter}.json`)} className="inline-flex items-center gap-1.5 hover:text-accent" target="_blank" rel="noreferrer"><Braces className="size-4" />View index JSON for this letter</a>
        <span className="mx-2 text-faint">·</span>
        <Link to={to.openData()} className="hover:text-accent">How this dictionary is generated</Link>
      </p>
    </Page>
  );
}
