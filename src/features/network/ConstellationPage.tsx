import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, ChevronRight, Orbit, Search, Shuffle, Waypoints, X } from "lucide-react";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { useBooks, useCiteCounts, useLectureMap, useLectures, useLetterMap, useLetters, usePeople, usePerson, usePlaces, useVerseChapter, useXref } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionKey, fmtDate, fold, to, verseBook, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { useLensFilter } from "@/features/shell/TimeLens";
import { usePageTitle } from "@/features/shell/title";
import { recordingsBySpeaker, talkDateLabel } from "@/features/lectures/lib";
import { inLensLoose, letterDate, niceDate, plural, talkLooseDate } from "@/features/letters/lib";
import { CHIP_ON, FacetRow } from "@/features/letters/parts";
import { useRecipients } from "@/features/letters/recipients";
import { ForceGraph, type FGHandle, type FGLink, type FGNode, type FGNote } from "./ForceGraph";
import {
  KIND_STYLE, clip, isKind, prettySlug, toConstellation, toPeopleNetwork, useDaysWhen, useLecturesWhen, useLettersWhen, usePersonPlace, useRecordingNet, useRelated,
  type Kind, type NodeKind,
} from "./lib";

/* ---------------------------------------------------------------- model */
interface Item { kind: NodeKind; id: string; label: string; sub?: string; w: number; date?: string | null; href?: string }
interface Group { key: string; title: string; hint?: string; items: Item[] }
interface EgoData { loading: boolean; error: unknown; missing: boolean; title: string; sub: string; snippet?: string; facts: [string, string][]; href: string; groups: Group[] }
interface Centre { kind: Kind; id: string }

const nid = (kind: NodeKind, id: string) => `${kind}:${id}`;
const SHORT: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" };
const join = (...p: (string | null | undefined | false)[]) => p.filter(Boolean).join(" · ");
const DEFAULT_CAP = 24, STEP = 48, MAX_NODES = 250;
const NO_CAPS: Record<string, number> = {};
const LEDE = "Everything one verse, talk, letter, person or place touches in the corpus. Select a neighbour and it becomes the new centre.";

function Glyph({ kind, className }: { kind: NodeKind; className?: string }) {
  const s = KIND_STYLE[kind], c = `var(${s.color})`;
  const paint = s.hollow ? { fill: "none", stroke: c, strokeWidth: 2 } : { fill: c };
  return (
    <svg viewBox="0 0 12 12" className={cn("size-3 shrink-0", className)} aria-hidden>
      {s.shape === "square" ? <rect x="1.5" y="1.5" width="9" height="9" rx="2" {...paint} />
        : s.shape === "diamond" ? <path d="M6 .5 11.5 6 6 11.5 .5 6Z" {...paint} />
        : s.shape === "triangle" ? <path d="M6 1 11.5 10.5H.5Z" {...paint} />
        : s.shape === "hex" ? <path d="M6 .5 10.8 3.2v5.6L6 11.5 1.2 8.8V3.2Z" {...paint} />
        : <circle cx="6" cy="6" r={s.hollow ? 4 : 5} {...paint} />}
    </svg>
  );
}

/** A person's name as the people list writes it (with its diacritics); the bare slug only while that list is on its way. */
function usePersonName() {
  const people = usePeople();
  const fallback = usePersonPlace().data?.names;
  const map = useMemo(() => new Map((people.data ?? []).map((p) => [p.slug, p.name])), [people.data]);
  const nameOf = useCallback((slug: string) => map.get(slug) ?? fallback?.[slug] ?? prettySlug(slug), [map, fallback]);
  return { nameOf, loading: people.isLoading };
}

/** Display names for any entity, from whichever indexes are already loaded (falls back to the id). */
function useLabels() {
  const lectures = useLectureMap().data, letters = useLetterMap().data, places = usePlaces().data;
  const { nameOf } = usePersonName();
  return useCallback((kind: Kind, id: string): string => {
    switch (kind) {
      case "verse": return verseLabel(id);
      case "talk": return lectures?.get(id)?.t ?? id;
      case "letter": { const l = letters?.get(id); return l ? `Letter to ${l.to}` : id; }
      case "person": return nameOf(id);
      case "place": return places?.find((p) => p.slug === id)?.name ?? prettySlug(id);
    }
  }, [lectures, letters, places, nameOf]);
}

/**
 * Everything directly connected to one entity, grouped by relation — all from the existing indexes.
 * Dates are shown with exactly as much as the source knows ("February 1972", "1966"). A recording that the archive
 * keeps in two transcript files stands here once, under its first file.
 */
function useEgo(kind: Kind, id: string): EgoData {
  const lecRaw = useLectures(), letRaw = useLetters();
  const lectures = useLectureMap().data, letters = useLetterMap().data;
  const isVerse = kind === "verse", dated = kind === "talk" || kind === "letter";
  const xref = useXref(isVerse ? id : undefined);
  const related = useRelated(isVerse ? id : undefined);
  const chapter = useVerseChapter(isVerse ? divisionKey(id) : undefined);
  const books = useBooks();
  const person = usePerson(kind === "person" ? id : undefined);
  const places = usePlaces();
  const days = useDaysWhen(dated);
  const pp = usePersonPlace();
  const { nameOf, loading: namesLoading } = usePersonName();
  // everyone a letter is addressed to (letters.json files it under the first-named recipient only)
  const rcp = useRecipients(kind === "letter" ? letters?.get(id) : undefined);
  const rcpKey = kind !== "letter" ? "" : rcp.settled ? rcp.list.map((r) => `${r.slug}\t${r.name}`).join("\n") : null;

  return useMemo<EgoData>(() => {
    const base: EgoData = { loading: true, error: null, missing: false, title: "", sub: "", facts: [], href: "/", groups: [] };
    const fatal = lecRaw.error ?? letRaw.error;
    if (fatal) return { ...base, loading: false, error: fatal };
    if (!lectures || !letters || namesLoading) return base;
    const placeMap = new Map((places.data ?? []).map((p) => [p.slug, p]));
    /** the file a recording is shown under: the first file when this one is its second transcript */
    const recOf = (lid: string) => { const d = lectures.get(lid)?.dupOf; return d && lectures.has(d) ? d : lid; };
    const talkItem = (lid: string, w = 1, note?: string): Item => { const l = lectures.get(lid); return { kind: "talk", id: lid, label: l?.t ?? lid, sub: join(l && talkDateLabel(l, "short"), l?.loc, note), w, date: l ? talkLooseDate(l) : null }; };
    const letterItem = (tid: string, w = 1): Item => { const l = letters.get(tid); const d = l ? letterDate(l) : null; return { kind: "letter", id: tid, label: l ? `Letter to ${l.to}` : tid, sub: join(l && niceDate(d, true), l?.loc), w, date: d }; };
    const verseItem = (vid: string, w = 1, note?: string): Item => ({ kind: "verse", id: vid, label: verseLabel(vid), sub: note, w });
    const personItem = (slug: string, w = 1, note?: string, name?: string): Item => ({ kind: "person", id: slug, label: name ?? nameOf(slug), sub: note, w });
    const placeItem = (slug: string, w = 1, note?: string): Item => ({ kind: "place", id: slug, label: placeMap.get(slug)?.name ?? prettySlug(slug), sub: note ?? placeMap.get(slug)?.country, w });
    const sameDay = (d: string | null, selfKind: "L" | "T"): Group | null => {
      const day = d ? days.data?.[d] : undefined;
      if (!d || !day) return null;
      const items = [
        ...(day.L ?? []).filter((x) => (selfKind !== "L" || x !== id) && !lectures.get(x)?.dupOf).map((x) => talkItem(x)),
        ...(day.T ?? []).filter((x) => selfKind !== "T" || x !== id).map((x) => letterItem(x)),
      ];
      return { key: "day", title: `Same day, ${fmtDate(d, SHORT)}`, items };
    };

    if (kind === "verse") {
      if (xref.isLoading || related.isLoading || chapter.isLoading || books.isLoading) return base;
      const stub = chapter.data?.verses.find((v) => v.id === id);
      const entries = xref.data ?? [];
      const segs = new Map<string, number>(); const lettersCiting: string[] = []; const chapters: string[] = []; const purports: string[] = [];
      for (const [k, src] of entries) {
        if (k === "L") segs.set(src, (segs.get(src) ?? 0) + 1);
        else if (k === "T") lettersCiting.push(src); else if (k === "B") chapters.push(src); else purports.push(src);
      }
      // per recording: the passages of whichever of its files has the most
      const recs = new Map<string, number>();
      for (const [lid, n] of segs) { const r = recOf(lid); recs.set(r, Math.max(recs.get(r) ?? 0, n)); }
      // a chapter kept in several files says which part it is ("part 2 of 4"): the parts share one title
      const chapterInfo = new Map<string, { code: string; book: string; title: string; part?: string }>();
      for (const b of books.data ?? []) for (const c of b.chapters) {
        const k = chapterPart(c.id), stem = c.id.replace(/_P\d+$/, "_P"), of = k ? b.chapters.filter((x) => x.id.startsWith(stem)).length : 0;
        chapterInfo.set(c.id, { code: b.code, book: b.title, title: c.title || (c.n ? `Chapter ${c.n}` : c.id), part: of > 1 ? `part ${k} of ${of}` : undefined });
      }
      const dateKey = (lid: string) => { const l = lectures.get(lid); return (l && talkLooseDate(l)) ?? "9999"; };
      const talks = [...recs.entries()].sort((x, y) => y[1] - x[1] || dateKey(x[0]).localeCompare(dateKey(y[0])));
      const groups: Group[] = [
        { key: "talks", title: "Talks that cite it", hint: "most passages first", items: talks.map(([lid, n]) => talkItem(lid, n, n > 1 ? `${n} passages` : undefined)) },
        { key: "related", title: "Often quoted together", hint: "strongest first", items: (related.data ?? []).map(([v, score, n]) => verseItem(v, score, `together in ${n} places`)) },
        { key: "letters", title: "Letters that cite it", items: [...new Set(lettersCiting)].map((t) => letterItem(t)) },
        { key: "chapters", title: "Book chapters that cite it", items: [...new Set(chapters)].map((c) => { const i = chapterInfo.get(c); return { kind: "chapter" as const, id: c, label: i?.title ?? c, sub: join(i?.book, i?.part), w: 1, href: i ? to.proseChapter(i.code, c) : undefined }; }) },
        { key: "purports", title: "Purports that cite it", items: [...new Set(purports)].map((v) => verseItem(v, 1, "cited in its purport")) },
      ];
      const missing = !stub && !entries.length && !chapter.isLoading;
      return { loading: false, error: null, missing, title: verseLabel(id), sub: join(BOOK_TITLES[verseBook(id)], chapter.data?.title), snippet: stub?.tr,
        facts: [["Citations", nf(entries.length)], ["Talks", nf(recs.size)], ["Letters", nf(new Set(lettersCiting).size)], ["Quoted with", nf(related.data?.length ?? 0)]], href: to.verse(id), groups };
    }

    if (kind === "talk") {
      const l = lectures.get(id);
      if (!l) return { ...base, loading: false, missing: true };
      if (days.isLoading) return base;
      const day = sameDay(l.d, "L");
      const twins = l.dupOf ? [l.dupOf].filter((t) => lectures.has(t)) : [...lectures.values()].filter((x) => x.dupOf === id).map((x) => x.id);
      const groups: Group[] = [
        { key: "verses", title: "Verses cited", items: l.refs.map((v) => verseItem(v)) },
        { key: "speakers", title: "Also speaking", items: l.sp.map((s) => personItem(s)) },
        ...(l.place ? [{ key: "place", title: "Place", items: [placeItem(l.place)] }] : []),
        ...(twins.length ? [{ key: "twin", title: "Same recording, other file", items: twins.map((t) => talkItem(t)) }] : []),
        ...(day ? [day] : []),
      ];
      return { loading: false, error: null, missing: false, title: l.t, sub: join(talkDateLabel(l), l.loc, catLabel(l.cat)),
        facts: [["Words", nf(l.wc)], ["Segments", nf(l.ns)], ["Verses cited", nf(l.refs.length)], ["Other speakers", nf(l.sp.length)]], href: to.lecture(id), groups };
    }

    if (kind === "letter") {
      const l = letters.get(id);
      if (!l) return { ...base, loading: false, missing: true };
      if (days.isLoading || rcpKey === null) return base;
      const day = sameDay(l.d, "T");
      const named = rcpKey ? rcpKey.split("\n").map((row) => row.split("\t")) : [];
      const groups: Group[] = [
        { key: "to", title: "Written to", items: named.length ? named.map(([slug, name]) => personItem(slug, 1, undefined, name)) : [personItem(l.toSlug, 1, undefined, l.to)] },
        ...(l.place ? [{ key: "place", title: "Written from", items: [placeItem(l.place)] }] : []),
        { key: "verses", title: "Verses cited", items: l.refs.map((v) => verseItem(v)) },
        ...(day ? [day] : []),
      ];
      return { loading: false, error: null, missing: false, title: `Letter to ${l.to}`, sub: join(niceDate(letterDate(l)), l.loc), snippet: l.sn || undefined,
        facts: [["Words", nf(l.wc)], ["Verses cited", nf(l.refs.length)]], href: to.letter(id), groups };
    }

    if (kind === "person") {
      if (person.isLoading) return base;
      const p = person.data;
      if (!p) return { ...base, loading: false, missing: true };
      // the person's recordings: the two files of one recording count once, with the speakers of either
      const recs = new Map<string, { sp: Set<string>; place: string | null }>();
      for (const lid of p.lectureIds) {
        const l = lectures.get(lid); if (!l) continue;
        const key = recOf(lid);
        let r = recs.get(key); if (!r) recs.set(key, (r = { sp: new Set(), place: lectures.get(key)?.place ?? l.place }));
        for (const s of l.sp) if (s !== id) r.sp.add(s);
      }
      const co = new Map<string, number>(); const at = new Map<string, [number, number]>();
      for (const r of recs.values()) {
        for (const s of r.sp) co.set(s, (co.get(s) ?? 0) + 1);
        if (r.place) { const v = at.get(r.place) ?? [0, 0]; v[1]++; at.set(r.place, v); }
      }
      for (const tid of p.letterIds) { const l = letters.get(tid); if (l?.place) { const v = at.get(l.place) ?? [0, 0]; v[0]++; at.set(l.place, v); } }
      const groups: Group[] = [
        { key: "letters", title: `Letters to ${p.name}`, hint: "in order of writing", items: p.letterIds.map((t) => { const l = letters.get(t); const it = letterItem(t, l?.wc ?? 1); return l ? { ...it, label: niceDate(letterDate(l), true), sub: join(`Letter to ${l.to}`, l.loc) } : it; }) },
        { key: "talks", title: `Talks with ${p.name}`, hint: "in order of date", items: [...recs.keys()].map((t) => talkItem(t, lectures.get(t)?.wc ?? 1)) },
        { key: "co", title: "Most often speaks alongside", items: [...co.entries()].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([s, n]) => personItem(s, n, `${plural(n, "talk")} together`)) },
        { key: "places", title: "Places", items: [...at.entries()].sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).slice(0, 8).map(([s, [a, b]]) => placeItem(s, a + b, join(a > 0 && `${plural(a, "letter")} written from here`, b > 0 && `${plural(b, "talk")} here`))) },
      ];
      return { loading: false, error: null, missing: false, title: p.name, sub: join(plural(p.letterIds.length, "letter"), plural(recs.size, "talk")),
        facts: [["Letters", nf(p.letterIds.length)], ["Talks", nf(recs.size)], ["First", fmtDate(p.first, { year: "numeric", month: "short" })], ["Last", fmtDate(p.last, { year: "numeric", month: "short" })]], href: to.person(id), groups };
    }

    // place
    if (places.isLoading || pp.isLoading) return base;
    const pl = placeMap.get(id);
    if (!pl) return { ...base, loading: false, missing: true };
    const talks = [...lectures.values()].filter((l) => l.place === id && !l.dupOf).sort((x, y) => y.wc - x.wc);
    const written = [...letters.values()].filter((l) => l.place === id).sort((x, y) => (letterDate(y) ?? "").localeCompare(letterDate(x) ?? ""));
    const groups: Group[] = [
      { key: "talks", title: "Talks given here", hint: "longest first", items: talks.map((l) => talkItem(l.id, l.wc)) },
      { key: "letters", title: "Letters written here", hint: "most recent first", items: written.map((l) => letterItem(l.id, l.wc)) },
      { key: "people", title: "People most connected", items: (pp.data?.places[id] ?? []).map(([s, a, b]) => personItem(s, a + b, join(a > 0 && `${plural(a, "letter")} from here`, b > 0 && `${plural(b, "talk")} here`))) },
    ];
    return { loading: false, error: null, missing: false, title: pl.name, sub: join(pl.country, pl.first && pl.last && `${pl.first.slice(0, 4)}–${pl.last.slice(0, 4)}`),
      facts: [["Talks", nf(talks.length)], ["Letters", nf(written.length)]], href: to.place(id), groups };
  }, [kind, id, lecRaw.error, letRaw.error, lectures, letters, namesLoading, nameOf, xref.data, xref.isLoading, related.data, related.isLoading, chapter.data, chapter.isLoading, books.data, books.isLoading,
    person.data, person.isLoading, places.data, places.isLoading, days.data, days.isLoading, pp.data, pp.isLoading, rcpKey]);
}

/* What a talk or a letter is called on the picture. Their names repeat — "Bhagavad-gītā 2.13" is the title of many
   classes, "Room Conversation" of hundreds — so each carries its date: the year, and the day where two on screen would
   still read alike. A class is named the way the verses beside it are ("Bg. 2.13"), and a note in brackets at the end of
   a title is left out. The list beside the picture and the pointer's note keep every title whole. */
const SHORT_BOOK: [RegExp, string][] = [
  [/^Bhagavad-gītā(?=\s+\d)/, "Bg."], [/^Śrīmad-Bhāgavatam(?=\s+\d)/, "SB"], [/^Śrī Caitanya-caritāmṛta,\s+(Ādi|Madhya|Antya)-līlā(?=\s+\d)/, "Cc. $1"],
];
const LABEL_MAX = 32;
function pictureLabels(items: Item[]): Map<string, string> {
  const out = new Map<string, string>();
  const name = (it: Item) => {
    let s = it.label.replace(/\s*(?:--\s*)?\[[^\]]*\]\s*$/, "") || it.label;
    if (it.kind === "talk") for (const [re, short] of SHORT_BOOK) s = s.replace(re, short);
    return s;
  };
  const text = (it: Item, when: string) => { const s = name(it); return s.includes(when) ? clip(s, LABEL_MAX) : `${clip(s, LABEL_MAX - when.length - 3)} · ${when}`; };
  const alike = new Map<string, Item[]>();
  for (const it of items) {
    if ((it.kind !== "talk" && it.kind !== "letter") || !it.date) continue;
    const s = text(it, it.date.slice(0, 4));
    out.set(nid(it.kind, it.id), s);
    const same = alike.get(s); if (same) same.push(it); else alike.set(s, [it]);
  }
  for (const same of alike.values()) if (same.length > 1) for (const it of same) out.set(nid(it.kind, it.id), text(it, niceDate(it.date, true)));
  // a long chapter is kept in parts under one title (SSR_CH06_P1 … P4): where two parts stand on the picture, each says which
  const titles = new Map<string, Item[]>();
  for (const it of items) if (it.kind === "chapter") { const same = titles.get(it.label); if (same) same.push(it); else titles.set(it.label, [it]); }
  for (const same of titles.values()) if (same.length > 1) for (const it of same) { const k = chapterPart(it.id); if (k) out.set(nid(it.kind, it.id), text(it, `part ${k}`)); }
  return out;
}
/** The part of a chapter that is kept in several files ("SSR_CH06_P2" → 2), or null. */
const chapterPart = (id: string) => { const m = /_P(\d+)$/.exec(id); return m ? Number(m[1]) : null; };

/** Each group gets a wedge of the circle (wider for bigger groups); its nodes fill rings outwards, most important nearest the centre. */
function wedgeLayout(sizes: number[], spacing = 30, r0 = 98) {
  const out = sizes.map(() => ({ pts: [] as [number, number][], note: [0, 0] as [number, number], align: undefined as FGNote["align"] }));
  const live = sizes.map((n, i) => ({ n, i })).filter((g) => g.n > 0);
  if (!live.length) return out;
  const gap = live.length > 1 ? 0.18 : 0;
  const weights = live.map((g) => Math.sqrt(g.n) + 0.7);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const avail = Math.PI * 2 - gap * live.length;
  let a0 = -Math.PI / 2 - (live.length > 1 ? ((weights[0] / wsum) * avail) / 2 : 0);
  live.forEach((g, k) => {
    const span = (weights[k] / wsum) * avail;
    let left = g.n, ring = 0, rOut = r0;
    while (left > 0) {
      const r = r0 + ring * spacing;
      const m = Math.min(Math.max(1, Math.floor((span * r) / spacing)), left);
      for (let j = 0; j < m; j++) {
        const ang = live.length === 1 ? a0 + (j / m) * span + ring * 0.21 : a0 + ((j + 0.5) / m) * span;
        out[g.i].pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
      }
      left -= m; rOut = r; ring++;
    }
    const mid = a0 + span / 2, c = Math.cos(mid);
    // a heading to the left or right of the circle runs away from its group, not back across the group's outer marks
    // (the "+N more" ring stands there)
    const side = c > 0.35 ? "start" : c < -0.35 ? "end" : undefined;
    out[g.i].note = side ? [c * (rOut + 28), Math.sin(mid) * (rOut + 28)] : [c * (rOut + 36), Math.sin(mid) * (rOut + 30)];
    out[g.i].align = side;
    a0 += span + gap;
  });
  return out;
}

/* ---------------------------------------------------------------- finding a starting point */
interface Pick { kind: Kind; id: string; label: string; sub?: string }
const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
const ROW = "group flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:items-center";

/** One box for all five kinds. The lists of talks, letters and people are fetched when the reader starts to type. */
function StartSearch({ className }: { className?: string }) {
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const f = fold(q.trim()), active = f.length >= 2;
  const cites = useCiteCounts(), places = usePlaces(), people = usePeople();
  const lec = useLecturesWhen(active), letters = useLettersWhen(active);

  const found = useMemo(() => {
    if (!active) return [];
    const nq = norm(q);
    const heard = lec.data ? recordingsBySpeaker(lec.data) : null;
    const verses = Object.entries(cites.data ?? {}).map(([id, n]) => ({ id, n, l: norm(verseLabel(id)) }))
      .filter((v) => v.l.startsWith(nq) || v.l.includes(` ${nq}`) || norm(v.id).startsWith(nq))
      .sort((a, b) => Number(b.l === nq) - Number(a.l === nq) || b.n - a.n).slice(0, 6)
      .map((v): Pick => ({ kind: "verse", id: v.id, label: verseLabel(v.id), sub: v.n === 1 ? "cited once" : `cited ${nf(v.n)} times` }));
    const persons = (people.data ?? []).filter((p) => fold(p.name).includes(f))
      .map((p) => ({ p, talks: heard?.get(p.slug) ?? p.talks })).sort((a, b) => b.p.letters + b.talks - a.p.letters - a.talks).slice(0, 6)
      .map(({ p, talks }): Pick => ({ kind: "person", id: p.slug, label: p.name, sub: join(p.letters > 0 && plural(p.letters, "letter"), talks > 0 && plural(talks, "talk")) }));
    const spots = (places.data ?? []).filter((p) => fold(p.name).includes(f)).slice(0, 6).map((p): Pick => ({ kind: "place", id: p.slug, label: p.name, sub: p.country }));
    const talks = (lec.data ?? []).filter((l) => !l.dupOf && (fold(l.t).includes(f) || fold(l.loc ?? "").includes(f) || (l.d ?? l.dp ?? "").startsWith(f))).sort((a, b) => b.wc - a.wc).slice(0, 6)
      .map((l): Pick => ({ kind: "talk", id: l.id, label: l.t, sub: join(talkDateLabel(l, "short"), l.loc) }));
    const mail = (letters.data ?? []).filter((l) => fold(l.to).includes(f) || (l.d ?? l.dp ?? "").startsWith(f)).sort((a, b) => b.wc - a.wc).slice(0, 6)
      .map((l): Pick => ({ kind: "letter", id: l.id, label: `Letter to ${l.to}`, sub: join(niceDate(letterDate(l), true), l.loc) }));
    return [
      { title: "Verses", items: verses }, { title: "People", items: persons }, { title: "Places", items: spots },
      { title: "Talks · longest first", items: talks }, { title: "Letters · longest first", items: mail },
    ].filter((g) => g.items.length);
  }, [active, q, f, cites.data, people.data, places.data, lec.data, letters.data]);
  const first = found[0]?.items[0];
  const waiting = active && (lec.isLoading || letters.isLoading || people.isLoading);
  const shut = () => { setQ(""); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const input = () => box.current?.querySelector<HTMLInputElement>("input");
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && (q || open)) { shut(); input()?.focus(); return; }
    if (!(active && open) || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const rows = [...(box.current?.querySelectorAll<HTMLElement>("[data-pick]") ?? [])];
    const next = rows.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1);
    e.preventDefault();
    if (next < 0) input()?.focus(); else rows[Math.min(rows.length - 1, next)]?.focus();
  };

  return (
    <div ref={box} className={cn("relative min-w-0", className)} onKeyDown={onKey}>
      <label htmlFor="const-q" className="sr-only">Find a starting point: a verse, a person, a place, a talk or a letter</label>
      <div className="flex items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-1.5 focus-within:border-accent">
        <Search className="size-4 shrink-0 text-faint" aria-hidden />
        <input id="const-q" type="search" value={q} autoComplete="off" spellCheck={false}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === "Enter" && first) { e.preventDefault(); shut(); navigate(toConstellation(first.kind, first.id)); } }}
          placeholder="Find a starting point: Bg 2.13, a name, a place…"
          className="h-10 w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-faint max-sm:h-11 [&::-webkit-search-cancel-button]:hidden" />
        {q && <button type="button" aria-label="Clear" onClick={() => { shut(); input()?.focus(); }} className="grid size-7 shrink-0 place-items-center rounded-full text-faint hover:text-ink max-sm:size-11"><X className="size-4" /></button>}
      </div>
      {active && open && (
        <div className="scrollbar-thin absolute inset-x-0 top-full z-30 mt-1.5 max-h-[min(28rem,60vh)] overflow-auto rounded-2xl border border-line bg-surface p-1.5 shadow-e3" aria-live="polite">
          {found.length === 0 && (
            <p className="px-2.5 py-2 text-sm text-muted">{waiting ? "Searching talks, letters and people…" : <>Nothing matches “{q.trim()}”. Try a verse reference, a name, a place or a date such as 1973-07.</>}</p>
          )}
          {found.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <div className="label px-2 pb-0.5 pt-2">{g.title}</div>
              {g.items.map((p) => (
                <Link key={nid(p.kind, p.id)} data-pick to={toConstellation(p.kind, p.id)} onClick={shut} className={cn(ROW, "focus-visible:bg-raised")}>
                  <Glyph kind={p.kind} className="mt-1 max-sm:mt-0" />
                  <span className="min-w-0 flex-1"><span className="block text-sm text-ink [overflow-wrap:anywhere] group-hover:text-accent">{p.label}</span>{p.sub && <span className="block text-xs text-muted [overflow-wrap:anywhere]">{p.sub}</span>}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Three short rows of well-connected starting points, under the picture on the landing page. */
function Starts() {
  const cites = useCiteCounts(), places = usePlaces(), net = useRecordingNet();
  const lectures = useLectures().data, letters = useLetters().data;
  const verses = useMemo(() => Object.entries(cites.data ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 8), [cites.data]);
  const people = useMemo(() => [...(net.data?.nodes ?? [])].sort((a, b) => b.letters + b.talks - a.letters - a.talks).slice(0, 8), [net.data]);
  // talks (each recording once) and letters per place, counted from the two lists themselves
  const spots = useMemo(() => {
    if (!places.data || !lectures || !letters) return [];
    const n = new Map<string, number>();
    for (const l of lectures) if (l.place && !l.dupOf) n.set(l.place, (n.get(l.place) ?? 0) + 1);
    for (const l of letters) if (l.place) n.set(l.place, (n.get(l.place) ?? 0) + 1);
    return places.data.map((p) => ({ p, n: n.get(p.slug) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 8);
  }, [places.data, lectures, letters]);
  if (!verses.length && !people.length && !spots.length) return null;
  const chip = "chip shrink-0 !py-1 !text-sm !text-ink no-underline hover:!border-accent/60 hover:!text-accent max-sm:min-h-11 max-sm:!px-3";
  const count = (n: number) => <span className="tabular-nums text-faint">{nf(n)}</span>;
  return (
    <section className="mt-10" aria-labelledby="starts-h">
      <h2 id="starts-h" className="h-section">Other starting points</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">The verses cited most often, the people with the most letters and talks, and the places with the most talks and letters. Each number is that count.</p>
      <div className="mt-4 space-y-2">
        {verses.length > 0 && <FacetRow label="Verses">{verses.map(([v, n]) => <Link key={v} to={toConstellation("verse", v)} className={chip}><Glyph kind="verse" />{verseLabel(v)}{count(n)}</Link>)}</FacetRow>}
        {people.length > 0 && <FacetRow label="People">{people.map((p) => <Link key={p.id} to={toConstellation("person", p.id)} className={chip}><Glyph kind="person" />{p.name}{count(p.letters + p.talks)}</Link>)}</FacetRow>}
        {spots.length > 0 && <FacetRow label="Places">{spots.map(({ p, n }) => <Link key={p.slug} to={toConstellation("place", p.slug)} className={chip}><Glyph kind="place" />{p.name}{count(n)}</Link>)}</FacetRow>}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- the page: one centre and everything it touches */
function Ego({ kind, id, landing }: { kind: Kind; id: string; landing: boolean }) {
  const navigate = useNavigate();
  const graph = useRef<FGHandle>(null);
  const trailRef = useRef<HTMLElement>(null);
  const lens = useLensFilter();
  const labelOf = useLabels();
  const ego = useEgo(kind, id);
  const cites = useCiteCounts(), places = usePlaces(), pp = usePersonPlace();
  const cid = nid(kind, id);
  const [trail, setTrail] = useState<(Centre & { label?: string })[]>([]);
  const [capState, setCapState] = useState<{ ent: string; caps: Record<string, number> }>({ ent: "", caps: NO_CAPS });
  const [leaf, setLeaf] = useState<string | null>(null);
  const caps = capState.ent === cid ? capState.caps : NO_CAPS;
  const title = ego.title || labelOf(kind, id);
  usePageTitle(!landing && title, "Constellation");

  // breadcrumb trail of where the reader has been: revisiting an entry rewinds to it
  useEffect(() => {
    setTrail((tr) => { const i = tr.findIndex((e) => e.kind === kind && e.id === id); return i >= 0 ? tr.slice(0, i + 1) : [...tr, { kind, id }].slice(-14); });
    setLeaf(null);
  }, [kind, id]);
  // a centre keeps the name its own record gave it (the indexes at hand may know only its id)
  useEffect(() => {
    if (ego.title) setTrail((tr) => (tr.some((e) => e.kind === kind && e.id === id && e.label !== ego.title) ? tr.map((e) => (e.kind === kind && e.id === id ? { ...e, label: ego.title } : e)) : tr));
  }, [ego.title, kind, id]);
  useEffect(() => { const el = trailRef.current; if (el) el.scrollLeft = el.scrollWidth; }, [trail.length]);
  const more = useCallback((key: string) => setCapState((s) => { const cur = s.ent === cid ? s.caps : NO_CAPS; return { ent: cid, caps: { ...cur, [key]: (cur[key] ?? DEFAULT_CAP) + STEP } }; }), [cid]);

  const built = useMemo(() => {
    const seen = new Set([cid]);
    const groups = ego.groups.map((g) => ({ ...g, items: g.items.filter((it) => { const k = nid(it.kind, it.id); if (seen.has(k)) return false; seen.add(k); return true; }) })).filter((g) => g.items.length);
    const counts = groups.map((g) => Math.min(g.items.length, caps[g.key] ?? DEFAULT_CAP));
    let total = counts.reduce((a, b) => a + b, 0);
    while (total > MAX_NODES) {
      let i = 0; counts.forEach((c, j) => { if (c > counts[i]) i = j; });
      const cut = Math.min(counts[i] - 8, total - MAX_NODES);
      if (cut <= 0) break;
      counts[i] -= cut; total -= cut;
    }
    const lay = wedgeLayout(groups.map((g, i) => counts[i] + (g.items.length > counts[i] ? 1 : 0)));
    const cs = KIND_STYLE[kind];
    const nodes: FGNode[] = [{ id: cid, label: ego.title || id, sub: ego.sub, r: 16, color: cs.color, shape: cs.shape, hollow: cs.hollow, tx: 0, ty: 0 }];
    const links: FGLink[] = []; const notes: FGNote[] = [];
    const dates = new Map<string, string | null>(); const byNid = new Map<string, Item>();
    const onPicture = pictureLabels(groups.flatMap((g, gi) => g.items.slice(0, counts[gi])));
    groups.forEach((g, gi) => {
      const vis = g.items.slice(0, counts[gi]);
      const hi = Math.max(...vis.map((i) => i.w), 1e-9), lo = Math.min(...vis.map((i) => i.w));
      vis.forEach((it, j) => {
        const st = KIND_STYLE[it.kind], k = nid(it.kind, it.id), [tx, ty] = lay[gi].pts[j];
        nodes.push({ id: k, label: it.label, short: onPicture.get(k), sub: it.sub, r: hi === lo ? 6.5 : 4.5 + 5.5 * Math.sqrt(it.w / hi), color: st.color, shape: st.shape, hollow: st.hollow, tx, ty });
        links.push({ s: cid, t: k, w: 1 });
        byNid.set(k, it);
        if (it.date !== undefined) dates.set(k, it.date);
      });
      const hidden = g.items.length - vis.length;
      if (hidden > 0) { const [tx, ty] = lay[gi].pts[vis.length]; nodes.push({ id: `more:${g.key}`, label: `+${hidden > 999 ? `${Math.round(hidden / 100) / 10}k` : hidden}`, sub: `Show more of “${g.title}”`, r: 13, color: "--muted", more: true, tx, ty }); }
      notes.push({ x: lay[gi].note[0], y: lay[gi].note[1], align: lay[gi].align, text: hidden > 0 ? `${g.title} · ${vis.length} of ${nf(g.items.length)}` : `${g.title} · ${g.items.length}` });
    });
    return { cid, groups, counts, nodes, links, notes, dates, byNid, capped: total >= MAX_NODES };
  }, [ego, caps, kind, id, cid]);

  // keep the previous graph on screen while the next entity loads, so the transition is one continuous movement
  const shownRef = useRef(built);
  if (!ego.loading && !ego.error && !ego.missing) shownRef.current = built;
  const shown = shownRef.current;

  const go = useCallback((k: Kind, i: string) => navigate(toConstellation(k, i)), [navigate]);
  const onNode = useCallback((k: string) => {
    if (k === shown.cid) return;
    if (k.startsWith("more:")) { more(k.slice(5)); return; }
    const it = shown.byNid.get(k);
    if (!it) return;
    if (it.kind === "chapter") setLeaf(k); else go(it.kind, it.id);
  }, [shown, more, go]);
  /** any well-connected verse, person or place other than the one on screen */
  const surprise = () => {
    const pools: Centre[][] = [
      Object.entries(cites.data ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 150).map(([v]): Centre => ({ kind: "verse", id: v })),
      Object.keys(pp.data?.people ?? {}).map((s): Centre => ({ kind: "person", id: s })),
      (places.data ?? []).filter((p) => p.lectures + p.letters >= 10).map((p): Centre => ({ kind: "place", id: p.slug })),
    ].map((pool) => pool.filter((c) => !(c.kind === kind && c.id === id))).filter((pool) => pool.length);
    if (!pools.length) return;
    const pool = pools[Math.floor(Math.random() * pools.length)], c = pool[Math.floor(Math.random() * pool.length)];
    go(c.kind, c.id);
  };

  const nodeAlpha = useMemo(() => (lens.active ? (k: string) => { const d = shown.dates.get(k); return d === undefined || inLensLoose(d, lens) ? 1 : 0.22; } : undefined), [lens, shown]);
  const kindsShown = useMemo(() => { const s = new Set<NodeKind>([kind]); for (const it of shown.byNid.values()) s.add(it.kind); return (Object.keys(KIND_STYLE) as NodeKind[]).filter((k) => s.has(k)); }, [shown, kind]);
  const leafItem = leaf ? built.byNid.get(leaf) : undefined;
  const prev = trail.length > 1 ? trail[trail.length - 2] : null;
  const st = KIND_STYLE[kind];

  return (
    <Page wide>
      <PageHeader eyebrow="Explore" title="Constellation" lede={LEDE}
        crumbs={[{ label: "Explore", to: to.explore() }, landing ? { label: "Constellation" } : { label: "Constellation", to: toConstellation() }, ...(landing ? [] : [{ label: title }])]}
        actions={<>
          <button type="button" onClick={surprise} className="btn max-sm:h-11"><Shuffle className="size-4" />Surprise me</button>
          <Link to={toPeopleNetwork()} className="btn max-sm:h-11" title="The people as a network: who spoke in the same talks"><Waypoints className="size-4" aria-hidden />Network</Link>
        </>} />

      <div className="grid grid-cols-1 gap-x-4 gap-y-3 lg:grid-cols-[minmax(0,1fr)_360px]">
        <StartSearch className="lg:col-start-2 lg:row-start-1" />
        <nav ref={trailRef} aria-label="Where you have been" className="scrollbar-thin flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 lg:col-start-1 lg:row-start-1">
          <button type="button" disabled={!prev} onClick={() => prev && go(prev.kind, prev.id)} aria-label="Back to the previous centre" className="btn btn-sm shrink-0 max-sm:h-11">
            <ArrowLeft className="size-4" />Back
          </button>
          {trail.map((e, i) => {
            const last = i === trail.length - 1;
            return (
              <span key={`${e.kind}:${e.id}`} className="flex shrink-0 items-center gap-1.5">
                {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
                <button type="button" disabled={last} aria-current={last ? "true" : undefined} onClick={() => go(e.kind, e.id)}
                  className={cn("chip max-w-52 !py-1 !text-sm max-sm:min-h-11 max-sm:!px-3", last ? CHIP_ON : "hover:!border-line-strong hover:!text-ink")}>
                  <Glyph kind={e.kind} /><span className="truncate" title={e.label ?? labelOf(e.kind, e.id)}>{e.label ?? labelOf(e.kind, e.id)}</span>
                </button>
              </span>
            );
          })}
        </nav>

        <div className="card relative overflow-hidden">
          <ForceGraph ref={graph} layout="target" nodes={shown.nodes} links={shown.links} notes={shown.notes} centerId={shown.cid} spawnFrom={shown.cid} selectedId={leaf}
            nodeAlpha={nodeAlpha} labelMinR={7} onNodeClick={onNode}
            ariaLabel={`Constellation around ${title}: ${shown.nodes.length - 1} connected items in ${shown.groups.length} groups. The same connections are listed beside the graph.`}
            className="h-[58vh] min-h-[380px] w-full lg:h-[72vh] lg:max-h-[800px]" />
          <ul className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-x-3 gap-y-1 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur" aria-label="Legend">
            {kindsShown.map((k) => <li key={k} className="flex items-center gap-1.5"><Glyph kind={k} />{KIND_STYLE[k].label}</li>)}
          </ul>
          {ego.loading && <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-muted">Gathering connections…</div>}
          {lens.active && <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">items outside {lens.label} are faded</div>}
        </div>

        <aside className="card flex min-h-0 flex-col overflow-hidden lg:h-[72vh] lg:max-h-[800px]" aria-label={`Connections of ${title}`}>
          {ego.error ? <div className="p-4"><ErrorState error={ego.error} /></div>
            : ego.missing ? <div className="p-6 text-sm text-muted">Nothing in the corpus matches this {st.label.toLowerCase()}. <Link to={toConstellation()} className="text-accent underline">Start again from the most-cited verse</Link>, or find another starting point in the box above.</div>
            : ego.loading ? <Loading label="Gathering connections…" />
            : (
              <div className="scrollbar-thin min-h-0 flex-1 overflow-auto">
                <div className="border-b border-line p-4">
                  <div className="label flex items-center gap-1.5"><Glyph kind={kind} />{st.label} at the centre</div>
                  <h2 className="h-section mt-1 text-balance">{title}</h2>
                  {ego.sub && <p className="mt-1 text-sm text-muted">{ego.sub}</p>}
                  {landing && <p className="mt-2 text-sm text-muted">The page opens on the verse that is cited most often. Any other starting point can be found in the box above.</p>}
                  {ego.snippet && <p className="mt-3 font-serif text-base leading-7 text-ink">{clip(ego.snippet, 260)}</p>}
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    {ego.facts.map(([k, v]) => <div key={k} className="rounded-xl bg-raised/50 px-3 py-2"><dt className="text-xs text-muted">{k}</dt><dd className="font-display text-lg font-semibold tabular-nums text-ink">{v}</dd></div>)}
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    <Link to={ego.href} className="btn btn-primary btn-sm max-sm:h-11">Open page<ArrowUpRight className="size-4" /></Link>
                    {kind === "verse" && <VerseRef id={id} className="text-sm max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Peek at the verse</VerseRef>}
                  </div>
                  {leafItem && (
                    <div className="mt-3 flex items-start justify-between gap-2 rounded-xl bg-raised/50 p-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-muted"><Glyph kind={leafItem.kind} />{KIND_STYLE[leafItem.kind].label}</div>
                        <div className="font-medium text-ink [overflow-wrap:anywhere]">{leafItem.label}</div>
                        {leafItem.sub && <div className="text-xs text-muted [overflow-wrap:anywhere]">{leafItem.sub}</div>}
                        {leafItem.href && <Link to={leafItem.href} className="mt-1 inline-flex items-center gap-1 text-sm text-accent hover:underline max-sm:min-h-11">Open page<ArrowUpRight className="size-3.5" /></Link>}
                      </div>
                      <button type="button" aria-label="Dismiss" onClick={() => setLeaf(null)} className="grid size-7 shrink-0 place-items-center rounded-full text-faint hover:text-ink max-sm:size-11"><X className="size-4" /></button>
                    </div>
                  )}
                </div>
                {built.groups.length === 0 && <p className="p-4 text-sm text-muted">No connections are recorded for this {st.label.toLowerCase()} in the indexes.</p>}
                {built.groups.map((g, gi) => {
                  const n = built.counts[gi], hidden = g.items.length - n;
                  return (
                    <section key={g.key} className="border-b border-line p-2 last:border-b-0" aria-label={g.title}>
                      <h3 className="label flex items-baseline justify-between gap-2 px-2 pb-1 pt-2">
                        <span>{g.title}</span><span className="shrink-0 font-medium normal-case tracking-normal tabular-nums">{hidden > 0 ? `${n} of ${nf(g.items.length)}` : nf(g.items.length)}{g.hint ? ` · ${g.hint}` : ""}</span>
                      </h3>
                      <ul>
                        {g.items.slice(0, n).map((it) => {
                          const body = (
                            <>
                              <Glyph kind={it.kind} className="mt-1 max-sm:mt-0" />
                              <span className="min-w-0 flex-1"><span className="block text-sm text-ink [overflow-wrap:anywhere] group-hover:text-accent">{it.label}</span>{it.sub && <span className="block text-xs [overflow-wrap:anywhere] text-muted">{it.sub}</span>}</span>
                            </>
                          );
                          return (
                            <li key={nid(it.kind, it.id)}>
                              {it.kind === "chapter"
                                ? (it.href ? <Link to={it.href} className={ROW}>{body}</Link> : <div className={ROW}>{body}</div>)
                                : <button type="button" className={ROW} onClick={() => go(it.kind as Kind, it.id)}>{body}</button>}
                            </li>
                          );
                        })}
                      </ul>
                      {hidden > 0 && (built.capped
                        ? <p className="px-2 pb-2 pt-1 text-xs text-muted">{nf(hidden)} more are not drawn: the graph holds at most {MAX_NODES} items. Open the page for all of them.</p>
                        : <button type="button" onClick={() => more(g.key)} className="btn btn-sm mx-2 mb-1 mt-1 max-sm:h-11">Show {nf(Math.min(STEP, hidden))} more of {nf(hidden)}</button>)}
                    </section>
                  );
                })}
              </div>
            )}
        </aside>
      </div>
      <p className="mt-3 max-w-4xl text-xs text-faint">
        Select any item to make it the new centre. To zoom, use the buttons, pinch, or hold Ctrl (⌘ on a Mac) while scrolling; drag the background to move the picture. On a touch screen, two fingers move and zoom.
        Every connection comes from the corpus indexes: citations, speakers, recipients, places and dates. A recording that the archive keeps in two transcript files appears once.
      </p>
      {landing && <Starts />}
    </Page>
  );
}

export default function ConstellationPage() {
  const { kind, id } = useParams();
  const landing = !kind || !id;
  const cites = useCiteCounts();
  // the landing page opens on the verse the corpus cites most often
  const top = useMemo(() => { let best: string | null = null, n = 0; for (const [v, c] of Object.entries(cites.data ?? {})) if (c > n) { best = v; n = c; } return best; }, [cites.data]);
  if (!landing && !isKind(kind)) {
    return (
      <Page wide>
        <PageHeader eyebrow="Explore" title="Constellation" lede={`“${kind}” is not something a constellation can be drawn around.`} />
        <Link to={toConstellation()} className="btn"><Orbit className="size-4" />Open the constellation</Link>
      </Page>
    );
  }
  const centre: Centre | null = landing ? (top ? { kind: "verse", id: top } : null) : { kind: kind as Kind, id: id as string };
  if (!centre) {
    return (
      <Page wide>
        <PageHeader eyebrow="Explore" title="Constellation" lede={LEDE} />
        {cites.isLoading ? <Loading label="Finding the most-cited verse…" /> : <ErrorState error={cites.error ?? "The citation counts have not been generated yet."} />}
      </Page>
    );
  }
  return <Ego kind={centre.kind} id={centre.id} landing={landing} />;
}
