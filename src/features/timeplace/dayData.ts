/* Where the time pages read their records from (review finding A9c-08).

   The day page, /today, the home block "On this day" and the period page show the records of a few days, of one
   month-day or of a few years. They need not download the complete lists (lectures.json + letters.json + days.json,
   about 580 KB gzip) for that: the index generator writes small files (shapes agreed in
   docs/audit/fix/requests/index-a--timeplace-days--A9c-08.md):
     index/days/<yyyy>.json        the records of one year by key — "yyyy-mm-dd", and "yyyy-mm" / "yyyy" for a record
                                   dated to a month or a year only —, each record the row of lectures.json / letters.json;
     index/onthisday/<mm-dd>.json  the records of one month-day, by year;
     index/counts.json             per full date [talks — each recording once —, letters].
   The run that writes them marks them in index/manifest.json ("timeFiles": 1). Until then the pages read the complete
   lists, exactly as before, and ask for no file that is not there (a 404 would be an error in the console). Once marked,
   they read the small files; should one of them still fail, they fall back to the lists. So the pages say the same
   before and after the files arrive, and are only lighter after. The files' types: DayRecords … TimeCounts in
   src/lib/types.ts. */
import { useMemo } from "react";
import { useQueries, useQuery, type QueryClient, type UseQueryResult } from "@tanstack/react-query";
import { getJSON, indexUrl, useManifest } from "@/lib/data";
import type { DayRecords, Days, LectureStub, LetterStub, OnThisDayFile, TimeCounts, TimelineRow, YearDays } from "@/lib/types";
import { isIso, laneOfCat, partialDate, splitRecordings } from "./shared";

/** The records under one key (a date; a month or a year for records dated only so far). */
export interface Recs { L: LectureStub[]; T: LetterStub[]; place: string | null }
/** The years the collection's records fall in; a year file exists for each of them (`{}` for a year without records). */
export const FIRST_YEAR = 1947, LAST_YEAR = 1977;
/** Where the records came from: the small files, or the complete lists (before the files are generated). */
export type Source = "files" | "lists";

const KEEP = { staleTime: Infinity, gcTime: 30 * 60_000 } as const;
/** Has the index run written the small files? Read from manifest.json ("timeFiles": 1); undefined while it loads, false
    when it cannot be read. */
function useHasFiles(): boolean | undefined {
  const m = useManifest();
  if (m.error) return false;
  return m.data ? m.data.timeFiles === 1 : undefined;
}
/** A small file is asked for once, and only when the manifest names the small files: any failure then means "read the lists". */
const smallFile = <R,>(p: string, on: boolean) => ({ queryKey: ["index", p], queryFn: () => getJSON<R>(indexUrl(p)), enabled: on, retry: false, ...KEEP });
/** The complete lists, as src/lib/data.ts reads them (the same cache entries) — but only once they are needed. */
const once404 = (n: number, e: Error) => n < 1 && !/^404\b/.test(e instanceof Error ? e.message : "");
const listFile = <R,>(p: string, on: boolean) => ({ queryKey: ["index", p], queryFn: () => getJSON<R>(indexUrl(p)), enabled: on, retry: once404, ...KEEP });

interface Lists { days?: Days; lm?: Map<string, LectureStub>; tm?: Map<string, LetterStub>; talks?: LectureStub[]; letters?: LetterStub[]; ready: boolean; error: Error | null }
function useLists(on: boolean): Lists {
  const days = useQuery(listFile<Days>("days.json", on));
  const lec = useQuery(listFile<LectureStub[]>("lectures.json", on));
  const let_ = useQuery(listFile<LetterStub[]>("letters.json", on));
  // the same entries as useLectureMap / useLetterMap in src/lib/data.ts
  const lm = useQuery({ queryKey: ["lectureMap"], enabled: on && !!lec.data, staleTime: Infinity, queryFn: () => new Map(lec.data!.map((l) => [l.id, l])) });
  const tm = useQuery({ queryKey: ["letterMap"], enabled: on && !!let_.data, staleTime: Infinity, queryFn: () => new Map(let_.data!.map((l) => [l.id, l])) });
  const error = (days.error ?? lec.error ?? let_.error ?? null) as Error | null;
  return { days: days.data, lm: lm.data, tm: tm.data, talks: lec.data, letters: let_.data, ready: !!(days.data && lm.data && tm.data), error };
}
const fromFile = (r: DayRecords | undefined): Recs => ({ L: r?.L ?? [], T: r?.T ?? [], place: r?.place ?? null });
const fromLists = (e: Days[string] | undefined, lm: Map<string, LectureStub>, tm: Map<string, LetterStub>): Recs => ({
  L: (e?.L ?? []).map((id) => lm.get(id)).filter((x): x is LectureStub => !!x),
  T: (e?.T ?? []).map((id) => tm.get(id)).filter((x): x is LetterStub => !!x),
  place: e?.place ?? null,
});

/* ------------------------------------------------------------------ counts per day */
export interface DayCounts {
  /** per full date: [talks — a second file of a recording is not counted again —, letters]; null while loading */
  counts: Map<string, readonly [number, number]> | null;
  /** every full date with records, in order */
  keys: string[] | null;
  error: Error | null; from: Source | null;
}
/** How many records each day holds — the previous and next day with records, the calendar of the year. */
export function useDayCounts(): DayCounts {
  const has = useHasFiles();
  const small = useQuery(smallFile<Partial<TimeCounts>>("counts.json", has === true));
  const failed = has === false || small.isError || (!!small.data && !small.data.byDay);
  const lists = useLists(failed);
  const counts = useMemo(() => {
    if (!failed) {
      if (!small.data?.byDay) return null;
      return new Map(Object.entries(small.data.byDay).filter(([d]) => isIso(d)).map(([d, a]) => [d, [a[0] ?? 0, a[1] ?? 0] as const]));
    }
    if (!lists.days || !lists.lm) return null;
    const m = new Map<string, readonly [number, number]>();
    for (const [d, e] of Object.entries(lists.days)) {
      if (!isIso(d)) continue;
      const L = e.L ?? []; const ids = new Set(L);
      m.set(d, [L.reduce((a, id) => a + (ids.has(lists.lm!.get(id)?.dupOf ?? "") ? 0 : 1), 0), e.T?.length ?? 0]);      // a second file of a recording listed the same day is not counted again
    }
    return m;
  }, [failed, small.data, lists.days, lists.lm]);
  const keys = useMemo(() => (counts ? [...counts.keys()].sort() : null), [counts]);
  return { counts, keys, error: failed ? lists.error : null, from: counts ? (failed ? "lists" : "files") : null };
}

/* ------------------------------------------------------------------ the records of some years */
export interface YearRecs {
  /** key ("yyyy-mm-dd", "yyyy-mm", "yyyy") → the records under it; null while loading */
  map: Map<string, Recs> | null;
  error: Error | null; from: Source | null;
}
const yearsCombine = (rs: UseQueryResult<YearDays>[]) => ({ failed: rs.some((r) => r.isError), files: rs.every((r) => r.data) ? rs.map((r) => r.data!) : null });
/** The records of the given years (years outside FIRST_YEAR–LAST_YEAR hold none), by key. */
export function useYearRecords(years: number[]): YearRecs {
  const key = [...new Set(years.filter((y) => Number.isInteger(y) && y >= FIRST_YEAR && y <= LAST_YEAR))].sort().join(",");
  const ys = useMemo(() => (key ? key.split(",") : []), [key]);
  const has = useHasFiles();
  const q = useQueries({ queries: ys.map((y) => smallFile<YearDays>(`days/${y}.json`, has === true)), combine: yearsCombine });
  const failed = has === false || q.failed;
  const files = has === true ? q.files : null;
  const lists = useLists(failed && ys.length > 0);      // a period outside the collection's years holds nothing to fetch
  const map = useMemo(() => {
    if (!ys.length) return new Map<string, Recs>();
    if (!failed) {
      if (!files) return null;
      const m = new Map<string, Recs>();
      for (const f of files) for (const [k, r] of Object.entries(f)) m.set(k, fromFile(r));
      return m;
    }
    if (!lists.ready || !lists.talks || !lists.letters) return null;
    const want = new Set(ys); const m = new Map<string, Recs>();
    for (const [k, e] of Object.entries(lists.days!)) if (want.has(k.slice(0, 4))) m.set(k, fromLists(e, lists.lm!, lists.tm!));
    // records dated to a month or a year only: under that month or year, as the year files hold them
    const loose = (l: LectureStub | LetterStub, kind: "L" | "T") => {
      const p = partialDate(l); if (!p || !want.has(p.slice(0, 4))) return;
      let r = m.get(p); if (!r) m.set(p, (r = { L: [], T: [], place: null }));
      (r[kind] as (LectureStub | LetterStub)[]).push(l);
    };
    for (const l of lists.talks) loose(l, "L");
    for (const l of lists.letters) loose(l, "T");
    return m;
  }, [failed, files, lists.ready, lists.days, lists.lm, lists.tm, lists.talks, lists.letters, ys]);
  return { map, error: failed && ys.length ? lists.error : null, from: map ? (failed ? "lists" : "files") : null };
}

/* ------------------------------------------------------------------ one month-day in every year */
export interface MonthDayRecs {
  /** [date, records] of every year with records on that month-day, oldest first; null while loading */
  days: [string, Recs][] | null;
  error: Error | null; from: Source | null;
}
/** The records of one month-day ("03-12") across the years. */
export function useMonthDayRecords(md: string): MonthDayRecs {
  const ok = /^\d{2}-\d{2}$/.test(md);
  const has = useHasFiles();
  const small = useQuery(smallFile<OnThisDayFile>(`onthisday/${md}.json`, ok && has === true));
  const failed = has === false || small.isError;
  const lists = useLists(ok && failed);
  const days = useMemo<[string, Recs][] | null>(() => {
    if (!ok) return [];
    if (!failed) return small.data ? Object.entries(small.data).map(([y, r]) => [`${y}-${md}`, fromFile(r)] as [string, Recs]).filter(([d]) => isIso(d)).sort((a, b) => a[0].localeCompare(b[0])) : null;
    if (!lists.ready) return null;
    return Object.keys(lists.days!).filter((d) => isIso(d) && d.slice(5) === md).sort().map((d) => [d, fromLists(lists.days![d], lists.lm!, lists.tm!)]);
  }, [ok, failed, small.data, md, lists.ready, lists.days, lists.lm, lists.tm]);
  return { days, error: failed ? lists.error : null, from: days ? (failed ? "lists" : "files") : null };
}

/* ------------------------------------------------------------------ the timeline */
/* The timeline draws every dated record of thirty-one years, but shows a record's full row (its kind, words, snippet)
   only in a list row, a tooltip or a download. From the small files it therefore reads index/timeline.json — one short
   row per letter and recording: [id, date, lane, title or recipient, place name, the note of a file without a
   transcript] — and turns each row into a stand-in record ("thin"), and fetches the year file (days/<yyyy>.json) of a
   record only when its full row is shown. A stand-in never reaches a list row: the page waits for the full row, and
   until then names no kind (as it does for a short talk file not yet read), never a guessed one. */
interface Thin { year: string; lane: number; note?: string }
const THIN = new WeakMap<LectureStub | LetterStub, Thin>();
/** The stand-in's facts when the record was read from timeline.json; undefined for a full row. */
export const thinOf = (l: LectureStub | LetterStub): Thin | undefined => THIN.get(l);
/** Lanes 1 and 2 each hold one category; lanes 3 and 4 hold several, so their stand-ins carry none (it is never shown). */
const LANE_CAT = ["", "regular_class", "morning_walk", "", ""];
/** The category of a stand-in when its lane says it exactly ("regular_class", "morning_walk"), else "". */
export const thinCat = (t: Thin) => LANE_CAT[t.lane] ?? "";
/** The lane of any record (0 letters … 4 other talks): a stand-in's from its row, a full row's from its category. */
export const laneOfRecord = (l: LectureStub | LetterStub) => THIN.get(l)?.lane ?? ("col" in l ? laneOfCat(l.cat) : 0);

const thinCache = new WeakMap<TimelineRow[], { talks: LectureStub[]; letters: LetterStub[] }>();
function thinRecords(rows: TimelineRow[]) {
  let got = thinCache.get(rows); if (got) return got;
  const talks: LectureStub[] = [], letters: LetterStub[] = [];
  for (const r of rows) {
    if (!Array.isArray(r)) continue;
    const [id, date, lane, title, place, note] = r;
    if (typeof id !== "string" || typeof date !== "string" || !/^\d{4}(-\d{2}){0,2}$/.test(date) || ![0, 1, 2, 3, 4].includes(lane)) continue;
    const full = isIso(date); const when = full ? { d: date } : { d: null, dp: date };
    const t: Thin = { year: date.slice(0, 4), lane, ...(typeof note === "string" ? { note } : {}) };
    if (lane === 0) {
      const l: LetterStub = { id, ...when, loc: place ?? null, place: null, to: title ?? "", toSlug: "", wc: 0, sn: "", refs: [] };
      THIN.set(l, t); letters.push(l);
    } else {
      const l: LectureStub = { id, col: "CONV", t: title ?? "", ...when, loc: place ?? null, place: null, cat: thinCat(t), wc: 0, ns: 0, refs: [], qa: false, sp: [], ...(t.note != null ? { nt: t.note } : {}) };
      THIN.set(l, t); talks.push(l);
    }
  }
  thinCache.set(rows, (got = { talks, letters }));
  return got;
}

/** A full row found in a year file, with the number of other files of the same recording ("filed in N files"). */
export interface FullRecord { l: LectureStub | LetterStub; also: number }
const yearIndex = new WeakMap<YearDays, Map<string, FullRecord>>();
function indexYear(f: YearDays) {
  let m = yearIndex.get(f); if (m) return m;
  m = new Map();
  for (const r of Object.values(f)) {
    for (const l of r.L ?? []) if (!l.dupOf) m.set(l.id, { l, also: 0 });
    for (const l of r.T ?? []) m.set(l.id, { l, also: 0 });
  }
  for (const r of Object.values(f)) for (const l of r.L ?? []) { const first = l.dupOf ? m.get(l.dupOf) : undefined; if (first) first.also++; }
  yearIndex.set(f, m);
  return m;
}
const yearFile = (y: string, on: boolean) => smallFile<YearDays>(`days/${y}.json`, on);
/** The full rows of the given stand-ins (fetched by year, each year file once); full rows passed in are returned as they are. */
export async function loadFullRecords(qc: QueryClient, ls: (LectureStub | LetterStub)[]): Promise<Map<string, FullRecord>> {
  const out = new Map<string, FullRecord>(); const years = new Map<string, (LectureStub | LetterStub)[]>();
  for (const l of ls) { const t = THIN.get(l); if (!t) out.set(l.id, { l, also: 0 }); else { const a = years.get(t.year); if (a) a.push(l); else years.set(t.year, [l]); } }
  await Promise.all([...years].map(async ([y, want]) => {
    try {
      const m = indexYear(await qc.fetchQuery(yearFile(y, true)));
      for (const l of want) { const f = m.get(l.id); if (f) out.set(l.id, f); }
    } catch { /* the year file failed: these records keep their stand-in, and their kind stays unnamed */ }
  }));
  return out;
}
/** The full row of one record: at once for a full row, after its year file has arrived for a stand-in (undefined until then, or when it fails). */
export function useFullRecord(l: LectureStub | LetterStub, on = true): FullRecord | undefined {
  const t = THIN.get(l);
  const q = useQuery(yearFile(t?.year ?? "", !!t && on));
  return useMemo(() => (!t ? { l, also: 0 } : q.data ? indexYear(q.data).get(l.id) : undefined), [t, l, q.data]);
}

export interface TimelineRecs {
  /** talks as recordings (a second file of a recording is left out), letters — full rows or stand-ins; undefined while loading */
  talks?: LectureStub[]; letters?: LetterStub[];
  /** the second files keyed by the recording they repeat (complete lists only; from the files, each row counts its own) */
  second?: Map<string, LectureStub[]>;
  /** [talks, letters] without any date — from counts.json; null when the page counts them from the lists itself, or cannot */
  undated: readonly [number, number] | null;
  isLoading: boolean; error: Error | null; from: Source | null;
}
const splitOnce = new WeakMap<LectureStub[], ReturnType<typeof splitRecordings>>();
/** Every dated record for the timeline: timeline.json (+ counts.json for the undated) once the manifest names the small
    files, the complete lists until then or whenever timeline.json fails. */
export function useTimelineRecords(): TimelineRecs {
  const has = useHasFiles();
  const tl = useQuery(smallFile<TimelineRow[]>("timeline.json", has === true));
  const cnt = useQuery(smallFile<Partial<TimeCounts>>("counts.json", has === true));
  const failed = has === false || tl.isError || (!!tl.data && !Array.isArray(tl.data));
  const lec = useQuery(listFile<LectureStub[]>("lectures.json", failed));
  const let_ = useQuery(listFile<LetterStub[]>("letters.json", failed));
  const thin = useMemo(() => (!failed && Array.isArray(tl.data) ? thinRecords(tl.data) : null), [failed, tl.data]);
  const split = useMemo(() => {
    if (!failed || !lec.data) return null;
    let s = splitOnce.get(lec.data); if (!s) splitOnce.set(lec.data, (s = splitRecordings(lec.data)));
    return s;
  }, [failed, lec.data]);
  const u = cnt.data?.undated;
  const undated = !failed && Array.isArray(u) && u.length === 2 ? [Number(u[0]) || 0, Number(u[1]) || 0] as const : null;
  if (!failed) return { talks: thin?.talks, letters: thin?.letters, undated, isLoading: !thin, error: null, from: thin ? "files" : null };
  const error = (lec.error ?? let_.error ?? null) as Error | null;
  const ready = !!(split && let_.data);
  return { talks: split?.talks, second: split?.second, letters: let_.data, undated: null, isLoading: !ready && !error, error, from: ready ? "lists" : null };
}
