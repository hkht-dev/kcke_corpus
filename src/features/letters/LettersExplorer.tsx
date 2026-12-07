import { useCallback, useDeferredValue, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Sparkles, UserRound, Users } from "lucide-react";
import { useLetters, usePeople, usePerson } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import type { LetterStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { useLensFilter } from "@/features/shell/TimeLens";
import { LensNotice } from "@/features/explore/LensNotice";
import { s4To, useIdle, useStage4Summary } from "@/lib/stage4";
import CalendarHeatmap from "./CalendarHeatmap";
import { layerOf, useLettersWithoutLayer } from "./layer";
import { LetterCard } from "./LetterCard";
import { KgNotice } from "@/features/kg/KgNotice";
import { AzStrip, CHIP_ON, FacetPicker, Holding, SearchBox, Tally, VirtualGrid, type FacetOption } from "./parts";
import {
  FIRST_YEAR, LAST_YEAR, azOfKey, byDate, inLensLoose, isJointAddress, matcher, nameKey, niceDate, recipientSlugs, sameSpelling, useFilters, useQueryParam,
  withDates, yearOf,
} from "./lib";

type SortKey = "old" | "new" | "long" | "short" | "name";
const SORTS: { value: SortKey; label: string }[] = [
  { value: "old", label: "Oldest first" }, { value: "new", label: "Newest first" }, { value: "long", label: "Longest" },
  { value: "short", label: "Shortest" }, { value: "name", label: "Recipient A–Z" },
];
const NO_PLACE = "unknown";
/** `slugs`: every person the letter is listed under, as far as the letter index says (recipientSlugs) */
interface Row { l: LetterStub; year: string; az: string; key: string; place: string; slugs: string[] }
const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
/** The most frequent display label for each key (slugs can cover several spellings). */
function labelsFor(rows: Row[], keyOf: (r: Row) => string, labelOf: (r: Row) => string | null): Map<string, string> {
  const tally = new Map<string, Map<string, number>>();
  for (const r of rows) { const lab = labelOf(r); if (!lab) continue; const k = keyOf(r); let t = tally.get(k); if (!t) tally.set(k, (t = new Map())); inc(t, lab); }
  return new Map([...tally].map(([k, t]) => [k, [...t].sort((a, b) => b[1] - a[1])[0][0]]));
}


export default function LettersExplorer() {
  const letters = useLetters();
  const people = usePeople();             // names and the number of recipients as the People page counts them
  const [sp, setParams] = useFilters();
  const [q, setQ] = useQueryParam("q");
  const dq = useDeferredValue(q);
  const year = sp.get("year"); const place = sp.get("place"); const person = sp.get("to"); const az = sp.get("az");
  const onlyNone = sp.get("kl") === "none";
  const several = sp.get("several") === "1";      // only letters addressed to several people (index-b's A2b-33: toSlugs)
  const sort = (SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort") : "old") as SortKey;
  const lens = useLensFilter();      // the site-wide time lens: heatmap, facet counts and the list all follow it
  const layer = useLettersWithoutLayer();
  const s4 = useStage4Summary(useIdle());
  // A recipient filter means "every letter on that person's page": the person's own record lists the letters addressed to
  // them jointly with others as well, while `toSlug` knows only the first-named recipient of each letter.
  const chosen = usePerson(person && people.data?.some((p) => p.slug === person) ? person : undefined);
  const chosenIds = useMemo(() => (chosen.data?.letterIds ? new Set(chosen.data.letterIds) : null), [chosen.data]);

  const rows = useMemo<Row[]>(() => withDates(letters.data ?? []).map((l) => {
    const key = nameKey(l.to);
    return { l, year: yearOf(l.d), az: azOfKey(key), key, place: l.place ?? (l.loc ? `~${fold(l.loc)}` : NO_PLACE), slugs: recipientSlugs(l) };
  }), [letters.data]);
  // Does the letter index name every recipient of a letter (`toSlugs`), or the first-named one only? (see the picker below)
  const allNamed = useMemo(() => rows.some((r) => r.slugs.length > 1), [rows]);
  const names = useMemo(() => {
    const person = labelsFor(rows, (r) => r.l.toSlug, (r) => r.l.to);
    for (const p of people.data ?? []) if (p.letters > 0) person.set(p.slug, p.name);      // the person's name as the People pages give it
    // One spelling for one person on a screen: a single addressee whose spelling differs from the person's name only in
    // diacritics or capitals ("Brahmananda" · "Brahmānanda") is headed with the person's name; every other line stays as
    // the letter has it. letter id → that name.
    const shown = new Map<string, string>();
    if (people.data) for (const r of rows) {
      const n = person.get(r.l.toSlug);
      if (n && n !== r.l.to && !isJointAddress(r.l.to) && sameSpelling(r.l.to, n)) shown.set(r.l.id, n);
    }
    return { place: labelsFor(rows, (r) => r.place, (r) => r.l.loc), person, shown };
  }, [rows, people.data]);
  const recipients = useMemo(() => (people.data ? people.data.filter((p) => p.letters > 0).length : null), [people.data]);
  // The text a search is tried against (addressee in both spellings, place, opening words, date). It is made for a
  // letter when a search first needs it — opening the list formats no date and folds no text (finding A9c-06: this
  // was 0.4 s of the first paint) — and, so that the first keystroke finds it ready, in the browser's idle time.
  const hays = useMemo(() => new Map<string, string>(), [rows, names.shown]);      // eslint-disable-line react-hooks/exhaustive-deps
  const hayOf = useCallback((r: Row) => {
    let h = hays.get(r.l.id);
    if (h === undefined) { h = fold(`${r.l.to} ${names.shown.get(r.l.id) ?? ""} ${r.l.loc ?? ""} ${r.l.sn} ${niceDate(r.l.d)}`); hays.set(r.l.id, h); }
    return h;
  }, [hays, names.shown]);
  useEffect(() => {
    if (!rows.length) return;
    let i = 0, timer = 0, idle = 0;
    const ric = typeof window.requestIdleCallback === "function";
    const step = (deadline?: IdleDeadline) => {
      const stop = Math.min(rows.length, i + 250);
      while (i < rows.length && (deadline ? deadline.timeRemaining() > 3 : i < stop)) hayOf(rows[i++]);
      if (i < rows.length) { if (ric) idle = window.requestIdleCallback(step, { timeout: 2000 }); else timer = window.setTimeout(step, 60); }
    };
    timer = window.setTimeout(() => step(), 1200);      // after the list has been drawn
    return () => { window.clearTimeout(timer); if (ric) window.cancelIdleCallback(idle); };
  }, [rows, hayOf]);

  const view = useMemo(() => {
    const match = matcher(dq);
    const searching = fold(dq).trim() !== "";
    const yearC = new Map<string, number>(), placeC = new Map<string, number>(), personC = new Map<string, number>(), azC = new Map<string, number>();
    const list: Row[] = []; const heat: LetterStub[] = [];
    let noneC = 0, chosenC = 0, jointC = 0, severalC = 0;
    for (const r of rows) {
      if (!inLensLoose(r.l.d, lens) || (searching && !match(hayOf(r)))) continue;
      const okY = !year || r.year === year, okP = !place || r.place === place, okA = !az || r.az === az;
      const mine = chosenIds ? chosenIds.has(r.l.id) : !!person && r.slugs.includes(person);
      const okT = !person || mine;
      const bare = layer.none?.has(r.l.id) ?? false;
      const many = r.slugs.length > 1;
      const okK = (!onlyNone || bare) && (!several || many);
      if (okY && okP && okT && okA && (!onlyNone || bare) && many) severalC++;
      if (okP && okT && okA && okK) { inc(yearC, r.year); heat.push(r.l); }
      if (okY && okT && okA && okK) inc(placeC, r.place);
      if (okY && okP && okA && okK) { for (const s of r.slugs) inc(personC, s); if (person && mine) chosenC++; }
      if (okY && okP && okT && okK) inc(azC, r.az);
      if (okY && okP && okT && okA && bare && (!several || many)) noneC++;
      if (okY && okP && okT && okA && okK) { list.push(r); if (person && r.l.toSlug !== person) jointC++; }
    }
    const cmp: Record<SortKey, (a: Row, b: Row) => number> = {
      old: (a, b) => byDate(a.l.d, b.l.d) || a.l.id.localeCompare(b.l.id),
      new: (a, b) => (b.l.d ?? "0000").localeCompare(a.l.d ?? "0000") || b.l.id.localeCompare(a.l.id),
      long: (a, b) => b.l.wc - a.l.wc,
      short: (a, b) => a.l.wc - b.l.wc,
      name: (a, b) => a.key.localeCompare(b.key) || byDate(a.l.d, b.l.d),
    };
    list.sort(cmp[sort]);
    let words = 0; for (const r of list) words += r.l.wc;
    const opts = (c: Map<string, number>, label: (k: string) => string, selected: string | null): FacetOption[] => {
      const o = [...c].map(([value, count]) => ({ value, count, label: label(value) }));
      if (selected && !c.has(selected)) o.push({ value: selected, count: 0, label: label(selected) });
      return o;
    };
    const years = opts(yearC, (k) => (k === "undated" ? "Undated" : k), year).sort((a, b) => a.value.localeCompare(b.value));
    const places = opts(placeC, (k) => (k === NO_PLACE ? "Place not recorded" : names.place.get(k) ?? k), place).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    // The Recipient picker offers every person the People pages count as a recipient, with the number of letters the
    // list will show for them. That number is counted from the letters when the index names every recipient of a letter
    // (`toSlugs`). While it names the first one only: with no other filter set the number is the person's own (people.json,
    // the length of the list on their page); under a filter it is what can be counted — the letters that name the person
    // first — and the picker says so (`firstOnly`). The chosen person always shows what the list shows.
    const plain = !searching && !year && !place && !az && !onlyNone && !lens.active;
    const firstOnly = !allNamed && !plain;
    let peopleOpts: FacetOption[];
    if (people.data) {
      peopleOpts = [];
      for (const p of people.data) {
        if (p.letters <= 0) continue;
        const n = p.slug === person ? chosenC : !allNamed && plain ? p.letters : personC.get(p.slug) ?? 0;
        if (n > 0 || p.slug === person) peopleOpts.push({ value: p.slug, count: n, label: p.name });
      }
      if (person && !peopleOpts.some((o) => o.value === person)) peopleOpts.push({ value: person, count: chosenC, label: names.person.get(person) ?? person });
    } else peopleOpts = opts(personC, (k) => names.person.get(k) ?? k, person).map((o) => (o.value === person ? { ...o, count: chosenC } : o));
    peopleOpts.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { list, heat, words, years, places, people: peopleOpts, firstOnly, azC, noneC, jointC, severalC };
  }, [rows, dq, year, place, person, az, sort, names, lens, chosenIds, onlyNone, several, layer.none, hayOf, allNamed, people.data]);

  // the names and the number of recipients come with the people list: the page is drawn once, with both
  if (letters.isLoading || (people.isLoading && !letters.error)) return <Holding label="Opening the letter archive…" />;
  if (letters.error) return <Page wide><PageHeader title="Letters" /><ErrorState error={letters.error} /></Page>;
  const all = letters.data ?? [];
  const filtered = !!(q || year || place || person || az || onlyNone || several);
  const s4c = s4.data?.collections.letters;

  return (
    <Page wide>
      <PageHeader
        eyebrow={`Correspondence · ${FIRST_YEAR}–${LAST_YEAR}`}
        title="Letters"
        lede={<>{nf(all.length)} letters{recipients ? <> to {nf(recipients)} recipients</> : null}, written from {nf([...names.place.keys()].filter((k) => k !== NO_PLACE).length)} places: instructions, encouragement and management, one envelope at a time.</>}
        actions={<Link to={to.people()} className="btn max-sm:h-11"><Users className="size-4" aria-hidden />People</Link>}
      />

      {/* the time lens is announced; when the year of the address lies outside it, the notice says so and offers to move or clear the lens */}
      <LensNotice className="mb-4" year={year} />
      <CalendarHeatmap letters={view.heat} year={year} onYear={(y) => setParams({ year: y })} />

      <div className="z-20 -mx-4 mt-8 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border lg:sticky lg:top-[4.25rem]">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox className="min-w-[14rem] flex-1" value={q} onChange={setQ} label="Search letters" placeholder="Search recipient, place or opening words…" />
          <FacetPicker label="Year" icon={<CalendarDays className="size-4 text-letters" aria-hidden />} value={year} options={view.years} onChange={(v) => setParams({ year: v })} />
          <FacetPicker label="Place" icon={<MapPin className="size-4 text-letters" aria-hidden />} value={place} options={view.places} onChange={(v) => setParams({ place: v })} />
          <FacetPicker label="Recipient" icon={<UserRound className="size-4 text-letters" aria-hidden />} value={person} options={view.people} onChange={(v) => setParams({ to: v })} align="right"
            note={view.firstOnly ? "With another filter on, a letter addressed to several people is counted here under the first name only. Choose a person: the list then shows every letter of theirs that fits." : undefined} />
          <label className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-2 text-sm text-muted focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring max-sm:h-11">
            <span className="text-faint">Sort</span>
            <select value={sort} onChange={(e) => setParams({ sort: e.target.value === "old" ? null : e.target.value })} className="h-full cursor-pointer rounded-full bg-transparent pr-1 font-medium text-ink focus:outline-none">
              {SORTS.map((s) => <option key={s.value} value={s.value} className="bg-surface text-ink">{s.label}</option>)}
            </select>
          </label>
          {/* the one stage 4 filter: the letters whose knowledge layer has not been extracted (the count follows the other filters) */}
          <button type="button" role="switch" aria-checked={onlyNone} disabled={!onlyNone && (!layer.none || view.noneC === 0)} onClick={() => setParams({ kl: onlyNone ? null : "none" })}
            title={layer.failed ? "The extraction coverage could not be loaded" : "Show only the letters whose knowledge layer has not been extracted yet"}
            className={cn("flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors disabled:cursor-default disabled:opacity-60 max-sm:h-11", onlyNone ? CHIP_ON : "border-line bg-surface text-muted enabled:hover:text-ink")}>
            <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full border border-danger" />
            Without knowledge layer{layer.none ? <span className="tabular-nums"> ({nf(view.noneC)})</span> : null}
          </button>
          {allNamed && (
            <button type="button" role="switch" aria-checked={several} disabled={!several && view.severalC === 0} onClick={() => setParams({ several: several ? null : "1" })}
              title="Show only the letters addressed to several people"
              className={cn("flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors disabled:cursor-default disabled:opacity-60 max-sm:h-11", several ? CHIP_ON : "border-line bg-surface text-muted enabled:hover:text-ink")}>
              <Users className="size-4 text-letters" aria-hidden />
              Addressed to several<span className="tabular-nums"> ({nf(view.severalC)})</span>
            </button>
          )}
        </div>
        <div className="mt-3">
          <AzStrip label="Recipients A to Z" value={az} counts={view.azC} onChange={(l) => setParams({ az: l })} />
        </div>
      </div>

      <div className="mb-2 mt-5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <Tally n={view.list.length} noun="letter" of={filtered || lens.active ? all.length : null}>
          <span className="tabular-nums"> · {nf(view.words)} words</span>
          {person && names.person.get(person) && <> · <Link to={to.person(person)} className="text-accent hover:underline">About {names.person.get(person)}</Link></>}
          {person && view.jointC > 0 && <span className="text-faint"> · {nf(view.jointC)} of them {view.jointC === 1 ? "is" : "are"} addressed to several people, with another name first</span>}
        </Tally>
        {filtered && <button type="button" onClick={() => { setQ(""); setParams({ q: null, year: null, place: null, to: null, az: null, kl: null, several: null }); }} className="text-accent hover:underline">Clear all filters</button>}
      </div>
      {/* the knowledge layer of the whole collection in one line; its place is kept so the list does not move when the numbers arrive */}
      <div className="mb-3 flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
        {s4c && s4c.stage3Files > 0 && (
          <>
            <Link to={s4To.collection("letters")} className="underline-offset-4 hover:text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
              {s4c.complete === s4c.stage3Files ? <>All {nf(s4c.stage3Files)} letters have a knowledge layer</> : <>{nf(s4c.complete)} of {nf(s4c.stage3Files)} letters have a knowledge layer</>}
            </Link>
            <KgNotice compact className="!px-2.5 !py-1" />
            {/* the key of the sparkle on the cards (kg feature, KnowledgeBadge): its figure is a count of that layer (review finding A5b-24) */}
            <span><Sparkles aria-hidden className="mr-1 inline size-3 align-[-2px] text-accent" /><span className="sr-only">The sparkle </span>with a number counts the key points in a letter's layer</span>
            {s4c.none > 0 && <span><span aria-hidden className="mr-1 inline-block size-2.5 rounded-full border border-danger align-[-1px]" />marks the {nf(s4c.none)} whose layer has not been extracted yet</span>}
            {/* the same letters on the coverage page, which links back here (finding A6a-35) */}
            {onlyNone && <Link to={`${s4To.collection("letters")}?st=waiting#list`} className="text-accent underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Their status on the coverage page</Link>}
          </>
        )}
      </div>

      {onlyNone && !layer.none
        ? (layer.failed ? <Empty>The extraction coverage could not be loaded, so the letters without a knowledge layer cannot be told apart.</Empty> : <Loading label="Checking the knowledge layer…" />)
        : view.list.length === 0
          ? <Empty>No letters match these filters{lens.active ? " within the time lens" : ""}.</Empty>
          : <VirtualGrid label="Letters" items={view.list} rowHeight={150} minCol={330} maxCols={3} render={(r) => <LetterCard key={r.l.id} l={r.l} layer={layerOf(r.l.id, layer)} toName={names.shown.get(r.l.id)} />} />}
    </Page>
  );
}

export { LetterCard };
