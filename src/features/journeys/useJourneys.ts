/* Loads the indexes the journeys are computed from and builds them once per data set. */
import { useMemo } from "react";
import { useBooks, useLectures, useLetters, usePlaces, useStats, useVerseChapter, useVerseToc } from "@/lib/data";
import { buildJourneys, type Corpus, type Journey } from "./definitions";

export interface Journeys { list: Journey[]; bySlug: Map<string, Journey> }
const EMPTY: Journeys = { list: [], bySlug: new Map() };

// The gallery, the journey page and the global bar all ask for the same journeys: build them once per data set.
let cache: { key: unknown[]; value: Journeys } | null = null;
function build(c: Corpus): Journeys {
  const key = [c.lectures, c.letters, c.places, c.stats, c.books, c.toc.BG, c.toc.SB, c.toc.CC, c.toc.ISO, c.toc.NOI, c.chapters.ISO, c.chapters.NOI];
  if (cache && cache.key.every((k, i) => k === key[i])) return cache.value;
  const list = buildJourneys(c);
  const value = { list, bySlug: new Map(list.map((j) => [j.slug, j])) };
  cache = { key, value };
  return value;
}

export function useJourneys(): Journeys & { pending: boolean; error: unknown; failed: string[] } {
  const lectures = useLectures(), letters = useLetters(), places = usePlaces(), stats = useStats(), books = useBooks();
  const bg = useVerseToc("BG"), sb = useVerseToc("SB"), cc = useVerseToc("CC"), iso = useVerseToc("ISO"), noi = useVerseToc("NOI");
  const isoCh = useVerseChapter("ISO"), noiCh = useVerseChapter("NOI");
  const named: [string, { isPending: boolean; isError: boolean; error: unknown }][] = [
    ["talks", lectures], ["letters", letters], ["places", places], ["statistics", stats], ["books", books],
    ["Bhagavad-gītā contents", bg], ["Śrīmad-Bhāgavatam contents", sb], ["Caitanya-caritāmṛta contents", cc],
    ["Īśopaniṣad contents", iso], ["Nectar of Instruction contents", noi], ["Īśopaniṣad texts", isoCh], ["Nectar of Instruction texts", noiCh],
  ];
  const pending = named.some(([, q]) => q.isPending);
  const value = useMemo(() => (pending ? EMPTY : build({
    lectures: lectures.data, letters: letters.data, places: places.data, stats: stats.data, books: books.data,
    toc: { BG: bg.data, SB: sb.data, CC: cc.data, ISO: iso.data, NOI: noi.data },
    chapters: { ISO: isoCh.data, NOI: noiCh.data },
  })), [pending, lectures.data, letters.data, places.data, stats.data, books.data, bg.data, sb.data, cc.data, iso.data, noi.data, isoCh.data, noiCh.data]);
  const failed = pending ? [] : named.filter(([, q]) => q.isError).map(([n]) => n);
  const error = !pending && !value.list.length ? (named.find(([, q]) => q.isError)?.[1].error ?? new Error("No journeys could be built from the indexes")) : null;
  return { ...value, pending, error, failed };
}
