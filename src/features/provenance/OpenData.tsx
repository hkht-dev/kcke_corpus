import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2, Play } from "lucide-react";
import { CORPUS_BASE, INDEX_BASE, useChangelog, useManifest, useStats } from "@/lib/data";
import { divisionKey, rawPath, to, xrefShard } from "@/lib/refs";
import { KG_BASE, conceptShard, useKgManifest, useKgReview } from "@/lib/kg";
import { STAGE4_BASE, s4Folder, s4Shard, s4Suffix } from "@/lib/stage4";
import { s4MaskEmails } from "@/features/pipeline/redact";
import { KgNotice } from "@/features/kg/KgNotice";
import { Page, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { JsonTree } from "./JsonTree";
import { fmtBytes } from "./SourceBrowser";
import { Fig, hasFiguresFile, useChangelogStage4 } from "./figures";
import type { GuardedEntry } from "./syncGuard";

/** One family of data files: its path pattern, its shape and a real example. `text`: plain text, not JSON.
 *  `optional`: a file a generator writes from now on — the card shows only when the data says the file is there. */
interface Endpoint { path: string; type: string; what: string; example: string; base?: string; text?: boolean; optional?: boolean }

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ } }}
      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted hover:border-accent/60 hover:text-accent max-sm:min-h-11 max-sm:px-3.5">
      {done ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}{done ? "Copied" : label}
    </button>
  );
}
function Code({ title, code }: { title: string; code: string }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
        <h2 className="h-card">{title}</h2>
        <CopyBtn text={code} />
      </figcaption>
      {/* a block that scrolls sideways takes the keyboard focus, so it can be scrolled without a mouse (WCAG 2.1.1, A9b-17) */}
      <pre tabIndex={0} role="region" aria-label={`${title} — code`} className="scrollbar-thin overflow-x-auto bg-raised/40 p-4 font-mono text-[13px] leading-6 text-ink">{code}</pre>
    </figure>
  );
}

interface Result { url: string; status: number; ms: number; bytes: number; json: unknown; text: string | null; error: string | null }
/** Fetch an endpoint for real and show what came back. */
function TryIt({ url, blocked, text: asText }: { url: string; blocked?: string; text?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => { setRes(null); }, [url]);
  const run = async () => {
    setBusy(true);
    const t0 = performance.now();
    try {
      const r = await fetch(url);
      const text = s4MaskEmails(await r.text());   // an e-mail address in a raw stage 4 file is never shown (audit A8b-02)
      const ms = Math.round(performance.now() - t0);
      const html = (r.headers.get("content-type") ?? "").includes("text/html");
      let json: unknown; let error: string | null = null;
      if (!r.ok || html) error = `HTTP ${html && r.ok ? 404 : r.status} — nothing is served at this path`;
      else if (!asText) { try { json = JSON.parse(text); } catch (e) { error = `Not JSON: ${(e as Error).message}`; } }
      setRes({ url, status: html && r.ok ? 404 : r.status, ms, bytes: new Blob([text]).size, json, text: asText && !error ? text.split("\n").slice(0, 40).join("\n") : null, error });
    } catch (e) { setRes({ url, status: 0, ms: Math.round(performance.now() - t0), bytes: 0, json: undefined, text: null, error: (e as Error).message }); }
    setBusy(false);
  };
  return (
    <div>
      <button type="button" onClick={run} disabled={busy || !!blocked} className="btn btn-sm max-sm:h-11">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}Try it
      </button>
      {blocked && <span className="ml-3 text-xs text-muted">{blocked}</span>}
      {res && (
        <div className="mt-3 rounded-xl border border-line bg-surface p-3" aria-live="polite">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className={cn("rounded-full px-2 py-0.5 font-medium tabular-nums", res.error ? "bg-danger/15 text-danger" : "bg-success/15 text-success")}>{res.status || "ERR"}</span>
            <span className="tabular-nums">{fmtBytes(res.bytes)}</span><span className="tabular-nums">{res.ms} ms</span>
            <code className="min-w-0 truncate font-mono">{res.url}</code>
          </div>
          {res.error ? <p className="text-sm text-danger">{res.error}</p>
            : res.text != null ? <pre tabIndex={0} role="region" aria-label="The first lines of the answer" className="scrollbar-thin max-h-96 overflow-auto font-mono text-xs leading-5 text-ink">{res.text}</pre>
            : <div tabIndex={0} role="region" aria-label="The answer" className="scrollbar-thin max-h-96 overflow-auto"><JsonTree value={res.json} depth={1} /></div>}
        </div>
      )}
    </div>
  );
}

function EndpointCard({ e, base }: { e: Endpoint; base: string }) {
  const [p, setP] = useState(e.example);
  useEffect(() => { setP(e.example); }, [e.example]);
  const url = `${base}/${p}`;
  return (
    <li className="card min-w-0 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <code className="break-all font-mono text-sm font-semibold text-ink" data-path={`${base}/${e.path}`}>{base}/{e.path}</code>
        <code className="rounded bg-accent-soft px-2 py-0.5 font-mono text-xs text-accent">{e.type}</code>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{e.what}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5 font-mono text-xs focus-within:border-accent max-sm:min-h-11">
          <span className="shrink-0 text-faint">{base}/</span>
          <input value={p} onChange={(ev) => setP(ev.target.value.replace(/^\/+/, ""))} aria-label={`Path to request for ${e.path}`} spellCheck={false} className="min-w-0 flex-1 bg-transparent text-ink outline-none" />
        </label>
        <CopyBtn text={`fetch("${new URL(url, window.location.origin).href}").then(r => ${e.text ? "r.text()" : "r.json()"})`} label="Copy fetch" />
      </div>
      <div className="mt-3"><TryIt url={url} text={e.text} blocked={/[{}]/.test(p) ? "Replace the {placeholder} in the path first." : undefined} /></div>
    </li>
  );
}

function Cards({ list, present }: { list: Endpoint[]; present: Set<string> }) {
  const shown = list.filter((e) => !e.optional || present.has(`${e.base ?? INDEX_BASE}/${e.example}`));
  return <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">{shown.map((e) => <EndpointCard key={`${e.base ?? INDEX_BASE}/${e.path}`} e={e} base={e.base ?? INDEX_BASE} />)}</ul>;
}

export default function OpenData() {
  const manifest = useManifest().data;
  const stats = useStats().data;
  const kgm = useKgManifest().data;
  const kgReview = useKgReview().data;
  const log3 = useChangelog().data, log4 = useChangelogStage4().data;
  // the newest sync that wrote its full list of changes (index/changes/…), as the example of that card — and the sign that the folder exists
  const detail = useMemo(() => [...(log3 ?? []), ...(log4 ?? [])]
    .filter((e): e is GuardedEntry & { detail: string } => typeof (e as GuardedEntry).detail === "string" && !!(e as GuardedEntry).detail)
    .sort((a, b) => b.syncedAt.localeCompare(a.syncedAt))[0]?.detail ?? null, [log3, log4]);
  useEffect(() => { document.title = "Data files — Vāṇī Atlas"; }, []);
  // a real, canonical verse id to build working examples from
  const v = stats?.topCited[0]?.[0] ?? "BG_2_13";
  const domain = kgm?.domains?.[0]?.slug ?? "bhakti-science";
  const year = manifest ? manifest.years[1] : 1975;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const abs = (b: string) => (/^https?:/.test(b) ? b : origin + b);
  const LETTER = "LTR_19730109_MR_ROBERT_KEENE_001";

  const index = useMemo<Endpoint[]>(() => [
    { path: "manifest.json", type: "Manifest", example: "manifest.json", what: "When the indexes were generated, the source repository and commit, total counts (verses, lectures, letters, chapters, files, words, Q&A, dictionary words, places, people), the verse books and prose books, and the span of years." },
    { path: "figures.json", type: "Figures", example: "figures.json", optional: true, what: "Every headline number of the library with one line saying exactly what it counts (files or recordings, with or without the songs)." },
    { path: "verses/toc/{BOOK}.json", type: "VerseToc", example: `verses/toc/${v.split("_")[0]}.json`, what: "Table of contents of a verse book (BG, SB, CC, ISO, NOI): groups (cantos / līlās) → chapters with title, verse-file count, words and citation totals." },
    { path: "verses/ch/{divisionKey}.json", type: "VerseChapter", example: `verses/ch/${divisionKey(v)}.json`, what: "One chapter: every verse with its label, transliteration, translation and citation count, plus previous / next chapter keys." },
    { path: "xref/{shard}.json", type: "XrefShard", example: `xref/${xrefShard(v)}.json`, what: "Reverse citations: verse id → every lecture segment (L), letter (T), book chapter (B) and purport (V) that cites it. Sharded by book, canto or līlā." },
    { path: "xrefstubs/{shard}.json", type: "XrefStubs", example: `xrefstubs/${xrefShard(v)}.json`, what: "Beside each xref shard: every talk (L) and letter (T) that shard cites, once, with what a citation row shows — a talk's title, date, place, kind and the recording it repeats; a letter's recipient, date, place and opening words — so that a list of citations needs no whole list of talks or letters." },
    { path: "citecounts.json", type: "CiteCounts", example: "citecounts.json", what: "Verse id → total number of citations across the corpus (only verses cited at least once)." },
    { path: "unresolved.json", type: "Unresolved", example: "unresolved.json", optional: true, what: "References to a verse that find no text in the library, with the reason — the work list behind “that canto is not in the library yet”." },
    { path: "source_notes.json", type: "SourceNotes", example: "source_notes.json", optional: true, what: "Known faults of a source file (a scanning error, residue in a translation …): verse or chapter id → one plain sentence, shown beside the text until the source is corrected. The files themselves stay as they are." },
    { path: "lectures.json", type: "LectureStub[]", example: "lectures.json", what: "Every lecture and conversation: title, date, location and place slug, category, words, segments, verses discussed, whether it has audience Q&A, other speakers." },
    { path: "letters.json", type: "LetterStub[]", example: "letters.json", what: "Every letter: date, place, recipient and person slug, words, opening snippet, verses cited." },
    { path: "books.json", type: "ProseBook[]", example: "books.json", what: "The prose books with their chapters (file stem, number, title, words)." },
    { path: "places.json", type: "Place[]", example: "places.json", what: "Places with coordinates (when geocoded), lecture / letter counts, first and last dates and a per-year breakdown." },
    { path: "days.json", type: "Days", example: "days.json", what: "Calendar: ISO date → the lecture ids (L) and letter ids (T) of that day and the place." },
    { path: "days/{yyyy}.json", type: "object", example: "days/1973.json", what: "One year of the calendar: ISO date → the talks (L) and letters (T) of that day, each its row exactly as in lectures.json / letters.json, and the place." },
    { path: "onthisday/{mm-dd}.json", type: "object", example: "onthisday/03-12.json", what: "One day of the year across the years (366 files): year → the talks (L) and letters (T) of that day, the same rows as in days/." },
    { path: "counts.json", type: "object", example: "counts.json", what: "The counts behind the time pages: per date [talks, letters] (byDay), per day of the year [records, years] (byMonthDay), per year [letters, classes, walks, conversations, other] (byYear), and the records dated to no year (undated). A talk counts once per recording." },
    { path: "timeline.json", type: "array", example: "timeline.json", what: "One short row per dated letter and recording: [id, date, lane, title or recipient, place] — lane 0 letters, 1 classes, 2 walks, 3 conversations, 4 other — and, for a recording without a transcript, the source's note as a sixth field." },
    { path: "lectures/y/{yyyy}.json", type: "LectureStub[]", example: "lectures/y/1973.json", what: "The talks of one year, each its row exactly as in lectures.json (undated.json: the talks with no year)." },
    { path: "letters/y/{yyyy}.json", type: "LetterStub[]", example: "letters/y/1973.json", what: "The letters of one year, each its row exactly as in letters.json (undated.json: the letters with no year)." },
    { path: "journey.json", type: "Stay[]", example: "journey.json", what: "Consecutive stays in order — from, to, place and number of items — the route drawn on the globe." },
    { path: "people.json", type: "PersonStub[]", example: "people.json", what: "People (letter recipients and conversation partners) with letter / talk counts and first / last dates." },
    { path: "people/{slug}.json", type: "PersonDetail", example: "people/{slug}.json", what: "One person: aliases and the ids of all their letters and talks. Take a slug from people.json." },
    { path: "qa/index.json", type: "QaIndex", example: "qa/index.json", what: "Number of question-and-answer exchanges in total and per year." },
    { path: "qa/{year}.json", type: "QaItem[]", example: `qa/${year}.json`, what: "The exchanges of one year (\"unknown\" for undated talks): who asked, the question, and the start of Śrīla Prabhupāda’s answer, with lecture id and segment." },
    { path: "dict/index.json", type: "DictIndex", example: "dict/index.json", what: "Sanskrit dictionary overview: total words, words per letter and the most frequent words; how many times words are given in the word-for-word lists (uses), the word-to-verse links (links), the most verses a letter file lists for one word (listed) and how many words have a file of their own under dict/w/ (files)." },
    { path: "dict/{letter}.json", type: "DictShard", example: "dict/k.json", what: "Words whose diacritic-folded form starts with the letter (a–z, \"_\" otherwise): the number of verses whose word-for-word gives the word, its meanings with how often each is given (top 12) and verse ids (up to 60). Also, where they apply: the verse files per book, the whole count whatever the ids list (b); the times the word is given, when more than its verses (u); how many meanings there are, when more than the 12 listed (mn); and for a word with more than 60 verses the name of its own file under dict/w/ (f)." },
    { path: "dict/w/{f}.json", type: "DictWordFile", example: "dict/w/ca.json", what: "One word with more verses than its letter file lists (named by f in the letter file): every verse id in the order of the books (v), every meaning with how often it is given (m), and for each verse the meaning given there (g, a position in m; −1 when none), with the counts n, u and b as in the letter file." },
    { path: "slokas/{letter}.json", type: "SlokaShard", example: "slokas/d.json", what: "Sorted [first line in IAST, verse id] pairs for finding a verse by how it begins." },
    { path: "stats.json", type: "Stats", example: "stats.json", what: "Aggregates behind the visualisations: per-year activity, words per collection, the 200 most cited verses, citation flows, authority and verification tallies, data-quality counts and the corpus hierarchy." },
    { path: "files.json", type: "{ base, files, bytes, dirs[] }", example: "files.json", what: "Directory tree of the mirror: one row per folder with its own and cumulative file counts and bytes, and the name of its listing shard." },
    { path: "files/{dir}.json", type: "{ path, dirs, files }", example: "files/verses__BG.json", what: "Listing of one folder (\"/\" becomes \"__\"; the root is files/_root.json): sub-folder names and [file name, bytes] pairs." },
    { path: "SHA256SUMS.txt", type: "text", example: "SHA256SUMS.txt", text: true, what: "Checksum of every source file, one line each in `sha256sum -c` format, paths relative to the mirror folder: check a downloaded file or the whole mirror." },
    { path: "changelog.json", type: "SyncEntry[]", example: "changelog.json", what: "Sync history of the source texts, newest first: commit, date, files added / changed / removed and the first paths of each." },
    { path: "changelog_stage4.json", type: "SyncEntry[]", example: "changelog_stage4.json", what: "Sync history of the knowledge files (AI-extracted, pending review), in the same shape." },
    { path: "changes/{mirror}-{time}.json", type: "object", example: detail ?? "changes/stage4-{time}.json", optional: true, what: "The whole record of one sync, named by the change-log entry that it belongs to (its detail): every path added, changed and removed (the change log lists only the first 20 of each), the commit before and after, and the ids inside the changed files that are gone, new, edited or moved." },
    { path: "privacy.json", type: "object", example: "privacy.json", what: "Written by the sync: for each mirror, where its files hold personal or private data (e-mail addresses, local paths that name a user account, keys, storage addresses) — by kind, key, folder and file, never a value. The files stay as the source has them; the screens hide every key listed under hide and hideKeys." },
    { path: "build_state.json", type: "object", example: "build_state.json", what: "When each generator last ran (index, songs, graph, coverage, kg, search, sem), how long it took and the fingerprint of its inputs." },
    { path: "build_report.json", type: "object", example: "build_report.json", what: "Diagnostics of the last index build: parse errors and how many scripture references resolved to a verse file, with the most frequent unresolved ones." },
  ], [v, year, detail]);

  const songs = useMemo<Endpoint[]>(() => [
    { path: "songs/index.json", type: "SongIndex", example: "songs/index.json", what: "Every song: title (and in Devanagari), author, songbooks, number of stanzas, words, first line, moods and rāga — and the totals." },
    { path: "songs/{list}.json", type: "list", example: "songs/authors.json", what: "The ways into the songs, one file each: authors.json, books.json (songbooks with their chapters), moods.json, ragas.json." },
    { path: "songs/by_verse.json", type: "object", example: "songs/by_verse.json", what: "Verses of scripture quoted in the songs, and the songs that quote each." },
    { path: "songs/canon.json", type: "object", example: "songs/canon.json", what: "Verse id → where a song's lyric gives that verse of scripture." },
    { path: "songs/purports.json", type: "object", example: "songs/purports.json", what: "Talks in which Śrīla Prabhupāda explains a song, and songs held twice in the source." },
    { path: "songs/verse_authority.json", type: "object", example: "songs/verse_authority.json", what: "The authority codes of the lyrics that are verses of scripture." },
  ], []);

  const connections = useMemo<Endpoint[]>(() => [
    { path: "related/{shard}.json", type: "RelatedShard", example: `related/${xrefShard(v)}.json`, what: "Verse id → up to 12 verses most often quoted together with it in the same talk, letter, prose chapter or purport: [verse id, score, number of shared sources]. Sharded like xref." },
    { path: "network/people.json", type: "PeopleNet", example: "network/people.json", what: "People with at least three letters or talks (at most 600) and the links between people who spoke in the same talk, with the number of shared talks per year." },
    { path: "network/correspondence.json", type: "CorrRow[]", example: "network/correspondence.json", what: "The 60 most frequent recipients of letters: letters per year, first and last dated letter, and the five places most of their letters were written from." },
    { path: "network/person-place.json", type: "PersonPlace", example: "network/person-place.json", what: "Per person the places, and per place the people: letters written to the person from the place, and talks at the place in which the person spoke." },
    { path: "sem/manifest.json", type: "object", example: "sem/manifest.json", what: "Search by meaning: what was embedded, the model, the chunking, the evaluation and the list of its files. The vectors and maps beside it (*.bin, words.txt) are binary and read by the search page itself." },
  ], [v]);

  const kgList = useMemo<Endpoint[]>(() => [
    { path: "manifest.json", base: KG_BASE, type: "KgManifest", example: "manifest.json", what: "The knowledge digest: when and from which stage-4 commit it was built, the number of texts covered, counts of concepts, claims, questions … and the domains." },
    { path: "SOURCE.json", base: KG_BASE, type: "object", example: "SOURCE.json", what: "The stage-4 repository, folder and commit the digest was built from." },
    { path: "review.json", base: KG_BASE, type: "KgReview", example: "review.json", what: "Review status of the extracted files: their own verdicts, confidence, flags by topic and per collection." },
    { path: "review_critical.json", base: KG_BASE, type: "object", example: "review_critical.json", optional: true, what: "The critical warnings of the extraction files, listed for review." },
    { path: "timeline.json", base: KG_BASE, type: "KgTimeline", example: "timeline.json", what: "Themes over time: concepts and domains per year of the dated texts." },
    { path: "build_report.json", base: KG_BASE, type: "object", example: "build_report.json", what: "Diagnostics of the last digest build." },
    { path: "concepts/top.json", base: KG_BASE, type: "ConceptStub[]", example: "concepts/top.json", what: "The most mentioned concepts with their type, number of mentions, place on the concept map and domain." },
    { path: "concepts/search.json", base: KG_BASE, type: "ConceptSearchRow[]", example: "concepts/search.json", what: "Every searchable concept: [id, label, type, mentions]." },
    { path: "concepts/redirects.json", base: KG_BASE, type: "ConceptRedirects", example: "concepts/redirects.json", what: "Old concept id → the id it was merged into by a reviewed decision; an address with an old id opens the record it became part of. Empty until a merge is approved." },
    { path: "gone.json", base: KG_BASE, type: "KgGone", example: "gone.json", what: "Ids an earlier build of the digest published and a later one does not — concepts, texts and questions — with the day each left and the id that took its place, when one is known; and the ids that now stand for something else. A saved item or an old link uses it to say what became of it." },
    { path: "concepts/links.json", base: KG_BASE, type: "ConceptLink[]", example: "concepts/links.json", what: "The strongest relations between concepts (source, target, weight, relation)." },
    { path: "concepts/shard/{shard}.json", base: KG_BASE, type: "ConceptShard", example: `concepts/shard/${conceptShard("Concept_Krishna")}.json`, what: "Full records of the concepts whose id falls in the shard: definitions, where they are mentioned, related concepts." },
    { path: "domains/{slug}.json", base: KG_BASE, type: "DomainDetail", example: `domains/${domain}.json`, what: "One domain: its concepts, kinds of items, years and the texts that speak of it most." },
    { path: "catalog/{catalogue}/{domain}.json", base: KG_BASE, type: "CatalogItem[]", example: `catalog/questions/${domain}.json`, what: "The catalogues (questions, analogies, refuted views, stories, instructions, process chains) of one domain, each item with the text it was drawn from; catalog/{catalogue}/index.json lists the domains." },
    { path: "asked/{shard}.json", base: KG_BASE, type: "KgAskedItem[]", example: `asked/${year}.json`, what: "The questions put to Śrīla Prabhupāda in the talks of one year, as the extraction classified them; busy years are split into parts. asked/index.json lists the files with their totals." },
    { path: "unit/{kind}/{id}.json", base: KG_BASE, type: "KgUnit", example: `unit/v/${v}.json`, what: "What was extracted from one text (kind v verse, l talk, t letter, b prose chapter), part by part." },
  ], [v, domain, year]);

  const coverage = useMemo<Endpoint[]>(() => [
    { path: "stage4/summary.json", type: "S4Summary", example: "stage4/summary.json", what: "Extraction coverage: per collection how many texts have their knowledge files, the files found, flags, verdicts and the stage-4 commit." },
    { path: "stage4/{collection}.json", type: "S4Rows", example: "stage4/letters.json", what: "One row per text of the collection (verses, lectures, letters, prose, songs): status, parts expected and found, bytes, flags, verdict." },
    { path: "stage4/missing.json", type: "S4Missing", example: "stage4/missing.json", what: "The texts that have no knowledge file yet, or only some of their parts." },
    { path: "stage4/orphans.json", type: "S4Orphans", example: "stage4/orphans.json", what: "Knowledge files without their text, with unexpected names, unreadable or set aside upstream." },
    { path: "stage4/detail/{kind}/{shard}.json", type: "S4DetailShard", example: `stage4/detail/t/${s4Shard("t", LETTER)}.json`, what: "Per text, its knowledge files: part ids, sizes, counts of what each holds, versions, model and dates." },
  ], []);

  const kgRaw = useMemo<Endpoint[]>(() => {
    const folder = s4Folder("letters") ?? "kg_extracted_v10_letters", suffix = s4Suffix("letters") ?? "_kg_v10_claude.json";
    return [{ path: "{folder}/{file}", base: STAGE4_BASE, type: "raw stage 4", example: `${folder}/${LETTER}${suffix}`, what: "A knowledge file exactly as the extraction wrote it (folders kg_extracted_v8 for verses, _v9_lectures, _v10_letters, _v10_prose)." }];
  }, []);

  const raw = useMemo<Endpoint[]>(() => [
    { path: "verses/{BOOK}/{verseId}.json", base: CORPUS_BASE, type: "RawVerse", example: rawPath.verse(v), what: "One verse: Devanagari, transliteration, word-for-word synonyms, translation, purport paragraphs, edition and authority profile." },
    { path: "lectures/{COL}_v2/{lectureId}.json", base: CORPUS_BASE, type: "RawLecture", example: "lectures/BG_v2/660530_BG_3_21_NEW_YORK.json", what: "One lecture or conversation (COL = BG, SB, CC, CONV): metadata and segments with speaker turns, verse references and Q&A flags." },
    { path: "letters/{letterId}.json", base: CORPUS_BASE, type: "RawLetter", example: rawPath.letter(LETTER), what: "One letter: date, place, recipient, salutation, body, postscript and authority profile." },
    { path: "other_texts/{CODE}/{stem}.json", base: CORPUS_BASE, type: "RawProse", example: "other_texts/POY/POY_CH05.json", what: "One chapter of a prose book: title, full text and chunks." },
    { path: "songs/{songId}.json", base: CORPUS_BASE, type: "raw song", example: "songs/SONG_ADHARAM_MADHURAM.json", what: "One song: its profile (title, author as found, songbooks), the full text in stanzas with lyric and translation, the stanza index and authority profiles." },
  ], [v]);

  // the optional files, from what the data says of them — never by asking for a file that may answer 404
  const present = useMemo(() => {
    const p = new Set<string>();
    if (hasFiguresFile(manifest)) for (const f of ["figures.json", "unresolved.json", "source_notes.json"]) p.add(`${INDEX_BASE}/${f}`);
    if (kgReview?.critical?.file) p.add(`${KG_BASE}/${kgReview.critical.file}`);
    if (detail) p.add(`${INDEX_BASE}/${detail}`);
    return p;
  }, [manifest, kgReview, detail]);

  const iBase = abs(INDEX_BASE), cBase = abs(CORPUS_BASE);
  const js = `// Plain JSON files, no query language.
// Run this in the console of this site while signed in:
// the site adds your access pass to each request.
// Without the pass the server refuses the file.
const base = "${iBase}";
const manifest = await fetch(\`\${base}/manifest.json\`).then(r => r.json());
console.log(manifest.counts);          // { verses, lectures, letters, … }

// Who cites ${v}?
const xref = await fetch(\`\${base}/xref/${xrefShard(v)}.json\`).then(r => r.json());
for (const [kind, sourceId, segment] of xref["${v}"] ?? []) console.log(kind, sourceId, segment);

// …and the original, unmodified verse file:
const verse = await fetch("${cBase}/${rawPath.verse(v)}").then(r => r.json());
console.log(verse.translation);`;
  const js2 = `// One row per letter (in the console of this site).
const letters = await fetch("${iBase}/letters.json").then(r => r.json());
console.log(letters.length, "letters;", letters[0].id, letters[0].d, letters[0].to);`;
  const sh = `# A file saved with "Download original" (source browser)
# can be checked on your own machine:
sha256sum ${v}.json
# compare with the checksum on the file's source page`;

  return (
    <Page>
      <PageHeader eyebrow="For developers" title="Data files"
        lede={<span className="block max-w-2xl">The whole site runs on JSON files: generated indexes under <code className="font-mono text-base text-ink">{INDEX_BASE}/</code>, the knowledge digest under <code className="font-mono text-base text-ink">{KG_BASE}/</code> and the untouched source mirror under <code className="font-mono text-base text-ink">{CORPUS_BASE}/</code>{manifest ? <> — <Fig k="counts.files" v={manifest.counts.files} /> source files</> : null}. They are part of this private library: the server gives them only to signed-in, approved readers, so the examples below work in this browser and not from another site or from a script.</span>} />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Code title="JavaScript, in this site’s console" code={js} />
        <div className="min-w-0 space-y-4">
          <Code title="JavaScript: a whole index" code={js2} />
          <Code title="Shell: check a saved file" code={sh} />
        </div>
      </section>

      <section className="mt-8 card p-5 text-sm leading-relaxed text-muted sm:p-6">
        <h2 className="h-card">Conventions</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          <li><span className="text-ink">Verse ids are canonical</span> — the verse file’s stem (for example <code className="font-mono text-ink">{v}</code>). A file may cover a range of verses; references to any verse of the range resolve to that file’s id.</li>
          <li>Dates are ISO <code className="font-mono text-ink">YYYY-MM-DD</code>, or <code className="font-mono text-ink">null</code> when unknown.</li>
          <li>Text uses light markdown: <code className="font-mono text-ink">*italic*</code> and <code className="font-mono text-ink">**bold**</code>.</li>
          <li>Index shapes are declared as TypeScript types (named beside each endpoint) in <code className="font-mono text-ink">src/lib/types.ts</code>, <code className="font-mono text-ink">src/lib/kg.ts</code>, <code className="font-mono text-ink">src/lib/stage4.ts</code>, <code className="font-mono text-ink">src/features/songs/lib.ts</code> and <code className="font-mono text-ink">src/features/network/lib.ts</code>; the indexes are regenerated from the mirrors on every sync — see <Link to={to.whatsNew()} className="text-accent underline">What’s new</Link>.</li>
          <li>The full-text search index under <code className="font-mono text-ink">/pagefind/</code> is in Pagefind’s own binary format and is read only by its library.</li>
          <li>Texts © The Bhaktivedanta Book Trust International, Inc. Please keep the attribution with any reuse.</li>
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="idx">
        <h2 id="idx" className="h-section">Generated indexes <span className="font-mono text-base font-normal text-muted">{INDEX_BASE}/**</span></h2>
        <p className="mt-1 text-sm text-muted">Edit the path in any box and press “Try it” to fetch it live from this site.</p>
        <Cards list={index} present={present} />
        <h3 className="h-card mt-8">Songs</h3>
        <Cards list={songs} present={present} />
        <h3 className="h-card mt-8">Connections and search by meaning</h3>
        <Cards list={connections} present={present} />
      </section>

      <section className="mt-10" aria-labelledby="kgdata">
        <h2 id="kgdata" className="h-section">Knowledge layer <span className="font-mono text-base font-normal text-muted">{KG_BASE}/** · {INDEX_BASE}/stage4/** · {STAGE4_BASE}/**</span></h2>
        <KgNotice className="mt-3 max-w-2xl" />
        <p className="mt-3 max-w-2xl text-sm text-muted">Everything in these files was extracted by an AI model from the texts and is pending review: a study aid, never the words of Śrīla Prabhupāda. Each item names the text it was drawn from.</p>
        <h3 className="h-card mt-6">The knowledge digest</h3>
        <Cards list={kgList} present={present} />
        <h3 className="h-card mt-8">Extraction coverage</h3>
        <Cards list={coverage} present={present} />
        <h3 className="h-card mt-8">The knowledge files themselves</h3>
        <Cards list={kgRaw} present={present} />
      </section>

      <section className="mt-10" aria-labelledby="raw">
        <h2 id="raw" className="h-section">Source mirror <span className="font-mono text-base font-normal text-muted">{CORPUS_BASE}/**</span></h2>
        <p className="mt-1 text-sm text-muted">The original stage-3 files, byte for byte. Browse them in the <Link to={to.source()} className="text-accent underline">source browser</Link>, which also shows each file’s SHA-256.</p>
        <Cards list={raw} present={present} />
      </section>
    </Page>
  );
}
