import { memo, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import * as d3 from "d3";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, FileJson, MapPin, Mic, Sparkles, Waypoints } from "lucide-react";
import { getJSON, indexUrl, useLectureMap, useLectures, useLetterMap, useLetters, usePerson } from "@/lib/data";
import { kgTo, kgUrl } from "@/lib/kg";
import { catLabel, to, verseLabel } from "@/lib/refs";
import type { LectureStub, LetterStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Empty, ErrorState, NotFoundState, Page, PageHeader, Stat, isNotFound, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { s4To } from "@/lib/stage4";
import { talkKindColor } from "@/features/lectures/lib";
import { NODE_MIN_ITEMS } from "@/features/network/lib";
import { NetworkPartners } from "@/features/network/Partners";
import { KgNotice } from "@/features/kg/KgNotice";
import { CITED_VERSE, ChartTip, ConstellationLink, Holding, SectionTitle, Segmented, TallLoading, VirtualGrid } from "./parts";
import { LetterCard } from "./LetterCard";
import {
  KIND_LABEL, MONTHS, activeYears, addressParts, byDate, dateParts, inLensLoose, isFullDate, isJointAddress, letterDate, monthKey, nameKeyStrict, niceDate, plural,
  sameSpelling, talkLooseDate, tint, useFilters, useWidth,
} from "./lib";
import { layerOf, useLettersWithoutLayer, type LayerState } from "./layer";

/* =====================================================================================
   One person: the letters written to them and the talks in which they are heard.
   What the numbers cover — one rule for the whole page:
   · the time lens narrows everything (stats, portrait, tabs, list); the chart keeps every year and dims what lies outside;
     wherever a number is narrowed, the figure for all years stands beside it;
   · a recording kept in two transcript files is counted and listed once;
   · a letter addressed to several people is on the page of each of them (the people index lists it there).
   ===================================================================================== */

type Item = { kind: "T"; id: string; d: string | null; letter?: LetterStub } | { kind: "L"; id: string; d: string | null; talk?: LectureStub };
type TypeKey = "all" | "letters" | "talks";
type Lens = ReturnType<typeof useLensFilter>;
interface TallyRow { key: string; label: string; n: number; href?: string }
const C = { letters: "var(--c-letters)", talks: "var(--c-lectures)" };

function tally<X>(list: X[], of: (x: X) => { key: string; label: string; href?: string } | null): TallyRow[] {
  const m = new Map<string, TallyRow>();
  for (const x of list) { const k = of(x); if (!k) continue; const r = m.get(k.key); if (r) r.n++; else m.set(k.key, { ...k, n: 1 }); }
  return [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}
const split = (list: Item[]) => { let T = 0; for (const it of list) if (it.kind === "T") T++; return { T, L: list.length - T }; };

/* The questions a person asked, in the two lists that keep them: the Q&A list (the questions as the transcripts record
   them) and the Question atlas (AI-extracted). Each list's small index file says how many each person asked once its
   generator writes that — `people: { slug: n }` in index/qa/index.json and in kg/asked/index.json (asked of the builders
   of the two generators: findings A10b-07 and A5b-32). Until a file carries the numbers its line is not shown: the
   numbers are otherwise only inside the year files (20 MB), and a link without a number would lead to an empty list for
   almost half of the people who speak in the talks. Only speakers ask, so only their pages read the two files; these
   are the same cache entries as useQaIndex() and useKgAskedIndex(). */
type PerPerson = { people?: Record<string, number> };
interface Asked { talks: number; atlas: number; settled: boolean }
function useAsked(slug: string, speaks: boolean): Asked {
  const qa = useQuery({ queryKey: ["index", "qa/index.json"], queryFn: () => getJSON<PerPerson>(indexUrl("qa/index.json")), enabled: speaks, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const atlas = useQuery({ queryKey: ["kg", "asked/index.json"], queryFn: () => getJSON<PerPerson>(kgUrl("asked/index.json")), enabled: speaks, staleTime: Infinity, retry: 0 });
  const n = (d: PerPerson | undefined) => { const v = d?.people?.[slug]; return typeof v === "number" && v > 0 ? v : 0; };
  return { talks: n(qa.data), atlas: n(atlas.data), settled: !speaks || (!qa.isLoading && !atlas.isLoading) };
}

export default function PersonPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const person = usePerson(slug);
  const letterList = useLetters(), talkList = useLectures();
  const letters = useLetterMap();
  const talks = useLectureMap();
  const [sp, setParams] = useFilters();
  const type = (["letters", "talks"].includes(sp.get("type") ?? "") ? sp.get("type") : "all") as TypeKey;
  const order = sp.get("order") === "new" ? "new" : "old";
  const month = sp.get("m");
  const p = person.data;
  const lens = useLensFilter();
  const layer = useLettersWithoutLayer();

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (!p) return out;
    for (const id of p.letterIds ?? []) { const l = letters.data?.get(id); out.push({ kind: "T", id, d: letterDate({ id, d: l?.d ?? null, dp: l?.dp }), letter: l }); }
    const listed = new Set(p.lectureIds ?? []);
    for (const id of p.lectureIds ?? []) {
      const t = talks.data?.get(id);
      if (t?.dupOf && listed.has(t.dupOf)) continue;            // the second transcript file of a recording that is already here
      out.push({ kind: "L", id, d: t ? talkLooseDate(t) : null, talk: t });
    }
    return out.sort((a, b) => byDate(a.d, b.d) || a.id.localeCompare(b.id));
  }, [p, letters.data, talks.data]);
  const seen = useMemo(() => (lens.active ? items.filter((it) => inLensLoose(it.d, lens)) : items), [items, lens]);      // inside the time lens
  const scope = useMemo(() => (month ? seen.filter((it) => monthKey(it.d) === month) : seen), [seen, month]);              // … and the chosen month
  const feed = useMemo(() => {
    const f = type === "all" ? scope : scope.filter((it) => (type === "letters") === (it.kind === "T"));
    return order === "new" ? [...f].reverse() : f;
  }, [scope, type, order]);
  const total = useMemo(() => split(items), [items]);
  const inLens = useMemo(() => split(seen), [seen]);
  const tab = useMemo(() => split(scope), [scope]);

  // the portrait: drawn from what the time lens leaves
  const portrait = useMemo<PortraitData>(() => {
    const ls = seen.flatMap((it) => (it.kind === "T" && it.letter ? [{ d: it.d, l: it.letter }] : []));
    const ts = seen.flatMap((it) => (it.kind === "L" && it.talk ? [it.talk] : []));
    // a letter known only to its year or month sorts at the start of that period, so it cannot say which letter came first
    const full = ls.filter((x) => isFullDate(x.d));
    const dated = full.length ? full : ls.filter((x) => dateParts(x.d));
    let words = 0; for (const x of ls) words += x.l.wc;
    const cited = new Map<string, number>(); let citing = 0;
    for (const x of ls) { if (x.l.refs.length) citing++; for (const v of x.l.refs) cited.set(v, (cited.get(v) ?? 0) + 1); }
    return {
      words, first: dated[0], last: dated.length > 1 ? dated[dated.length - 1] : undefined,
      longest: ls.length > 2 ? ls.reduce((a, b) => (b.l.wc > a.l.wc ? b : a)) : undefined,
      from: tally(ls, (x) => (x.l.loc ? { key: x.l.place ?? `~${x.l.loc}`, label: x.l.loc, href: x.l.place ? to.place(x.l.place) : undefined } : null)),
      verses: [...cited].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), citing,
      occasions: tally(ts, (t) => ({ key: t.cat, label: catLabel(t.cat) })),
      heardAt: tally(ts, (t) => (t.loc ? { key: t.place ?? `~${t.loc}`, label: t.loc, href: t.place ? to.place(t.place) : undefined } : null)),
    };
  }, [seen]);

  // how the letters of this person are filed (all years)
  const filing = useMemo(() => {
    if (!p || !letters.data || isJointAddress(p.name)) return null;
    const own = new Set(p.letterIds ?? []);
    let shared = 0, underOther = 0;
    for (const id of own) { const l = letters.data.get(id); if (!l || !isJointAddress(l.to)) continue; shared++; if (l.toSlug !== p.slug) underOther++; }
    // letters that name this person inside an address the index keeps as one entry, and so are not on this page
    const keys = new Set([p.name, ...(p.aliases ?? [])].map(nameKeyStrict).filter(Boolean));
    const inGroups: LetterStub[] = [];
    for (const l of letters.data.values()) {
      if (own.has(l.id) || !isJointAddress(l.to)) continue;
      if (addressParts(l.to).some((part) => keys.has(nameKeyStrict(part)))) inGroups.push(l);
    }
    inGroups.sort((a, b) => byDate(letterDate(a), letterDate(b)) || a.id.localeCompare(b.id));
    return { shared, underOther, inGroups };
  }, [p, letters.data]);
  const bare = useMemo(() => (p && layer.none ? (p.letterIds ?? []).filter((id) => layer.none!.has(id)).length : 0), [p, layer.none]);
  const asked = useAsked(slug, (p?.lectureIds?.length ?? p?.talks ?? 0) > 0);

  if (person.isLoading) return <Holding label="Finding this person…" />;
  if (person.error || !p) {
    // a name that matches nobody: the one "not found" answer; a request that failed: said so, with "Try again" (A9a-12, A9a-15)
    if (!person.error || isNotFound(person.error)) return <Page wide><NotFoundState thing="Person" id={slug} crumbs={[{ label: "People", to: to.people() }, { label: slug }]} back={{ label: "All people", to: to.people() }} /></Page>;
    return (
      <Page wide>
        <PageHeader crumbs={[{ label: "People", to: to.people() }, { label: slug }]} title="This person could not be loaded" />
        <ErrorState error={person.error ?? new Error("No record for this person")} />
        <Link to={to.people()} className="mt-6 inline-flex items-center gap-2 text-accent hover:underline"><ArrowLeft className="size-4" />Back to people</Link>
      </Page>
    );
  }
  const nLetters = p.letterIds?.length ?? p.letters; const nFiles = p.lectureIds?.length ?? p.talks;
  const years = activeYears(p);
  // both lists are needed before anything can be counted honestly (dates, duplicate recordings); the portrait is drawn
  // once, with the questions the person asked, so nothing in it moves afterwards
  const ready = !((nLetters > 0 && !letters.data && !letterList.isError) || (nFiles > 0 && !talks.data && !talkList.isError)) && asked.settled;
  const nTalks = ready ? total.L : nFiles;
  const twice = nFiles - nTalks;                          // transcript files that repeat a recording already counted
  const monthLabel = month ? `${MONTHS[+month.slice(5) - 1] ?? ""} ${month.slice(0, 4)}` : "";
  const ofAll = (n: number) => (lens.active && ready ? <>of {nf(n)} in all years</> : undefined);
  const places = portrait.from.length;
  const showFiling = !!filing && (filing.shared > 0 || filing.inGroups.length > 0);

  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Letters", to: to.letters() }, { label: "People", to: to.people() }, { label: p.name }]}
        eyebrow={p.kind ? KIND_LABEL[p.kind] : nLetters > 0 && nFiles > 0 ? "Correspondent & voice in the talks" : nLetters > 0 ? "Correspondent" : "Voice in the talks"}
        title={p.name}
        lede={p.aliases?.length ? <span className="text-base">Also appears as {p.aliases.map((a, i) => <span key={a}>{i > 0 && ", "}<span className="text-ink">{a}</span></span>)}</span> : undefined}
        actions={<>
          {/* the words of the letters addressed to them, on the search page (?to=<slug>, search's A4a-36) */}
          {nLetters > 0 && <Link to={`/search?to=${encodeURIComponent(p.slug)}`} className="btn btn-sm" data-search-to>Search their letters<span className="sr-only">: the letters to {p.name}</span></Link>}
          <BookmarkButton kind="person" id={p.slug} title={p.name} href={to.person(p.slug)} />
        </>}
      />

      <LensBanner className="mb-4" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="letters" label="Letters received" value={nf(lens.active && ready ? inLens.T : nLetters)}
          sub={ofAll(nLetters) ?? (nLetters > 0 ? <Link to={`${to.letters()}?to=${encodeURIComponent(p.slug)}`} className="hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Open in the letter explorer →</Link> : undefined)} />
        <Stat tone="lectures" label="Talks with their voice" value={nf(lens.active && ready ? inLens.L : nTalks)}
          sub={ofAll(nTalks) ?? (twice > 0 ? `${nf(nFiles)} transcript files; each recording counted once` : nTalks > 0 ? "Recorded talks & conversations" : undefined)} />
        <Stat label={lens.active ? "In the record · all years" : "In the record"} value={years ?? "—"} sub={p.first && p.last ? `${niceDate(p.first, true)} → ${niceDate(p.last, true)}` : undefined} />
        {nLetters > 0
          ? <Stat label="Words written to them" value={ready ? nf(portrait.words) : "—"} sub={ready && places > 0 ? `from ${plural(places, "place")}${lens.active ? " in this period" : ""}` : undefined} />
          : <Stat label="Heard at" value={ready ? plural(portrait.heardAt.length, "place") : "—"} sub={ready && portrait.heardAt[0] ? `most often ${portrait.heardAt[0].label}` : undefined} />}
      </div>

      {/* from the person to the maps that show them among the others (the network holds whoever has at least three items);
          on a phone the two links say less, so that they share one row */}
      <nav aria-label="This person on the maps" className="mt-3 flex min-h-6 flex-wrap items-center gap-x-5 gap-y-1 px-1">
        <ConstellationLink kind="person" id={p.slug}><span className="max-sm:hidden">Explore their constellation</span><span className="sm:hidden">Their constellation</span></ConstellationLink>
        {ready && nLetters + nTalks >= NODE_MIN_ITEMS && (
          <Link to={`${to.network()}?p=${encodeURIComponent(p.slug)}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent max-sm:min-h-11">
            <Waypoints className="size-4 shrink-0" aria-hidden /><span className="max-sm:hidden">See in the network</span><span className="sm:hidden">In the network</span>
          </Link>
        )}
      </nav>
      <NetworkPartners slug={p.slug} talks={nFiles} lensOn={lens.active} />

      {!ready ? <TallLoading label="Collecting letters and talks…" /> : (
        <>
          <Portrait p={portrait} lensOn={lens.active} letters={inLens.T} talks={inLens.L}
            asked={asked.talks > 0 || asked.atlas > 0 ? { talks: asked.talks, atlas: asked.atlas, qa: `${to.qa()}?who=${encodeURIComponent(p.slug)}`, inAtlas: `${kgTo.asked()}?who=${encodeURIComponent(p.slug)}` } : undefined} />
          <ActivityTimeline items={items} lens={lens} month={month} onMonth={(m) => setParams({ m })} />

          {(showFiling || bare > 0) && (
            <section aria-label="How these letters are filed" className="card mt-3 space-y-2 p-4 text-sm leading-relaxed text-muted">
              {filing && filing.shared > 0 && (
                <p>
                  <b className="font-semibold text-ink">Shared letters.</b>{" "}
                  {filing.shared === nLetters ? (nLetters === 1 ? "The letter is" : `All ${nf(nLetters)} letters are`) : `${nf(filing.shared)} of the ${nf(nLetters)} letters ${filing.shared === 1 ? "is" : "are"}`} addressed
                  to {p.name} together with others.
                  {filing.underOther > 0 && <> In the letter index {filing.underOther === filing.shared ? (filing.shared === 1 ? "it stands" : "they stand") : `${nf(filing.underOther)} of them ${filing.underOther === 1 ? "stands" : "stand"}`} under another recipient's name; here {filing.underOther === 1 ? "it is" : "they are"} counted all the same.</>}
                </p>
              )}
              {filing && filing.inGroups.length > 0 && (
                <p>
                  <b className="font-semibold text-ink">Not counted here.</b>{" "}
                  {plural(filing.inGroups.length, "more letter")} {filing.inGroups.length === 1 ? "names" : "name"} {p.name} inside a longer address that the index keeps as one entry (matched by name, so a namesake is possible):{" "}
                  {filing.inGroups.slice(0, 4).map((l, i) => (
                    <span key={l.id}>{i > 0 && " · "}<Link to={to.letter(l.id)} className="text-ink underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent">{niceDate(letterDate(l), true)}, to {l.to.length > 46 ? `${l.to.slice(0, 44).replace(/[\s,;]+$/, "")}…` : l.to}</Link></span>
                  ))}
                  {filing.inGroups.length > 4 && <> · and {nf(filing.inGroups.length - 4)} more</>}
                </p>
              )}
              {bare > 0 && (
                <p>
                  <b className="font-semibold text-ink">Knowledge layer.</b>{" "}
                  {nLetters === 1 ? "This letter has" : bare === nLetters ? `All ${nf(nLetters)} letters are still without` : `${nf(bare)} of the ${nf(nLetters)} letters ${bare === 1 ? "has" : "have"}`}{bare === nLetters && nLetters > 1 ? " a knowledge layer" : " no knowledge layer yet"}.
                  {" "}In the list {bare === 1 ? "it carries" : "they carry"} the mark <span aria-hidden className="mx-0.5 inline-block size-2.5 rounded-full border border-danger align-[-1px]" /><span className="sr-only">“Knowledge layer not extracted yet”</span>.{" "}
                  <Link to={s4To.collection("letters")} className="text-accent hover:underline">Extraction coverage of the letters →</Link>
                </p>
              )}
            </section>
          )}

          <div className="mb-4 mt-8 flex flex-wrap items-center gap-x-2 gap-y-3">
            <h2 className="h-section mr-auto">In date order</h2>
            {/* R12: one row. On a phone the three controls stand side by side and the row scrolls sideways, edge to edge. */}
            <div className="scrollbar-thin flex min-w-0 items-center gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 sm:flex-wrap [&>*]:shrink-0">
              <Segmented label="Show" value={type} onChange={(v) => setParams({ type: v === "all" ? null : v })}
                options={[{ value: "all", label: <>All <span className="tabular-nums text-faint">{nf(tab.T + tab.L)}</span></> }, { value: "letters", label: <>Letters <span className="tabular-nums text-faint">{nf(tab.T)}</span></> }, { value: "talks", label: <>Talks <span className="tabular-nums text-faint">{nf(tab.L)}</span></> }]} />
              <MonthPicker items={seen} month={month} onMonth={(m) => setParams({ m })} />
              <Segmented label="Order" value={order} onChange={(v) => setParams({ order: v === "old" ? null : v })} options={[{ value: "old", label: "Oldest" }, { value: "new", label: "Newest" }]} />
            </div>
          </div>
          {(lens.active || month) && (
            <p className="-mt-2 mb-4 text-xs text-muted" aria-live="polite">
              {nf(tab.T + tab.L)} of {nf(total.T + total.L)} {total.T + total.L === 1 ? "item" : "items"}
              {month ? <> · {monthLabel} · <button type="button" onClick={() => setParams({ m: null })} className="text-accent hover:underline">show every month</button></> : null}
              {lens.active ? <> · within the time lens ({lens.label})</> : null}
            </p>
          )}
          {/* the key of the sparkle on the letter cards (kg feature, KnowledgeBadge): its figure is a count of the AI-extracted layer (review finding A5b-24) */}
          {tab.T > 0 && type !== "talks" && (
            <p className="-mt-2 mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <span><Sparkles aria-hidden className="mr-1 inline size-3 align-[-2px] text-accent" /><span className="sr-only">The sparkle </span>with a number counts the key points in a letter's knowledge layer</span>
              <KgNotice compact className="!px-2.5 !py-1" />
            </p>
          )}
          {feed.length === 0
            ? <Empty>Nothing of this kind{month ? ` in ${monthLabel}` : ""}{lens.active ? " within the time lens" : ""}.</Empty>
            : <VirtualGrid label={`Letters and talks: ${p.name}`} items={feed} rowHeight={150} minCol={330} maxCols={3} render={(it) => <FeedCard key={it.kind + it.id} it={it} name={p.name} layer={it.kind === "T" ? layerOf(it.id, layer) : undefined} />} />}
        </>
      )}
      <p className="mt-8 text-xs text-faint">
        <a href={indexUrl(`people/${encodeURIComponent(p.slug)}.json`)} className="inline-flex items-center gap-1.5 hover:text-accent max-sm:min-h-11"><FileJson className="size-3.5" />View this person's index record (JSON)</a>
      </p>
    </Page>
  );
}

/** One entry of the feed. A letter is the same envelope as in the letters explorer, addressed as the letter itself is —
 *  so a shared letter or a different form of the name shows ("Mr. Gupta") — except that a spelling which differs from
 *  this page's heading only in diacritics or capitals is written as the heading has it (one spelling for one person on a
 *  screen; the page says under its title how else the name appears). A talk is a card of the same size. */
const FeedCard = memo(function FeedCard({ it, layer, name }: { it: Item; layer?: LayerState; name: string }) {
  if (it.kind === "T") {
    if (it.letter) return <LetterCard l={it.letter} layer={layer} toName={it.letter.to !== name && !isJointAddress(it.letter.to) && sameSpelling(it.letter.to, name) ? name : undefined} />;
    return (
      <div role="listitem" className="h-full min-w-0"><article className="card flex h-full min-w-0 flex-col justify-center p-4">
        <Link to={to.letter(it.id)} className="truncate font-sans text-base font-semibold text-ink hover:text-accent">Letter {it.id}</Link>
        <p className="mt-1 text-sm text-faint">This letter is not in the letter index.</p>
      </article></div>
    );
  }
  const t = it.talk;
  return (
    <div role="listitem" className="h-full min-w-0"><article className="group relative flex h-full min-w-0 gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-4 transition-[transform,border-color,box-shadow] duration-200 focus-within:border-accent hover:-translate-y-0.5 hover:border-lectures/50 hover:shadow-e2">
      <div aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-lectures/12 text-lectures"><Mic className="size-4" /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="line-clamp-2 font-sans text-base font-semibold leading-snug text-ink">
          <Link to={to.lecture(it.id)} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent">{t?.t || it.id}</Link>
        </h3>
        <div className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-muted">
          {isFullDate(it.d) ? <Link to={to.day(it.d)} className="relative z-10 -my-1 shrink-0 py-1 font-medium tabular-nums hover:text-accent">{niceDate(it.d, true)}</Link> : <span className="shrink-0 font-medium">{niceDate(it.d, true)}</span>}
          {t?.loc && <MapPin className="ml-1 size-3 shrink-0 text-faint" aria-hidden />}
          {t?.loc && (t.place ? <Link to={to.place(t.place)} className="relative z-10 -my-1 truncate py-1 hover:text-accent">{t.loc}</Link> : <span className="truncate">{t.loc}</span>)}
        </div>
        <div className="mt-auto flex min-w-0 items-center gap-3 pt-1.5 text-xs text-faint">
          {t && <span className="chip shrink-0 !px-2 !py-0"><span className="size-1.5 rounded-full" style={{ background: talkKindColor(t.cat) }} aria-hidden />{catLabel(t.cat)}</span>}
          {t && <span className="shrink-0 tabular-nums">{nf(t.wc)} words</span>}
          {t && t.refs.length > 0 && <span className="min-w-0 truncate tabular-nums">{plural(t.refs.length, "verse")} cited</span>}
        </div>
      </div>
    </article></div>
  );
});

/* ---------- portrait ---------- */
type Dated = { d: string | null; l: LetterStub };
interface PortraitData {
  words: number; first?: Dated; last?: Dated; longest?: Dated;
  from: TallyRow[]; verses: [string, number][]; citing: number; occasions: TallyRow[]; heardAt: TallyRow[];
}

/** The correspondence and the voice at a glance: first and last letter, where the letters were written, the verses they cite, the occasions of the talks. */
function Portrait({ p, lensOn, letters, talks, asked }: {
  p: PortraitData; lensOn: boolean; letters: number; talks: number;
  /** the questions this person asked, in all years: how many the Q&A list and the Question atlas hold, and where each opens */
  asked?: { talks: number; atlas: number; qa: string; inAtlas: string };
}) {
  const cards: ReactNode[] = [];
  if (letters > 0 && p.first) {
    const row = (label: string, x: Dated, note?: string) => (
      <li className="flex items-baseline gap-3">
        <span className="w-[4.75rem] shrink-0 text-xs text-faint">{label}</span>
        <Link to={to.letter(x.l.id)} className="group min-w-0 flex-1 max-sm:py-3">
          <span className="text-ink underline decoration-line underline-offset-4 group-hover:text-accent group-hover:decoration-accent">{niceDate(x.d, true)}</span>
          <span className="text-faint">{x.l.loc ? ` · ${x.l.loc}` : ""}{note ? ` · ${note}` : ""}</span>
        </Link>
      </li>
    );
    cards.push(
      <section key="span" className="card p-4" aria-label="The correspondence">
        <SectionTitle aside={<span className="tabular-nums">{plural(letters, "letter")}</span>}>The correspondence</SectionTitle>
        <ul className="space-y-2 text-sm">
          {row(p.last ? "First letter" : "The letter", p.first)}
          {p.last && row("Last letter", p.last)}
          {p.longest && row("Longest", p.longest, `${nf(p.longest.l.wc)} words`)}
        </ul>
        <p className="mt-3 text-xs text-faint">{nf(p.words)} words in all{letters > 1 ? `, about ${nf(Math.round(p.words / letters))} to a letter` : ""}.</p>
      </section>,
    );
  }
  if (p.from.length > 0) cards.push(<TallyCard key="from" title="Written from" aside={plural(p.from.length, "place")} rows={p.from} color={C.letters} unit="letter" />);
  if (p.verses.length > 0) {
    const ranked = p.verses[0][1] > 1;
    cards.push(
      <section key="verses" className="card p-4" aria-label="Verses cited in the letters">
        <SectionTitle aside={<>{plural(p.verses.length, "verse")} in {plural(p.citing, "letter")}</>}>Verses cited in the letters</SectionTitle>
        <ul className="flex flex-wrap gap-1.5">
          {p.verses.slice(0, 12).map(([v, n]) => (
            <li key={v}>
              <VerseRef id={v} className={CITED_VERSE}>
                {verseLabel(v)}
                {ranked && <span className="tabular-nums text-muted" title={`Cited in ${plural(n, "letter")}`}>{n}<span className="sr-only"> {n === 1 ? "letter" : "letters"}</span></span>}
              </VerseRef>
            </li>
          ))}
        </ul>
        {(ranked || p.verses.length > 12) && (
          <p className="mt-2 text-xs text-faint">
            {ranked ? "The number is how many of the letters cite the verse." : ""}
            {p.verses.length > 12 ? `${ranked ? " " : ""}${ranked ? "The twelve cited most are shown" : "Twelve are shown"}; ${nf(p.verses.length - 12)} more are cited.` : ""}
          </p>
        )}
      </section>,
    );
  }
  if (talks > 0 && p.occasions.length > 0) cards.push(<TallyCard key="occ" title="Heard in" aside={plural(talks, "talk")} rows={p.occasions} color={C.talks} unit="talk" more="more kind" />);
  if (talks > 0 && p.heardAt.length > 1) cards.push(<TallyCard key="at" title="Heard at" aside={plural(p.heardAt.length, "place")} rows={p.heardAt} color={C.talks} unit="talk" />);
  if (asked) {
    const row = (n: number, href: string, what: string) => (
      <Link to={href} className="group flex items-baseline gap-2 max-sm:min-h-11 max-sm:items-center">
        <span className="shrink-0 font-semibold tabular-nums text-ink group-hover:text-accent">{nf(n)}</span>
        <span className="min-w-0 text-muted underline decoration-line underline-offset-4 group-hover:text-accent group-hover:decoration-accent">{what}</span>
        <ArrowRight className="size-3.5 shrink-0 self-center text-faint group-hover:text-accent" aria-hidden />
      </Link>
    );
    cards.push(
      <section key="asked" className="card p-4" aria-label="Questions asked">
        <SectionTitle aside={lensOn ? "in all years" : undefined}>Questions asked</SectionTitle>
        <ul className="space-y-2 text-sm">
          {asked.talks > 0 && <li>{row(asked.talks, asked.qa, `${asked.talks === 1 ? "question" : "questions"} in the talks, as the transcripts record them`)}</li>}
          {asked.atlas > 0 && (
            <li>
              {row(asked.atlas, asked.inAtlas, `${asked.atlas === 1 ? "question" : "questions"} in the Question atlas, by theme and kind`)}
              <KgNotice compact className="mt-1.5" />
            </li>
          )}
        </ul>
      </section>,
    );
  }
  if (!cards.length) return null;
  // rows of three, or of two when that fills the last row: 1 · 2 · 3 · 2+2 · 3+2
  const n = cards.length;
  const span = (i: number) => cn(
    n === 1 ? "md:col-span-2 xl:col-span-6" : n === 2 || n === 4 ? "xl:col-span-3" : n === 5 && i >= 3 ? "xl:col-span-3" : "xl:col-span-2",
    n % 2 === 1 && n > 1 && i === n - 1 && "md:max-xl:col-span-2",
  );
  return (
    <section aria-label={lensOn ? "Portrait, within the time lens" : "Portrait"} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
      {cards.map((c, i) => <div key={i} className={cn("min-w-0 [&>section]:h-full", span(i))}>{c}</div>)}
    </section>
  );
}

function TallyCard({ title, aside, rows, color, unit, more = "more place" }: { title: string; aside: ReactNode; rows: TallyRow[]; color: string; unit: string; more?: string }) {
  const top = rows[0]?.n ?? 1; const shown = rows.slice(0, 6);
  // R11: bars only for five rows or more; under that the names and their numbers say it (like the month chart, A9d-22)
  const bars = rows.length >= 5;
  return (
    <section className="card p-4" aria-label={title}>
      <SectionTitle aside={aside}>{title}</SectionTitle>
      <ol className="space-y-1.5">
        {shown.map((r) => (
          <li key={r.key} className={cn("grid items-center gap-2 text-sm", bars ? "grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_2.5rem]" : "grid-cols-[minmax(0,1fr)_2.5rem]")}>
            {r.href ? <Link to={r.href} className="truncate text-ink hover:text-accent max-sm:py-3">{r.label}</Link> : <span className="truncate text-ink">{r.label}</span>}
            {bars && <span aria-hidden className="h-2 rounded-r-[4px]" style={{ width: `${Math.max(2, (r.n / top) * 100)}%`, background: color }} />}
            <span className="text-right tabular-nums text-muted">{nf(r.n)}<span className="sr-only"> {r.n === 1 ? unit : `${unit}s`}</span></span>
          </li>
        ))}
      </ol>
      {rows.length > shown.length && <p className="mt-2 text-xs text-faint">and {plural(rows.length - shown.length, more)}</p>}
    </section>
  );
}

/* ---------- month filter: the keyboard and touch way into what the chart offers by pointer ---------- */
function MonthPicker({ items, month, onMonth }: { items: Item[]; month: string | null; onMonth: (m: string | null) => void }) {
  const months = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of items) { const k = monthKey(it.d); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  if (months.length < 2 && !month) return null;
  const label = (k: string) => `${MONTHS[+k.slice(5) - 1] ?? ""} ${k.slice(0, 4)}`;
  return (
    <label className={cn("flex h-9 items-center gap-2 rounded-full border bg-surface pl-3.5 pr-2 text-sm focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring max-sm:h-11", month ? "border-accent/60 text-ink" : "border-line text-muted")}>
      <span className="text-faint">Month</span>
      <select value={month ?? ""} onChange={(e) => onMonth(e.target.value || null)} className="h-full max-w-[9.5rem] cursor-pointer rounded-full bg-transparent pr-1 font-medium text-ink focus:outline-none">
        <option value="" className="bg-surface text-ink">Every month</option>
        {month && !months.some(([k]) => k === month) && <option value={month} className="bg-surface text-ink">{label(month)} (0)</option>}
        {months.map(([k, n]) => <option key={k} value={k} className="bg-surface text-ink">{label(k)} ({n})</option>)}
      </select>
    </label>
  );
}

/** Letters received (up) and talks spoken in (down) per month, on one shared count scale. Click a month to filter the feed. */
function ActivityTimeline({ items, lens, month, onMonth }: { items: Item[]; lens: Lens; month: string | null; onMonth: (m: string | null) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const model = useMemo(() => {
    const counts = new Map<string, [number, number]>(); let undated = 0; let y0 = Infinity, y1 = -Infinity;
    for (const it of items) {
      const k = monthKey(it.d); const p = dateParts(it.d);
      if (!k || !p) { undated++; continue; }
      const c = counts.get(k) ?? [0, 0]; c[it.kind === "T" ? 0 : 1]++; counts.set(k, c);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    if (!counts.size) return null;
    const months: { key: string; y: number; m: number; letters: number; talks: number }[] = [];
    const perYear: { y: number; letters: number; talks: number }[] = [];
    for (let y = y0; y <= y1; y++) {
      const yr = { y, letters: 0, talks: 0 };
      for (let m = 1; m <= 12; m++) {
        const key = `${y}-${String(m).padStart(2, "0")}`; const c = counts.get(key);
        months.push({ key, y, m, letters: c?.[0] ?? 0, talks: c?.[1] ?? 0 }); yr.letters += c?.[0] ?? 0; yr.talks += c?.[1] ?? 0;
      }
      perYear.push(yr);
    }
    const peakL = months.reduce((a, b) => (b.letters > a.letters ? b : a)), peakT = months.reduce((a, b) => (b.talks > a.talks ? b : a));
    return { months, perYear, y0, y1, undated, maxL: peakL.letters, maxT: peakT.talks, peakL, peakT, nL: d3.sum(months, (d) => d.letters), nT: d3.sum(months, (d) => d.talks) };
  }, [items]);
  if (!model) return null;

  const { months, maxL, maxT } = model;
  // a month wholly outside the time lens is dimmed and cannot be chosen
  const outside = (key: string) => lens.active && ((!!lens.to && `${key}-01` > lens.to) || (!!lens.from && `${key}-31` < lens.from));
  const both = maxL > 0 && maxT > 0;
  const M = { l: 30, r: 10, t: 12, b: 24 };
  const H = both ? 220 : 170;
  const innerW = Math.max(10, width - M.l - M.r); const innerH = H - M.t - M.b;
  const x = d3.scaleBand<string>().domain(months.map((d) => d.key)).range([0, innerW]).paddingInner(months.length > 80 ? 0.12 : 0.22);
  const unit = innerH / Math.max(1, maxL + maxT);              // one shared scale: pixels per item, both directions
  const base = M.t + (maxL > 0 ? maxL * unit : 0);              // the baseline between letters (above) and talks (below)
  const bw = Math.max(1, x.bandwidth());
  const ticks = (max: number) => d3.ticks(0, max, Math.max(1, Math.min(4, Math.floor((max * unit) / 22)))).filter((t) => t > 0 && Number.isInteger(t));
  const yearStep = Math.max(1, Math.ceil(((model.y1 - model.y0 + 1) * 36) / innerW));
  const h = hover !== null ? months[hover] : undefined;
  const pick = (clientX: number, el: SVGSVGElement) => {
    const px = clientX - el.getBoundingClientRect().left - M.l;
    return px < 0 || px > innerW ? null : Math.max(0, Math.min(months.length - 1, Math.floor((px / innerW) * months.length)));
  };
  const name = (d: { m: number; y: number }) => `${MONTHS[d.m - 1]} ${d.y}`;
  const summary = [maxL > 0 ? `${plural(model.nL, "letter")} received` : "", maxT > 0 ? plural(model.nT, "talk") : ""].filter(Boolean).join(" and ");

  // R11: no chart with fewer than five marks — a sentence says when instead (the Month filter stays in the toolbar of
  // the list). While a month is chosen the chart stays, so that the choice can be seen and cleared (finding A9d-22).
  const marked = months.filter((d) => d.letters + d.talks > 0);
  if (marked.length < 5 && month === null) {
    const when = (k: "letters" | "talks") => {
      const xs = marked.filter((d) => d[k] > 0).map((d) => `${name(d)}${d[k] > 1 ? ` (${d[k]})` : ""}`);
      return xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0];
    };
    const said = [model.nL > 0 ? `${plural(model.nL, "letter")} received in ${when("letters")}` : "", model.nT > 0 ? `${plural(model.nT, "talk")} in ${when("talks")}` : ""].filter(Boolean).join("; ");
    return (
      <section aria-label="Activity over time" className="mt-3 px-1 text-sm text-muted">
        <p>{said}.{model.undated > 0 && ` ${plural(model.undated, "item")} without a known month ${model.undated === 1 ? "is" : "are"} listed below.`}</p>
      </section>
    );
  }

  return (
    <section aria-label="Activity over time" className="card mt-3 overflow-hidden p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="h-card">Month by month</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Every year from {model.y0}{model.y1 > model.y0 ? ` to ${model.y1}` : ""}. Select a month to see only what happened then.
            {lens.active && <> The time lens ({lens.label}) narrows the rest of this page; here the months outside it are dimmed.</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {maxL > 0 && <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-[3px]" style={{ background: C.letters }} />Letters received{both ? " (up)" : ""}</span>}
          {maxT > 0 && <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-[3px]" style={{ background: C.talks }} />Talks{both ? " (down)" : ""}</span>}
        </div>
      </div>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={H} role="img" className="block select-none"
            aria-label={`${summary} per month, ${model.y0} to ${model.y1}.${maxL > 0 ? ` Most letters in one month: ${maxL}, in ${name(model.peakL)}.` : ""}${maxT > 0 ? ` Most talks in one month: ${maxT}, in ${name(model.peakT)}.` : ""} A table by year follows.`}
            onMouseMove={(e) => setHover(pick(e.clientX, e.currentTarget))} onMouseLeave={() => setHover(null)}
            onClick={(e) => { const i = pick(e.clientX, e.currentTarget); if (i === null) return; const d = months[i]; if (d.letters + d.talks > 0 && !outside(d.key)) onMonth(month === d.key ? null : d.key); }}>
            {/* count axis: one scale, read up for letters and down for talks */}
            {maxL > 0 && ticks(maxL).map((t) => (
              <g key={`u${t}`}><line x1={M.l} x2={width - M.r} y1={base - t * unit} y2={base - t * unit} style={{ stroke: "var(--line)" }} strokeDasharray="2 4" /><text x={M.l - 6} y={base - t * unit} textAnchor="end" dominantBaseline="central" fontSize={11} style={{ fill: "var(--faint)", fontVariantNumeric: "tabular-nums" }}>{t}</text></g>
            ))}
            {maxT > 0 && ticks(maxT).map((t) => (
              <g key={`d${t}`}><line x1={M.l} x2={width - M.r} y1={base + t * unit} y2={base + t * unit} style={{ stroke: "var(--line)" }} strokeDasharray="2 4" /><text x={M.l - 6} y={base + t * unit} textAnchor="end" dominantBaseline="central" fontSize={11} style={{ fill: "var(--faint)", fontVariantNumeric: "tabular-nums" }}>{t}</text></g>
            ))}
            {h && <rect x={M.l + (x(h.key) ?? 0) - 1} y={M.t} width={bw + 2} height={innerH} rx={2} style={{ fill: tint("var(--ink)", 9, "transparent") }} />}
            <g transform={`translate(${M.l},0)`}>
              {months.map((d) => {
                const dim = (month !== null && month !== d.key) || outside(d.key);
                const r = Math.min(3, bw / 2);
                return (
                  <g key={d.key} opacity={dim ? 0.3 : 1}>
                    {d.letters > 0 && <path d={roundedBar(x(d.key) ?? 0, base - d.letters * unit, bw, d.letters * unit, r, "up")} style={{ fill: C.letters }} />}
                    {d.talks > 0 && <path d={roundedBar(x(d.key) ?? 0, base + (both ? 1 : 0), bw, d.talks * unit, r, "down")} style={{ fill: C.talks }} />}
                  </g>
                );
              })}
            </g>
            <line x1={M.l} x2={width - M.r} y1={base} y2={base} style={{ stroke: "var(--faint)" }} strokeWidth={1} />
            {/* year axis */}
            {d3.range(model.y0, model.y1 + 1).map((y, i) => {
              const xx = M.l + (x(`${y}-01`) ?? 0);
              return (
                <g key={y}>
                  <line x1={xx} x2={xx} y1={H - M.b} y2={H - M.b + 4} style={{ stroke: "var(--faint)" }} />
                  {i % yearStep === 0 && <text x={xx + 3} y={H - 6} fontSize={11} style={{ fill: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>{y}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {h && (
          <ChartTip x={M.l + (x(h.key) ?? 0) + bw / 2} y={M.t + 6} width={width}>
            <div className="font-medium text-ink">{name(h)}{outside(h.key) ? <span className="font-normal text-faint"> · outside the time lens</span> : null}</div>
            {maxL > 0 && <div className="mt-0.5 flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: C.letters }} /><span className="tabular-nums text-ink">{h.letters}</span> {h.letters === 1 ? "letter" : "letters"} received</div>}
            {maxT > 0 && <div className="flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm" style={{ background: C.talks }} /><span className="tabular-nums text-ink">{h.talks}</span> {h.talks === 1 ? "talk" : "talks"}</div>}
          </ChartTip>
        )}
      </div>
      {/* the same numbers as text */}
      <table className="sr-only table-fixed">
        <caption className="whitespace-normal">{summary} per year, {model.y0} to {model.y1}{model.undated > 0 ? `; ${plural(model.undated, "item")} without a known month ${model.undated === 1 ? "is" : "are"} not included` : ""}.</caption>
        <thead><tr><th scope="col">Year</th>{maxL > 0 && <th scope="col">Letters received</th>}{maxT > 0 && <th scope="col">Talks</th>}</tr></thead>
        <tbody>{model.perYear.map((r) => <tr key={r.y}><th scope="row">{r.y}</th>{maxL > 0 && <td>{r.letters}</td>}{maxT > 0 && <td>{r.talks}</td>}</tr>)}</tbody>
      </table>
      {model.undated > 0 && <p className="mt-2 text-xs text-faint">{plural(model.undated, "item")} without a known month {model.undated === 1 ? "is" : "are"} listed below but not charted.</p>}
    </section>
  );
}

/** A bar rounded only at its data end, square at the baseline. */
function roundedBar(x: number, y: number, w: number, h: number, r: number, dir: "up" | "down"): string {
  const rr = Math.min(r, h, w / 2);
  return dir === "up"
    ? `M${x},${y + h}V${y + rr}a${rr},${rr} 0 0 1 ${rr},${-rr}H${x + w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}V${y + h}Z`
    : `M${x},${y}V${y + h - rr}a${rr},${rr} 0 0 0 ${rr},${rr}H${x + w - rr}a${rr},${rr} 0 0 0 ${rr},${-rr}V${y}Z`;
}
