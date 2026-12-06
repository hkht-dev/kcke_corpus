/** The five chrome-less widgets served under /embed/… for iframes on other websites. */
import { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useChapterTitle, useDays, useLecture, useLectureMap, useLectures, useLetter, usePlaces, useStats, useVerse, useVerseChapter } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionKey, divisionLabel, fmtDate, to, verseBook } from "@/lib/refs";
import { nameKey, parseTalk, showsName, voicesOf, type Turn } from "@/features/lectures/lib";
import { CardFoot, CardHead, CardMessage, CardSkeleton, EmbedShell, Md, Ornament, TONE, useEmbedOpts, type FrameOpts } from "./frame";
import { MONTHS, canonVerseId, coveringId, dayNumber, excerpt, guessCol, isFullDate, monthDay, monthDayLabel, pickDaily, refLabel, type VerseLayer } from "./lib";

const AUTHOR = "His Divine Grace A. C. Bhaktivedanta Swami Prabhupāda";
/** Bengali script (the Caitanya-caritāmṛta) takes the bundled Bengali face and lang="bn", as in the reader
 *  (isBengali in features/reader/lib, repeated here so the frame does not load the reader's helpers). */
const isBengali = (s: string) => /[ঀ-৿]/.test(s);
const dateLabel = (d: string | null | undefined) => (isFullDate(d) ? fmtDate(d) : d ? d.replace(/-00/g, "") : "Undated");
/** What the tab adds after a talk's or a letter's title (440 talks are called "Room Conversation"), as the reading pages
 *  do: the day, or the month or year where only that is known (00 in the date = not known); nothing when undated. */
function tabDate(d: string | null | undefined): string | null {
  // "1968-03-25", or a partial "1968-03" / "1968" / "1968-03-00" / "1968-00-00"
  const m = /^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec((d ?? "").trim());
  if (!m || m[1] === "0000") return null;
  if (!m[2] || m[2] === "00") return m[1];
  if (!m[3] || m[3] === "00") return /^(0[1-9]|1[0-2])$/.test(m[2]) ? fmtDate(`${m[1]}-${m[2]}-01`, { year: "numeric", month: "long" }) : m[1];
  return isFullDate(d) ? fmtDate(d) : m[1];
}
const dot = <span className="px-1.5 text-faint" aria-hidden>·</span>;

/* ───────────────────────────── verse ───────────────────────────── */

/** Loads a verse file; accepts any spelling of the id and follows range files (BG 1.17 → BG_1_16). */
function useEmbedVerse(rawId: string | undefined) {
  const canon = rawId ? (canonVerseId(rawId) ?? rawId) : undefined;
  const direct = useVerse(canon);
  const chapter = useVerseChapter(canon && direct.isError ? divisionKey(canon) : undefined);
  const alt = canon && direct.isError && chapter.data ? coveringId(chapter.data.verses, canon) : null;
  const viaRange = useVerse(alt && alt !== canon ? alt : undefined);
  if (!canon) return { id: "", data: undefined, loading: false };
  if (!direct.isError) return { id: canon, data: direct.data, loading: direct.isLoading };
  if (alt && alt !== canon) return { id: alt, data: viaRange.data, loading: viaRange.isLoading };
  return { id: canon, data: undefined, loading: chapter.isLoading };
}

function VerseCard({ rawId, pending, opts, kicker, msgId }: { rawId: string | undefined; pending?: boolean; opts: FrameOpts; kicker?: string; msgId?: string }) {
  const v = useEmbedVerse(rawId);
  const c = opts.compact;
  const show = (k: VerseLayer) => opts.layers.includes(k);
  const d = v.data;
  const book = v.id ? verseBook(v.id) : "";
  const bookTitle = BOOK_TITLES[book] ?? "";
  // A file that holds a group of verses (BG 1.16–18) says so in its verse_range.
  const range = d?.verse_range as { start_verse_num?: unknown; end_verse_num?: unknown } | undefined;
  const upTo = typeof range?.start_verse_num === "number" && typeof range.end_verse_num === "number" && range.end_verse_num > range.start_verse_num ? `–${range.end_verse_num}` : "";
  const ref = v.id ? refLabel(v.id) + upTo : "";
  const division = v.id && book !== "ISO" && book !== "NOI" ? divisionLabel(divisionKey(v.id)) : "";
  const chapterTitle = useChapterTitle(v.id || undefined, d?.chapter_title);   // the index's, where the file carries another chapter's title
  const deva = show("deva") ? d?.verse_text_devanagari?.trim() : "";
  const iast = show("iast") ? (d?.verse_text_iast || d?.verse_text || "").trim() : "";
  const purport = show("purport") && d?.purport_paragraphs?.length ? excerpt(d.purport_paragraphs[0].text, c ? 420 : 900) : null;
  const morePurport = !!purport && (purport.cut || (d?.purport_paragraphs?.length ?? 0) > 1);
  return (
    <EmbedShell id={msgId ?? v.id} opts={opts} tone={opts.accent ? "var(--accent)" : "var(--c-verses)"} label={ref ? `${ref} — ${bookTitle}` : "Verse"} shown={!pending && !v.loading && !!d}>
      {pending || v.loading ? <CardSkeleton compact={c} lines={5} /> : !d ? (
        <>
          <CardMessage compact={c} title="This verse could not be found">{rawId ? <>No verse file matches “{rawId}”.</> : "No verse was selected."}</CardMessage>
          <CardFoot href={to.library()} cta="Browse the scriptures" compact={c} />
        </>
      ) : (
        <>
          <CardHead compact={c} eyebrow={kicker ?? bookTitle} title={ref}
            meta={<>{[kicker ? bookTitle : "", division, chapterTitle].filter(Boolean).map((s, i) => <span key={i}>{i > 0 && dot}{s}</span>)}</>} />
          <div className={cn(c ? "px-4 pb-4 pt-3" : "px-5 pb-6 pt-5 sm:px-7")}>
            {(deva || iast) && (
              <div className="text-center">
                {deva && <p lang={isBengali(deva) ? "bn" : "sa"} className={cn(isBengali(deva) ? "beng" : "deva", "whitespace-pre-line text-ink", c ? "text-[1rem]" : "text-[1.2rem]")}>{deva}</p>}
                {iast && <p lang="sa-Latn" className={cn("whitespace-pre-line font-serif italic text-muted", deva && (c ? "mt-2" : "mt-3"), c ? "text-[0.9rem] leading-relaxed" : "text-[1.02rem] leading-[1.7]")}>{iast}</p>}
              </div>
            )}
            {(deva || iast) && (show("tr") || purport) && <Ornament className={c ? "my-3" : "my-5"} />}
            {show("tr") && d.translation && (
              <blockquote className={cn("font-serif text-ink [text-wrap:pretty]", c ? "text-[1rem] leading-relaxed" : "text-[1.2rem] leading-[1.62]")}><Md text={d.translation} /></blockquote>
            )}
            {purport && (
              <section className={cn(show("tr") && (c ? "mt-3" : "mt-5"))}>
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">Purport</h2>
                <p className={cn("mt-1.5 font-serif text-muted [text-wrap:pretty]", c ? "text-[0.9rem] leading-relaxed" : "text-[1rem] leading-[1.7]")}><Md text={purport.text} /></p>
                {morePurport && (
                  <a href={to.verse(v.id)} target="_blank" rel="noopener" className={cn("mt-2 inline-flex items-center gap-1 text-[13px] font-medium hover:underline", TONE)}>
                    Continue reading the purport<ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                )}
              </section>
            )}
            {!c && (show("tr") || purport) && <p className="mt-4 text-xs text-faint">Translation{purport ? " and purport" : ""} by {AUTHOR}</p>}
          </div>
          <CardFoot href={to.verse(v.id)} brandSuffix={ref} compact={c} />
        </>
      )}
    </EmbedShell>
  );
}

export function EmbedVerse() {
  const { id } = useParams();
  return <VerseCard rawId={id} opts={useEmbedOpts()} />;
}

/** Verse of the day: one of the 200 most-cited verses, chosen by the viewer's calendar day (same verse for everyone that day). */
export function EmbedDailyVerse() {
  const opts = useEmbedOpts();
  const stats = useStats();
  const now = new Date();
  const pick = stats.data ? pickDaily(stats.data.topCited ?? [], dayNumber(now)) : undefined;
  return <VerseCard rawId={pick?.[0]} pending={stats.isLoading} opts={opts} msgId="daily-verse" kicker={`Verse of the day · ${now.getDate()} ${MONTHS[now.getMonth()]}`} />;
}

/* ───────────────────────────── letter ───────────────────────────── */

export function EmbedLetter() {
  const { id = "" } = useParams();
  const opts = useEmbedOpts();
  const q = useLetter(id || undefined);
  const c = opts.compact;
  const d = q.data;
  const m = d?.metadata;
  const body = useMemo(() => {
    if (!d) return null;
    let text = (d.body_text ?? "").replace(/\r/g, "").trim();
    const sal = m?.salutation?.trim() ?? "";
    if (sal && text.startsWith(sal)) text = text.slice(sal.length).trim();
    const ex = excerpt(text, c ? 320 : 600);
    return { sal, paras: ex.text.split(/\n+/).map((p) => p.trim()).filter(Boolean), cut: ex.cut };
  }, [d, m, c]);
  const to_ = m?.recipient_name?.trim();
  return (
    <EmbedShell id={id} opts={opts} tone={opts.accent ? "var(--accent)" : "var(--c-letters)"} label={to_ ? `Letter to ${to_}` : "Letter"} tabDate={tabDate(m?.date_written)} shown={!q.isLoading && !!d && !!body}>
      {q.isLoading ? <CardSkeleton compact={c} lines={6} /> : !d || !body ? (
        <>
          <CardMessage compact={c} title="This letter could not be found">No letter file matches “{id}”.</CardMessage>
          <CardFoot href={to.letters()} cta="Browse the letters" compact={c} />
        </>
      ) : (
        <>
          <CardHead compact={c} eyebrow="Letter from Śrīla Prabhupāda" title={to_ ? `To ${to_}` : "Letter"}
            meta={<>{dateLabel(m?.date_written)}{m?.place_written && <>{dot}{m.place_written}</>}</>} />
          <div className={cn("font-serif text-ink", c ? "px-4 pb-4 pt-3 text-[0.95rem] leading-relaxed" : "px-5 pb-6 pt-5 text-[1.08rem] leading-[1.7] sm:px-7")}>
            {body.sal && <p className="italic text-muted">{body.sal}</p>}
            {body.paras.map((p, i) => <p key={i} className={cn("[text-wrap:pretty]", (i > 0 || body.sal) && (c ? "mt-2" : "mt-3"))}><Md text={p} /></p>)}
          </div>
          <CardFoot href={to.letter(id)} cta="Read the full letter" compact={c} />
        </>
      )}
    </EmbedShell>
  );
}

/* ───────────────────────────── talk ───────────────────────────── */

interface ShownTurn { speaker: string; text: string; own: boolean; name: boolean }
/**
 * The first turns of a segment, within a character budget — read from the transcript's own speaker marks (parseTalk,
 * as the talk page reads them), never from the conversion's inferred `speaker_turns`. Words the transcript marks for
 * no one carry no name; in a talk with more than one voice they say so, as the talk page does.
 */
function openingTurns(turns: Turn[], budget: number, dialogue: boolean): ShownTurn[] {
  const out: ShownTurn[] = [];
  let used = 0;
  let prev: string | null = null;
  for (const t of turns) {
    const left = budget - used;
    if (out.length >= 5 || (out.length > 0 && left < 90)) break;
    // the transcript's heading over a Hindi rendering is nobody's words
    const text = t.blocks.filter((b) => b.t !== "head").map((b) => (b.t === "verse" ? b.lines.join(" / ") : b.text)).join(" ").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const ex = excerpt(text, Math.max(left, 90));
    out.push({ speaker: t.isP ? "Śrīla Prabhupāda" : t.speaker, text: ex.text, own: t.isP, name: showsName(t, prev, dialogue) });
    prev = nameKey(t.speaker);
    used += ex.text.length;
    if (ex.cut) break;
  }
  return out;
}

export function EmbedTalk() {
  const { id = "" } = useParams();
  const [sp] = useSearchParams();
  const opts = useEmbedOpts();
  const c = opts.compact;
  const n = parseInt(sp.get("seg") ?? "", 10);
  const seg = Number.isFinite(n) && n > 0 ? n : null;
  // The index gives the clean title, date, place and category; the folder can usually be read off the id,
  // so the transcript file is fetched in parallel instead of waiting for the index.
  const list = useLectures();
  const map = useLectureMap();
  const stub = map.data?.get(id);
  const indexPending = !map.data && !list.isError && !map.isError;
  const q = useLecture(id || undefined, stub?.col ?? guessCol(id));
  const lec = q.data;
  const loading = q.isLoading || indexPending;

  const segs = lec?.segments ?? [];
  const wanted = seg ? segs.find((s) => s.segment_index === seg) : undefined;
  const s = wanted ?? segs[0];
  const parsed = useMemo(() => (lec ? parseTalk(lec.segments ?? []) : []), [lec]);
  const dialogue = useMemo(() => voicesOf(parsed).length > 1, [parsed]);
  const turns = useMemo((): ShownTurn[] => {
    if (!s) return [];
    const budget = c ? 340 : 640;
    return openingTurns(parsed[segs.indexOf(s)] ?? [], budget, dialogue);
  }, [s, c, parsed, segs, dialogue]);
  const cat = stub?.cat && stub.cat !== "unknown" ? stub.cat : lec?.lecture_category_type;
  const title = stub?.t || lec?.lecture_title || "Talk";
  const date = stub?.d ?? lec?.date_iso;
  const when = tabDate(stub ? (stub.d ?? stub.dp) : lec?.date_iso);
  const place = stub?.loc ?? lec?.location;
  const col = stub?.col ?? guessCol(id);
  return (
    <EmbedShell id={id} opts={opts} tone={opts.accent ? "var(--accent)" : "var(--c-lectures)"} label={title} tabDate={when} shown={!loading && !!lec}>
      {loading ? <CardSkeleton compact={c} lines={6} /> : !lec ? (
        <>
          <CardMessage compact={c} title="This talk could not be found">No lecture or conversation matches “{id}”.</CardMessage>
          <CardFoot href={to.lectures()} cta="Browse the talks" compact={c} />
        </>
      ) : (
        <>
          <CardHead compact={c} eyebrow={cat && cat !== "unknown" ? catLabel(cat) : col === "CONV" ? "Conversation" : "Lecture"} title={title}
            meta={<>{dateLabel(date)}{place && <>{dot}{place}</>}</>} />
          <div className={cn(c ? "px-4 pb-4 pt-3" : "px-5 pb-6 pt-5 sm:px-7")}>
            {wanted && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-raised/50 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted">
                <span className="size-1.5 rounded-full bg-[color:var(--tone)]" aria-hidden />Segment {wanted.segment_index} of {wanted.total_segments || segs.length}
              </div>
            )}
            {turns.length === 0 && <p className="text-sm text-muted">The transcript of this talk is on the site.</p>}
            <div className={cn(c ? "space-y-2" : "space-y-3")}>
              {turns.map((t, i) => (
                <div key={i}>
                  {t.name && (t.speaker
                    ? <div className={cn("text-[11px] font-semibold uppercase tracking-[0.14em]", t.own ? TONE : "text-faint")}>{t.speaker}</div>
                    : <div className="text-[11px] italic text-muted">Speaker not marked in the transcript</div>)}
                  <p className={cn("font-serif [text-wrap:pretty]", t.own || !t.speaker ? "text-ink" : "text-muted", c ? "text-[0.95rem] leading-relaxed" : "text-[1.08rem] leading-[1.7]")}><Md text={t.text} /></p>
                </div>
              ))}
            </div>
          </div>
          <CardFoot href={to.lecture(id, wanted ? wanted.segment_index : null)} cta={wanted ? "Continue in the transcript" : "Read the full talk"} compact={c} />
        </>
      )}
    </EmbedShell>
  );
}

/* ───────────────────────────── on this day ───────────────────────────── */

const plural = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const slugName = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export function EmbedToday() {
  const [sp] = useSearchParams();
  const opts = useEmbedOpts();
  const c = opts.compact;
  const md = monthDay(sp.get("date"));
  const days = useDays();
  const places = usePlaces();
  const rows = useMemo(() => {
    if (!days.data) return [];
    return Object.entries(days.data)
      .filter(([d]) => d.slice(5) === md)
      .map(([d, v]) => ({ date: d, year: parseInt(d.slice(0, 4), 10), talks: v.L?.length ?? 0, letters: v.T?.length ?? 0, place: v.place ?? null }))
      .filter((r) => r.talks + r.letters > 0)
      .sort((a, b) => a.year - b.year);
  }, [days.data, md]);
  const placeName = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p.name])), [places.data]);
  // Up to five links: the fullest years, shown in chronological order.
  const top = useMemo(() => (rows.length <= 5 ? rows : [...rows].sort((a, b) => b.talks + b.letters - (a.talks + a.letters) || a.year - b.year).slice(0, 5).sort((a, b) => a.year - b.year)), [rows]);
  const talks = rows.reduce((n, r) => n + r.talks, 0), letters = rows.reduce((n, r) => n + r.letters, 0);
  const max = Math.max(1, ...top.map((r) => r.talks + r.letters));
  const title = monthDayLabel(md);
  return (
    <EmbedShell id="today" opts={opts} tone="var(--accent)" label={`On this day, ${title}`} shown={!days.isLoading && !days.isError}>
      {days.isLoading ? <CardSkeleton compact={c} lines={5} /> : days.isError ? (
        <CardMessage compact={c} title="The calendar could not be loaded">Please try again in a moment.</CardMessage>
      ) : (
        <>
          <CardHead compact={c} eyebrow="On this day" title={title}
            meta={rows.length ? (
              <span className="flex flex-wrap items-center gap-x-4 gap-y-0.5">
                <span className="whitespace-nowrap"><i className="mr-1.5 inline-block size-2 rounded-full bg-lectures align-baseline" aria-hidden />{plural(talks, "talk")}</span>
                <span className="whitespace-nowrap"><i className="mr-1.5 inline-block size-2 rounded-full bg-letters align-baseline" aria-hidden />{plural(letters, "letter")}</span>
                <span className="whitespace-nowrap">{plural(rows.length, "year")}, {rows[0].year}{rows.length > 1 && `–${rows[rows.length - 1].year}`}</span>
              </span>
            ) : "In the life and teachings of Śrīla Prabhupāda"} />
          <div className={cn(c ? "px-2 pb-2 pt-2" : "px-3 pb-4 pt-3 sm:px-5")}>
            {rows.length === 0 && <p className="px-2 py-3 text-sm text-muted">No dated talks or letters fall on this day. The timeline has every other day from 1947 to 1977.</p>}
            <ul>
              {top.map((r) => (
                <li key={r.date}>
                  <a href={to.day(r.date)} target="_blank" rel="noopener" aria-label={`${fmtDate(r.date)}: ${plural(r.talks, "talk")}, ${plural(r.letters, "letter")}`}
                    className={cn("group flex items-center gap-3 rounded-xl px-2 transition-colors hover:bg-raised/70", c ? "py-1.5" : "py-2")}>
                    <span className={cn("w-12 shrink-0 font-display font-semibold tabular-nums", TONE, c ? "text-base" : "text-lg")}>{r.year}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-medium text-ink">{r.place ? (placeName.get(r.place) ?? slugName(r.place)) : "Place unknown"}</span>
                        <span className="shrink-0 text-xs tabular-nums text-muted">{[r.talks ? plural(r.talks, "talk") : "", r.letters ? plural(r.letters, "letter") : ""].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="mt-1.5 flex h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                        <span className="h-full bg-lectures" style={{ width: `${(r.talks / max) * 100}%` }} />
                        <span className="h-full bg-letters" style={{ width: `${(r.letters / max) * 100}%` }} />
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
            {rows.length > top.length && <p className="px-2 pt-1.5 text-xs text-faint">and {plural(rows.length - top.length, "more year")} on the site</p>}
          </div>
          <CardFoot href={to.today()} cta="Explore this day" compact={c} />
        </>
      )}
    </EmbedShell>
  );
}
