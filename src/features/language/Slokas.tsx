import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useManifest, useSlokaShard } from "@/lib/data";
import { BOOK_TITLES, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Manifest } from "@/lib/types";
import { BOOK_TEXT, firstLetter, hasEntries, Hit, letterName, LetterTabs, letterTabId, LooseNote, looseKeys, looseTyped, readQuery, SearchBox, shardOfTyped, squash, TranslitNote, VirtualList } from "./shared";

interface Row { line: string; id: string; key: string }
const BOOKS = ["BG", "SB", "CC", "ISO", "NOI"];
const PANEL = "sloka-panel";
/** First lines per letter, when the index states them (manifest.json → slokaLetters, written by scripts/build_index.py).
 *  Until it does, the alphabet decides which letters can have lines (shared.tsx: hasEntries, ROMAN_INITIALS). */
type WithSlokaLetters = Manifest & { slokaLetters?: Record<string, number> };

export default function Slokas() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [tab, setTab] = useState((sp.get("l") ?? "a").toLowerCase());
  const [book, setBook] = useState<string | null>(() => { const b = (sp.get("b") ?? "").toUpperCase(); return BOOKS.includes(b) ? b : null; });
  const manifest = useManifest();
  const counts = (manifest.data as WithSlokaLetters | undefined)?.slokaLetters;
  const settled = !!manifest.data || manifest.isError;        // the counts are here — or it is known that there are none

  const query = useMemo(() => readQuery(q), [q]);             // Devanagari is read as IAST
  const sq = query.key;
  // A typed line opens the letter it begins with. Without one the chosen letter is open — or, when no first line
  // begins with it (F, Q, W, X, Z, an unknown ?l= in the address), the first letter that has lines.
  const letter = sq ? shardOfTyped(query.text) : hasEntries(tab, counts) || !settled ? tab : firstLetter(counts);
  // The file of a letter is asked for only when it can exist.
  const open = hasEntries(letter, counts);
  const undecided = !open && !settled;
  const shard = useSlokaShard(open ? letter : undefined);

  useEffect(() => {
    if (undecided) return;                                    // which letter is open is not known yet
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (letter !== "a") next.set("l", letter);
    if (book) next.set("b", book);
    if (next.toString() !== sp.toString()) setSp(next, { replace: true, preventScrollReset: true });
  }, [q, letter, book, undecided]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = "Śloka index — Vāṇī Atlas"; }, []);

  const base = useMemo<Row[]>(() => (shard.data ?? []).map(([line, id]) => ({ line, id, key: squash(line) })), [shard.data]);
  const byBook = useMemo(() => { const c: Record<string, number> = {}; for (const r of base) { const b = verseBook(r.id); c[b] = (c[b] ?? 0) + 1; } return c; }, [base]);
  // loose: no first line has what was typed as it is written, and the list shows what reads like it in the spelling of the texts
  const { rows, loose } = useMemo((): { rows: Row[]; loose: boolean } => {
    if (query.unreadable) return { rows: [], loose: false };  // nothing of what was typed can be looked up: no list, a message
    const inBook = book ? base.filter((r) => verseBook(r.id) === book) : base;
    if (!sq) return { rows: inBook, loose: false };
    const prefix: Row[] = [], inside: Row[] = [];
    for (const r of inBook) { if (r.key.startsWith(sq)) prefix.push(r); else if (r.key.includes(sq)) inside.push(r); }
    if (prefix.length || inside.length) return { rows: [...prefix, ...inside], loose: false };
    // As in the dictionary (A1b-19): an everyday spelling finds the line as the texts spell it ("vande shri krishna" →
    // vande śrī-kṛṣṇa-caitanya-, "shri krishna chaitanya"); what is found as typed ("sarva dharman") is listed as before.
    const want = looseTyped(query.text);
    if (!want.length) return { rows: [], loose: false };
    const keys = looseKeys(base, (r) => r.line);                // made once per letter, for the whole letter
    const starts: Row[] = [], holds: Row[] = [];
    base.forEach((r, i) => {
      if (book && verseBook(r.id) !== book) return;
      const k = keys[i];
      if (want.some((t) => k.startsWith(t))) starts.push(r); else if (want.some((t) => k.includes(t))) holds.push(r);
    });
    return { rows: [...starts, ...holds], loose: starts.length + holds.length > 0 };
  }, [base, sq, book, query.text, query.unreadable]);

  // choosing a letter clears a typed line that does not belong under it
  const pickTab = (l: string) => { setTab(l); if (q && (!sq || shardOfTyped(query.text) !== l)) setQ(""); };
  // a letter the alphabet allows but the index has no file for (404, or the SPA fallback page)
  const missing = shard.isError && /^404|JSON|Unexpected token/.test(String((shard.error as Error | null)?.message ?? ""));
  const name = letterName(letter);
  const fullText = <Link to={to.search(query.text)} className="text-accent underline">search the full text</Link>;
  const empty: ReactNode = query.unreadable
    ? <>Nothing in “{query.typed}” can be looked up here: first lines are searched in Roman letters — diacritics, hyphens and spaces are optional — or in Devanagari.</>
    : !open || missing ? <>No verse begins with “{name}”.{sq ? <> You can {fullText}.</> : null}</>
    : sq ? (
      <>
        <span className="block">No first line{book ? <> of {BOOK_TITLES[book] ?? book}</> : null} under “{name}” begins with or contains “{query.text}”.</span>
        <span className="mx-auto mt-2 block max-w-xl text-sm text-faint">Verses that open with a speaker line are listed under it (for example <button type="button" className="italic text-accent underline" onClick={() => setQ("śrī-bhagavān uvāca")}>śrī-bhagavān uvāca</button>). You can also {fullText}.</span>
      </>
    )
    : book ? <>No first line of {BOOK_TITLES[book] ?? book} begins with “{name}”. <button type="button" className="text-accent underline" onClick={() => setBook(null)}>Show every book</button>.</>
    : "No verse begins with this letter.";

  return (
    <Page>
      <PageHeader eyebrow="Language" title="Śloka index"
        lede="Remember how a verse begins? Type its first words — diacritics, hyphens and spaces are optional — and go straight to it."
        actions={<Link to={to.dictionary()} className="btn">Sanskrit dictionary</Link>} />

      <SearchBox value={q} onChange={setQ} label="Find a verse by its first line" placeholder="sarva-dharman parityajya, karmany evadhikaras te, vande gurun…" />
      <TranslitNote query={query} />
      {loose && <LooseNote typed={query.text} />}
      <div className="mt-4">
        {/* counting: the line of counts under the letters is kept from the first paint while the manifest is on its way,
            so that the row does not grow when the counts arrive (it goes only if the manifest has none) */}
        <LetterTabs value={letter} onChange={pickTab} counts={counts} counting={!settled || !!counts} label="First letter of the verse" noun={["first line", "first lines"]} panelId={PANEL} />
      </div>

      {/* one row: on a phone the count and the book filter scroll sideways instead of wrapping into three rows.
          Its height is that of the book chips from the start, so the list does not move down when they arrive. */}
      <div className="mt-3 flex min-h-[1.875rem] flex-wrap items-center gap-2 text-sm text-muted max-sm:-mx-4 max-sm:min-h-11 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:[scrollbar-width:none]">
        <span aria-live="polite" className="mr-auto shrink-0">
          {query.unreadable || undecided ? null
            : shard.data ? <><span className="tabular-nums text-ink">{nf(rows.length)}</span> {sq || book ? <>of {nf(base.length)} </> : null}first lines under <span className="font-display text-ink">{name}</span></>
              : !open || missing ? <>No first lines under <span className="font-display text-ink">{name}</span></>
                : null}
        </span>
        {BOOKS.filter((b) => byBook[b] || b === book).map((b) => (
          <button key={b} type="button" aria-pressed={book === b} onClick={() => setBook(book === b ? null : b)} title={`Only ${BOOK_TITLES[b] ?? b}`}
            className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 transition-colors max-sm:min-h-11", book === b ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface hover:text-ink")}>
            {b}<span className={cn("tabular-nums", book === b ? "text-muted" : "text-faint")}>{nf(byBook[b] ?? 0)}</span>
          </button>
        ))}
      </div>

      <div className="mt-3" id={PANEL} role="tabpanel" aria-labelledby={letterTabId(PANEL, letter)}>
        {undecided || shard.isLoading ? <Loading label="Loading first lines…" />
          : shard.isError && !missing ? <ErrorState error={shard.error} />
          : rows.length === 0 ? <div className="card"><Empty>{empty}</Empty></div>
          : (
            <VirtualList items={rows} label="Verses by first line" rowHeight={56} row={(r) => (
              <Link to={to.verse(r.id)} className="group flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60 sm:px-5">
                <span lang="sa-Latn" className="min-w-0 flex-1 truncate font-serif text-base italic text-ink group-hover:text-accent sm:text-lg"><Hit text={r.line} q={sq} /></span>
                <span className={cn("shrink-0 text-sm font-medium tabular-nums", BOOK_TEXT[verseBook(r.id)])}>{verseLabel(r.id)}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />
              </Link>
            )} />
          )}
      </div>
    </Page>
  );
}
