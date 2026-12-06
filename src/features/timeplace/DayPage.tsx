/* A day in the life: everything spoken and written on one date, with where he was and what surrounds it.

   What the page says in its own words follows rules that hold for every day:
   · the place it names and the stay it counts belong together — the stay that holds the day decides, and a record headed
     with another place is mentioned as such;
   · "spoke" is said only of talks that have a transcript — a file whose whole text is a note of the source ("[Audio only.
     …]", "[Transcript pending.]") is a recording without a transcript, and its note is shown as it stands;
   · after the day of disappearance (LAST_DAY, from the standard biography) no sentence says that Śrīla Prabhupāda was
     somewhere, spoke or wrote: a record the source dates later is listed as a record dated that day;
   · a key date of the biography is named on its day, with where it comes from. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, FileJson, MapPin } from "lucide-react";
import { useDays, useLecture, useLectureMap, useLetterMap, usePeople, usePlaces, useQaYear } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { fmtDate, rawPath, to, verseLabel } from "@/lib/refs";
import { Inline, VerseRef } from "@/components/RichText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Empty, ErrorState, Loading, NotFoundState, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { MiniMap } from "./MiniMap";
import { useLensFilter } from "@/features/shell/TimeLens";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { Stage4Dot, s4To, useStage4Status } from "@/features/pipeline";
import {
  DAY, DateJump, KeyDateNote, LANES, LAST_DAY, LaneIcon, SeriesKey, addDays, btn, dayTally, fmtRange, foldRecordings, isIso, isoToMs, keyDatesOn, laneOfCat,
  stayOn, talkKind, useStays, useTranscriptNotes,
} from "./shared";

function excerpt(s: string, n: number) { const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const cut = t.slice(0, n); return cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 40)) + "…"; }
/** "one letter", "3 letters" — and with a capital at the start of a sentence. */
const count = (n: number, one: string, many = `${one}s`) => (n === 1 ? `one ${one}` : `${nf(n)} ${many}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "an 8-day stay", "an 11-day stay", "a 26-day stay": the article that goes with a number as it is spoken. */
const an = (n: number) => (/^(8|11|18|8\d|8\d\d)$/.test(String(n)) ? "an" : "a");
const listed = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);
const cardLink = "inline-flex items-center gap-1 font-medium text-accent hover:underline max-sm:min-h-11";
const quietLink = "inline-flex items-center gap-1.5 text-xs text-faint hover:text-accent max-sm:min-h-11";
/** Words quoted from the records (a talk's opening, a letter's first lines, a question) follow the reader's text size
    (Display menu → --reading-scale), as on the reading pages; labels and links around them keep theirs. */
const quoted = { fontSize: "calc(1.02rem * var(--reading-scale, 1))" };

function Refs({ refs }: { refs: string[] }) {
  if (!refs?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="text-faint">Verses:</span>
      {refs.slice(0, 8).map((id) => <VerseRef key={id} id={id}>{verseLabel(id)}</VerseRef>)}
      {refs.length > 8 && <span className="text-faint">+{refs.length - 8} more</span>}
    </div>
  );
}
/** The people the records of the day name, each once, as a neutral chip to their page (design rule R2): those the
    letters were written to, and the other voices the talks index lists (Śrīla Prabhupāda's own voice is not among them).
    Names come from the people index, as on the person pages. Shown only when the day names someone. */
function DayPeople({ talks, letters }: { talks: LectureStub[]; letters: LetterStub[] }) {
  const people = usePeople();
  const [all, setAll] = useState(false);
  const names = useMemo(() => new Map((people.data ?? []).map((p) => [p.slug, p.name])), [people.data]);
  const wroteTo = [...new Set(letters.flatMap((l) => l.toSlugs ?? (l.toSlug ? [l.toSlug] : [])))].filter((s) => names.has(s));
  const voices = [...new Set(talks.flatMap((l) => l.sp ?? []))].filter((s) => names.has(s));
  const count = wroteTo.length + voices.length;
  if (!count) return null;
  const cut = all || count <= 14 ? Infinity : 10;      // a day of many letters shows ten names first
  const chips = (slugs: string[]) => (
    <ul className="mt-1.5 flex flex-wrap gap-1.5">
      {/* a recipient the index names as a group ("ISKCON Boston, Satsvarupa, …") is cut to the card's width; the whole name stays in the link */}
      {slugs.map((s) => <li key={s} className="max-w-full"><Link to={to.person(s)} title={names.get(s)} className="inline-flex max-w-full items-center rounded-full bg-raised px-2.5 py-0.5 text-xs font-medium text-muted hover:text-accent max-sm:min-h-11 max-sm:px-3"><span className="truncate">{names.get(s)}</span></Link></li>)}
    </ul>
  );
  const shownTo = wroteTo.slice(0, cut), shownVoices = voices.slice(0, Math.max(0, cut - shownTo.length));
  return (
    <section className="card p-4" aria-labelledby="day-people">
      <h2 id="day-people" className="label">People in the records of this day</h2>
      {shownTo.length > 0 && <><p className="mt-2 text-xs text-muted">Letters to</p>{chips(shownTo)}</>}
      {shownVoices.length > 0 && <><p className="mt-3 text-xs text-muted">Other voices in the talks</p>{chips(shownVoices)}</>}
      {cut < count && <button type="button" className="btn btn-sm mt-3" onClick={() => setAll(true)}>Show all {nf(count)}</button>}
    </section>
  );
}
/** Source file and knowledge file of one record: the two quiet links at the foot of a card. */
function FileLinks({ kind, id, source }: { kind: "l" | "t"; id: string; source: string }) {
  const s = useStage4Status(kind, id);      // once the status is known, the dot's own words ("Knowledge file extracted") name the link
  return (
    <>
      <Link to={to.source(source)} className={quietLink}><FileJson className="size-3.5" aria-hidden />View source JSON</Link>
      <Link to={s4To.item(kind, id)} className={quietLink} title="The knowledge file of this text (AI-extracted, pending review) and its status"><span aria-hidden={s ? true : undefined}>Knowledge file</span><Stage4Dot kind={kind} id={id} status={s ?? null} /></Link>
    </>
  );
}
function TalkCard({ l, i, also, after }: { l: LectureStub; i: number; also?: LectureStub[]; after: boolean }) {
  const lane = laneOfCat(l.cat); const raw = useLecture(l.id, l.col);
  const snippet = useMemo(() => {
    const segs = raw.data?.segments ?? [];
    // prefer the first stretch of English prose over an opening Sanskrit recitation
    const iast = (t: string) => (t.match(/[āīūṛṝḷṅñṭḍṇśṣḥṁṃ]/gi)?.length ?? 0) / Math.max(1, t.length);
    let fallback: string | null = null;
    for (const s of segs.slice(0, 4)) {
      const texts = s.speaker_turns?.length ? s.speaker_turns.filter((t) => t.is_authoritative_teaching).map((t) => t.text) : [s.text];
      for (const raw of texts) for (const para of (raw ?? "").split(/\n{2,}/)) {
        const txt = para.trim(); if (txt.length < 60) continue;
        fallback ??= txt;
        if (txt.length > 140 && iast(txt) < 0.025) return excerpt(txt, 360);
      }
    }
    return fallback ? excerpt(fallback, 360) : null;
  }, [raw.data]);
  return (
    <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.05, duration: 0.3 }} className="card relative overflow-hidden p-5">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: `var(${LANES[lane].cssVar})` }} aria-hidden />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium" style={{ background: `color-mix(in srgb, var(${LANES[lane].cssVar}) 15%, transparent)`, color: `var(${LANES[lane].cssVar})` }}><LaneIcon lane={lane} className="size-3" />{talkKind(l)}</span>
        {l.loc && <span className="text-muted">{l.loc}</span>}
        <span className="tabular-nums text-faint">{nf(l.wc)} words{l.ns > 1 ? ` · ${l.ns} parts` : ""}</span>
        {l.qa && <span className="chip">Q&amp;A</span>}
      </div>
      <h3 className="h-card mt-2 text-xl"><Link to={to.lecture(l.id)} className="hover:text-accent">{l.t || l.id}</Link></h3>
      {snippet ? <p className="measure mt-2 line-clamp-4 font-serif leading-relaxed text-muted" style={quoted}><Inline text={snippet} /></p>
        : raw.isLoading ? <div className="mt-3 h-14 animate-pulse rounded-lg bg-raised" aria-hidden /> : null}
      <Refs refs={l.refs} />
      {!!also?.length && (
        <p className="mt-3 text-xs text-muted">The source holds this recording in {also.length === 1 ? "a second file" : `${also.length} more files`}, counted here once: {also.map((d, k) => <span key={d.id}>{k > 0 && ", "}<Link to={to.lecture(d.id)} className="text-accent hover:underline">{d.t && d.t !== l.t ? d.t : d.id}</Link></span>)}.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <Link to={to.lecture(l.id)} className={cardLink}>{after ? "Open the talk file" : `Read the full ${lane === 2 ? "walk" : lane === 3 ? "conversation" : "talk"}`} <ArrowRight className="size-3.5" aria-hidden /></Link>
        <FileLinks kind="l" id={l.id} source={rawPath.lecture(l.id, l.col)} />
      </div>
    </motion.article>
  );
}
/** A talk file without a transcript: named as a recording, with the source's own note and nothing put in its place. */
function RecordingCard({ l, i, note, also }: { l: LectureStub; i: number; note: string; also?: LectureStub[] }) {
  return (
    <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.05, duration: 0.3 }} className="card relative overflow-hidden p-5">
      <span className="absolute inset-y-0 left-0 w-1 bg-lectures/40" aria-hidden />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-0.5 font-medium text-muted"><LaneIcon lane={5} className="size-3" />{talkKind(l, new Map([[l.id, note]]))}</span>
        {l.loc && <span className="text-muted">{l.loc}</span>}
        <span className="text-faint">no transcript</span>
      </div>
      <h3 className="h-card mt-2 text-xl"><Link to={to.lecture(l.id)} className="hover:text-accent">{l.t || l.id}</Link></h3>
      <p className="measure mt-2 text-sm text-muted">The source holds no transcript of this recording.{note && <> Its note reads: <span className="text-ink">{note}</span></>}</p>
      {!!also?.length && (
        <p className="mt-3 text-xs text-muted">The source holds this recording in {also.length === 1 ? "a second file" : `${also.length} more files`}, counted here once: {also.map((d, k) => <span key={d.id}>{k > 0 && ", "}<Link to={to.lecture(d.id)} className="text-accent hover:underline">{d.t && d.t !== l.t ? d.t : d.id}</Link></span>)}.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <Link to={to.lecture(l.id)} className={cardLink}>Open the page of this recording <ArrowRight className="size-3.5" aria-hidden /></Link>
        <FileLinks kind="l" id={l.id} source={rawPath.lecture(l.id, l.col)} />
      </div>
    </motion.article>
  );
}
function LetterCard({ l, i }: { l: LetterStub; i: number }) {
  return (
    <motion.article initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3 }} className="card relative overflow-hidden p-5">
      <span className="absolute inset-y-0 left-0 w-1 bg-letters" aria-hidden />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-letters/15 px-2.5 py-0.5 font-medium text-letters"><LaneIcon lane={0} className="size-3" />Letter</span>
        {l.loc && <span className="text-muted">written in {l.loc}</span>}
        <span className="tabular-nums text-faint">{nf(l.wc)} words</span>
      </div>
      <h3 className="h-card mt-2 text-xl">
        <Link to={to.letter(l.id)} className="hover:text-accent">To {l.to || "an unknown recipient"}</Link>
      </h3>
      {l.sn && <p className="measure mt-2 line-clamp-3 font-serif leading-relaxed text-muted" style={quoted}><Inline text={l.sn.replace(/[…\s]+$/, "")} />…</p>}
      <Refs refs={l.refs} />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <Link to={to.letter(l.id)} className={cardLink}>Read the letter <ArrowRight className="size-3.5" aria-hidden /></Link>
        {l.toSlug && <Link to={to.person(l.toSlug)} className="text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">More to {l.to}</Link>}
        <FileLinks kind="t" id={l.id} source={rawPath.letter(l.id)} />
      </div>
    </motion.article>
  );
}

/** The questions people asked in the talks of this day, in the words of the transcripts. The year's list of questions is
    large, so it is fetched only when the reader asks for it. */
function DayQuestions({ date, ids }: { date: string; ids: Set<string> }) {
  const [open, setOpen] = useState(false); const [all, setAll] = useState(false);
  const year = date.slice(0, 4); const q = useQaYear(open ? year : undefined);
  const items = useMemo(() => (q.data ?? []).filter((it) => ids.has(it.lec)), [q.data, ids]);
  const shown = all ? items : items.slice(0, 6);
  return (
    <section aria-label="Questions asked this day">
      <h2 className="h-section mb-3">Questions asked{open && q.data && <> <span className="text-base font-normal tabular-nums text-faint">{nf(items.length)}</span></>}</h2>
      {!open ? (
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>Show the questions people asked this day</button>
      ) : q.error ? <ErrorState error={q.error} /> : !q.data ? <Loading label={`Loading the questions of ${year}…`} /> : items.length === 0 ? (
        <p className="text-sm text-muted">The list of questions holds none for the talks of this day.</p>
      ) : (
        <>
          <ol className="card divide-y divide-line">
            {shown.map((it) => (
              <li key={it.id}>
                <Link to={to.lecture(it.lec, it.seg)} className="group block px-4 py-3 transition-colors hover:bg-raised/60">
                  <span className="text-xs text-muted">{it.who || "A questioner"} asked</span>
                  <span className="measure mt-0.5 line-clamp-3 block font-serif leading-relaxed text-ink group-hover:text-accent" style={quoted}><Inline text={it.q} /></span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            {items.length > shown.length && <button type="button" className="font-medium text-accent hover:underline max-sm:min-h-11" onClick={() => setAll(true)}>Show all {nf(items.length)}</button>}
            <Link to={`${to.qa()}?y=${year}`} className={cardLink}>All questions asked in {year} <ArrowRight className="size-3.5" aria-hidden /></Link>
          </div>
        </>
      )}
    </section>
  );
}

/** The keys the handler in DayPage adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [{ keys: ["←"], label: "Previous day with records" }, { keys: ["→"], label: "Next day with records" }];

export default function DayPage() {
  const { date = "" } = useParams(); const nav = useNavigate();
  const days = useDays(); const lm = useLectureMap(); const tm = useLetterMap(); const places = usePlaces(); const stays = useStays();
  const valid = isIso(date);
  const after = valid && date > LAST_DAY;
  const keys = useMemo(() => (days.data ? Object.keys(days.data).filter(isIso).sort() : []), [days.data]);
  const { prev, next } = useMemo(() => {
    let lo = 0, hi = keys.length; while (lo < hi) { const m = (lo + hi) >> 1; if (keys[m] < date) lo = m + 1; else hi = m; }
    return { prev: lo > 0 ? keys[lo - 1] : null, next: keys[lo] === date ? keys[lo + 1] ?? null : keys[lo] ?? null };
  }, [keys, date]);
  const entry = valid ? days.data?.[date] : undefined;
  // one recording is one talk: where the source holds a recording in two files, the second file is folded into the first
  const { talks, second } = useMemo(() => foldRecordings((entry?.L ?? []).map((id) => lm.data?.get(id)).filter((x): x is LectureStub => !!x)), [entry, lm.data]);
  const letters = useMemo(() => (entry?.T ?? []).map((id) => tm.data?.get(id)).filter((x): x is LetterStub => !!x), [entry, tm.data]);
  // a talk file without a transcript is a recording, not something "spoken"
  const { notes, pending } = useTranscriptNotes(talks);
  const spoken = useMemo(() => talks.filter((l) => !notes.has(l.id)), [talks, notes]);
  const silent = useMemo(() => talks.filter((l) => notes.has(l.id)), [talks, notes]);
  const ready = !!days.data && (!entry?.L?.length || !!lm.data) && (!entry?.T?.length || !!tm.data) && !pending;
  const lens = useLensFilter();

  /* where: the stay that holds the day decides; the place most records of the day name is the fallback */
  const stay = useMemo(() => (valid ? stayOn(stays.data, date) : null), [stays.data, date, valid]);
  const placeSlug = stay?.place ?? entry?.place ?? talks[0]?.place ?? letters[0]?.place ?? null;
  const place = useMemo(() => (places.data ?? []).find((p) => p.slug === placeSlug) ?? null, [places.data, placeSlug]);
  const placeName = place?.name ?? talks.find((l) => l.place === placeSlug)?.loc ?? letters.find((l) => l.place === placeSlug)?.loc ?? talks[0]?.loc ?? letters[0]?.loc ?? null;
  /** records of the day that are headed with another place than the one the page names */
  const elsewhere = useMemo(() => {
    const m = new Map<string, { slug: string; name: string; letters: number; talks: number; recordings: number }>();
    if (!placeSlug) return [];
    const add = (slug: string | null, loc: string | null, k: "letters" | "talks" | "recordings") => {
      if (!slug || slug === placeSlug) return;
      let e = m.get(slug); if (!e) m.set(slug, (e = { slug, name: (places.data ?? []).find((p) => p.slug === slug)?.name ?? loc ?? slug, letters: 0, talks: 0, recordings: 0 }));
      e[k]++;
    };
    for (const l of talks) add(l.place, l.loc, notes.has(l.id) ? "recordings" : "talks");
    for (const l of letters) add(l.place, l.loc, "letters");
    return [...m.values()];
  }, [placeSlug, places.data, talks, letters, notes]);

  /* the days around: 15 on a wide screen, the middle 7 on a phone */
  const strip = useMemo(() => (valid ? Array.from({ length: 15 }, (_, i) => {
    const d = addDays(date, i - 7); const e = days.data?.[d];
    const ls = foldRecordings((e?.L ?? []).map((id) => lm.data?.get(id)).filter((x): x is LectureStub => !!x)).talks;
    return { d, talks: ls, nL: lm.data ? ls.length : e?.L?.length ?? 0, T: e?.T?.length ?? 0 };
  }) : []), [date, days.data, valid, lm.data]);
  const around = useTranscriptNotes(useMemo(() => strip.flatMap((s) => s.talks), [strip]));
  const quietOf = (s: { talks: LectureStub[] }) => s.talks.filter((l) => around.notes.has(l.id)).length;
  const stripQuiet = strip.some((s) => quietOf(s) > 0);
  const stripMax = Math.max(1, ...strip.map((s) => s.nL + s.T));

  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest?.("input,textarea,select,[contenteditable]")) return;
      if (e.key === "ArrowLeft" && prev) nav(to.day(prev)); else if (e.key === "ArrowRight" && next) nav(to.day(next));
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [prev, next, nav]);

  if (!valid) return <Page wide><NotFoundState thing="Day" crumbs={[{ label: "Timeline", to: to.timeline() }, { label: date }]} back={{ label: "On this day", to: to.today() }} lede={<>“<span className="break-all">{date}</span>” is not a date. A day’s address gives the year, the month and the day, as in 1973-12-09.</>} /></Page>;
  const total = lm.data && tm.data ? talks.length + letters.length : (entry?.L?.length ?? 0) + (entry?.T?.length ?? 0);
  const stayLen = stay ? Math.round((isoToMs(stay.to) - isoToMs(stay.from)) / DAY) + 1 : 0;
  const stayDay = stay ? Math.round((isoToMs(date) - isoToMs(stay.from)) / DAY) + 1 : 0;
  const year = date.slice(0, 4);
  const keyDates = keyDatesOn(date);
  const qaIds = new Set(talks.filter((l) => l.qa).flatMap((l) => [l.id, ...(second.get(l.id) ?? []).map((d) => d.id)]));
  const lastDay = <Link to={to.day(LAST_DAY)} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{fmtDate(LAST_DAY)}</Link>;

  /* ---- the sentence under the heading ---- */
  let lede: ReactNode;
  if (!ready) lede = days.error ? undefined : <span aria-hidden className="inline-block h-5 w-72 max-w-full animate-pulse rounded bg-raised align-middle" />;
  else if (after) {
    const gap = Math.round((isoToMs(date) - isoToMs(LAST_DAY)) / DAY);
    const what = listed([silent.length ? count(silent.length, "recording") : "", spoken.length ? count(spoken.length, "talk file") : "", letters.length ? count(letters.length, "letter") : ""].filter(Boolean));
    lede = total ? <>
      {cap(what)} {total === 1 ? "is" : "are"} dated this day, {gap === 1 ? "the day after" : `${nf(gap)} days after`} Śrīla Prabhupāda’s disappearance on {lastDay} (a date from the standard biography).
      {silent.length > 0 && ` The source holds no transcript of ${total === 1 ? "it" : silent.length === 1 ? "the recording" : "the recordings"}.`}
    </> : <>This day falls after Śrīla Prabhupāda’s disappearance on {lastDay} (a date from the standard biography). No record of this collection is dated to it.</>;
  } else if (!total) {
    lede = keys.length && date < keys[0] ? `The dated records of this collection begin on ${fmtDate(keys[0])}. Nothing is dated to this day.` : "No dated talk or letter survives from this day.";
  } else {
    const did = [spoken.length > 0 && `He spoke ${spoken.length === 1 ? "once" : spoken.length === 2 ? "twice" : `${nf(spoken.length)} times`}`, letters.length > 0 && `${spoken.length ? "wrote" : "He wrote"} ${count(letters.length, "letter")}`].filter(Boolean).join(" and ");
    const it = silent.length === 1 ? "it" : "them";
    const more = !silent.length ? ""
      : spoken.length ? `${cap(count(silent.length, "more recording"))} of this day ${silent.length === 1 ? "has" : "have"} no transcript.`
      : `${cap(count(silent.length, "recording"))} ${silent.length === 1 ? "is" : "are"}${did ? " also" : ""} dated this day; the source holds no transcript of ${it}.`;
    // a record headed with another place: the source's heading is reported as the source's, and Śrīla Prabhupāda is not moved
    const other = elsewhere.flatMap((e) => [
      e.letters > 0 && (total === 1 ? `The letter is headed ${e.name}.` : `${cap(count(e.letters, "letter"))} of this day ${e.letters === 1 ? "is" : "are"} headed ${e.name}.`),
      e.talks > 0 && (total === 1 ? `The source places the talk in ${e.name}.` : `The source places ${count(e.talks, "talk")} of this day in ${e.name}.`),
      e.recordings > 0 && (total === 1 ? `The source places the recording in ${e.name}.` : `The source places ${count(e.recordings, "recording")} of this day in ${e.name}.`),
    ].filter((s): s is string => !!s));
    lede = <>
      {placeName && <>Śrīla Prabhupāda was in {place ? <Link to={to.place(place.slug)} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{placeName}</Link> : <span className="text-ink">{placeName}</span>}{stay && stayLen > 1 ? ` (day ${nf(stayDay)} of ${an(stayLen)} ${nf(stayLen)}-day stay)` : ""}. </>}
      {[did && `${did}.`, more, ...other].filter(Boolean).join(" ")}
    </>;
  }

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Timeline", to: to.timeline() }, { label: year, to: `${to.timeline()}?from=${year}-01-01&to=${year}-12-31` }, { label: fmtDate(date, { day: "numeric", month: "long" }) }]}
        eyebrow={`${after ? "Dated records" : "A day in the life"} · ${fmtDate(date, { weekday: "long" })}`} title={fmtDate(date)} lede={lede}
        actions={<>
          {prev ? <Link to={to.day(prev)} className={btn} aria-label={`Previous day with records: ${fmtDate(prev)}`} title={fmtDate(prev)}><ArrowLeft className="size-4" /><span className="hidden sm:inline">{fmtDate(prev, { day: "numeric", month: "short" })}</span></Link> : <span className={cn(btn, "opacity-40")} aria-disabled><ArrowLeft className="size-4" /></span>}
          <DateJump value={date} onPick={(d) => nav(to.day(d))} label="Go to another day" />
          {next ? <Link to={to.day(next)} className={btn} aria-label={`Next day with records: ${fmtDate(next)}`} title={fmtDate(next)}><span className="hidden sm:inline">{fmtDate(next, { day: "numeric", month: "short" })}</span><ArrowRight className="size-4" /></Link> : <span className={cn(btn, "opacity-40")} aria-disabled><ArrowRight className="size-4" /></span>}
          <BookmarkButton kind="day" id={date} title={fmtDate(date)} href={to.day(date)} />
        </>} />

      {keyDates.map((k) => <KeyDateNote key={k.label} k={k} className="-mt-3 mb-6" />)}
      {lens.active && !lens.test(date) && <p className="-mt-3 mb-6 text-xs text-faint">This day lies outside the time lens ({lens.label}). A day page always shows its whole day.</p>}
      {/* the days around */}
      <nav className="card mb-8 p-2 sm:p-4" aria-label="The days around this day">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-muted sm:px-0">
          <span>Talks and letters per day{strip.length === 15 && <> · <span className="sm:hidden">{fmtRange(strip[4].d, strip[10].d)}</span><span className="max-sm:hidden">{fmtRange(strip[0].d, strip[14].d)}</span></>}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><SeriesKey kind="talks" />{stripQuiet && <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 shrink-0 rounded-[3px] bg-lectures/40" />Recordings without a transcript</span>}<SeriesKey kind="letters" /></span>
        </div>
        <div className="grid grid-cols-7 gap-0.5 sm:grid-cols-[repeat(15,minmax(0,1fr))] sm:gap-1">
          {strip.map((s, i) => {
            const n = s.nL + s.T; const cur = s.d === date; const quiet = quietOf(s);
            const says = `${fmtDate(s.d)}: ${dayTally(s.nL - quiet, quiet, s.T, s.d > LAST_DAY)}`;
            return (
              <Link key={s.d} to={to.day(s.d)} aria-current={cur ? "date" : undefined} aria-label={says} title={says}
                className={cn("group flex min-w-0 flex-col items-center rounded-lg px-0.5 pb-1 pt-0.5 transition-colors", (i < 4 || i > 10) && "max-sm:hidden", cur ? "bg-accent-soft ring-1 ring-accent" : "hover:bg-raised")}>
                <span aria-hidden className="h-4 text-[11px] leading-4 tabular-nums text-muted max-sm:text-xs">{n > 0 ? n : ""}</span>
                <span aria-hidden className="flex h-10 w-full max-w-5 flex-col justify-end">
                  {n === 0 ? <span className="h-px bg-line" /> : <span className="flex min-h-0.5 flex-col gap-px overflow-hidden rounded-sm" style={{ height: `${(n / stripMax) * 100}%` }}>{s.T > 0 && <span className="bg-letters" style={{ flex: s.T }} />}{quiet > 0 && <span className="bg-lectures/40" style={{ flex: quiet }} />}{s.nL - quiet > 0 && <span className="bg-lectures" style={{ flex: s.nL - quiet }} />}</span>}
                </span>
                <span className={cn("mt-1 text-[11px] tabular-nums max-sm:text-xs", cur ? "font-semibold text-accent" : n ? "text-ink" : "text-faint")}>{+s.d.slice(8)}</span>
                <span aria-hidden className={cn("text-[11px] uppercase max-sm:text-xs", cur ? "text-muted" : "text-faint")}>{fmtDate(s.d, { weekday: "short" }).slice(0, 2)}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {days.error ? <ErrorState error={days.error} /> : days.isLoading ? <Loading /> : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-8">
            {total === 0 && (
              <Empty>
                {after ? `No record is dated ${fmtDate(date)}.` : `Nothing is recorded for ${fmtDate(date)}.`}
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  {prev && <Link to={to.day(prev)} className={btn}><ArrowLeft className="size-4" />{fmtDate(prev)}</Link>}
                  {next && <Link to={to.day(next)} className={btn}>{fmtDate(next)}<ArrowRight className="size-4" /></Link>}
                </div>
              </Empty>
            )}
            {total > 0 && !ready && <Loading label="Loading the day's items…" />}
            {ready && spoken.length > 0 && (
              <section aria-label="Talks">
                <h2 className="h-section mb-3">{after ? "Talk files dated this day" : "Spoken"} <span className="text-base font-normal tabular-nums text-faint">{spoken.length}</span></h2>
                <div className="space-y-4">{spoken.map((l, i) => <TalkCard key={l.id} l={l} i={i} also={second.get(l.id)} after={after} />)}</div>
                <p className="mt-3 text-sm"><Link to={`${to.lectures()}?y=${year}`} className={cardLink}>All talks of {year} <ArrowRight className="size-3.5" aria-hidden /></Link></p>
              </section>
            )}
            {ready && silent.length > 0 && (
              <section aria-label="Recordings without a transcript">
                <h2 className="h-section mb-3">Recordings without a transcript <span className="text-base font-normal tabular-nums text-faint">{silent.length}</span></h2>
                <div className="space-y-4">{silent.map((l, i) => <RecordingCard key={l.id} l={l} i={i} note={notes.get(l.id) ?? ""} also={second.get(l.id)} />)}</div>
              </section>
            )}
            {ready && qaIds.size > 0 && <DayQuestions key={date} date={date} ids={qaIds} />}
            {ready && letters.length > 0 && (
              <section aria-label="Letters">
                <h2 className="h-section mb-3">{after ? "Letters dated this day" : "Written"} <span className="text-base font-normal tabular-nums text-faint">{letters.length}</span></h2>
                <div className="space-y-4">{letters.map((l, i) => <LetterCard key={l.id} l={l} i={i} />)}</div>
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  <Link to={`${to.letters()}?year=${year}`} className={cardLink}>All letters of {year} <ArrowRight className="size-3.5" aria-hidden /></Link>
                  {place && letters.some((l) => l.place === place.slug) && <Link to={`${to.letters()}?place=${place.slug}&year=${year}`} className={cardLink}>Letters from {place.name} in {year} <ArrowRight className="size-3.5" aria-hidden /></Link>}
                </p>
              </section>
            )}
          </div>
          <aside className="space-y-4">
            {(!after || total > 0) && (
              <div className="card overflow-hidden">
                {place && place.lat != null && place.lng != null ? (
                  <MiniMap height={210} places={[{ lat: place.lat, lng: place.lng, weight: 1, label: place.name, slug: place.slug }]} activeSlug={place.slug} center={{ lat: place.lat, lng: place.lng }} className="rounded-none" unit="" ariaLabel={`Map showing ${place.name}`} />
                ) : <div className="grid h-24 place-items-center bg-raised/50 text-xs text-faint">{placeName ? "This place is not on the map yet" : "The records name no place"}</div>}
                <div className="p-4">
                  <div className="label flex items-center gap-1.5"><MapPin className="size-3.5 text-accent" aria-hidden />{after ? (total === 1 ? "Place of the record" : "Place of the records") : "Where he was"}</div>
                  <div className="h-card mt-1 text-xl">{placeName ?? "Not known"}</div>
                  {place?.country && <div className="text-sm text-muted">{place.country}</div>}
                  {/* the stay opens on the place page, told from its first day (PlacePage ?stay=) */}
                  {stay && <p className="mt-2 text-sm text-muted">Stay: {place ? <Link to={`${to.place(place.slug)}?stay=${stay.from}`} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{fmtRange(stay.from, stay.to)}</Link> : fmtRange(stay.from, stay.to)}{stayLen > 1 ? ` · ${nf(stayLen)} days` : ""}</p>}
                  {elsewhere.length > 0 && <p className="mt-2 text-sm text-muted">Also named in the records of this day: {elsewhere.map((e, k) => <span key={e.slug}>{k > 0 && ", "}<Link to={to.place(e.slug)} className="text-accent hover:underline">{e.name}</Link></span>)}</p>}
                  {place && <Link to={to.place(place.slug)} className={cn(cardLink, "mt-3 text-sm")}>Everything from {place.name} <ArrowRight className="size-3.5" aria-hidden /></Link>}
                </div>
              </div>
            )}
            {(letters.some((l) => l.toSlug) || talks.some((l) => l.sp?.length)) && <DayPeople talks={talks} letters={letters} />}
            <div className="card p-4 text-sm">
              <div className="label">Elsewhere in time</div>
              <ul className="mt-2 space-y-1.5 max-sm:space-y-0">
                <li><Link to={`${to.today()}?md=${date.slice(5)}`} className="text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{fmtDate(date, { day: "numeric", month: "long" })} in other years</Link></li>
                <li><Link to={`${to.timeline()}?from=${addDays(date, -30)}&to=${addDays(date, 30)}`} className="text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">This day on the timeline</Link></li>
                <li><Link to={`${to.globe()}?m=${date.slice(0, 7)}`} className="text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{fmtDate(date, { month: "long", year: "numeric" })} on the globe</Link></li>
              </ul>
              <p className="mt-3 text-xs text-faint max-sm:hidden [@media(pointer:coarse)]:hidden">Tip: use ← and → to move between days with records.</p>
            </div>
          </aside>
        </div>
      )}
    </Page>
  );
}
