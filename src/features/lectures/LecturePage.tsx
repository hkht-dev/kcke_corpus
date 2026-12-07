import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigationType, useParams } from "react-router-dom";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpenText, Braces, CalendarDays, ChevronDown, ChevronUp, Clock, Copy, Ellipsis, FileAudio, History, Mail, MapPin, Minus, Plus, Search, X } from "lucide-react";
import { useDays, useLecture, useLectureMap, useLectures, useLetterMap, useLetters, usePeople } from "@/lib/data";
import { catLabel, fmtDate, fold, rawPath, to, verseLabel } from "@/lib/refs";
import { usePrefs } from "@/lib/store";
import { useIdle } from "@/lib/stage4";
import type { LectureCol, LectureStub, RawLecture } from "@/lib/types";
import { ErrorState, NotFoundState, Page, PageHeader, isNotFound, nf } from "@/components/ui";
import { AuthorityBadge } from "@/components/AuthorityBadge";
import { BookmarkButton } from "@/components/BookmarkButton";
import { VerseRef } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { EmbedButton, KnowledgePanel, Stage4Card } from "@/components/Guarded";
import { CloseInMeaning } from "@/features/sem";
import { continuesChord, isWidgetTarget } from "@/features/shell/dom";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { CHIP_ON, CITED_VERSE, ConstellationLink, Holding, RAIL, RailCard, useBothIn } from "@/features/letters/parts";
import { NameChip, RefContext, SegmentView, voiceName } from "./Transcript";
import {
  COL_LABEL, VERSE_CHIP, byDate, talkKindColor, isVerseId, makeResolver, nameKey, pad2, parseTalk, partialNote, readTime, refKey, resolveRefs, segAnchor, speakerKeys,
  splitDate, stemRef, talkDateLabel, voicesOf, wordShares, type Voice,
} from "./lib";
import { FIND_MAX, FIND_MIN, buildFindIndex, canHighlight, clearPaint, findAll, findNeedle, findPassage, markWords, matchRange, paintCurrent, paintMark, paintMatches, scrollToRange, type FindIndex } from "./find";
import { arrival, clearPos, keepPlace, loadPos, markShown, savePos, type TalkPos } from "./position";
import { QUESTIONS_ANCHOR, TalkQuestionsCard } from "./TalkQuestions";
import { TalkMoreSheet, type TalkBlock } from "./TalkMore";
import { TalkSongs } from "@/features/songs/TalkSongs";
import { useSongPurports } from "@/features/songs/lib";

/** The keys the handler in LecturePage adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [
  { keys: ["f"], label: "Find in this talk" },
  { keys: ["j"], also: [["]"]], label: "Next part of the talk" }, { keys: ["k"], also: [["["]], label: "Previous part of the talk" },
];
/** The line of the viewport (px from its top) that counts as "where the reader is". */
const READ_LINE = 170;
/** A block of the page that "More about this talk" can bring into view: an anchor, the focus, room under the sticky bar. */
const BLOCK = "scroll-mt-32 rounded-2xl";
/** The side column stands beside the transcript from this width on (lg); below it, it follows the whole transcript. */
const SIDE_BY_SIDE = "(min-width: 1024px)";

/** The faces a transcript is drawn in that the browser fetches only once a letter on screen needs them — the italic serif,
 *  the serif diacritics, ṁ — each with a letter it holds. They are asked for as soon as a talk page opens, in parallel with
 *  the transcript, and the text is drawn once they are in (or after FACES_WAIT at most): otherwise the transcript is drawn
 *  in the fallback faces and re-flows a moment later, a layout shift of up to 0.07 on a fast 4G connection. */
const TEXT_FACES: [font: string, text: string][] = [
  ['400 1em "Source Serif 4 Variable"', "a"], ['italic 400 1em "Source Serif 4 Variable"', "a"],
  ['400 1em "Vani Diacritics Serif"', "āṣṇ"], ['italic 400 1em "Vani Diacritics Serif"', "āṣṇ"],
  ['400 1em "Vani IAST Serif"', "ṁ"], ['italic 400 1em "Vani IAST Serif"', "ṁ"],
];
const FACES_WAIT = 1200;
let facesAsked: Promise<unknown> | null = null;
let facesIn = false;
function askFaces(): Promise<unknown> {
  if (!facesAsked) {
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    facesAsked = (fonts?.load ? Promise.all(TEXT_FACES.map(([f, t]) => fonts.load(f, t).catch(() => null))) : Promise.resolve()).then(() => { facesIn = true; });
  }
  return facesAsked;
}
/** true once the transcript's faces are in, or FACES_WAIT after the page opened (a slow face never holds the text back) */
function useFacesIn(): boolean {
  const [inn, setIn] = useState(facesIn);
  useEffect(() => {
    if (inn) return;
    let live = true;
    const t = window.setTimeout(() => live && setIn(true), FACES_WAIT);
    void askFaces().then(() => live && setIn(true));
    return () => { live = false; window.clearTimeout(t); };
  }, [inn]);
  return inn;
}
/** How long the transcript waits for the talk index after it has arrived itself. The index (lectures.json) is the larger
 *  file: on a fast 4G connection it comes about 3 s after the transcript the first time (it is kept for every later talk).
 *  Drawn before it, the page would move when it comes — the twin note, the class's verses and the side column's cards. */
const INDEX_WAIT = 4000;

const guessCol = (id: string): LectureCol => {
  const m = id.match(/^[0-9A-Za-z]+_(BG|SB|CC)(?:_|$)/);
  return (m?.[1] as LectureCol | undefined) ?? "CONV";
};

/** The place as the talk's own file gives it (index-b's A12-12). The index's name — what the lists group by and the place
 *  page is called — follows in brackets where it is another name ("Hawaii (Honolulu)", "Gorakphur (Gorakhpur)"); where
 *  the two differ only by diacritics or a closing comma ("Mayapur", "Māyāpur") the index's spelling is shown alone. */
function placeLabel(fileLoc: string | null | undefined, indexLoc: string | null | undefined): string | null {
  const own = fileLoc?.trim().replace(/[\s,;]+$/, "") || null;
  if (!own || !indexLoc) return indexLoc || own;
  return fold(own) === fold(indexLoc) ? indexLoc : `${own} (${indexLoc})`;
}

const count = (n: number) => <span className="tabular-nums">{nf(n)}</span>;

function TalkLink({ l, label, seg }: { l: LectureStub; label?: string; seg?: number }) {
  return (
    <Link to={to.lecture(l.id, seg)} className="group -mx-2 block rounded-xl px-2 py-1.5 hover:bg-raised">
      {label && <div className="label">{label}</div>}
      <div className="flex items-start gap-2">
        <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: talkKindColor(l.cat) }} />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-ink group-hover:text-accent">{l.t}</div>
          <div className="truncate text-xs text-muted">{talkDateLabel(l, "short")}{l.loc ? ` · ${l.loc}` : ""} · {catLabel(l.cat)}</div>
        </div>
      </div>
    </Link>
  );
}

function SameDayLetters({ ids }: { ids: string[] }) {
  const map = useLetterMap();
  const list = useLetters();
  return (
    <>
      {ids.map((id) => {
        const l = map.data?.get(id);
        return (
          <Link key={id} to={to.letter(id)} className="group -mx-2 block rounded-xl px-2 py-1.5 hover:bg-raised">
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 size-3.5 shrink-0 text-letters" />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink group-hover:text-accent">Letter to {l?.to ?? id.replace(/^LTR_\d+_/, "").replace(/_\d+$/, "").replace(/_/g, " ")}</div>
                {/* the summary's two lines are held while the letters' index loads (6,576 of 6,582 letters have one, of
                    about 150 letters: always two lines here), so the card does not grow under the reader when it comes */}
                {l?.sn ? <div className="line-clamp-2 text-xs text-muted">{l.sn}</div> : !map.data && !list.isError && <div className="h-8" aria-hidden />}
              </div>
            </div>
          </Link>
        );
      })}
    </>
  );
}

/** Talks about a verse of this class: first the classes given on that verse, then the other talks that cite it.
 *  A recording filed twice is listed once, and the present talk (or its twin file) never. */
function OtherTalks({ verses, all, selfId, twinId }: { verses: string[]; all: LectureStub[]; selfId: string; twinId?: string }) {
  const [sel, setSel] = useState(verses[0]);
  const cur = verses.includes(sel) ? sel : verses[0];
  const [more, setMore] = useState(false);
  const { on, citing } = useMemo(() => {
    const pool = all.filter((l) => l.id !== selfId && l.id !== twinId && !l.dupOf);
    const on = pool.filter((l) => l.tv?.includes(cur)).sort(byDate);
    const seen = new Set(on.map((l) => l.id));
    return { on, citing: pool.filter((l) => !seen.has(l.id) && l.refs.includes(cur)).sort(byDate) };
  }, [all, cur, selfId, twinId]);
  const total = on.length + citing.length;
  const limit = more ? 40 : 6;
  const onShown = on.slice(0, limit), citingShown = citing.slice(0, Math.max(0, limit - onShown.length));
  return (
    <RailCard title="Other talks on this verse" aside={count(total)}>
      {verses.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Verse">
          {verses.map((v) => (
            <button key={v} type="button" aria-pressed={v === cur} onClick={() => { setSel(v); setMore(false); }}
              className={cn("chip transition-colors max-sm:min-h-11 max-sm:!px-3", v === cur ? CHIP_ON : "hover:text-ink")}>{verseLabel(v)}</button>
          ))}
        </div>
      )}
      {total === 0 && <p className="text-sm text-muted">No other talk in the corpus cites {verseLabel(cur)}.</p>}
      {onShown.length > 0 && <div className="label mt-1">Classes on {verseLabel(cur)} · {nf(on.length)}</div>}
      {onShown.map((l) => <TalkLink key={l.id} l={l} />)}
      {citingShown.length > 0 && <div className="label mt-2">{on.length ? "Also cited in" : "Cited in"} · {nf(citing.length)} {citing.length === 1 ? "talk" : "talks"}</div>}
      {citingShown.map((l) => <TalkLink key={l.id} l={l} />)}
      {/* on a phone each of these is a 44 px target (design rule R12) */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs max-sm:gap-y-0 max-sm:[&>*]:inline-flex max-sm:[&>*]:min-h-11 max-sm:[&>*]:items-center">
        {total > 6 && <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="text-accent hover:underline">{more ? "Show fewer" : `Show ${Math.min(40, total) - 6} more`}</button>}
        <VerseRef id={cur} className="text-xs">Read {verseLabel(cur)}</VerseRef>
        {on.length > 0 && <Link to={`${to.lectures()}?tv=${refKey(cur)}`} className="text-muted hover:text-accent">All classes on it →</Link>}
        <Link to={to.verse(cur)} className="text-muted hover:text-accent">Everything on this verse →</Link>
        {total > 0 && <Link to={`${to.compare(cur)}?a=${encodeURIComponent(selfId)}`} className="text-muted hover:text-accent">Compare the talks side by side →</Link>}
      </div>
    </RailCard>
  );
}

/** The archive keeps some recordings under two file names. Both pages say so, quietly, and point at each other. */
function TwinNote({ other, second }: { other: LectureStub; second: boolean }) {
  return (
    <p role="note" className="flex max-w-3xl items-start gap-2.5 rounded-xl border border-dashed border-line px-3.5 py-2.5 font-sans text-sm text-muted">
      <Copy className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden />
      <span className="min-w-0">
        {second ? "Same recording as " : "The archive also keeps this recording as "}
        <Link to={to.lecture(other.id)} className="font-medium text-accent hover:underline">{other.t}</Link>
        <span> ({talkDateLabel(other)}{other.loc ? `, ${other.loc}` : ""}).</span>{" "}
        {second
          ? "This page is the second file the archive keeps of it. Lists, totals and charts count the recording once, under the other file."
          : "Lists, totals and charts count the recording once, under this page."}
      </span>
    </p>
  );
}

function Rail({ segs, active, onJump, onFind, onMore }: { segs: { n: number; wc: number; qa: boolean; refs: number }[]; active: number; onJump: (n: number) => void; onFind: () => void; onMore: () => void }) {
  const total = segs.length;
  return (
    <nav aria-label="Segments of this talk" className="sticky top-24 hidden w-14 flex-col xl:flex" style={{ height: `min(calc(100dvh - 8rem), ${Math.max(260, total * 56 + 84)}px)` }}>
      <div className="mb-3 ml-auto flex shrink-0 flex-col gap-2">
        <button type="button" onClick={onFind} aria-label="Find in this talk" title="Find in this talk (f)"
          className="grid size-8 place-items-center rounded-full border border-line bg-surface text-muted hover:border-accent hover:text-accent"><Search className="size-3.5" /></button>
        <button type="button" onClick={onMore} aria-haspopup="dialog" aria-label="More about this talk: save it, when and where it was given, and what is linked to it" title="More about this talk"
          className="grid size-8 place-items-center rounded-full border border-line bg-surface text-muted hover:border-accent hover:text-accent"><Ellipsis className="size-3.5" /></button>
      </div>
      <div className="mb-2 text-right font-sans text-[11px] font-semibold tabular-nums text-ink">S{pad2(active)}<span className="font-normal text-faint"> / {total}</span></div>
      <ol className="flex min-h-0 flex-1 flex-col gap-[3px]">
        {segs.map((s) => (
          <li key={s.n} className="flex min-h-[5px]" style={{ flexGrow: Math.max(40, s.wc) }}>
            <button type="button" onClick={() => onJump(s.n)} aria-current={s.n === active ? "step" : undefined}
              aria-label={`${pad2(s.n)}: segment ${s.n} of ${total}, ${readTime(s.wc)}`} title={`S${pad2(s.n)} · ${nf(s.wc)} words${s.refs ? ` · ${s.refs} verse${s.refs > 1 ? "s" : ""}` : ""}${s.qa ? " · Q&A" : ""}`}
              className="group flex w-full items-stretch justify-end gap-1.5 focus-visible:outline-2 focus-visible:outline-accent">
              <span className={cn("self-center font-sans text-[10px] tabular-nums leading-none", s.n === active ? "text-accent" : "text-transparent group-hover:text-muted")}>{pad2(s.n)}</span>
              <span className="flex w-1.5 flex-col justify-center gap-0.5">
                {s.refs > 0 && <span className="size-1.5 rounded-full bg-verses" />}
                {s.qa && <span className="size-1.5 rounded-full border border-muted" />}
              </span>
              <span className={cn("w-1.5 rounded-full transition-all duration-300", s.n < active ? "bg-accent/45" : s.n === active ? "w-2 bg-accent" : "bg-line group-hover:bg-faint")} />
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-2 space-y-0.5 text-right font-sans text-[11px] leading-tight text-faint">
        <div><span className="mr-1 inline-block size-1.5 rounded-full bg-verses" />verse</div>
        <div><span className="mr-1 inline-block size-1.5 rounded-full border border-muted" />Q&amp;A</div>
      </div>
    </nav>
  );
}

export default function LecturePage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const navType = useNavigationType();
  const reduce = useReducedMotion();
  const lectures = useLectures();
  const map = useLectureMap();
  const stub = map.data?.get(id);
  // The folder is encoded in every id (…_BG_… / …_SB_… / …_CC_…, anything else is a conversation), so the transcript is
  // fetched straight away, in parallel with the index; the stub's own `col` wins once it is known.
  const col: LectureCol = stub?.col ?? guessCol(id);
  const lec = useLecture(id || undefined, col);
  const days = useDays();
  const people = usePeople();
  const { readingScale, setReadingScale } = usePrefs();

  // The heading, chips and topic verses come from the index once it is in: the transcript is held back until the index
  // is there too (or INDEX_WAIT after the transcript when the index is slow), and the transcript's faces are in, so the page
  // is drawn in its final layout at once and nothing above the text moves when the index arrives. Every effect below sees
  // the transcript only from then on.
  // The small table of song purports (songs: the line "The song: …" above the text, 46 talks) is waited for in the same way.
  const faces = useFacesIn();
  const purports = useSongPurports();
  const ready = useBothIn(id, !!lec.data && faces, (!!map.data || lectures.isError) && (!!purports.data || purports.isError), INDEX_WAIT);
  const raw: RawLecture | undefined = ready ? lec.data : undefined;
  const segments = raw?.segments ?? EMPTY;
  const parsed = useMemo(() => parseTalk(segments), [segments]);
  const voices = useMemo(() => voicesOf(parsed), [parsed]);
  const voiceMap = useMemo(() => new Map(voices.map((v) => [v.key, v])), [voices]);
  const others = voices.filter((v) => !v.isP);
  const totalWords = voices.reduce((a, v) => a + v.words, 0) || 1;

  const meta = useMemo(() => {
    const rawRefs = [...new Set((raw?.lecture_level_refs?.detected_cited_refs ?? []).filter(isVerseId).map(stemRef))];
    const rawDate = splitDate(raw?.date_iso);
    return {
      title: stub?.t ?? raw?.lecture_title ?? id.replace(/_/g, " "),
      // full date, or — when the source knows only the month or the year — the partial date; never both
      d: stub ? stub.d : rawDate.d,
      dp: stub ? (stub.d ? null : stub.dp ?? null) : rawDate.dp,
      loc: placeLabel(raw?.location, stub?.loc),
      place: stub?.place ?? null,
      cat: stub?.cat ?? raw?.lecture_category_type ?? "",
      wc: stub?.wc ?? segments.reduce((a, s) => a + (s.word_count || 0), 0),
      refs: stub?.refs ?? rawRefs,
      sp: stub?.sp ?? [],
    };
  }, [stub, raw, id, segments]);
  const resolve = useMemo(() => makeResolver(meta.refs), [meta.refs]);
  const segRefs = useMemo(() => segments.map((s) => resolveRefs(s.segment_discussed_refs?.length ? s.segment_discussed_refs : s.verse_refs, resolve)), [segments, resolve]);
  const rawTopic = useMemo(() => resolveRefs(raw?.lecture_level_refs?.lecture_topic_refs, resolve), [raw, resolve]);
  /** the verse or verses this class is about: the index's list when the index is loaded, the file's own otherwise */
  const tv = stub ? stub.tv ?? EMPTY_IDS : rawTopic;
  const topicRefs = useMemo(() => (tv.length ? tv : rawTopic.length ? rawTopic : meta.refs).slice(0, 6), [tv, rawTopic, meta.refs]);

  /** transcript speaker -> person page, only for speakers the index lists for this talk */
  const links = useMemo(() => {
    const bySlug = new Map(meta.sp.map((s) => [s.replace(/[^a-z0-9]/g, ""), s]));
    const byName = new Map<string, string>();
    if (people.data && meta.sp.length) { const want = new Set(meta.sp); for (const p of people.data) if (want.has(p.slug)) byName.set(nameKey(p.name), p.slug); }
    const out = new Map<string, string>();
    for (const v of voices) {
      if (v.isP) continue;
      const keys = speakerKeys(v.name);
      const slug = keys.map((k) => bySlug.get(k) ?? byName.get(k)).find(Boolean);
      if (slug) out.set(v.key, to.person(slug));
    }
    return out;
  }, [meta.sp, people.data, voices]);

  /* ----- neighbours: a recording that is filed twice is one talk, wherever it is counted or stepped through ----- */
  const twin = useMemo(() => {
    if (!lectures.data) return undefined;
    return stub?.dupOf ? map.data?.get(stub.dupOf) : lectures.data.find((l) => l.dupOf === id);
  }, [lectures.data, map.data, stub, id]);
  const sorted = useMemo(() => (lectures.data ? lectures.data.filter((l) => !l.dupOf).sort(byDate) : []), [lectures.data]);
  const pos = useMemo(() => sorted.findIndex((l) => l.id === (stub?.dupOf ?? id)), [sorted, stub, id]);
  const before = pos > 0 ? sorted[pos - 1] : undefined;
  const after = pos >= 0 && pos < sorted.length - 1 ? sorted[pos + 1] : undefined;
  const day = meta.d ? days.data?.[meta.d] : undefined;
  const sameDayTalks = (day?.L ?? []).filter((x) => x !== id && x !== stub?.dupOf).map((x) => map.data?.get(x)).filter((x): x is LectureStub => !!x && !x.dupOf);
  const sameDayLetters = day?.T ?? [];
  /** The side column's cards that need the index of days or of talks — Same day, Earlier / later, Other talks on this verse —
   *  and the cards under them (the questions, the stage 4 marker) come in together, once both indexes are in: a card that
   *  came in later would push the others down while they are on screen (CLS 0.014 on a fast 4G connection before). */
  const sideIn = (!!lectures.data || lectures.isError) && (!meta.d || !!days.data || days.isError);

  /* ----- reading state ----- */
  const [focus, setFocus] = useState<string | null>(null);
  const [onlyP, setOnlyP] = useState(false);
  const [allRefs, setAllRefs] = useState(false);
  const [allTv, setAllTv] = useState(false);
  const [active, setActive] = useState(1);
  const [flash, setFlash] = useState<number | null>(null);
  const [resume, setResume] = useState<TalkPos | null>(null);      // a remembered position, offered on a fresh visit
  const [moreOpen, setMoreOpen] = useState(false);                 // "More about this talk"
  // where the side column stands beside the text, its questions are read once the page is quiet; below that width they
  // wait until the reader comes near them or opens "More about this talk"
  const [sideBySide, setSideBySide] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(SIDE_BY_SIDE).matches);
  useEffect(() => {
    const m = window.matchMedia?.(SIDE_BY_SIDE);
    if (!m) return;
    const on = () => setSideBySide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const idle = useIdle();
  const articleRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => { setFocus(null); setOnlyP(false); setAllRefs(false); setAllTv(false); setActive(1); setResume(null); setFindOpen(false); setFindQ(""); setMoreOpen(false); }, [id]);

  const progress = useMotionValue(0);
  const spring = useSpring(progress, { stiffness: 140, damping: 28, mass: 0.4 });

  // Scroll: progress bar, active segment, and the remembered reading position (written at most twice a second).
  useEffect(() => {
    if (!parsed.length) return;
    let raf = 0, saveT = 0, moved = false;
    let pending: TalkPos | null = null;
    const flush = () => { window.clearTimeout(saveT); saveT = 0; if (pending) { savePos(id, pending.seg, pending.frac); pending = null; } };
    const calc = (track: boolean) => {
      raf = 0;
      const art = articleRef.current;
      const els = art?.querySelectorAll<HTMLElement>("section[data-seg]");
      if (!art || !els?.length) return;
      const box = art.getBoundingClientRect(), vh = window.innerHeight;
      // 0 when the transcript's first line reaches the reading line, 1 when its last line leaves the lower third
      const done = Math.min(1, Math.max(0, (vh * 0.3 - box.top) / Math.max(1, box.height - vh * 0.4)));
      progress.set(done);
      let cur = 1, curEl: HTMLElement = els[0];
      for (const el of els) { if (el.getBoundingClientRect().top <= READ_LINE) { cur = Number(el.dataset.seg); curEl = el; } else break; }
      setActive(cur);
      if (!track) return;
      // Remember where the reader is; forget it once they are back at the top or have reached the end.
      if (window.scrollY >= 300 && done < 0.985) {
        moved = true;
        const r = curEl.getBoundingClientRect();
        pending = { seg: cur, frac: Math.min(1, Math.max(0, (READ_LINE - r.top) / Math.max(1, r.height))) };
        if (!saveT) saveT = window.setTimeout(flush, 500);
      } else if (moved || done >= 0.985) { pending = null; window.clearTimeout(saveT); saveT = 0; clearPos(id); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(() => calc(true)); };
    calc(false);
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); window.removeEventListener("pagehide", flush); if (raf) cancelAnimationFrame(raf); flush(); };
  }, [parsed, progress, id]);

  const jump = useCallback((n: number, smooth = true) => {
    const el = document.getElementById(segAnchor(n));
    if (!el) return;
    el.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "instant", block: "start" });
    setFlash(n);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), 2400);
  }, [reduce]);
  const go = useCallback((n: number) => {
    const t = Math.min(Math.max(1, n), segments.length);
    window.history.replaceState(window.history.state, "", `#${segAnchor(t)}`);
    jump(t);
  }, [jump, segments.length]);
  /** Put the reading line back on a remembered position. */
  const restore = useCallback((p: TalkPos, smooth = false) => {
    const el = document.getElementById(segAnchor(p.seg));
    if (!el) return;
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: Math.max(0, r.top + window.scrollY + p.frac * r.height - READ_LINE), behavior: smooth && !reduce ? "smooth" : "instant" });
  }, [reduce]);

  // Arriving on the page, once the transcript is there.
  //   by link or typed address  → "#S07" is honoured; a remembered position is offered, not imposed
  //   by reload or back/forward → the reader is put back where they were (the router restores the scroll itself when the
  //                               transcript was still in memory; otherwise the remembered position is used, then the #S07)
  const visit = `${id}|${location.key}|${location.hash}|${location.search}`;
  const arrived = useRef<{ visit: string; mode: "fresh" | "return"; hadText: boolean } | null>(null);
  if (arrived.current?.visit !== visit) arrived.current = { visit, mode: arrival(navType, location.key), hadText: parsed.length > 0 };
  // only now is the page on screen for this history entry (a render may be thrown away before it gets this far)
  useEffect(() => { markShown(location.key); }, [location.key]);
  const handled = useRef("");
  useEffect(() => {
    if (!parsed.length || handled.current === visit || !arrived.current) return;
    handled.current = visit;
    const { mode, hadText } = arrived.current;
    const hash = location.hash.match(/^#S0*(\d+)$/i);
    const saved = loadPos(id);
    let t = 0, stop = () => {};
    // a jump made while the page is still settling (web font, late panels) is repeated until it holds or the reader moves
    // "?mark=<words>" (a link from the knowledge layer, A10b-36): the words the statement rests on are looked for inside that
    // segment and, when found, painted and brought into view instead of the segment's top; not found → the segment, as before
    const words = markWords(new URLSearchParams(location.search).get("mark"));
    const toSegment = (n: number) => {
      jump(n, false);
      const seg = document.getElementById(segAnchor(n));
      const r = words && seg ? findPassage(seg, words) : null;
      paintMark(r);
      stop = keepPlace(() => (r ? scrollToRange(r) : document.getElementById(segAnchor(n))?.scrollIntoView({ behavior: "instant", block: "start" })), articleRef.current);
    };
    if (mode === "fresh") {
      if (hash) t = window.setTimeout(() => toSegment(Number(hash[1])), 80);
      else {
        // a typed address the tab has shown before: the router's own restoration lands a few pixels down the still-empty page
        if (!hadText && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
        if (saved && (saved.seg > 1 || saved.frac > 0.2)) setResume(saved);
      }
    } else if (!hadText) {
      if (saved) t = window.setTimeout(() => { stop = keepPlace(() => restore(saved), articleRef.current); }, 40);
      else if (hash) t = window.setTimeout(() => toSegment(Number(hash[1])), 80);
    }
    return () => { window.clearTimeout(t); stop(); };
  }, [parsed, visit, id, location.hash, location.search, jump, restore]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /* ----- find in this talk ----- */
  const [findOpen, setFindOpen] = useState(false);
  const [findQ, setFindQ] = useState("");
  const [found, setFound] = useState<{ needle: string; count: number } | null>(null);
  const [findAt, setFindAt] = useState(0);
  const needle = useDeferredValue(findNeedle(findQ));
  const findInput = useRef<HTMLInputElement>(null);
  const findIndex = useRef<{ parsed: unknown; onlyP: boolean; index: FindIndex } | null>(null);
  const ranges = useRef<(Range | null)[]>([]);
  const openFind = useCallback(() => { setFindOpen(true); window.setTimeout(() => { findInput.current?.focus(); findInput.current?.select(); }, 0); }, []);
  const closeFind = useCallback(() => { setFindOpen(false); }, []);
  const showMatch = useCallback((i: number) => {
    const r = ranges.current[i] ?? null;
    paintCurrent(r);
    if (!r) return;
    const box = r.getBoundingClientRect();
    if (box.top < 130 || box.bottom > window.innerHeight - 90) {
      window.scrollTo({ top: Math.max(0, box.top + window.scrollY - Math.max(150, window.innerHeight * 0.32)), behavior: reduce ? "instant" : "smooth" });
    }
  }, [reduce]);
  useEffect(() => {
    if (!findOpen || !parsed.length) { clearPaint(); ranges.current = []; setFound(null); return; }
    const art = articleRef.current;
    if (!art) return;
    if (needle.length < FIND_MIN) { clearPaint(); ranges.current = []; setFound(null); return; }
    const t = window.setTimeout(() => {
      const cached = findIndex.current;
      const index = cached && cached.parsed === parsed && cached.onlyP === onlyP ? cached.index : buildFindIndex(art);
      findIndex.current = { parsed, onlyP, index };
      const all = findAll(index, needle).map((m) => matchRange(index, m));
      ranges.current = all;
      paintMatches(all.filter((r): r is Range => !!r));
      // start from the first match at or below the top of what is on screen, like a browser's own find
      let lo = 0, hi = all.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; const r = all[mid]; if (r && r.getBoundingClientRect().bottom < 120) lo = mid + 1; else hi = mid; }
      const start = all.length ? (lo < all.length ? lo : 0) : 0;
      setFound({ needle, count: all.length });
      setFindAt(start);
      showMatch(start);
    }, 140);
    return () => window.clearTimeout(t);
  }, [findOpen, needle, parsed, onlyP, showMatch]);
  useEffect(() => () => clearPaint(), []);
  const findStep = (dir: 1 | -1) => {
    const n = ranges.current.length;
    if (!n) return;
    const next = (findAt + dir + n) % n;
    setFindAt(next);
    showMatch(next);
  };

  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.defaultPrevented || isWidgetTarget(e.target)) return;      // the key belongs to a widget or an open dialog (embed), not to the transcript
      if (continuesChord(e)) return;      // "g j" is the global "go to Journeys", not a segment step
      if (e.key === "f") { e.preventDefault(); openFind(); return; }
      const step = e.key === "j" || e.key === "]" ? 1 : e.key === "k" || e.key === "[" ? -1 : 0;
      if (!step) return;
      e.preventDefault();      // handled here: tells the global j / k shortcut (features/shell/Shortcuts.tsx) to stand down
      go(active + step);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [active, go, openFind]);

  const railSegs = useMemo(() => segments.map((s, i) => ({ n: s.segment_index, wc: s.word_count, qa: !!s.has_audience_qa, refs: segRefs[i]?.length ?? 0 })), [segments, segRefs]);

  // placeholders as wide as the page and as tall as the screen; the Embed button is fetched meanwhile (see Holding)
  const embed = <EmbedButton kind="talk" id={id} />;
  if (lec.isError && !stub && !map.data && !lectures.isError) return <Holding label="Finding this talk…" preload={embed} />;
  if (lec.isError) {
    return (
      <Page>
        {/* as tall as the screen, like the placeholder it replaces: the footer stays below instead of jumping up */}
        <div className="min-h-dvh">
          {/* an id that matches no talk: the one "not found" answer; a request that failed: said so, with "Try again" (A9a-12, A9a-15) */}
          {isNotFound(lec.error) ? <NotFoundState thing="Talk" id={id} crumbs={[{ label: "Talks", to: to.lectures() }, { label: id }]} back={{ label: "All talks", to: to.lectures() }} /> : <>
            <PageHeader crumbs={[{ label: "Talks", to: to.lectures() }, { label: id }]} title="The talk could not be loaded" />
            <ErrorState error={lec.error} />
            <Link to={to.lectures()} className="mt-6 inline-block text-accent underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Browse all talks</Link>
          </>}
        </div>
      </Page>
    );
  }
  if (!raw) return <Holding label="Loading transcript…" preload={embed} />;

  const occasion = raw.lecture_occasion_name && raw.lecture_occasion_name !== meta.title ? raw.lecture_occasion_name : null;
  const dialogue = others.length > 0;
  const shownRefs = allRefs ? meta.refs : meta.refs.slice(0, 18);
  const shownTv = allTv ? tv : tv.slice(0, 6);
  // shares of all the words of the transcript, those it marks for no speaker included (talks-text, A12-05)
  const shares = wordShares(parsed);
  const pct = (n: number) => Math.round((n / (shares.total || 1)) * 100);
  const pShare = pct(shares.his);
  const year = (meta.d ?? meta.dp)?.slice(0, 4);
  const findStatus = !found ? "" : found.count === 0 ? "No match" : `${findAt + 1} of ${nf(found.count)}${found.count >= FIND_MAX ? "+" : ""}`;
  const iconBtn = "grid size-8 shrink-0 place-items-center rounded-full border border-line text-muted hover:text-ink disabled:opacity-40 max-sm:size-11";
  /** the file name of the talk's sound recording in the archive (in 3,842 of the 3,854 talk files); the sound is not on this site */
  const recording = (raw as RawLecture & { source_paths?: { audio_file?: string | null } }).source_paths?.audio_file?.trim() || null;
  const hasQuestions = !!(stub?.qa || twin?.qa);
  /** what "More about this talk" can step to, in the order it lists them; each is listed only while it is on the page */
  const blocks: TalkBlock[] = [
    { anchor: QUESTIONS_ANCHOR, label: "Questions asked in this talk" },
    { anchor: "talk-voices", label: "Voices in this talk", count: voices.length },
    { anchor: "talk-verses", label: "Verses cited", count: meta.refs.length },
    { anchor: "talk-knowledge", label: "Knowledge layer", ai: true },
    { anchor: "talk-day", label: "Same day", count: sameDayTalks.length + sameDayLetters.length },
    { anchor: "talk-neighbours", label: "Earlier and later talk" },
    { anchor: "talk-other", label: "Other talks on this verse" },
    { anchor: "talk-meaning", label: "Close in meaning" },
  ];
  const toggle = "btn btn-sm max-sm:h-11";

  return (
    <Page wide>
      <motion.div aria-hidden className="fixed inset-x-0 top-[var(--header-h,3.5rem)] z-30 h-[3px] origin-left bg-accent" style={{ scaleX: reduce ? progress : spring }} />
      <PageHeader
        crumbs={[{ label: "Talks", to: to.lectures() }, { label: COL_LABEL[col], to: `${to.lectures()}?col=${col}` }, { label: year ?? "Undated", to: year ? `${to.lectures()}?y=${year}` : undefined }, { label: meta.title }]}
        eyebrow={<span className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: talkKindColor(meta.cat) }} />{catLabel(meta.cat)}</span>}
        title={meta.title}
        lede={occasion}
        actions={<span className="no-print contents">{/* on paper: the text, not the controls (index.css, print) */}{embed}<BookmarkButton kind="lecture" id={id} title={meta.title} href={to.lecture(id)} /></span>}
      />
      <div className="-mt-3 mb-8 space-y-3">
        <div className="flex flex-wrap items-center gap-2 font-sans text-sm">
          {meta.d
            ? <Link to={to.day(meta.d)} className="chip !py-1 !text-sm hover:!border-accent hover:!text-accent max-sm:min-h-11 max-sm:!px-3" title="Everything from this day"><CalendarDays className="size-3.5" />{fmtDate(meta.d)}</Link>
            : meta.dp
              ? (
                <Link to={`${to.lectures()}?y=${meta.dp.slice(0, 4)}`} className="chip !py-1 !text-sm hover:!border-accent hover:!text-accent max-sm:min-h-11 max-sm:!px-3" title={`${partialNote(meta)}. It is listed with the talks of ${meta.dp.slice(0, 4)}.`}>
                  <CalendarDays className="size-3.5" />{talkDateLabel(meta)}<span className="text-faint">· {meta.dp.length > 4 ? "day not recorded" : "month and day not recorded"}</span>
                </Link>
              )
              : <span className="chip !py-1 !text-sm max-sm:min-h-11 max-sm:!px-3"><CalendarDays className="size-3.5" />Undated{raw.date_str_verbatim ? ` (${raw.date_str_verbatim})` : ""}</span>}
          {meta.loc && (meta.place
            ? <Link to={to.place(meta.place)} className="chip !py-1 !text-sm hover:!border-accent hover:!text-accent max-sm:min-h-11 max-sm:!px-3" title="Everything from this place"><MapPin className="size-3.5" />{meta.loc}</Link>
            : <span className="chip !py-1 !text-sm max-sm:min-h-11 max-sm:!px-3"><MapPin className="size-3.5" />{meta.loc}</span>)}
          <Link to={`${to.lectures()}?cat=${meta.cat}`} className="chip !py-1 !text-sm hover:!border-accent hover:!text-accent max-sm:min-h-11 max-sm:!px-3">{catLabel(meta.cat)}</Link>
          <span className="chip !py-1 !text-sm tabular-nums max-sm:min-h-11 max-sm:!px-3"><Clock className="size-3.5" />{nf(meta.wc)} words · {readTime(meta.wc)} read</span>
          <span className="chip !py-1 !text-sm tabular-nums max-sm:min-h-11 max-sm:!px-3">{segments.length} {segments.length === 1 ? "segment" : "segments"}</span>
          <AuthorityBadge profile={raw.authority_profile} className="!py-1 !text-sm max-sm:min-h-11 max-sm:!px-3" />
          <Link to={to.source(rawPath.lecture(id, col))} className="no-print ml-auto inline-flex items-center gap-1.5 text-xs text-muted hover:text-accent max-sm:min-h-11"><Braces className="size-3.5" />View source JSON</Link>
        </div>
        {tv.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 font-sans text-sm text-muted">
            <span className="inline-flex items-center gap-1.5"><BookOpenText className="size-4 text-accent" aria-hidden />{tv.length === 1 ? "This class is on" : "This class is on the verses"}</span>
            {shownTv.map((v) => <VerseRef key={v} id={v} className={cn(VERSE_CHIP, "!py-1 !text-sm max-sm:min-h-11 max-sm:items-center max-sm:!px-3")}>{verseLabel(v)}</VerseRef>)}
            {tv.length > 6 && <button type="button" aria-expanded={allTv} onClick={() => setAllTv(!allTv)} className="no-print text-xs text-accent hover:underline max-sm:min-h-11">{allTv ? "Show fewer" : `Show all ${tv.length}`}</button>}
            <Link to={`${to.lectures()}?tv=${refKey(tv[0])}`} className="no-print text-xs text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Other classes on {verseLabel(tv[0])} →</Link>
          </div>
        )}
        {/* the archive names the talk's sound recording; nothing on this site plays it */}
        {recording && (
          <p className="flex items-start gap-2 font-sans text-xs text-muted">
            <FileAudio className="mt-px size-3.5 shrink-0 text-faint" aria-hidden />
            <span className="min-w-0">Recording in the archive: <span className="text-ink [overflow-wrap:anywhere]">{recording}</span> · the sound itself is not on this site.</span>
          </p>
        )}
        {twin && <TwinNote other={twin} second={!!stub?.dupOf} />}
        {/* the song whose title this talk's title names (songs package, A7a-18); nothing for every other talk */}
        <TalkSongs id={id} className="font-sans" />
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[3.5rem_minmax(0,1fr)_20rem]">
        <div className="no-print hidden xl:block"><Rail segs={railSegs} active={active} onJump={go} onFind={openFind} onMore={() => setMoreOpen(true)} /></div>

        <div className="min-w-0">
          {/* one sticky bar: segment steps where the rail does not fit — and, while it is open, the find box on every width.
              It stands right under the header (3.5 rem and its 1 px border) on a band of the page's own colour, so that no
              line of the transcript shows between the two; the part menu gives way before any button does. */}
          <div className={cn("no-print sticky top-[var(--header-h,3.5rem)] z-20 -mx-2 mb-2 bg-bg px-2 pt-2", !findOpen && "xl:hidden")}>
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-2 py-1.5 shadow-e1 focus-within:border-accent max-sm:gap-1.5">
            {findOpen ? (
              <form role="search" aria-label="Find in this talk" className="flex min-w-0 flex-1 items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); findStep(1); }}>
                <Search className="ml-1.5 size-4 shrink-0 text-faint max-sm:hidden" aria-hidden />
                <input ref={findInput} type="search" value={findQ} onChange={(e) => setFindQ(e.target.value)} aria-label="Find in this talk. Diacritics are optional: krsna also finds Kṛṣṇa" placeholder="Find in this talk"
                  autoComplete="off" spellCheck={false} enterKeyHint="search"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); }
                    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFind(); }
                  }}
                  className="min-w-0 flex-1 bg-transparent py-1 font-sans text-sm text-ink placeholder:text-faint focus:outline-none max-sm:pl-2 [&::-webkit-search-cancel-button]:hidden" />
                <span role="status" aria-live="polite" className="shrink-0 px-1 font-sans text-xs tabular-nums text-muted">{findStatus}{findStatus && onlyP ? <span className="max-sm:sr-only"> · his words only</span> : null}</span>
                <button type="button" aria-label="Previous match" onClick={() => findStep(-1)} disabled={!found?.count} className={iconBtn}><ChevronUp className="size-4" /></button>
                <button type="button" aria-label="Next match" onClick={() => findStep(1)} disabled={!found?.count} className={iconBtn}><ChevronDown className="size-4" /></button>
                <button type="button" aria-label="Close find" onClick={closeFind} className={iconBtn}><X className="size-4" /></button>
              </form>
            ) : (
              <>
                <label htmlFor="seg-jump" className="sr-only">Jump to segment</label>
                <select id="seg-jump" value={active} onChange={(e) => go(Number(e.target.value))}
                  className="h-8 min-w-0 flex-1 truncate rounded-full border border-line bg-bg px-2.5 font-sans text-xs font-medium tabular-nums text-ink max-sm:h-11 sm:max-w-[15rem] sm:flex-none">
                  {railSegs.map((s) => <option key={s.n} value={s.n}>S{pad2(s.n)} of {railSegs.length}{s.refs ? " · verse" : ""}{s.qa ? " · Q&A" : ""}</option>)}
                </select>
                {/* on a phone the line at the top of the screen shows the progress; here the room goes to the buttons */}
                <div className="h-1 min-w-4 flex-1 overflow-hidden rounded-full bg-line max-sm:hidden" aria-hidden><div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(active / Math.max(1, railSegs.length)) * 100}%` }} /></div>
                <button type="button" aria-label="Previous segment" onClick={() => go(active - 1)} disabled={active <= 1} className={iconBtn}><ChevronUp className="size-4" /></button>
                <button type="button" aria-label="Next segment" onClick={() => go(active + 1)} disabled={active >= railSegs.length} className={iconBtn}><ChevronDown className="size-4" /></button>
                <button type="button" aria-label="Find in this talk" onClick={openFind} className={iconBtn}><Search className="size-3.5" /></button>
                <button type="button" aria-haspopup="dialog" aria-label="More about this talk: save it, when and where it was given, and what is linked to it" title="More about this talk" onClick={() => setMoreOpen(true)} className={iconBtn}><Ellipsis className="size-4" /></button>
              </>
            )}
          </div>
          </div>

          <div className="measure mx-auto">
            {resume && (
              <div role="status" className="no-print mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-2.5 font-sans text-sm text-ink">
                <History className="size-4 shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">You stopped reading {segments.length > 1 ? <>in segment {resume.seg} of {segments.length}</> : <>part-way through this talk</>}.</span>
                <button type="button" onClick={() => { restore(resume, true); setResume(null); }} className="btn btn-sm btn-primary">Continue from there</button>
                <button type="button" aria-label="Dismiss: read from the beginning" onClick={() => { clearPos(id); setResume(null); }} className="grid size-7 place-items-center rounded-full text-muted hover:text-ink"><X className="size-4" /></button>
              </div>
            )}
            <div className="no-print flex flex-wrap items-center gap-2 font-sans text-xs text-muted">
              <div className="flex items-center rounded-full border border-line bg-surface shadow-e1">
                <button type="button" aria-label="Smaller text" onClick={() => setReadingScale(readingScale - 0.1)} className="grid size-8 place-items-center rounded-full hover:text-ink max-sm:size-11"><Minus className="size-3.5" /></button>
                <span className="w-10 text-center tabular-nums" aria-live="polite">{Math.round(readingScale * 100)}%</span>
                <button type="button" aria-label="Larger text" onClick={() => setReadingScale(readingScale + 0.1)} className="grid size-8 place-items-center rounded-full hover:text-ink max-sm:size-11"><Plus className="size-3.5" /></button>
              </div>
              {dialogue && (
                <button type="button" aria-pressed={onlyP} onClick={() => setOnlyP(!onlyP)} title="Hide what the others say" className={cn(toggle, onlyP && CHIP_ON)}>
                  Śrīla Prabhupāda only
                </button>
              )}
              {/* below xl the sticky bar above carries the find button; on a phone that one is enough */}
              <button type="button" aria-pressed={findOpen} onClick={() => (findOpen ? closeFind() : openFind())} className={cn(toggle, "max-sm:hidden", findOpen && CHIP_ON)}>
                <Search className="size-3.5" aria-hidden />Find in this talk
              </button>
              <span className="ml-auto hidden text-faint lg:inline">
                <kbd className="kbd">j</kbd> / <kbd className="kbd">k</kbd> next or previous segment · <kbd className="kbd">f</kbd> find
              </span>
            </div>
            {findOpen && !findQ && <p className="no-print mt-2 font-sans text-xs text-faint">Diacritics are optional: “krsna” also finds Kṛṣṇa.</p>}
            {findOpen && !canHighlight() && <p className="no-print mt-2 font-sans text-xs text-faint">This browser cannot tint every match; the current match is shown as selected text.</p>}

            <article ref={articleRef} className="mt-2">
              <RefContext.Provider value={resolve}>
              {segments.map((seg, i) => (
                <SegmentView key={seg.segment_id ?? i} seg={seg} turns={parsed[i] ?? []} refs={segRefs[i] ?? []} voices={voiceMap} links={links}
                  dialogue={dialogue} focus={focus} onlyP={onlyP} flash={flash === seg.segment_index} />
              ))}
              </RefContext.Provider>
            </article>

            <div className="mt-10 flex items-center gap-3 font-sans text-xs text-faint"><span className="h-px flex-1 bg-line" />End of transcript<span className="h-px flex-1 bg-line" /></div>
            {/* knowledge layer of this talk (kg feature): AI-extracted study notes, kept apart from the transcript; nothing when there is none.
                The second file of a recording has no extraction of its own — it shows the one made from the first file — so the
                panel waits for the index, which says whether this is such a file (and never asks for a file that does not exist). */}
            {(map.data || map.isError) && (
              <div id="talk-knowledge" tabIndex={-1} className={cn("no-print mt-8 empty:hidden", BLOCK)}><KnowledgePanel kind="l" id={stub?.dupOf ?? id} /></div>
            )}
            <nav id="talk-neighbours" tabIndex={-1} aria-label="Earlier and later talk" className={cn("no-print mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2", BLOCK)}>
              {before ? (
                <Link to={to.lecture(before.id)} className="card group p-4 transition-colors hover:border-accent">
                  <div className="label flex items-center gap-1.5"><ArrowLeft className="size-3.5" aria-hidden />Earlier talk</div>
                  <div className="h-card mt-1 line-clamp-2 group-hover:text-accent">{before.t}</div>
                  <div className="mt-0.5 text-xs text-muted">{talkDateLabel(before)}{before.loc ? ` · ${before.loc}` : ""}</div>
                </Link>
              ) : <span />}
              {after && (
                <Link to={to.lecture(after.id)} className="card group p-4 text-right transition-colors hover:border-accent">
                  <div className="label flex items-center justify-end gap-1.5">Later talk<ArrowRight className="size-3.5" aria-hidden /></div>
                  <div className="h-card mt-1 line-clamp-2 group-hover:text-accent">{after.t}</div>
                  <div className="mt-0.5 text-xs text-muted">{talkDateLabel(after)}{after.loc ? ` · ${after.loc}` : ""}</div>
                </Link>
              )}
            </nav>
            {/* passages from other works closest in wording (search by meaning); loads only near the window */}
            <div id="talk-meaning" tabIndex={-1} className={cn("no-print mt-10 empty:hidden", BLOCK)}><CloseInMeaning key={`m-${id}`} kind="talk" id={id} /></div>
          </div>
        </div>

        <aside className={cn(RAIL, "no-print")} aria-label="About this talk">
          {/* the talk among everything tied to it: its speakers, its place, its day, the verses it cites (finding A10b-06) */}
          <ConstellationLink kind="talk" id={id} className="px-1" />
          {dialogue && (
            <div id="talk-voices" tabIndex={-1} className={BLOCK}>
            <RailCard title="Voices in this talk" aside={count(voices.length)}>
              <div className="mb-3">
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                  {voices.filter((v) => v.words / totalWords > 0.004).map((v) => <span key={v.key} style={{ flexGrow: v.words, background: v.hue }} />)}
                  {shares.unmarked / (shares.total || 1) > 0.004 && <span style={{ flexGrow: shares.unmarked, background: "var(--line)" }} />}
                </div>
                <div className="mt-1.5 text-xs text-muted">Śrīla Prabhupāda speaks <span className="font-semibold tabular-nums text-ink">{pShare}%</span> of the words.
                  {shares.unmarked > 0 && <> <span className="tabular-nums">{pct(shares.unmarked) || "<1"}%</span> stand without a speaker mark in the transcript.</>}</div>
              </div>
              <ul className="space-y-1">
                {voices.map((v: Voice) => (
                  <li key={v.key} className="flex items-center gap-2">
                    <button type="button" aria-pressed={focus === v.key} onClick={() => setFocus(focus === v.key ? null : v.key)} title={focus === v.key ? "Show everyone" : `Highlight what ${voiceName(v)} says`}
                      className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-raised max-sm:min-h-11", focus === v.key && "bg-accent-soft")}>
                      <NameChip voice={v} />
                      <span className="ml-auto shrink-0 text-xs tabular-nums text-faint">{nf(v.turns)} turn{v.turns === 1 ? "" : "s"}</span>
                    </button>
                    {links.get(v.key) && <Link to={links.get(v.key)!} aria-label={`${v.name}: letters and talks`} title={`${v.name}: letters and talks`} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-accent max-sm:size-11"><ArrowRight className="size-3.5" aria-hidden /></Link>}
                  </li>
                ))}
              </ul>
              {focus && <button type="button" onClick={() => setFocus(null)} className="mt-2 text-xs text-accent hover:underline max-sm:min-h-11">Clear highlight</button>}
            </RailCard>
            </div>
          )}

          {meta.refs.length > 0 && (
            <div id="talk-verses" tabIndex={-1} className={BLOCK}>
            <RailCard title="Verses cited" aside={count(meta.refs.length)}>
              <div className="flex flex-wrap gap-1.5">
                {shownRefs.map((r) => <VerseRef key={r} id={r} className={CITED_VERSE}>{verseLabel(r)}</VerseRef>)}
              </div>
              {meta.refs.length > 18 && <button type="button" aria-expanded={allRefs} onClick={() => setAllRefs(!allRefs)} className="mt-2 text-xs text-accent hover:underline max-sm:min-h-11">{allRefs ? "Show fewer" : `Show all ${meta.refs.length}`}</button>}
            </RailCard>
            </div>
          )}

          {sideIn && meta.d && (sameDayTalks.length > 0 || sameDayLetters.length > 0) && (
            <div id="talk-day" tabIndex={-1} className={BLOCK}>
            <RailCard title="Same day" aside={count(sameDayTalks.length + sameDayLetters.length)}>
              {sameDayTalks.map((l) => <TalkLink key={l.id} l={l} />)}
              {sameDayLetters.length > 0 && <SameDayLetters ids={sameDayLetters.slice(0, 12)} />}
              <Link to={to.day(meta.d)} className="mt-2 inline-flex items-center gap-1 text-sm text-accent hover:underline max-sm:min-h-11">Open {fmtDate(meta.d, { day: "numeric", month: "long", year: "numeric" })}<ArrowRight className="size-3.5" aria-hidden /></Link>
            </RailCard>
            </div>
          )}

          {sideIn && (before || after) && (
            <RailCard title="Earlier / later talk">
              {before && <TalkLink l={before} label="Earlier" />}
              {after && <TalkLink l={after} label="Later" />}
            </RailCard>
          )}

          {sideIn && topicRefs.length > 0 && lectures.data && <div id="talk-other" tabIndex={-1} className={BLOCK}><OtherTalks key={id} verses={topicRefs} all={lectures.data} selfId={id} twinId={twin?.id} /></div>}
          {/* the questions of this talk in the Q&A index; at the end of the column, so that nothing above moves when they arrive */}
          {sideIn && hasQuestions && <TalkQuestionsCard key={`q-${id}`} id={id} twinId={twin?.id} atlasId={stub?.dupOf ?? id} eager={sideBySide && idle} onJump={go} />}
          {/* stage 3 → stage 4 status of this file (pipeline feature); renders nothing until that feature exists */}
          {sideIn && <Stage4Card kind="l" id={id} />}
        </aside>
      </div>
      <TalkMoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} id={id} twinId={twin?.id} title={meta.title} hasQuestions={hasQuestions}
        d={meta.d} dateLabel={meta.d ? fmtDate(meta.d, { day: "numeric", month: "long", year: "numeric" }) : meta.dp ? talkDateLabel(meta) : "Undated"}
        dateHref={meta.d ? to.day(meta.d) : meta.dp ? `${to.lectures()}?y=${meta.dp.slice(0, 4)}` : null}
        loc={meta.loc} place={meta.place} cat={meta.cat} recording={recording} blocks={blocks} onFind={openFind} />
    </Page>
  );
}
const EMPTY: RawLecture["segments"] = [];
const EMPTY_IDS: string[] = [];
