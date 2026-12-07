/* /compare/:id — two or three talks that cite the same verse, side by side.
 *
 * What the page is for: reading what was said about one verse on different days. So it shows, for each chosen talk,
 * only the passages (segments) that cite the verse, as a dialogue with its speakers — the same turns as the talk page —
 * and, between the columns, what else the chosen talks have in common: the other verses cited in all of them.
 * The choice lives in the address (?a=…&b=…&c=…&n=3&all=1), so a comparison can be bookmarked or sent to a reader. */
import { useMemo, useState } from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight, BookOpen, Minus, Plus } from "lucide-react";
import { useLecture, useLectureMap, useXref } from "@/lib/data";
import type { LectureStub, RawSegment } from "@/lib/types";
import { BOOK_TITLES, catLabel, divisionLabel, fmtDate, rawPath, to, verseBook, verseLabel } from "@/lib/refs";
import { ErrorState, isNotFound, NotFoundState, nf, Page, PageHeader } from "@/components/ui";
import { Inline, RichText, VerseRef } from "@/components/RichText";
import { RefContext, TurnView } from "@/features/lectures/Transcript";
import { VERSE_CHIP, makeResolver, nameKey, parseTalk, readTime, showsName, voiceOfTurn, voicesOf, type Turn, type Voice } from "@/features/lectures/lib";
import { cn } from "@/lib/cn";
import { btn, Segmented, SourceLink } from "./bits";
import { BodySkeleton, PAGE_FILL, TextSkeleton } from "./skeleton";
import { canonicalId, fullLabel, parseId, sameVerse, useDocTitle, useResolvedVerse, VerseNotFound } from "./lib";
import { dropLoneAsterisk } from "./wordforword";

interface Option { id: string; stub: LectureStub; segs: number[]; topical: boolean }
const SLOTS = ["a", "b", "c"] as const;
const COUNT_WORD = ["", "", "two", "three"];

/** Is this talk a class on the verse itself (rather than one that merely quotes it)? The index says so for most talks
 *  (`tv`: the verses a class is about); the id and the title are the fallback: 681129_BG_2_13_LOS_ANGELES,
 *  "Bhagavad-gītā 5.7–13". */
function isTopical(stub: LectureStub, verseId: string): boolean {
  if ((stub.tv ?? []).some((r) => sameVerse(r, verseId))) return true;
  const p = parseId(verseId);
  if (!p) return false;
  const m = stub.id.match(/^\d+_(BG|SB|CC|ISO|NOI)_((?:ADI|MADHYA|ANTYA)_)?(\d+(?:_\d+)*)(?:_|$)/);
  if (m && m[1] === p.book) {
    const ref = `${m[1]}_${m[2] ?? ""}${m[3]}`;
    if (sameVerse(ref, verseId)) return true;
  }
  const t = stub.t.match(/(\d+)\.(\d+)(?:\.(\d+))?\s*[–-]\s*(\d+)\s*$/);
  if (t && verseBook(verseId) === (m?.[1] ?? "")) {
    const head = [t[1], t[2], t[3]].filter(Boolean).map(Number);
    const start = head[head.length - 1], end = Number(t[4]);
    const v = p.nums[p.nums.length - 1];
    return head.length === p.nums.length && head.slice(0, -1).every((x, i) => x === p.nums[i]) && v >= start && v <= end;
  }
  return false;
}
const dateLine = (s: LectureStub, month: "long" | "short" = "long") => (s.d ? fmtDate(s.d, { year: "numeric", month, day: "numeric" }) : "Undated");

/** The verse is found as on the verse page (A1a-18): an address typed another way (/compare/bg_2_13, BG_02_13) is
 *  brought to the file's own name, a verse inside a grouped text to the group's file (BG_6_22 → BG_6_20), and a verse
 *  that does not exist gets "Verse not found" — nothing is asked of the citation index before the file is known. */
export default function Compare() {
  const { id = "" } = useParams();
  const loc = useLocation();
  const stem = canonicalId(id);
  if (stem !== id) return <Navigate replace to={to.compare(stem) + loc.search} />;
  return <CompareVerse key={id} id={id} />;
}

function CompareVerse({ id }: { id: string }) {
  const loc = useLocation();
  const r = useResolvedVerse(id);
  const own = r.data?.id === id;
  const verse = own ? r.data!.verse : undefined;
  const x = useXref(own ? id : undefined);
  const lm = useLectureMap();
  const [sp, setSp] = useSearchParams();
  const [mobile, setMobile] = useState(0);
  const label = fullLabel(id, verse);
  useDocTitle(r.isError ? "Verse not found" : `Compare talks on ${label}`);

  const options = useMemo<Option[]>(() => {
    if (!x.data || !lm.data) return [];
    const by = new Map<string, number[]>();
    for (const [k, src, seg] of x.data) { if (k !== "L") continue; const a = by.get(src) ?? []; if (seg != null && !a.includes(seg)) a.push(seg); by.set(src, a); }
    return [...by].flatMap(([lid, segs]) => {
      const stub = lm.data!.get(lid);
      if (!stub || (stub.dupOf && by.has(stub.dupOf))) return [];           // a second file of the same recording is not another talk
      return [{ id: lid, stub, segs: segs.sort((a, b) => a - b), topical: isTopical(stub, id) }];
    }).sort((a, b) => Number(b.topical) - Number(a.topical) || b.segs.length - a.segs.length || (a.stub.d ?? "9").localeCompare(b.stub.d ?? "9"));
  }, [x.data, lm.data, id]);

  const n = Math.min(Math.max(Number(sp.get("n")) || 2, 2), Math.min(3, Math.max(2, options.length)));
  const whole = sp.get("all") === "1";
  const picks = useMemo(() => {
    const out: (Option | undefined)[] = [];
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const want = sp.get(SLOTS[i]);
      const o = options.find((o) => o.id === want && !used.has(o.id)) ?? options.find((o) => !used.has(o.id));
      if (o) used.add(o.id);
      out.push(o);
    }
    return out;
  }, [options, sp, n]);
  const patch = (kv: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(kv)) { if (v == null) next.delete(k); else next.set(k, v); }
    setSp(next, { replace: true });
  };
  /* what the chosen talks share besides this verse: the other verses cited in every one of them */
  const shared = useMemo(() => {
    const chosen = picks.filter((p): p is Option => !!p);
    if (chosen.length < 2) return [];
    const [first, ...rest] = chosen.map((p) => new Set(p.stub.refs ?? []));
    return [...first].filter((r) => !sameVerse(r, id) && rest.every((s) => s.has(r)));
  }, [picks, id]);

  /* the verse, the talks that cite it and their titles come in together: nothing is put above the placeholder while
     it stands, so nothing below it jumps (A1a-03) */
  const loading = !verse || x.isLoading || lm.isLoading;
  const dated = options.filter((o) => o.stub.d).map((o) => o.stub.d!).sort();
  const classes = options.filter((o) => o.topical).length;
  if (r.data && !own) return <Navigate replace to={to.compare(r.data.id) + loc.search} />;       // one verse of a grouped text
  // an address that names no verse of the scriptures: the one "not found" answer, not "Talks on XX_9_9" (A9a-12, A1a-18)
  const missing = !(verseBook(id) in BOOK_TITLES) || r.error instanceof VerseNotFound || (r.isError && isNotFound(r.error));
  if (missing) {
    const chKey = r.error instanceof VerseNotFound ? r.error.chapterKey : null;
    return (
      <Page wide className={PAGE_FILL}>{/* as wide as the page it replaces: nothing moves sideways (A1a-03) */}
        <NotFoundState thing="Verse" id={id} crumbs={[{ label: "Scriptures", to: to.library() }, { label: id }]} back={{ label: "Browse the scriptures", to: to.library() }}>
          {chKey && <Link to={to.chapter(chKey)} className={btn}><BookOpen className="size-4" aria-hidden />Open {divisionLabel(chKey)}</Link>}
        </NotFoundState>
      </Page>
    );
  }
  if (r.isError) return <Page wide className={PAGE_FILL}><PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: id }]} title={`Talks on ${label}`} /><ErrorState error={r.error} title="This verse could not be loaded." /></Page>;
  const col = Math.min(mobile, n - 1);
  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Scriptures", to: to.library() }, { label: label, to: to.verse(id) }, { label: "Compare talks" }]}
        eyebrow="Side by side"
        title={<>Talks on {label}</>}
        lede={!loading && options.length ? <>
          <span className="tabular-nums text-ink">{nf(options.length)}</span> recorded {options.length === 1 ? "talk cites" : "talks cite"} this verse
          {dated.length > 1 && dated[0].slice(0, 4) !== dated[dated.length - 1].slice(0, 4) && <>, from {dated[0].slice(0, 4)} to {dated[dated.length - 1].slice(0, 4)}</>}
          {classes > 0 && classes < options.length && <>; <span className="tabular-nums text-ink">{nf(classes)}</span> of them {classes === 1 ? "is a class" : "are classes"} on the verse itself</>}.
          {options.length > 1 && <> Choose {COUNT_WORD[n]} and read what was said about it, side by side.</>}
        </> : undefined}
      />

      {!loading && verse && (
        <figure className="card mx-auto mb-8 max-w-3xl p-5 text-center sm:p-6">
          <div lang="sa-Latn" className="whitespace-pre-line font-serif text-lg italic leading-relaxed text-muted">{(verse.verse_text_iast || verse.verse_text || "").replace(/\n{2,}/g, "\n")}</div>
          <figcaption className="mt-4 text-pretty font-serif text-lg font-semibold leading-snug text-ink"><Inline text={dropLoneAsterisk(verse.translation)} /></figcaption>
          <Link to={to.verse(id)} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline max-sm:min-h-11">Open {label}<ArrowUpRight className="size-3.5" aria-hidden /></Link>
        </figure>
      )}

      {loading ? <BodySkeleton label="Finding the talks that cite this verse…" />
        : x.error ? <ErrorState error={x.error} />
        : options.length < 2 ? (
          <div className="card p-6 text-center text-muted">
            {options.length === 1 ? "Only one recorded talk cites this verse, so there is nothing to compare yet." : "No recorded talk cites this verse."}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {options[0] && <Link to={to.lecture(options[0].id, options[0].segs[0])} className={btn}>Open the talk</Link>}
              <Link to={to.verse(id)} className={btn}>Back to the verse</Link>
            </div>
          </div>
        ) : (
          <>
            {/* on paper: the talks, not the controls (A1a-20) */}
            <div className="no-print mb-4 flex items-center gap-2">
              <Segmented label="Passages shown" value={whole ? "all" : "rel"} onChange={(v) => patch({ all: v === "all" ? "1" : null })}
                options={[
                  { value: "rel", label: <><span className="sm:hidden">Passages</span><span className="max-sm:hidden">Passages on the verse</span></>, title: "Only the segments that cite or discuss this verse" },
                  { value: "all", label: "Whole talks", title: "Every segment of each talk" },
                ]} />
              {options.length > 2 && (
                <button type="button" onClick={() => { patch({ n: n === 3 ? null : "3" }); setMobile(0); }} className={cn(btn, "ml-auto max-sm:min-h-11")}
                  aria-label={n === 3 ? "Show two talks" : "Add a third talk"}>
                  {n === 3 ? <Minus className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                  <span className="max-sm:hidden">{n === 3 ? "Two talks" : "Add a third talk"}</span><span className="sm:hidden">{n === 3 ? "Two" : "Third talk"}</span>
                </button>
              )}
            </div>

            {shared.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted">
                <span className="label mr-1">Also cited in {n === 3 && picks[2] ? "all three" : "both"} talks</span>
                {shared.slice(0, 10).map((r) => <VerseRef key={r} id={r} className={VERSE_CHIP}>{verseLabel(r)}</VerseRef>)}
                {shared.length > 10 && <span className="text-xs tabular-nums text-faint">and {nf(shared.length - 10)} more</span>}
              </div>
            )}

            {/* a phone shows one talk at a time; the switch stays in reach while the passage scrolls */}
            <div className="no-print sticky top-14 z-10 -mx-4 mb-3 border-b border-line bg-bg/95 px-4 py-2 backdrop-blur md:hidden">
              <Segmented label="Talk shown" value={String(col)} onChange={(v) => setMobile(Number(v))} className="w-full [&>button]:flex-1 [&>button]:justify-center"
                options={picks.map((p, i) => ({ value: String(i), label: p?.stub.d ? fmtDate(p.stub.d, { year: "numeric", month: "short" }) : `Talk ${i + 1}` }))} />
            </div>
            {/* on paper every talk is printed: two side by side, three one after another under their own headings (A1a-20) */}
            <div className={cn("grid grid-cols-1 gap-5 md:gap-6", n === 3 ? "md:grid-cols-3 print:grid-cols-1" : "md:grid-cols-2 print:grid-cols-2 print:gap-5 print:text-[10pt]")}>
              {picks.map((p, i) => (
                <Column key={`${i}-${p?.id}`} slot={i} option={p} options={options} taken={picks.filter((o, j) => j !== i && o).map((o) => o!.id)} verseId={id} verseName={label} whole={whole}
                  onPick={(lid) => patch({ [SLOTS[i]]: lid })} className={i === col ? "" : "hidden md:block print:block"} />
              ))}
            </div>
          </>
        )}
    </Page>
  );
}

/** The turns of one segment, as on the talk page: Śrīla Prabhupāda's words as running text, the others as replies. */
function Passage({ turns, voices, dialogue }: { turns: Turn[]; voices: Map<string, Voice>; dialogue: boolean }) {
  let prev = "";
  return (
    <>
      {turns.map((t) => {
        const key = nameKey(t.speaker);
        const showName = showsName(t, prev, dialogue); // words without a speaker mark have no voice and are shown too
        prev = key;
        return <TurnView key={t.key} turn={t} voice={voiceOfTurn(voices, t)} showName={showName} dim={false} />;
      })}
    </>
  );
}

function Column({ slot, option, options, taken, verseId, verseName, whole, onPick, className }: {
  slot: number; option?: Option; options: Option[]; taken: string[]; verseId: string; verseName: string; whole: boolean; onPick: (id: string) => void; className?: string;
}) {
  const q = useLecture(option?.id, option?.stub.col);
  const lec = q.data;
  const all = useMemo<RawSegment[]>(() => lec?.segments ?? [], [lec]);
  const parsed = useMemo(() => parseTalk(all), [all]);
  const voices = useMemo(() => voicesOf(parsed), [parsed]);
  const voiceMap = useMemo(() => new Map(voices.map((v) => [v.key, v])), [voices]);
  const resolve = useMemo(() => makeResolver(option?.stub.refs ?? []), [option]);
  /* the segments that cite the verse: the index names them; the file's own refs are the fallback */
  const cites = useMemo(() => {
    if (!option) return new Set<number>();
    const named = all.filter((s) => option.segs.includes(s.segment_index));
    const list = named.length ? named : all.filter((s) => [...(s.segment_discussed_refs ?? []), ...(s.verse_refs ?? [])].some((r) => sameVerse(r, verseId)));
    return new Set(list.map((s) => s.segment_index));
  }, [all, option, verseId]);
  const shown = useMemo(() => {
    const rows = all.map((seg, i) => ({ seg, turns: parsed[i] ?? [] }));
    if (whole) return { rows, exact: true };
    const hit = rows.filter((r) => cites.has(r.seg.segment_index));
    return hit.length ? { rows: hit, exact: true } : { rows: rows.slice(0, 2), exact: false };
  }, [all, parsed, whole, cites]);
  if (!option) return null;
  const s = option.stub;
  const optionLabel = (o: Option) => `${dateLine(o.stub, "short")} · ${o.stub.loc ?? "Place unknown"} — ${o.stub.t}`;
  const topical = options.filter((o) => o.topical), rest = options.filter((o) => !o.topical);
  const words = shown.rows.reduce((a, r) => a + (r.seg.word_count ?? 0), 0);
  const total = all.length || s.ns;
  return (
    <section aria-label={`Talk ${slot + 1}: ${s.t}`} className={cn("min-w-0", className)}>
      <header className="-mx-1 border-b border-line bg-bg px-1 pb-3 md:sticky md:top-14 md:z-10 md:pt-3">
        <label className="sr-only" htmlFor={`cmp-${slot}`}>Choose talk {slot + 1}</label>
        <select id={`cmp-${slot}`} value={option.id} onChange={(e) => onPick(e.target.value)}
          className="no-print w-full truncate rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11">
          {topical.length > 0 && <optgroup label="Classes on this verse">{topical.map((o) => <option key={o.id} value={o.id} disabled={taken.includes(o.id)}>{optionLabel(o)}</option>)}</optgroup>}
          {rest.length > 0 && <optgroup label="Talks that cite it">{rest.map((o) => <option key={o.id} value={o.id} disabled={taken.includes(o.id)}>{optionLabel(o)}</option>)}</optgroup>}
        </select>
        <div className="mt-2.5 flex items-baseline justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="h-card tabular-nums">{dateLine(s)}</div>
            <div className="truncate text-sm text-muted">{s.loc ?? "Place unknown"} · <span className="text-lectures">{catLabel(s.cat)}</span></div>
          </div>
          <Link to={to.lecture(option.id, [...cites][0] ?? option.segs[0])} className="inline-flex shrink-0 items-center gap-1 text-sm text-accent hover:underline max-sm:min-h-11">Full talk<ArrowUpRight className="size-3.5" aria-hidden /></Link>
        </div>
      </header>
      <div className="pt-5">
        <h2 className="h-card mb-1.5 text-pretty">{s.t}</h2>
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
          {option.topical && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">Class on this verse</span>}
          {lec && <span className="tabular-nums">{whole || !shown.exact || total === 1 ? `${nf(total)} ${total === 1 ? "segment" : "segments"}` : shown.rows.length === total ? `all ${nf(total)} segments` : `${nf(shown.rows.length)} of ${nf(total)} segments`}{!whole && words > 0 && <> · {nf(words)} words · {readTime(words)}</>}</span>}
          <SourceLink path={rawPath.lecture(option.id, s.col)} />
        </div>
        {q.isLoading ? <div role="status" aria-busy="true"><span className="sr-only">Loading the transcript…</span><TextSkeleton lines={10} /></div> : q.error ? <ErrorState error={q.error} /> : (
          <RefContext.Provider value={resolve}>
            {!shown.exact && <p className="mb-4 rounded-xl bg-raised px-3 py-2 text-sm text-muted">The passage citing the verse could not be pinpointed. The opening of the talk is shown instead.</p>}
            {shown.rows.map(({ seg, turns }) => (
              <article key={seg.segment_id ?? seg.segment_index} className="mb-8" aria-label={`Segment ${seg.segment_index} of ${seg.total_segments ?? total}`}>
                <div className="label mb-1 flex items-center justify-between gap-2 border-b border-line pb-1.5">
                  <span className="flex items-center gap-2">Segment {seg.segment_index} of {seg.total_segments ?? total}
                    {whole && cites.has(seg.segment_index) && <span className="rounded-full bg-accent-soft px-2 py-px normal-case tracking-normal text-accent">cites {verseName}</span>}
                  </span>
                  <Link to={to.lecture(option.id, seg.segment_index)} className="inline-flex items-center gap-1 normal-case tracking-normal text-faint hover:text-accent max-sm:min-h-11">in the talk<ArrowUpRight className="size-3" aria-hidden /></Link>
                </div>
                {turns.length ? <Passage turns={turns} voices={voiceMap} dialogue={voices.length > 1} /> : <RichText text={seg.text} className="text-ink/95" />}
              </article>
            ))}
          </RefContext.Provider>
        )}
      </div>
    </section>
  );
}
