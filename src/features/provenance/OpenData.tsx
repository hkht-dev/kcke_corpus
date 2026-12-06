import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2, Play } from "lucide-react";
import { CORPUS_BASE, INDEX_BASE, useManifest, useStats } from "@/lib/data";
import { divisionKey, rawPath, to, xrefShard } from "@/lib/refs";
import { Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { JsonTree } from "./JsonTree";
import { fmtBytes } from "./SourceBrowser";

interface Endpoint { path: string; type: string; what: string; example: string }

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
      <pre className="scrollbar-thin overflow-x-auto bg-raised/40 p-4 font-mono text-[13px] leading-6 text-ink">{code}</pre>
    </figure>
  );
}

interface Result { url: string; status: number; ms: number; bytes: number; json: unknown; error: string | null }
/** Fetch an endpoint for real and show what came back. */
function TryIt({ url, blocked }: { url: string; blocked?: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => { setRes(null); }, [url]);
  const run = async () => {
    setBusy(true);
    const t0 = performance.now();
    try {
      const r = await fetch(url);
      const text = await r.text();
      const ms = Math.round(performance.now() - t0);
      const html = (r.headers.get("content-type") ?? "").includes("text/html");
      let json: unknown; let error: string | null = null;
      if (!r.ok || html) error = `HTTP ${html && r.ok ? 404 : r.status} — nothing is served at this path`;
      else { try { json = JSON.parse(text); } catch (e) { error = `Not JSON: ${(e as Error).message}`; } }
      setRes({ url, status: html && r.ok ? 404 : r.status, ms, bytes: new Blob([text]).size, json, error });
    } catch (e) { setRes({ url, status: 0, ms: Math.round(performance.now() - t0), bytes: 0, json: undefined, error: (e as Error).message }); }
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
          {res.error ? <p className="text-sm text-danger">{res.error}</p> : <div className="scrollbar-thin max-h-96 overflow-auto"><JsonTree value={res.json} depth={1} /></div>}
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
        <code className="break-all font-mono text-sm font-semibold text-ink">{base}/{e.path}</code>
        <code className="rounded bg-accent-soft px-2 py-0.5 font-mono text-xs text-accent">{e.type}</code>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{e.what}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5 font-mono text-xs focus-within:border-accent">
          <span className="shrink-0 text-faint">{base}/</span>
          <input value={p} onChange={(ev) => setP(ev.target.value.replace(/^\/+/, ""))} aria-label={`Path to request for ${e.path}`} spellCheck={false} className="min-w-0 flex-1 bg-transparent text-ink outline-none" />
        </label>
        <CopyBtn text={`fetch("${new URL(url, window.location.origin).href}").then(r => r.json())`} label="Copy fetch" />
      </div>
      <div className="mt-3"><TryIt url={url} blocked={/[{}]/.test(p) ? "Replace the {placeholder} in the path first." : undefined} /></div>
    </li>
  );
}

export default function OpenData() {
  const manifest = useManifest().data;
  const stats = useStats().data;
  useEffect(() => { document.title = "Data files — Vāṇī Atlas"; }, []);
  // a real, canonical verse id to build working examples from
  const v = stats?.topCited[0]?.[0] ?? "BG_2_13";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const abs = (b: string) => (/^https?:/.test(b) ? b : origin + b);

  const index = useMemo<Endpoint[]>(() => [
    { path: "manifest.json", type: "Manifest", example: "manifest.json", what: "When the indexes were generated, the source repository and commit, total counts (verses, lectures, letters, chapters, files, words, Q&A, dictionary words, places, people), the verse books and prose books, and the span of years." },
    { path: "verses/toc/{BOOK}.json", type: "VerseToc", example: `verses/toc/${v.split("_")[0]}.json`, what: "Table of contents of a verse book (BG, SB, CC, ISO, NOI): groups (cantos / līlās) → chapters with title, verse-file count, words and citation totals." },
    { path: "verses/ch/{divisionKey}.json", type: "VerseChapter", example: `verses/ch/${divisionKey(v)}.json`, what: "One chapter: every verse with its label, transliteration, translation and citation count, plus previous / next chapter keys." },
    { path: "xref/{shard}.json", type: "XrefShard", example: `xref/${xrefShard(v)}.json`, what: "Reverse citations: verse id → every lecture segment (L), letter (T), book chapter (B) and purport (V) that cites it. Sharded by book, canto or līlā." },
    { path: "citecounts.json", type: "CiteCounts", example: "citecounts.json", what: "Verse id → total number of citations across the corpus (only verses cited at least once)." },
    { path: "lectures.json", type: "LectureStub[]", example: "lectures.json", what: "Every lecture and conversation: title, date, location and place slug, category, words, segments, verses discussed, whether it has audience Q&A, other speakers." },
    { path: "letters.json", type: "LetterStub[]", example: "letters.json", what: "Every letter: date, place, recipient and person slug, words, opening snippet, verses cited." },
    { path: "books.json", type: "ProseBook[]", example: "books.json", what: "The prose books with their chapters (file stem, number, title, words)." },
    { path: "places.json", type: "Place[]", example: "places.json", what: "Places with coordinates (when geocoded), lecture / letter counts, first and last dates and a per-year breakdown." },
    { path: "days.json", type: "Days", example: "days.json", what: "Calendar: ISO date → the lecture ids (L) and letter ids (T) of that day and the place." },
    { path: "journey.json", type: "Stay[]", example: "journey.json", what: "Consecutive stays in order — from, to, place and number of items — the route drawn on the globe." },
    { path: "people.json", type: "PersonStub[]", example: "people.json", what: "People (letter recipients and conversation partners) with letter / talk counts and first / last dates." },
    { path: "people/{slug}.json", type: "PersonDetail", example: "people/{slug}.json", what: "One person: aliases and the ids of all their letters and talks. Take a slug from people.json." },
    { path: "qa/index.json", type: "QaIndex", example: "qa/index.json", what: "Number of question-and-answer exchanges in total and per year." },
    { path: "qa/{year}.json", type: "QaItem[]", example: `qa/${manifest ? manifest.years[1] : 1975}.json`, what: "The exchanges of one year (\"unknown\" for undated talks): who asked, the question, and the start of Śrīla Prabhupāda’s answer, with lecture id and segment." },
    { path: "dict/index.json", type: "DictIndex", example: "dict/index.json", what: "Sanskrit dictionary overview: total words, words per letter and the most frequent words." },
    { path: "dict/{letter}.json", type: "DictShard", example: "dict/k.json", what: "Words whose diacritic-folded form starts with the letter (a–z, \"_\" otherwise): the number of verses whose word-for-word gives the word, its meanings with the number of verses for each (top 12) and verse ids (up to 60)." },
    { path: "slokas/{letter}.json", type: "SlokaShard", example: "slokas/d.json", what: "Sorted [first line in IAST, verse id] pairs for finding a verse by how it begins." },
    { path: "stats.json", type: "Stats", example: "stats.json", what: "Aggregates behind the visualisations: per-year activity, words per collection, the 200 most cited verses, citation flows, authority and verification tallies, data-quality counts and the corpus hierarchy." },
    { path: "changelog.json", type: "SyncEntry[]", example: "changelog.json", what: "Sync history, newest first: commit, date, files added / changed / removed and samples." },
    { path: "files.json", type: "{ base, files, bytes, dirs[] }", example: "files.json", what: "Directory tree of the mirror: one row per folder with its own and cumulative file counts and bytes, and the name of its listing shard." },
    { path: "files/{dir}.json", type: "{ path, dirs, files }", example: "files/verses__BG.json", what: "Listing of one folder (\"/\" becomes \"__\"; the root is files/_root.json): sub-folder names and [file name, bytes] pairs." },
    { path: "build_report.json", type: "object", example: "build_report.json", what: "Diagnostics of the last index build: parse errors and how many scripture references resolved to a verse file, with the most frequent unresolved ones." },
  ], [v, manifest]);

  const raw = useMemo<Endpoint[]>(() => [
    { path: "verses/{BOOK}/{verseId}.json", type: "RawVerse", example: rawPath.verse(v), what: "One verse: Devanagari, transliteration, word-for-word synonyms, translation, purport paragraphs, edition and authority profile." },
    { path: "lectures/{COL}_v2/{lectureId}.json", type: "RawLecture", example: "lectures/BG_v2/660530_BG_3_21_NEW_YORK.json", what: "One lecture or conversation (COL = BG, SB, CC, CONV): metadata and segments with speaker turns, verse references and Q&A flags." },
    { path: "letters/{letterId}.json", type: "RawLetter", example: "letters/LTR_19730109_MR_ROBERT_KEENE_001.json", what: "One letter: date, place, recipient, salutation, body, postscript and authority profile." },
    { path: "other_texts/{CODE}/{stem}.json", type: "RawProse", example: "other_texts/POY/POY_CH05.json", what: "One chapter of a prose book: title, full text and chunks." },
  ], [v]);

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
        lede={<>The whole site runs on JSON files: generated indexes under <code className="font-mono text-base text-ink">{INDEX_BASE}/</code> and the untouched source mirror under <code className="font-mono text-base text-ink">{CORPUS_BASE}/</code>{manifest ? <> — <span className="tabular-nums">{nf(manifest.counts.files)}</span> files</> : null}. They are part of this private library: the server gives them only to signed-in, approved readers, so the examples below work in this browser and not from another site or from a script.</>} />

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
          <li>Index shapes are declared as TypeScript types (named beside each endpoint) in <code className="font-mono text-ink">src/lib/types.ts</code>; the indexes are regenerated from the mirror on every sync — see <Link to={to.whatsNew()} className="text-accent underline">What’s new</Link>.</li>
          <li>Texts © The Bhaktivedanta Book Trust International, Inc. Please keep the attribution with any reuse.</li>
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="idx">
        <h2 id="idx" className="h-section">Generated indexes <span className="font-mono text-base font-normal text-muted">{INDEX_BASE}/**</span></h2>
        <p className="mt-1 text-sm text-muted">Edit the path in any box and press “Try it” to fetch it live from this site.</p>
        <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">{index.map((e) => <EndpointCard key={e.path} e={e} base={INDEX_BASE} />)}</ul>
        <p className="mt-4 text-sm text-muted">
          Checksums of every source file are listed as plain text at <a href={`${INDEX_BASE}/SHA256SUMS.txt`} className="font-mono text-accent underline">{INDEX_BASE}/SHA256SUMS.txt</a> (<code className="font-mono text-ink">sha256sum -c</code> format, paths relative to <code className="font-mono text-ink">{CORPUS_BASE}/</code>).
        </p>
      </section>

      <section className="mt-10" aria-labelledby="raw">
        <h2 id="raw" className="h-section">Source mirror <span className="font-mono text-base font-normal text-muted">{CORPUS_BASE}/**</span></h2>
        <p className="mt-1 text-sm text-muted">The original stage-3 files, byte for byte. Browse them in the <Link to={to.source()} className="text-accent underline">source browser</Link>, which also shows each file’s SHA-256.</p>
        <ul className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">{raw.map((e) => <EndpointCard key={e.path} e={e} base={CORPUS_BASE} />)}</ul>
      </section>
    </Page>
  );
}
