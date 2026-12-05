import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, ChevronRight, Orbit, Search, Shuffle, Waypoints, X } from "lucide-react";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { useBooks, useCiteCounts, useLectureMap, useLectures, useLetterMap, useLetters, usePerson, usePlaces, useVerseChapter, useXref } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionKey, fmtDate, fold, to, verseBook, verseLabel } from "@/lib/refs";
import { inLens, useTimeLens } from "@/lib/store";
import { cn } from "@/lib/cn";
import { ForceGraph, type FGHandle, type FGLink, type FGNode, type FGNote } from "./ForceGraph";
import {
  KIND_STYLE, clip, isKind, prettySlug, toConstellation, toPeopleNetwork, useDaysWhen, useLecturesWhen, useLettersWhen, usePeopleNet, usePersonPlace, useRelated,
  type Kind, type NodeKind,
} from "./lib";

/* ---------------------------------------------------------------- model */
interface Item { kind: NodeKind; id: string; label: string; sub?: string; w: number; date?: string | null; href?: string }
interface Group { key: string; title: string; hint?: string; items: Item[] }
interface EgoData { loading: boolean; error: unknown; missing: boolean; title: string; sub: string; snippet?: string; facts: [string, string][]; href: string; groups: Group[] }

const nid = (kind: NodeKind, id: string) => `${kind}:${id}`;
const SHORT: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" };
const join = (...p: (string | null | undefined | false)[]) => p.filter(Boolean).join(" · ");
const DEFAULT_CAP = 24, STEP = 48, MAX_NODES = 250;
const NO_CAPS: Record<string, number> = {};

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

/** Display names for any entity, from whichever indexes are already loaded (falls back to the id). */
function useLabels() {
  const lectures = useLectureMap().data, letters = useLetterMap().data, places = usePlaces().data, names = usePersonPlace().data?.names;
  return useCallback((kind: Kind, id: string): string => {
    switch (kind) {
      case "verse": return verseLabel(id);
      case "talk": return lectures?.get(id)?.t ?? id;
      case "letter": { const l = letters?.get(id); return l ? `Letter to ${l.to}` : id; }
      case "person": return names?.[id] ?? prettySlug(id);
      case "place": return places?.find((p) => p.slug === id)?.name ?? prettySlug(id);
    }
  }, [lectures, letters, places, names]);
}

/** Everything directly connected to one entity, grouped by relation — all from the existing indexes. */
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

  return useMemo<EgoData>(() => {
    const base: EgoData = { loading: true, error: null, missing: false, title: "", sub: "", facts: [], href: "/", groups: [] };
    const fatal = lecRaw.error ?? letRaw.error;
    if (fatal) return { ...base, loading: false, error: fatal };
    if (!lectures || !letters) return base;
    const names = pp.data?.names ?? {};
    const placeMap = new Map((places.data ?? []).map((p) => [p.slug, p]));
    const talkItem = (lid: string, w = 1, note?: string): Item => { const l = lectures.get(lid); return { kind: "talk", id: lid, label: l?.t ?? lid, sub: join(l && fmtDate(l.d, SHORT), l?.loc, note), w, date: l?.d ?? null }; };
    const letterItem = (tid: string, w = 1): Item => { const l = letters.get(tid); return { kind: "letter", id: tid, label: l ? `Letter to ${l.to}` : tid, sub: join(l && fmtDate(l.d, SHORT), l?.loc), w, date: l?.d ?? null }; };
    const verseItem = (vid: string, w = 1, note?: string): Item => ({ kind: "verse", id: vid, label: verseLabel(vid), sub: note, w });
    const personItem = (slug: string, w = 1, note?: string, name?: string): Item => ({ kind: "person", id: slug, label: name ?? names[slug] ?? prettySlug(slug), sub: note, w });
    const placeItem = (slug: string, w = 1, note?: string): Item => ({ kind: "place", id: slug, label: placeMap.get(slug)?.name ?? prettySlug(slug), sub: note ?? placeMap.get(slug)?.country, w });
    const sameDay = (d: string | null, selfKind: "L" | "T"): Group | null => {
      const day = d ? days.data?.[d] : undefined;
      if (!d || !day) return null;
      const items = [...(day.L ?? []).filter((x) => selfKind !== "L" || x !== id).map((x) => talkItem(x)), ...(day.T ?? []).filter((x) => selfKind !== "T" || x !== id).map((x) => letterItem(x))];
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
      const chapterInfo = new Map<string, { code: string; book: string; title: string }>();
      for (const b of books.data ?? []) for (const c of b.chapters) chapterInfo.set(c.id, { code: b.code, book: b.title, title: c.title || (c.n ? `Chapter ${c.n}` : c.id) });
      const talks = [...segs.entries()].sort((x, y) => y[1] - x[1] || (lectures.get(x[0])?.d ?? "").localeCompare(lectures.get(y[0])?.d ?? ""));
      const groups: Group[] = [
        { key: "talks", title: "Talks that cite it", hint: "most passages first", items: talks.map(([lid, n]) => talkItem(lid, n, n > 1 ? `${n} passages` : undefined)) },
        { key: "related", title: "Often quoted together", hint: "strongest first", items: (related.data ?? []).map(([v, score, n]) => verseItem(v, score, `together in ${n} places`)) },
        { key: "letters", title: "Letters that cite it", items: [...new Set(lettersCiting)].map((t) => letterItem(t)) },
        { key: "chapters", title: "Book chapters that cite it", items: [...new Set(chapters)].map((c) => { const i = chapterInfo.get(c); return { kind: "chapter" as const, id: c, label: i?.title ?? c, sub: i?.book, w: 1, href: i ? to.proseChapter(i.code, c) : undefined }; }) },
        { key: "purports", title: "Purports that cite it", items: [...new Set(purports)].map((v) => verseItem(v, 1, "cited in its purport")) },
      ];
      const missing = !stub && !entries.length && !chapter.isLoading;
      return { loading: false, error: null, missing, title: verseLabel(id), sub: join(BOOK_TITLES[verseBook(id)], chapter.data?.title), snippet: stub?.tr,
        facts: [["Citations", nf(entries.length)], ["Talks", nf(segs.size)], ["Letters", nf(new Set(lettersCiting).size)], ["Quoted with", nf(related.data?.length ?? 0)]], href: to.verse(id), groups };
    }

    if (kind === "talk") {
      const l = lectures.get(id);
      if (!l) return { ...base, loading: false, missing: true };
      if (days.isLoading) return base;
      const day = sameDay(l.d, "L");
      const groups: Group[] = [
        { key: "verses", title: "Verses discussed", items: l.refs.map((v) => verseItem(v)) },
        { key: "speakers", title: "Also speaking", items: l.sp.map((s) => personItem(s)) },
        ...(l.place ? [{ key: "place", title: "Place", items: [placeItem(l.place)] }] : []),
        ...(day ? [day] : []),
      ];
      return { loading: false, error: null, missing: false, title: l.t, sub: join(fmtDate(l.d), l.loc, catLabel(l.cat)),
        facts: [["Words", nf(l.wc)], ["Segments", nf(l.ns)], ["Verses", nf(l.refs.length)], ["Speakers", nf(l.sp.length)]], href: to.lecture(id), groups };
    }

    if (kind === "letter") {
      const l = letters.get(id);
      if (!l) return { ...base, loading: false, missing: true };
      if (days.isLoading) return base;
      const day = sameDay(l.d, "T");
      const groups: Group[] = [
        { key: "to", title: "Written to", items: [personItem(l.toSlug, 1, undefined, l.to)] },
        ...(l.place ? [{ key: "place", title: "Written from", items: [placeItem(l.place)] }] : []),
        { key: "verses", title: "Verses cited", items: l.refs.map((v) => verseItem(v)) },
        ...(day ? [day] : []),
      ];
      return { loading: false, error: null, missing: false, title: `Letter to ${l.to}`, sub: join(fmtDate(l.d), l.loc), snippet: l.sn,
        facts: [["Words", nf(l.wc)], ["Verses", nf(l.refs.length)]], href: to.letter(id), groups };
    }

    if (kind === "person") {
      if (person.isLoading) return base;
      const p = person.data;
      if (!p) return { ...base, loading: false, missing: true };
      const co = new Map<string, number>(); const at = new Map<string, [number, number]>();
      for (const lid of p.lectureIds) {
        const l = lectures.get(lid); if (!l) continue;
        for (const s of l.sp) if (s !== id) co.set(s, (co.get(s) ?? 0) + 1);
        if (l.place) { const v = at.get(l.place) ?? [0, 0]; v[1]++; at.set(l.place, v); }
      }
      for (const tid of p.letterIds) { const l = letters.get(tid); if (l?.place) { const v = at.get(l.place) ?? [0, 0]; v[0]++; at.set(l.place, v); } }
      const groups: Group[] = [
        { key: "letters", title: `Letters to ${p.name}`, hint: "in order of writing", items: p.letterIds.map((t) => { const l = letters.get(t); const it = letterItem(t, l?.wc ?? 1); return l ? { ...it, label: fmtDate(l.d, SHORT), sub: join(`Letter to ${l.to}`, l.loc) } : it; }) },
        { key: "talks", title: `Talks with ${p.name}`, hint: "in order of date", items: p.lectureIds.map((t) => talkItem(t, lectures.get(t)?.wc ?? 1)) },
        { key: "co", title: "Most often speaks alongside", items: [...co.entries()].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([s, n]) => personItem(s, n, `${n} talk${n === 1 ? "" : "s"} together`)) },
        { key: "places", title: "Places", items: [...at.entries()].sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).slice(0, 8).map(([s, [a, b]]) => placeItem(s, a + b, join(a > 0 && `${a} letters sent from here`, b > 0 && `${b} talks`))) },
      ];
      return { loading: false, error: null, missing: false, title: p.name, sub: join(`${nf(p.letters)} letters`, `${nf(p.talks)} talks`),
        facts: [["Letters", nf(p.letters)], ["Talks", nf(p.talks)], ["First", fmtDate(p.first, { year: "numeric", month: "short" })], ["Last", fmtDate(p.last, { year: "numeric", month: "short" })]], href: to.person(id), groups };
    }

    // place
    if (places.isLoading || pp.isLoading) return base;
    const pl = placeMap.get(id);
    if (!pl) return { ...base, loading: false, missing: true };
    const talks = [...lectures.values()].filter((l) => l.place === id).sort((x, y) => y.wc - x.wc);
    const written = [...letters.values()].filter((l) => l.place === id).sort((x, y) => (y.d ?? "").localeCompare(x.d ?? ""));
    const groups: Group[] = [
      { key: "talks", title: "Talks given here", hint: "longest first", items: talks.map((l) => talkItem(l.id, l.wc)) },
      { key: "letters", title: "Letters written here", hint: "most recent first", items: written.map((l) => letterItem(l.id, l.wc)) },
      { key: "people", title: "People most connected", items: (pp.data?.places[id] ?? []).map(([s, a, b]) => personItem(s, a + b, join(a > 0 && `${a} letters from here`, b > 0 && `${b} talks here`))) },
    ];
    return { loading: false, error: null, missing: false, title: pl.name, sub: join(pl.country, pl.first && pl.last && `${pl.first.slice(0, 4)}–${pl.last.slice(0, 4)}`),
      facts: [["Talks", nf(pl.lectures)], ["Letters", nf(pl.letters)]], href: to.place(id), groups };
  }, [kind, id, lecRaw.error, letRaw.error, lectures, letters, xref.data, xref.isLoading, related.data, related.isLoading, chapter.data, chapter.isLoading, books.data, books.isLoading,
    person.data, person.isLoading, places.data, places.isLoading, days.data, days.isLoading, pp.data, pp.isLoading]);
}

/** Each group gets a wedge of the circle (wider for bigger groups); its nodes fill rings outwards, most important nearest the centre. */
function wedgeLayout(sizes: number[], spacing = 30, r0 = 98) {
  const out = sizes.map(() => ({ pts: [] as [number, number][], note: [0, 0] as [number, number] }));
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
    const mid = a0 + span / 2;
    out[g.i].note = [Math.cos(mid) * (rOut + 36), Math.sin(mid) * (rOut + 30)];
    a0 += span + gap;
  });
  return out;
}

/* ---------------------------------------------------------------- the ego graph page */
function Ego({ kind, id }: { kind: Kind; id: string }) {
  const navigate = useNavigate();
  const graph = useRef<FGHandle>(null);
  const lens = useTimeLens();
  const labelOf = useLabels();
  const ego = useEgo(kind, id);
  const cid = nid(kind, id);
  const [trail, setTrail] = useState<{ kind: Kind; id: string }[]>([]);
  const [capState, setCapState] = useState<{ ent: string; caps: Record<string, number> }>({ ent: "", caps: NO_CAPS });
  const [leaf, setLeaf] = useState<string | null>(null);
  const caps = capState.ent === cid ? capState.caps : NO_CAPS;

  // breadcrumb trail of where the reader has been: revisiting an entry rewinds to it
  useEffect(() => {
    setTrail((tr) => { const i = tr.findIndex((e) => e.kind === kind && e.id === id); return i >= 0 ? tr.slice(0, i + 1) : [...tr, { kind, id }].slice(-14); });
    setLeaf(null);
  }, [kind, id]);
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
    groups.forEach((g, gi) => {
      const vis = g.items.slice(0, counts[gi]);
      const hi = Math.max(...vis.map((i) => i.w), 1e-9), lo = Math.min(...vis.map((i) => i.w));
      vis.forEach((it, j) => {
        const st = KIND_STYLE[it.kind], k = nid(it.kind, it.id), [tx, ty] = lay[gi].pts[j];
        nodes.push({ id: k, label: it.label, sub: it.sub, r: hi === lo ? 6.5 : 4.5 + 5.5 * Math.sqrt(it.w / hi), color: st.color, shape: st.shape, hollow: st.hollow, tx, ty });
        links.push({ s: cid, t: k, w: 1 });
        byNid.set(k, it);
        if (it.date !== undefined) dates.set(k, it.date);
      });
      const hidden = g.items.length - vis.length;
      if (hidden > 0) { const [tx, ty] = lay[gi].pts[vis.length]; nodes.push({ id: `more:${g.key}`, label: `+${hidden > 999 ? `${Math.round(hidden / 100) / 10}k` : hidden}`, sub: `Show more of “${g.title}”`, r: 13, color: "--muted", more: true, tx, ty }); }
      notes.push({ x: lay[gi].note[0], y: lay[gi].note[1], text: hidden > 0 ? `${g.title} · ${vis.length} of ${nf(g.items.length)}` : `${g.title} · ${g.items.length}` });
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

  const lensOn = !!(lens.from || lens.to);
  const nodeAlpha = useMemo(() => (lensOn ? (k: string) => { const d = shown.dates.get(k); return d === undefined || inLens(d, lens) ? 1 : 0.22; } : undefined), [lensOn, lens, shown]);
  const kindsShown = useMemo(() => { const s = new Set<NodeKind>([kind]); for (const it of shown.byNid.values()) s.add(it.kind); return (Object.keys(KIND_STYLE) as NodeKind[]).filter((k) => s.has(k)); }, [shown, kind]);
  const leafItem = leaf ? built.byNid.get(leaf) : undefined;
  const prev = trail.length > 1 ? trail[trail.length - 2] : null;
  const st = KIND_STYLE[kind];
  const title = ego.title || labelOf(kind, id);

  return (
    <Page wide className="py-6">
      <header className="mb-4">
        <nav className="mb-2 flex flex-wrap items-center gap-1 text-sm text-muted" aria-label="Breadcrumb">
          <Link to={toConstellation()} className="hover:text-accent">Constellation</Link>
          <ChevronRight className="size-3.5 text-faint" aria-hidden />
          <span className="text-ink">{st.label}</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><Glyph kind={kind} />Constellation of a {st.label.toLowerCase()}</div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
            {ego.sub && <p className="mt-1 text-muted">{ego.sub}</p>}
          </div>
          <Link to={ego.href} className={cn("inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink", (ego.loading || ego.missing) && "pointer-events-none opacity-50")} aria-disabled={ego.loading || ego.missing}>
            Open page<ArrowUpRight className="size-4" />
          </Link>
        </div>
      </header>

      <nav aria-label="Where you have been" className="scrollbar-thin mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
        <button type="button" disabled={!prev} onClick={() => prev && go(prev.kind, prev.id)} aria-label="Back to the previous centre"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-ink disabled:opacity-40">
          <ArrowLeft className="size-4" />Back
        </button>
        {trail.map((e, i) => {
          const last = i === trail.length - 1;
          return (
            <span key={`${e.kind}:${e.id}`} className="flex shrink-0 items-center gap-1.5">
              {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
              <button type="button" disabled={last} aria-current={last ? "page" : undefined} onClick={() => go(e.kind, e.id)}
                className={cn("inline-flex max-w-52 items-center gap-1.5 rounded-full border px-2.5 py-1 text-sm", last ? "border-accent/50 bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:text-ink")}>
                <Glyph kind={e.kind} /><span className="truncate">{labelOf(e.kind, e.id)}</span>
              </button>
            </span>
          );
        })}
      </nav>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card relative overflow-hidden">
          <ForceGraph ref={graph} layout="target" nodes={shown.nodes} links={shown.links} notes={shown.notes} centerId={shown.cid} spawnFrom={shown.cid} selectedId={leaf}
            nodeAlpha={nodeAlpha} labelMinR={7} onNodeClick={onNode}
            ariaLabel={`Constellation around ${title}: ${shown.nodes.length - 1} connected items in ${shown.groups.length} groups. The same connections are listed beside the graph.`}
            className="h-[58vh] min-h-[380px] w-full lg:h-[72vh] lg:max-h-[800px]" />
          <ul className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-x-3 gap-y-1 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur" aria-label="Legend">
            {kindsShown.map((k) => <li key={k} className="flex items-center gap-1.5"><Glyph kind={k} />{KIND_STYLE[k].label}</li>)}
          </ul>
          {ego.loading && <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-muted">Gathering connections…</div>}
          {lensOn && <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-accent-soft px-2.5 py-1 text-xs text-accent">items outside the time lens are faded</div>}
        </div>

        <aside className="card flex min-h-0 flex-col overflow-hidden lg:max-h-[800px] lg:h-[72vh]">
          {ego.error ? <div className="p-4"><ErrorState error={ego.error} /></div>
            : ego.missing ? <div className="p-6 text-sm text-muted">Nothing in the corpus matches this {st.label.toLowerCase()}. <Link to={toConstellation()} className="text-accent underline">Pick another starting point</Link>.</div>
            : ego.loading ? <Loading label="Gathering connections…" />
            : (
              <div className="scrollbar-thin min-h-0 flex-1 overflow-auto">
                <div className="border-b border-line p-4">
                  {ego.snippet && <p className="font-serif text-[15px] leading-relaxed text-ink">{clip(ego.snippet, 260)}</p>}
                  <dl className={cn("grid grid-cols-2 gap-2", ego.snippet && "mt-3")}>
                    {ego.facts.map(([k, v]) => <div key={k} className="rounded-xl bg-raised/60 px-3 py-2"><dt className="text-xs text-faint">{k}</dt><dd className="font-display text-lg tabular-nums text-ink">{v}</dd></div>)}
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    <Link to={ego.href} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Open page<ArrowUpRight className="size-4" /></Link>
                    {kind === "verse" && <VerseRef id={id} className="text-sm">Peek at the verse</VerseRef>}
                    {kind === "person" && <Link to={toPeopleNetwork()} className="inline-flex items-center gap-1 text-muted hover:text-accent"><Waypoints className="size-4" />People network</Link>}
                  </div>
                  {leafItem && (
                    <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-books/40 bg-books/10 p-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-muted"><Glyph kind={leafItem.kind} />{KIND_STYLE[leafItem.kind].label}</div>
                        <div className="truncate font-medium text-ink">{leafItem.label}</div>
                        {leafItem.sub && <div className="truncate text-xs text-muted">{leafItem.sub}</div>}
                        {leafItem.href && <Link to={leafItem.href} className="mt-1 inline-flex items-center gap-1 text-sm text-accent hover:underline">Open page<ArrowUpRight className="size-3.5" /></Link>}
                      </div>
                      <button type="button" aria-label="Dismiss" onClick={() => setLeaf(null)} className="text-faint hover:text-ink"><X className="size-4" /></button>
                    </div>
                  )}
                </div>
                {built.groups.length === 0 && <p className="p-4 text-sm text-muted">No connections are recorded for this {st.label.toLowerCase()} in the indexes.</p>}
                {built.groups.map((g, gi) => {
                  const n = built.counts[gi], hidden = g.items.length - n;
                  return (
                    <section key={g.key} className="border-b border-line p-2 last:border-b-0" aria-label={g.title}>
                      <h2 className="flex items-baseline justify-between gap-2 px-2 pb-1 pt-2 text-xs font-medium uppercase tracking-wider text-faint">
                        <span>{g.title}</span><span className="shrink-0 tabular-nums normal-case tracking-normal">{hidden > 0 ? `${n} of ${nf(g.items.length)}` : nf(g.items.length)}{g.hint ? ` · ${g.hint}` : ""}</span>
                      </h2>
                      <ul>
                        {g.items.slice(0, n).map((it) => {
                          const body = (
                            <>
                              <Glyph kind={it.kind} className="mt-1" />
                              <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink group-hover:text-accent">{it.label}</span>{it.sub && <span className="block truncate text-xs text-muted">{it.sub}</span>}</span>
                            </>
                          );
                          const cls = "group flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent";
                          return (
                            <li key={nid(it.kind, it.id)}>
                              {it.kind === "chapter"
                                ? (it.href ? <Link to={it.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>)
                                : <button type="button" className={cls} onClick={() => go(it.kind as Kind, it.id)}>{body}</button>}
                            </li>
                          );
                        })}
                      </ul>
                      {hidden > 0 && (
                        <button type="button" onClick={() => more(g.key)} disabled={built.capped} className="mx-2 mb-1 mt-1 rounded-full border border-line px-3 py-1 text-xs text-muted hover:text-accent disabled:opacity-50">
                          {built.capped ? `+${nf(hidden)} more — the graph shows at most ${MAX_NODES}; open the page for all` : `Show ${nf(Math.min(STEP, hidden))} more of ${nf(hidden)}`}
                        </button>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
        </aside>
      </div>
      <p className="mt-3 text-xs text-faint">Select any item to make it the new centre. Drag to pan, scroll or pinch to zoom, drag an item to move it. Every connection comes from the corpus indexes: citations, speakers, recipients, places and dates.</p>
    </Page>
  );
}

/* ---------------------------------------------------------------- picker */
interface Pick { kind: Kind; id: string; label: string; sub?: string }
const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();

function PickGrid({ title, items }: { title: string; items: Pick[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-8">
      <h2 className="mb-3 font-display text-xl font-semibold text-ink">{title}</h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((p) => (
          <li key={nid(p.kind, p.id)}>
            <Link to={toConstellation(p.kind, p.id)} className="group flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 transition-colors hover:border-accent/50">
              <Glyph kind={p.kind} className="mt-1.5" />
              <span className="min-w-0"><span className="block truncate text-ink group-hover:text-accent">{p.label}</span>{p.sub && <span className="block truncate text-xs text-muted">{p.sub}</span>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Picker() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const f = fold(q.trim()), active = f.length >= 2;
  const cites = useCiteCounts(), net = usePeopleNet(), places = usePlaces();
  const lec = useLecturesWhen(active), letters = useLettersWhen(active);
  const verses = useMemo(() => Object.entries(cites.data ?? {}).sort((a, b) => b[1] - a[1]), [cites.data]);

  const toVerse = ([id, n]: [string, number]): Pick => ({ kind: "verse", id, label: verseLabel(id), sub: `cited ${nf(n)} times` });
  const featured = useMemo(() => ({
    verses: verses.slice(0, 12).map(toVerse),
    people: (net.data?.nodes ?? []).slice(0, 12).map((n): Pick => ({ kind: "person", id: n.id, label: n.name, sub: `${nf(n.letters)} letters · ${nf(n.talks)} talks` })),
    places: (places.data ?? []).slice(0, 12).map((p): Pick => ({ kind: "place", id: p.slug, label: p.name, sub: `${nf(p.lectures)} talks · ${nf(p.letters)} letters` })),
  }), [verses, net.data, places.data]);

  const found = useMemo(() => {
    if (!active) return null;
    const nq = norm(q);
    return {
      verses: verses.filter(([id]) => { const l = norm(verseLabel(id)); return l.startsWith(nq) || l.includes(` ${nq}`) || norm(id).startsWith(nq); }).slice(0, 8).map(toVerse),
      people: (net.data?.nodes ?? []).filter((n) => fold(n.name).includes(f)).slice(0, 8).map((n): Pick => ({ kind: "person", id: n.id, label: n.name, sub: `${nf(n.letters)} letters · ${nf(n.talks)} talks` })),
      places: (places.data ?? []).filter((p) => fold(p.name).includes(f)).slice(0, 8).map((p): Pick => ({ kind: "place", id: p.slug, label: p.name, sub: p.country })),
      talks: (lec.data ?? []).filter((l) => fold(l.t).includes(f) || fold(l.loc ?? "").includes(f) || (l.d ?? "").startsWith(f)).sort((a, b) => b.wc - a.wc).slice(0, 8)
        .map((l): Pick => ({ kind: "talk", id: l.id, label: l.t, sub: join(fmtDate(l.d, SHORT), l.loc) })),
      letters: (letters.data ?? []).filter((l) => fold(l.to).includes(f) || (l.d ?? "").startsWith(f)).sort((a, b) => b.wc - a.wc).slice(0, 8)
        .map((l): Pick => ({ kind: "letter", id: l.id, label: `Letter to ${l.to}`, sub: join(fmtDate(l.d, SHORT), l.loc) })),
    };
  }, [active, q, f, verses, net.data, places.data, lec.data, letters.data]);
  const nothing = found && !found.verses.length && !found.people.length && !found.places.length && !found.talks.length && !found.letters.length;
  const surprise = () => {
    const pool = [...featured.verses, ...featured.people, ...featured.places];
    if (pool.length) { const p = pool[Math.floor(Math.random() * pool.length)]; navigate(toConstellation(p.kind, p.id)); }
  };

  return (
    <Page>
      <PageHeader eyebrow="Explore" title="Constellation"
        lede="Start from any verse, talk, letter, person or place and see everything it touches. Select a neighbour and it becomes the new centre — wander as far as you like."
        actions={<>
          <button type="button" onClick={surprise} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-ink"><Shuffle className="size-4" />Surprise me</button>
          <Link to={toPeopleNetwork()} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-ink"><Waypoints className="size-4" />People network</Link>
        </>} />
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4">
        <Search className="size-5 shrink-0 text-faint" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus aria-label="Find a starting point" placeholder="Bg 2.13, Tamāla Kṛṣṇa, Vṛndāvana, a talk title, a recipient, 1973-07…"
          className="h-13 w-full min-w-0 bg-transparent py-3.5 text-base text-ink outline-none placeholder:text-faint" />
        {q && <button type="button" aria-label="Clear" onClick={() => setQ("")} className="text-faint hover:text-ink"><X className="size-5" /></button>}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        {(Object.keys(KIND_STYLE) as NodeKind[]).map((k) => <li key={k} className="flex items-center gap-1.5"><Glyph kind={k} />{KIND_STYLE[k].plural}</li>)}
      </ul>
      {found ? (
        <>
          {nothing && ((lec.isLoading || letters.isLoading) ? <Loading label="Searching talks and letters…" /> : <Empty>Nothing matches “{q.trim()}”. Try a verse reference, a name or a place.</Empty>)}
          <PickGrid title="Verses" items={found.verses} />
          <PickGrid title="People" items={found.people} />
          <PickGrid title="Places" items={found.places} />
          <PickGrid title="Talks" items={found.talks} />
          <PickGrid title="Letters" items={found.letters} />
        </>
      ) : (
        <>
          {(cites.isLoading || net.isLoading || places.isLoading) && <Loading />}
          <PickGrid title="Most-cited verses" items={featured.verses} />
          <PickGrid title="People closest to the record" items={featured.people} />
          <PickGrid title="Places" items={featured.places} />
        </>
      )}
    </Page>
  );
}

export default function ConstellationPage() {
  const { kind, id } = useParams();
  if (!kind || !id) return <Picker />;
  if (!isKind(kind)) {
    return (
      <Page>
        <PageHeader eyebrow="Explore" title="Constellation" lede={`“${kind}” is not something a constellation can be drawn around.`} />
        <Link to={toConstellation()} className="inline-flex items-center gap-1.5 text-accent underline"><Orbit className="size-4" />Pick a starting point</Link>
      </Page>
    );
  }
  return <Ego kind={kind} id={id} />;
}
