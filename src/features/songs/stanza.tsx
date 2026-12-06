/* One stanza of a song: where its lyric and its English come from, and how they are drawn — on the song page and in the
   sing-along view. Whose English a block is, is written at the block itself (owner's decision 6; tracker 13.4). */
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ExternalLink, Link2, Repeat } from "lucide-react";
import { Inline, VerseRef } from "@/components/RichText";
import { AuthorityBadge, authorityOf } from "@/components/AuthorityBadge";
import { useVerse } from "@/lib/data";
import { BOOK_TITLES, to, verseBook, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import {
  englishLabel, lyricLinkOf, songTo, stanzaEnglish, trLinkOf, verseByOfFamily, wfwParts,
  type LyricLine, type SongCanon, type SongView, type Stanza, type StanzaEnglish, type VerseAuthority, type VerseBy,
} from "./lib";
import { lyricLang } from "./lang";

/** Text of a song file, every character kept. The shared <Inline> reads *…* as emphasis and drops the asterisks; in a
 *  song file an asterisk is always a character of the text (the source writes it "\*": 37 places in 10 songs), so the
 *  text is handed over in the pieces between the asterisks and the asterisks are written out. Scripture references in
 *  the text still open the verse. */
export function SongText({ text }: { text: string }) {
  if (!text.includes("*")) return <Inline text={text} />;
  return <>{text.split("*").map((piece, i) => <Fragment key={i}>{i > 0 && "*"}{piece && <Inline text={piece} />}</Fragment>)}</>;
}

/** The size of the lyric on the page: it follows the reader's reading size (Display menu), like every reading text. */
const LYRIC = { className: "[--lyric:1.3rem] sm:[--lyric:1.5rem]", style: { fontSize: "calc(var(--lyric) * var(--reading-scale, 1))" } } as const;

/** The lines of a lyric. A line the file marks as a refrain carries the refrain mark; the file's own "(Refrain)" line
 *  and its own reference line "(ŚB 12.3.51)" are shown as the file writes them (the reference opens the verse when
 *  this library has it). In the sing-along view (`sing`) every size is relative to the chosen text size. */
export function Lines({ lines, canon, sing, lang }: { lines: LyricLine[]; canon?: SongCanon; sing?: boolean; lang?: string }) {
  // the language for screen readers (A9b-19): the song's, else told from these lines (src/features/songs/lang.ts)
  const tongue = lang ?? lyricLang(lines.filter((l) => l.kind === "line" || l.kind === "refrain").flatMap((l) => l.parts));
  return (
    <div lang={tongue} className={cn("font-serif italic text-ink [overflow-wrap:anywhere]", sing ? "leading-[1.55]" : cn("leading-[1.7]", LYRIC.className))} style={sing ? undefined : LYRIC.style}>
      {lines.map((l, i) => {
        if (l.kind === "label") return <div key={i} lang="en" className={cn("mb-1 mt-4 flex items-center gap-1.5 font-sans font-semibold not-italic text-songs", sing ? "justify-center text-[max(0.5em,0.75rem)]" : "text-sm")}><Repeat className="size-[1em] shrink-0" aria-hidden="true" />{l.parts[0]}</div>;
        if (l.kind === "cite") {
          const verse = l.ref ? canon?.[l.ref] ?? null : null;
          return <div key={i} lang="en" className={cn("mt-1 font-sans not-italic text-faint", sing ? "text-[max(0.45em,0.75rem)]" : "text-sm")}>{verse ? <VerseRef id={verse}>{l.parts[0]}</VerseRef> : l.parts[0]}</div>;
        }
        const refrain = l.kind === "refrain";
        return (
          <div key={i} className={cn("flex flex-wrap gap-x-8", sing && "justify-center", refrain && "text-songs", refrain && !sing && "relative pl-6")}>
            {refrain && !sing && <Repeat className="absolute left-0 top-[0.65em] size-3.5 opacity-70" role="img" aria-label="Refrain" />}
            {l.parts.map((part, j) => <span key={j}>{refrain && sing && j === 0 && <Repeat className="mr-[0.4em] inline size-[0.55em] opacity-70" role="img" aria-label="Refrain" />}{part}</span>)}
          </div>
        );
      })}
    </div>
  );
}

const verseLines = (iast: string): LyricLine[] => iast.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => ({ kind: "line" as const, parts: [x] }));

/** Everything a stanza shows, with where it comes from. */
export interface StanzaSource {
  english: StanzaEnglish;
  /** the lyric of the song file, else the lines of the linked verse */
  lyric: LyricLine[]; ownLyric: boolean;
  /** the linked verse this stanza takes text from (null: none, or not in this library) */
  verseId: string | null;
  /** "Śrīmad-Bhāgavatam (SB 8.17.8)" */
  from: string | null;
  /** the edition as the verse file names it */
  edition: string;
  /** the verse file's own authority profile (the list of build_songs.py while the file is on its way) */
  profile: Record<string, unknown> | null;
  /** whose translation the verse file holds */
  by: VerseBy;
  /** the translation of the linked verse ("" while it loads, and when this stanza does not show one) */
  translation: string;
  loading: boolean; failed: boolean;
  /** why there is no lyric, in words */
  missing: string | null;
  /** the stanza names a verse that is not in this library */
  unresolved: string | null;
  /** every verse of this library the stanza is linked to */
  refs: string[];
}

/** One stanza is one verse: the link that gives the lyric and the one that gives the translation are the same link in
 *  every stanza of the collection that has both (363 stanzas, counted over all the song files with parse.ts at the
 *  audit build; docs/audit/fix/handback/songs.md). */
export function useStanzaSource(s: Stanza, canon: SongCanon | undefined, authority: VerseAuthority | undefined): StanzaSource {
  const english = stanzaEnglish(s, canon);
  const lyricLink = lyricLinkOf(s);
  const link = trLinkOf(s) ?? lyricLink;
  const verseId = link ? canon?.[link.unit_id] ?? null : null;
  const verse = useVerse(verseId ?? undefined);
  const ownLyric = s.lyric.length > 0;
  const vLyric = useMemo(() => (lyricLink && verse.data ? verseLines(verse.data.verse_text_iast || verse.data.verse_text || "") : []), [lyricLink, verse.data]);
  const lyric = ownLyric ? s.lyric : vLyric;
  const listed = verseId ? authority?.verses[verseId] : undefined;
  const profile = verse.data?.authority_profile
    ?? (listed && authority?.codes[listed] ? { authority_code: listed.split(":")[0], authority_family: authority.codes[listed].family, author_attribution: authority.codes[listed].by ?? undefined } : null);
  const a = authorityOf(profile);
  const loading = !!verseId && verse.isLoading;
  const missing = lyric.length ? null
    : loading && lyricLink ? "Loading the verse…"
      : s.sameAs ? "The text of this stanza is kept with the primary version of this song."
        : /preserved in source/.test(s.headNote ?? "") ? "The lyric of this stanza is not in the song file; it is preserved on the original page."
          : /neither lyric nor translation/.test(s.headNote ?? "") ? "The source has neither lyric nor translation for this stanza."
            // a remark on the "Stanza N" line, or a word for word or an English with no lyric to go with them (10 stanzas
            // of the collection, e.g. SONG_OBEISANCE_42 stanza 2): the lyric was lost on the way into the file
            : s.headNote || s.wordForWord || s.translation.length || s.extended.length ? "The lyric of this stanza is not in the song file." : null;
  return {
    english, lyric, ownLyric, verseId,
    from: verseId ? `${BOOK_TITLES[verseBook(verseId)] ?? "the verse"} (${verseLabel(verseId)})` : null,
    // the edition line of the verse page (features/reader/lib.ts, editionOf): a file that is not Śrīla Prabhupāda's own work names its edition in its profile
    edition: verse.data ? (a.code && a.code !== "P0A" && a.edition) || verse.data.source_edition || a.edition || "" : "",
    profile, by: verseByOfFamily(a.family),
    translation: english.kind === "verse" && verse.data ? verse.data.translation ?? "" : "",
    loading, failed: !!verseId && !!verse.error,
    missing,
    unresolved: link && canon && !verseId ? link.unit_id : null,
    refs: s.links.map((l) => canon?.[l.unit_id]).filter((x): x is string => !!x),
  };
}

/** Word for word: the word set apart from its meaning wherever the file says where the word ends; every character of
 *  the file, in order, and nothing after the last part that the file does not have. */
function WordForWord({ n, text }: { n: number; text: string }) {
  const parts = useMemo(() => wfwParts(text), [text]);
  return (
    <p data-cite-label={`stanza ${n}, word for word`} className="mt-4 font-serif leading-relaxed text-muted [overflow-wrap:anywhere]" style={{ fontSize: "calc(1rem * var(--reading-scale, 1))" }}>
      {parts.map((p, i) => <Fragment key={i}>{p.term != null ? <><em className="text-ink">{p.term}</em>{p.sep}{p.gloss}</> : p.gloss}{p.tail}</Fragment>)}
    </p>
  );
}

/** The translation of the linked verse, under the name its own file gives it. */
function VerseEnglish({ n, src }: { n: number; src: StanzaSource }) {
  const id = src.verseId!;
  return (
    <div data-cite-label={`stanza ${n}, translation of ${verseLabel(id)}`}>
      <div className="label mb-2">{englishLabel("verse", src.by)} · {verseLabel(id)}</div>
      {src.translation
        ? <div className="prose-reading text-ink/90"><p className="!mb-0"><Inline text={src.translation} /></p></div>
        : <p className="text-sm text-muted">{src.loading ? "Loading the verse…" : "The translation of this verse could not be loaded here."}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-faint">
        <span>From {src.from}{src.edition && <>, {src.edition}</>}</span>
        <AuthorityBadge profile={src.profile} />
        <Link to={to.verse(id)} className="touch-target text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">Read the verse with its purport</Link>
      </p>
    </div>
  );
}

/** Copies the address of one stanza and says so. */
function CopyStanzaLink({ songId, n }: { songId: string; n: number }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = window.setTimeout(() => setState("idle"), 2400);
    return () => window.clearTimeout(t);
  }, [state]);
  const copy = async () => {
    const url = `${window.location.origin}${songTo.song(songId, null, n)}`;
    try { await navigator.clipboard.writeText(url); setState("copied"); } catch { setState("failed"); }
  };
  return (
    <>
      <button type="button" onClick={copy} aria-label={`Copy the link to stanza ${n}`} title="Copy the link to this stanza"
        className="touch-target grid size-8 shrink-0 place-items-center rounded-full text-faint outline-none transition-colors hover:bg-raised hover:text-ink focus-visible:ring-2 focus-visible:ring-accent print:hidden">
        {state === "copied" ? <Check aria-hidden className="size-4 text-accent" /> : <Link2 aria-hidden className="size-4" />}
      </button>
      <span role="status" className={cn("text-xs", state === "idle" ? "sr-only" : "text-muted")}>{state === "copied" ? "Link copied" : state === "failed" ? "The link could not be copied — it is in the address bar after a click on the number." : ""}</span>
    </>
  );
}

/** One stanza on the song page. `columns`: the page sets lyric and English side by side on wide screens (the reader
 *  chose both and the song has both); every stanza then keeps the same two columns, so the lyric and the English
 *  stand in the same place from stanza to stanza. One column keeps the measure of running text (R9, about 71
 *  characters a line), centred like the verse page. */
export function StanzaBlock({ s, songId, view, columns, wfw, canon, authority, sourceUrl, lang }: { s: Stanza; songId: string; view: SongView; columns: boolean; wfw: boolean; canon: SongCanon | undefined; authority: VerseAuthority | undefined; sourceUrl: string | null; lang?: string }) {
  const src = useStanzaSource(s, canon, authority);
  const kind = src.english.kind;
  // a lyric written in English by its author is the English of the stanza: it stays in the "Translation" view
  const lyricSide = (view !== "translation" || kind === "author") && (src.lyric.length > 0 || !!src.missing);
  const englishSide = view !== "lyrics" && (kind === "own" || kind === "verse" || s.note.length > 0 || !!src.unresolved);
  const two = columns && view === "both";
  return (
    <section id={`st${s.n}`} data-cite-label={`stanza ${s.n}`} className={cn("scroll-mt-32 py-8 sm:py-10", two ? "max-lg:mx-auto max-lg:max-w-[41rem]" : "mx-auto max-w-[41rem]")}>
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <a href={`#st${s.n}`} aria-label={`Stanza ${s.n} (link)`} className="grid size-9 shrink-0 place-items-center rounded-full border border-accent/40 font-display text-base tabular-nums text-accent outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-accent max-sm:size-11">{s.n}</a>
        <CopyStanzaLink songId={songId} n={s.n} />
        {s.repeatOf != null && <a href={`#st${s.repeatOf}`} className="chip touch-target"><Repeat className="size-3 text-songs" aria-hidden="true" />Refrain · as stanza {s.repeatOf}</a>}
        {s.lyricNote && <span className="chip">{s.lyricNote}</span>}
        <span className="h-px min-w-6 flex-1 bg-line/70" />
        {src.refs.map((r) => <VerseRef key={r} id={r} className="text-sm">{verseLabel(r)}</VerseRef>)}
      </div>
      <div className={cn("grid grid-cols-1 gap-6", two && "lg:grid-cols-2 lg:gap-12")}>
        {lyricSide && (
          <div className="min-w-0">
            {src.lyric.length > 0 ? <Lines lines={src.lyric} canon={canon} lang={src.ownLyric ? lang : undefined} /> : (
              <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">{src.missing}
                {sourceUrl && !s.sameAs && !src.loading && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent underline decoration-dotted underline-offset-4">Original page <ExternalLink aria-hidden className="size-3" /></a></>}
                {s.sameAs && <> <Link to={songTo.song(s.sameAs, null, s.n)} className="text-accent underline decoration-dotted underline-offset-4">Open it there</Link></>}
              </p>
            )}
            {!src.ownLyric && src.lyric.length > 0 && src.from && <p className="mt-2 text-xs text-faint">Verse text from {src.from}{src.edition && <>, {src.edition}</>}.</p>}
            {kind === "author" && !s.lyricNote && <p className="label mt-3">{englishLabel("author")}</p>}
            {wfw && s.wordForWord && <WordForWord n={s.n} text={s.wordForWord} />}
          </div>
        )}
        {englishSide && (
          <div className={cn("min-w-0", two && "lg:col-start-2")}>
            {kind === "own" && (
              <div data-cite-label={`stanza ${s.n}, reference translation`}>
                <div className="label mb-2">{englishLabel("own")}</div>
                <div className="prose-reading text-ink/90">
                  {s.translation.map((para, i) => <p key={i} className={i === s.translation.length - 1 && !s.extended.length ? "!mb-0" : undefined}><SongText text={para} /></p>)}
                  {s.extended.length > 0 && (
                    <div className={cn("border-l-2 border-line pl-4", s.translation.length > 0 && "mt-4")}>
                      <div className="label mb-1 font-sans">Extended translation</div>
                      {s.extended.map((para, i) => <p key={i} className={i === s.extended.length - 1 ? "!mb-0" : undefined}><SongText text={para} /></p>)}
                    </div>
                  )}
                </div>
              </div>
            )}
            {kind === "verse" && <VerseEnglish n={s.n} src={src} />}
            {src.unresolved && <p className="text-sm text-muted">This stanza names the verse {src.unresolved.replace(/_/g, " ")}, which is not in this library.</p>}
            {s.note.length > 0 && (
              <div data-cite-label={`stanza ${s.n}, note`} className={cn("rounded-xl bg-raised/60 p-4", (kind === "own" || kind === "verse" || !!src.unresolved) && "mt-4")}>
                <div className="label mb-1">{kind === "verse" ? "Note in the song file" : "Note"}</div>
                <div className="prose-reading text-ink/90">
                  {s.note.map((para, i) => <p key={i} className={i === s.note.length - 1 ? "!mb-0" : undefined}><SongText text={para} /></p>)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** What is shown again after a stanza in the sing-along view, on request: the lines the file marks as its refrain
 *  (`marked`), else the first stanza. `of` is the stanza the lines come from. */
export interface SingRefrain { lines: LyricLine[]; of: number; marked: boolean }

/** One stanza in the sing-along view: the lyric large; on request the English in small print under it, with its label. */
export function SingStanza({ s, canon, authority, sourceUrl, english, current, onPick, refrain, lang }: {
  s: Stanza; canon: SongCanon | undefined; authority: VerseAuthority | undefined; sourceUrl: string | null;
  /** the language of the song's own lyric (lyricLang, src/features/songs/lang.ts) */
  lang?: string;
  english: boolean; current: boolean; onPick: () => void;
  /** written out again after this stanza (null: not asked for, or this stanza is the one repeated) */
  refrain: SingRefrain | null;
}) {
  const src = useStanzaSource(s, canon, authority);
  const kind = src.english.kind;
  const small = "font-sans not-italic text-[max(0.42em,0.8125rem)] leading-normal";
  return (
    <section data-sing-stanza={s.n} data-cite-label={`stanza ${s.n}`} aria-current={current ? "true" : undefined} onClick={onPick}
      className={cn("cursor-pointer rounded-3xl px-2 py-[0.9em] transition-colors sm:px-6", current ? "bg-accent-soft" : "hover:bg-raised/50")}>
      <div className={cn("mb-[0.5em] flex items-center justify-center gap-3 font-display text-[max(0.5em,0.75rem)] not-italic tabular-nums", current ? "text-accent" : "text-songs")}>
        <span className="h-px w-8 bg-line" />{s.n}{s.repeatOf != null && <Repeat className="size-[1em]" role="img" aria-label={`Refrain, as stanza ${s.repeatOf}`} />}<span className="h-px w-8 bg-line" />
      </div>
      {src.lyric.length ? <Lines lines={src.lyric} canon={canon} sing lang={src.ownLyric ? lang : undefined} /> : (
        <p className={cn(small, "text-faint")}>{src.missing ?? "No lyric for this stanza."}{sourceUrl && !src.loading && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">Original page</a></>}</p>
      )}
      {refrain && src.lyric.length > 0 && (
        <div className="mt-[0.7em] text-songs" role="group" aria-label={refrain.marked ? `Refrain, repeated from stanza ${refrain.of}` : `Stanza ${refrain.of}, repeated`}>
          <div className={cn(small, "mb-[0.2em] flex items-center justify-center gap-1.5 font-semibold")}><Repeat className="size-[1em]" aria-hidden="true" />{refrain.marked ? "Refrain" : `Stanza ${refrain.of} again`}</div>
          <div lang={lang} className="font-serif italic leading-[1.55] [overflow-wrap:anywhere]">
            {refrain.lines.filter((l) => l.kind === "line" || l.kind === "refrain").map((l, i) => <div key={i} className="flex flex-wrap justify-center gap-x-8">{l.parts.map((part, j) => <span key={j}>{part}</span>)}</div>)}
          </div>
        </div>
      )}
      {english && kind === "own" && (
        <div data-cite-label={`stanza ${s.n}, reference translation`} className={cn(small, "mx-auto mt-[0.9em] max-w-[46rem] text-muted")}>
          <div className="label mb-1 !text-[0.8125rem]">{englishLabel("own")}</div>
          {s.translation.map((para, i) => <p key={i} className="mt-1"><SongText text={para} /></p>)}
          {s.extended.map((para, i) => <p key={`x${i}`} className="mt-1"><SongText text={para} /></p>)}
        </div>
      )}
      {english && kind === "verse" && src.verseId && (
        <div data-cite-label={`stanza ${s.n}, translation of ${verseLabel(src.verseId)}`} className={cn(small, "mx-auto mt-[0.9em] max-w-[46rem] text-muted")}>
          <div className="label mb-1 !text-[0.8125rem]">{englishLabel("verse", src.by)} · {verseLabel(src.verseId)}</div>
          <p className="mt-1">{src.translation ? <Inline text={src.translation} /> : src.loading ? "Loading the verse…" : "The translation of this verse could not be loaded here."}</p>
        </div>
      )}
    </section>
  );
}
