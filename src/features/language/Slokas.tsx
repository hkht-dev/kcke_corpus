import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useSlokaShard } from "@/lib/data";
import { BOOK_TITLES, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { BOOK_BG, BOOK_TEXT, Hit, LetterTabs, SearchBox, shardOf, squash, VirtualList } from "./shared";

interface Row { line: string; id: string; key: string }
const BOOKS = ["BG", "SB", "CC", "ISO", "NOI"];

export default function Slokas() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [tab, setTab] = useState(sp.get("l") ?? "a");
  const [book, setBook] = useState<string | null>(null);
  const sq = squash(q);
  // a query that starts with another letter loads that letter's shard
  const letter = sq ? shardOf(q) : tab;
  const shard = useSlokaShard(letter);

  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (letter !== "a") next.set("l", letter);
    if (next.toString() !== sp.toString()) setSp(next, { replace: true, preventScrollReset: true });
  }, [q, letter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = "Śloka index — Vāṇī Atlas"; }, []);

  const base = useMemo<Row[]>(() => (shard.data ?? []).map(([line, id]) => ({ line, id, key: squash(line) })), [shard.data]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const r of base) { const b = verseBook(r.id); c[b] = (c[b] ?? 0) + 1; } return c; }, [base]);
  const rows = useMemo(() => {
    const inBook = book ? base.filter((r) => verseBook(r.id) === book) : base;
    if (!sq) return inBook;
    const prefix: Row[] = [], inside: Row[] = [];
    for (const r of inBook) { if (r.key.startsWith(sq)) prefix.push(r); else if (r.key.includes(sq)) inside.push(r); }
    return [...prefix, ...inside];
  }, [base, sq, book]);

  const pickTab = (l: string) => { setTab(l); if (sq && shardOf(q) !== l) setQ(""); };
  // no verse begins with some letters, so their shard file does not exist (404, or the SPA fallback page)
  const missing = shard.isError && /^404|JSON|Unexpected token/.test(String((shard.error as Error | null)?.message ?? ""));

  return (
    <Page>
      <PageHeader eyebrow="Language" title="Śloka index"
        lede="Remember how a verse begins? Type its first words — diacritics, hyphens and spaces are optional — and go straight to it."
        actions={<Link to={to.dictionary()} className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted hover:border-accent/60 hover:text-accent">Sanskrit dictionary</Link>} />

      <SearchBox value={q} onChange={setQ} label="Find a verse by its first line" placeholder="sarva-dharman parityajya, karmany evadhikaras te, vande gurun…" />
      <div className="mt-4"><LetterTabs value={letter} onChange={pickTab} label="First letter of the verse" /></div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span aria-live="polite" className="mr-auto">
          {shard.data ? <><span className="tabular-nums text-ink">{nf(rows.length)}</span> {sq || book ? <>of {nf(base.length)} </> : null}first lines under <span className="font-display text-ink">{letter === "_" ? "#" : letter.toUpperCase()}</span></> : null}
        </span>
        {BOOKS.filter((b) => counts[b]).map((b) => (
          <button key={b} type="button" aria-pressed={book === b} onClick={() => setBook(book === b ? null : b)} title={BOOK_TITLES[b]}
            className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors", book === b ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface hover:text-ink")}>
            <span className={cn("size-2 rounded-full", BOOK_BG[b])} />{b}<span className="tabular-nums text-faint">{nf(counts[b])}</span>
          </button>
        ))}
      </div>

      <div className="mt-3">
        {shard.isLoading ? <Loading label="Loading first lines…" />
          : shard.isError && !missing ? <ErrorState error={shard.error} />
          : rows.length === 0 ? (
            <div className="card"><Empty>
              {sq ? (
                <>
                  <span className="block">No first line under “{letter === "_" ? "#" : letter.toUpperCase()}” begins with or contains “{q.trim()}”.</span>
                  <span className="mx-auto mt-2 block max-w-xl text-sm text-faint">Verses that open with a speaker line are listed under it (for example <button type="button" className="italic text-accent underline" onClick={() => setQ("śrī-bhagavān uvāca")}>śrī-bhagavān uvāca</button>). You can also <Link to={to.search(q.trim())} className="text-accent underline">search the full text</Link>.</span>
                </>
              ) : "No verse in the corpus begins with this letter."}
            </Empty></div>
          )
          : (
            <VirtualList items={rows} label="Verses by first line" rowHeight={56} row={(r) => (
              <Link to={to.verse(r.id)} className="group flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60 sm:px-5">
                <span lang="sa-Latn" className="min-w-0 flex-1 truncate font-serif text-base italic text-ink group-hover:text-accent sm:text-lg"><Hit text={r.line} q={sq} /></span>
                <span className={cn("shrink-0 text-sm font-medium tabular-nums", BOOK_TEXT[verseBook(r.id)])}>{verseLabel(r.id)}</span>
                <ChevronRight className="size-4 shrink-0 text-faint group-hover:text-accent" />
              </Link>
            )} />
          )}
      </div>
    </Page>
  );
}
