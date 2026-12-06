import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type * as T from "./types";
import { divisionKey, rawPath, xrefShard, fold } from "./refs";

/** Where the generated indexes and the untouched stage-3 mirror are served from. Override with env to use a CDN. */
export const INDEX_BASE = (import.meta.env.VITE_INDEX_BASE as string | undefined) ?? "/index";
export const CORPUS_BASE = (import.meta.env.VITE_CORPUS_BASE as string | undefined) ?? "/corpus/stage3";

export async function getJSON<R>(url: string): Promise<R> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json() as Promise<R>;
}
export const indexUrl = (p: string) => `${INDEX_BASE}/${p}`;
export const corpusUrl = (p: string) => `${CORPUS_BASE}/${p}`;

/** A missing file (404) stays missing: it is asked for once (an unknown talk id once gave two requests and two errors). */
const once404 = (n: number, e: Error) => n < 1 && !/^404\b/.test(e instanceof Error ? e.message : "");
/** A name taken from the page's address (a person's slug, a letter's or a talk's id, a book code, a year) becomes part of
 *  a file's address only when it is one plain name: letters (with their diacritics, 'VṚNDĀVANA'), digits, '_', '-', '.',
 *  and not '.' or '..' alone — never '/', '\', '%', '?' or '#'. Any other name is not asked for: the query fails at once
 *  as not found, and the page says so as for a name no file has (A2b-30: /people/network%2F..%2Fsatsvarupa drew
 *  Satsvarūpa's page under another address, because the browser folds 'network/../' away before it asks). */
export const plainName = (x: string) => /^[\p{L}\p{M}\p{N}_.-]+$/u.test(x) && x !== "." && x !== "..";
function useJSON<R>(key: unknown[], url: string | null, names: (string | undefined)[] = []): UseQueryResult<R> {
  const plain = names.every((n) => n === undefined || plainName(n));
  return useQuery({ queryKey: key, queryFn: () => (plain ? getJSON<R>(url!) : Promise.reject(new Error(`404 ${url}`))), enabled: !!url, staleTime: Infinity, gcTime: 30 * 60_000, retry: once404 });
}
const idx = <R,>(p: string | null, ...names: (string | undefined)[]) => useJSON<R>(["index", p], p ? indexUrl(p) : null, names);
const raw = <R,>(p: string | null, ...names: (string | undefined)[]) => useJSON<R>(["raw", p], p ? corpusUrl(p) : null, names);

/* ---------- generated indexes ---------- */
export const useManifest = () => idx<T.Manifest>("manifest.json");
export const useVerseToc = (book?: string) => idx<T.VerseToc>(book ? `verses/toc/${book}.json` : null, book);
export const useVerseChapter = (key?: string) => idx<T.VerseChapter>(key ? `verses/ch/${key}.json` : null, key);
/** The title of a verse's chapter, for a place that shows one verse (side panel, verse page, card). It is the
 *  `chapter_title` of the verse file — except for the chapters whose files carry a title that is not theirs: the index
 *  puts those right (manifest.chapterTitles, from the reviewed list scripts/overrides/chapter_titles.json; "" = no
 *  title can be given). Nothing is returned while the manifest loads, so a wrong title never shows for a moment. */
export function useChapterTitle(verseOrDivisionId: string | undefined, fileTitle: unknown): string {
  const m = useManifest();
  if (!verseOrDivisionId || m.isLoading) return "";
  const fixed = m.data?.chapterTitles;
  const key = fixed && verseOrDivisionId in fixed ? verseOrDivisionId : divisionKey(verseOrDivisionId);
  return fixed && key in fixed ? fixed[key] : typeof fileTitle === "string" ? fileTitle : "";
}
export const useXrefShard = (verseId?: string) => idx<T.XrefShard>(verseId ? `xref/${xrefShard(verseId)}.json` : null, verseId);
export function useXref(verseId?: string) {
  const q = useXrefShard(verseId);
  return { ...q, data: q.data && verseId ? (q.data[verseId] ?? []) : undefined };
}
export const useCiteCounts = () => idx<T.CiteCounts>("citecounts.json");
export const useLectures = () => idx<T.LectureStub[]>("lectures.json");
export const useLetters = () => idx<T.LetterStub[]>("letters.json");
/** `on` false: not fetched (a page that needs the list only in one case — the Gītā's first chapter, before which stand its Introduction and the rest). */
export const useBooks = (on = true) => idx<T.ProseBook[]>(on ? "books.json" : null);
export const usePlaces = () => idx<T.Place[]>("places.json");
export const useDays = () => idx<T.Days>("days.json");
export const useJourney = () => idx<T.Stay[]>("journey.json");
export const usePeople = () => idx<T.PersonStub[]>("people.json");
export const usePerson = (slug?: string) => idx<T.PersonDetail>(slug ? `people/${slug}.json` : null, slug);
export const useQaIndex = () => idx<T.QaIndex>("qa/index.json");
export const useQaYear = (year?: string) => idx<T.QaItem[]>(year ? `qa/${year}.json` : null, year);
export const useDictIndex = () => idx<T.DictIndex>("dict/index.json");
export const dictLetter = (w: string) => { const c = fold(w)[0]; return c && c >= "a" && c <= "z" ? c : "_"; };
export const useDictShard = (letter?: string) => idx<T.DictShard>(letter ? `dict/${letter}.json` : null, letter);
export const useSlokaShard = (letter?: string) => idx<T.SlokaShard>(letter ? `slokas/${letter}.json` : null, letter);
export const useStats = () => idx<T.Stats>("stats.json");
export const useChangelog = () => idx<T.SyncEntry[]>("changelog.json");

/* ---------- raw mirror (original, unmodified stage-3 files) ---------- */
export const useVerse = (id?: string) => raw<T.RawVerse>(id ? rawPath.verse(id) : null, id);
export const useLetter = (id?: string) => raw<T.RawLetter>(id ? rawPath.letter(id) : null, id);
export const useLecture = (id?: string, col?: T.LectureCol) => raw<T.RawLecture>(id && col ? rawPath.lecture(id, col) : null, id, col);
export const useProse = (code?: string, stem?: string) => raw<T.RawProse>(code && stem ? rawPath.prose(code, stem) : null, code, stem);

/** Lookup maps built once from the list indexes. */
export function useLectureMap() {
  const q = useLectures();
  return useQuery({ queryKey: ["lectureMap"], enabled: !!q.data, staleTime: Infinity, queryFn: () => new Map(q.data!.map((l) => [l.id, l])) });
}
export function useLetterMap() {
  const q = useLetters();
  return useQuery({ queryKey: ["letterMap"], enabled: !!q.data, staleTime: Infinity, queryFn: () => new Map(q.data!.map((l) => [l.id, l])) });
}
export { divisionKey };
