/* A day in the life: everything spoken and written on one date, with where he was and what surrounds it. */
import { useEffect, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, FileJson, MapPin } from "lucide-react";
import { useDays, useJourney, useLecture, useLectureMap, useLetterMap, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { catLabel, fmtDate, rawPath, to, verseLabel } from "@/lib/refs";
import { Inline, VerseRef } from "@/components/RichText";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { MiniMap } from "./MiniMap";
import { DAY, LANES, LaneIcon, addDays, btn, fmtRange, isIso, isoToMs, laneOfCat, sortTalksForDay } from "./shared";

function excerpt(s: string, n: number) { const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const cut = t.slice(0, n); return cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 40)) + "…"; }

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
function TalkCard({ l, i }: { l: LectureStub; i: number }) {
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
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium" style={{ background: `color-mix(in srgb, var(${LANES[lane].cssVar}) 15%, transparent)`, color: `var(${LANES[lane].cssVar})` }}><LaneIcon lane={lane} className="size-3" />{catLabel(l.cat || "talk")}</span>
        {l.loc && <span className="text-muted">{l.loc}</span>}
        <span className="tabular-nums text-faint">{nf(l.wc)} words{l.ns > 1 ? ` · ${l.ns} parts` : ""}</span>
        {l.qa && <span className="chip">Q&amp;A</span>}
      </div>
      <h3 className="mt-2 font-display text-xl font-semibold text-ink"><Link to={to.lecture(l.id)} className="hover:text-accent">{l.t || l.id}</Link></h3>
      {snippet ? <p className="mt-2 line-clamp-4 font-serif text-[1.02rem] leading-relaxed text-muted"><Inline text={snippet} /></p>
        : raw.isLoading ? <div className="mt-3 h-14 animate-pulse rounded-lg bg-raised" aria-hidden /> : null}
      <Refs refs={l.refs} />
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <Link to={to.lecture(l.id)} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Read the full {lane === 2 ? "walk" : lane === 3 ? "conversation" : "talk"} <ArrowRight className="size-3.5" /></Link>
        <Link to={to.source(rawPath.lecture(l.id, l.col))} className="inline-flex items-center gap-1 text-xs text-faint hover:text-accent"><FileJson className="size-3.5" />View source JSON</Link>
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
      <h3 className="mt-2 font-display text-xl font-semibold text-ink">
        <Link to={to.letter(l.id)} className="hover:text-accent">To {l.to || "an unknown recipient"}</Link>
      </h3>
      {l.sn && <p className="mt-2 line-clamp-3 font-serif text-[1.02rem] leading-relaxed text-muted"><Inline text={l.sn.replace(/[…\s]+$/, "")} />…</p>}
      <Refs refs={l.refs} />
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <Link to={to.letter(l.id)} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Read the letter <ArrowRight className="size-3.5" /></Link>
        {l.toSlug && <Link to={to.person(l.toSlug)} className="text-muted hover:text-accent">More to {l.to}</Link>}
        <Link to={to.source(rawPath.letter(l.id))} className="inline-flex items-center gap-1 text-xs text-faint hover:text-accent"><FileJson className="size-3.5" />View source JSON</Link>
      </div>
    </motion.article>
  );
}

export default function DayPage() {
  const { date = "" } = useParams(); const nav = useNavigate();
  const days = useDays(); const lm = useLectureMap(); const tm = useLetterMap(); const places = usePlaces(); const journey = useJourney();
  const valid = isIso(date);
  const keys = useMemo(() => (days.data ? Object.keys(days.data).filter(isIso).sort() : []), [days.data]);
  const { prev, next } = useMemo(() => {
    let lo = 0, hi = keys.length; while (lo < hi) { const m = (lo + hi) >> 1; if (keys[m] < date) lo = m + 1; else hi = m; }
    return { prev: lo > 0 ? keys[lo - 1] : null, next: keys[lo] === date ? keys[lo + 1] ?? null : keys[lo] ?? null };
  }, [keys, date]);
  const entry = days.data?.[date];
  const talks = useMemo(() => sortTalksForDay((entry?.L ?? []).map((id) => lm.data?.get(id)).filter((x): x is LectureStub => !!x)), [entry, lm.data]);
  const letters = useMemo(() => (entry?.T ?? []).map((id) => tm.data?.get(id)).filter((x): x is LetterStub => !!x), [entry, tm.data]);
  const stay = useMemo(() => (valid ? (journey.data ?? []).find((s) => s.from <= date && s.to >= date) ?? null : null), [journey.data, date, valid]);
  const placeSlug = entry?.place ?? stay?.place ?? talks[0]?.place ?? letters[0]?.place ?? null;
  const place = useMemo(() => (places.data ?? []).find((p) => p.slug === placeSlug) ?? null, [places.data, placeSlug]);
  const placeName = place?.name ?? talks[0]?.loc ?? letters[0]?.loc ?? null;
  const strip = useMemo(() => (valid ? Array.from({ length: 15 }, (_, i) => { const d = addDays(date, i - 7); const e = days.data?.[d]; return { d, L: e?.L?.length ?? 0, T: e?.T?.length ?? 0, place: e?.place ?? null }; }) : []), [date, days.data, valid]);
  const stripMax = Math.max(1, ...strip.map((s) => s.L + s.T));

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest?.("input,textarea,select,[contenteditable]")) return;
      if (e.key === "ArrowLeft" && prev) nav(to.day(prev)); else if (e.key === "ArrowRight" && next) nav(to.day(next));
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [prev, next, nav]);

  if (!valid) return <Page wide><Empty>“{date}” is not a date. <Link to={to.today()} className="text-accent underline">See on this day</Link></Empty></Page>;
  const total = (entry?.L?.length ?? 0) + (entry?.T?.length ?? 0);
  const stayLen = stay ? Math.round((isoToMs(stay.to) - isoToMs(stay.from)) / DAY) + 1 : 0;
  const stayDay = stay ? Math.round((isoToMs(date) - isoToMs(stay.from)) / DAY) + 1 : 0;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Timeline", to: to.timeline() }, { label: date.slice(0, 4), to: `${to.timeline()}?from=${date.slice(0, 4)}-01-01&to=${date.slice(0, 4)}-12-31` }, { label: fmtDate(date, { day: "numeric", month: "long" }) }]}
        eyebrow={`A day in the life · ${fmtDate(date, { weekday: "long" })}`} title={fmtDate(date)}
        lede={days.isLoading ? undefined : total ? <>
          {placeName && <>Śrīla Prabhupāda was in {place ? <Link to={to.place(place.slug)} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{placeName}</Link> : <span className="text-ink">{placeName}</span>}{stay && stayLen > 1 ? ` (day ${stayDay} of a ${stayLen}-day stay)` : ""}. </>}
          {talks.length > 0 && `He spoke ${talks.length === 1 ? "once" : `${talks.length} times`}`}{talks.length > 0 && letters.length > 0 && " and "}{letters.length > 0 && `${talks.length ? "wrote" : "He wrote"} ${letters.length} letter${letters.length === 1 ? "" : "s"}`}.
        </> : "No dated talk or letter survives from this day."}
        actions={<>
          {prev ? <Link to={to.day(prev)} className={btn} aria-label={`Previous day with records: ${fmtDate(prev)}`} title={fmtDate(prev)}><ArrowLeft className="size-4" /><span className="hidden sm:inline">{fmtDate(prev, { day: "numeric", month: "short" })}</span></Link> : <span className={cn(btn, "opacity-40")} aria-disabled><ArrowLeft className="size-4" /></span>}
          <input type="date" aria-label="Go to date" min="1947-01-01" max="1977-12-31" value={date} onChange={(e) => { if (isIso(e.target.value)) nav(to.day(e.target.value)); }}
            className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm tabular-nums text-ink [color-scheme:light] dark:[color-scheme:dark]" />
          {next ? <Link to={to.day(next)} className={btn} aria-label={`Next day with records: ${fmtDate(next)}`} title={fmtDate(next)}><span className="hidden sm:inline">{fmtDate(next, { day: "numeric", month: "short" })}</span><ArrowRight className="size-4" /></Link> : <span className={cn(btn, "opacity-40")} aria-disabled><ArrowRight className="size-4" /></span>}
        </>} />

      {/* two-week context */}
      <nav className="card mb-8 p-3 sm:p-4" aria-label="Surrounding two weeks">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span>{strip.length ? fmtRange(strip[0].d, strip[strip.length - 1].d) : ""}</span>
          <span className="flex items-center gap-3"><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-lectures" />talks</span><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-letters" />letters</span></span>
        </div>
        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1">
          {strip.map((s) => { const n = s.L + s.T; const cur = s.d === date; return (
            <Link key={s.d} to={to.day(s.d)} aria-current={cur ? "date" : undefined} aria-label={`${fmtDate(s.d)}: ${s.L} talks, ${s.T} letters`} title={`${fmtDate(s.d)} — ${s.L} talks, ${s.T} letters`}
              className={cn("group flex flex-col items-center rounded-lg px-0.5 pb-1 pt-1.5 transition-colors", cur ? "bg-accent-soft ring-1 ring-accent" : "hover:bg-raised")}>
              <span className="flex h-12 w-full max-w-5 flex-col justify-end overflow-hidden rounded-sm">
                {n === 0 ? <span className="h-px bg-line" /> : <span className="flex flex-col" style={{ height: `${Math.max(14, (n / stripMax) * 100)}%` }}><span className="bg-letters" style={{ flex: s.T }} /><span className="bg-lectures" style={{ flex: s.L }} /></span>}
              </span>
              <span className={cn("mt-1 text-[11px] tabular-nums", cur ? "font-semibold text-accent" : n ? "text-ink" : "text-faint")}>{+s.d.slice(8)}</span>
              <span className="text-[9px] uppercase text-faint max-sm:hidden">{fmtDate(s.d, { weekday: "short" }).slice(0, 2)}</span>
            </Link>
          ); })}
        </div>
      </nav>

      {days.error ? <ErrorState error={days.error} /> : days.isLoading ? <Loading /> : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-8">
            {total === 0 && (
              <Empty>
                Nothing is recorded for {fmtDate(date)}.
                <div className="mt-4 flex justify-center gap-3">
                  {prev && <Link to={to.day(prev)} className={btn}><ArrowLeft className="size-4" />{fmtDate(prev)}</Link>}
                  {next && <Link to={to.day(next)} className={btn}>{fmtDate(next)}<ArrowRight className="size-4" /></Link>}
                </div>
              </Empty>
            )}
            {talks.length > 0 && (
              <section aria-label="Talks">
                <h2 className="mb-3 font-display text-2xl font-semibold text-ink">Spoken <span className="text-base font-normal tabular-nums text-faint">{talks.length}</span></h2>
                <div className="space-y-4">{talks.map((l, i) => <TalkCard key={l.id} l={l} i={i} />)}</div>
              </section>
            )}
            {letters.length > 0 && (
              <section aria-label="Letters">
                <h2 className="mb-3 font-display text-2xl font-semibold text-ink">Written <span className="text-base font-normal tabular-nums text-faint">{letters.length}</span></h2>
                <div className="space-y-4">{letters.map((l, i) => <LetterCard key={l.id} l={l} i={i} />)}</div>
              </section>
            )}
            {(entry?.L?.length ?? 0) + (entry?.T?.length ?? 0) > talks.length + letters.length && (lm.isLoading || tm.isLoading) && <Loading label="Loading the day's items…" />}
          </div>
          <aside className="space-y-4">
            <div className="card overflow-hidden">
              {place && place.lat != null && place.lng != null ? (
                <MiniMap height={210} places={[{ lat: place.lat, lng: place.lng, weight: 1, label: place.name, slug: place.slug }]} activeSlug={place.slug} center={{ lat: place.lat, lng: place.lng }} className="rounded-none" unit="" ariaLabel={`Map showing ${place.name}`} />
              ) : <div className="grid h-24 place-items-center bg-raised/50 text-xs text-faint">{placeName ? "This place is not on the map yet" : "Location unknown"}</div>}
              <div className="p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent"><MapPin className="size-3.5" aria-hidden />Where he was</div>
                <div className="mt-1 font-display text-xl font-semibold text-ink">{placeName ?? "Unknown"}</div>
                {place?.country && <div className="text-sm text-muted">{place.country}</div>}
                {stay && <p className="mt-2 text-sm text-muted">Stay: {fmtRange(stay.from, stay.to)}{stayLen > 1 ? ` · ${stayLen} days` : ""}</p>}
                {place && <Link to={to.place(place.slug)} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">Everything from {place.name} <ArrowRight className="size-3.5" /></Link>}
              </div>
            </div>
            <div className="card p-4 text-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-faint">Elsewhere in time</div>
              <ul className="mt-2 space-y-1.5">
                <li><Link to={`${to.today()}?md=${date.slice(5)}`} className="text-accent hover:underline">{fmtDate(date, { day: "numeric", month: "long" })} in other years</Link></li>
                <li><Link to={`${to.timeline()}?from=${addDays(date, -30)}&to=${addDays(date, 30)}`} className="text-accent hover:underline">This day on the timeline</Link></li>
                <li><Link to={`${to.globe()}?m=${date.slice(0, 7)}`} className="text-accent hover:underline">{fmtDate(date, { month: "long", year: "numeric" })} on the globe</Link></li>
              </ul>
              <p className="mt-3 text-[11px] text-faint">Tip: use ← and → to move between days with records.</p>
            </div>
          </aside>
        </div>
      )}
    </Page>
  );
}
