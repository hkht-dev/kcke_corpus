import { memo, useDeferredValue, useMemo } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, UserRound, Users } from "lucide-react";
import { useLetters, usePeople, usePerson } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import type { LetterStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { KnowledgeBadge } from "@/components/Guarded";
import { s4To, useIdle, useStage4Summary } from "@/lib/stage4";
import CalendarHeatmap from "./CalendarHeatmap";
import { NoLayerMark, layerOf, useLettersWithoutLayer, type LayerState } from "./layer";
import { AzStrip, FacetPicker, SearchBox, VirtualGrid, type FacetOption } from "./parts";
import { FIRST_YEAR, LAST_YEAR, MONTHS, azOf, byDate, dateParts, inLensLoose, isFullDate, matcher, nameKey, niceDate, plural, snippet, useFilters, useQueryParam, withDates, yearOf } from "./lib";

type SortKey = "old" | "new" | "long" | "short" | "name";
const SORTS: { value: SortKey; label: string }[] = [
  { value: "old", label: "Oldest first" }, { value: "new", label: "Newest first" }, { value: "long", label: "Longest" },
  { value: "short", label: "Shortest" }, { value: "name", label: "Recipient A–Z" },
];
const NO_PLACE = "unknown";
interface Row { l: LetterStub; hay: string; year: string; az: string; key: string; place: string }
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
  const sort = (SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort") : "old") as SortKey;
  const lens = useLensFilter();      // the site-wide time lens: heatmap, facet counts and the list all follow it
  const layer = useLettersWithoutLayer();
  const s4 = useStage4Summary(useIdle());
  // A recipient filter means "every letter on that person's page": the person's own record lists the letters addressed to
  // them jointly with others as well, while `toSlug` knows only the first-named recipient of each letter.
  const chosen = usePerson(person && people.data?.some((p) => p.slug === person) ? person : undefined);
  const chosenIds = useMemo(() => (chosen.data?.letterIds ? new Set(chosen.data.letterIds) : null), [chosen.data]);

  const rows = useMemo<Row[]>(() => withDates(letters.data ?? []).map((l) => ({
    l, year: yearOf(l.d), az: azOf(l.to), key: nameKey(l.to), place: l.place ?? (l.loc ? `~${fold(l.loc)}` : NO_PLACE),
    hay: fold(`${l.to} ${l.loc ?? ""} ${l.sn} ${niceDate(l.d)}`),
  })), [letters.data]);
  const names = useMemo(() => {
    const person = labelsFor(rows, (r) => r.l.toSlug, (r) => r.l.to);
    for (const p of people.data ?? []) if (p.letters > 0) person.set(p.slug, p.name);      // the person's name as the People pages give it
    return { place: labelsFor(rows, (r) => r.place, (r) => r.l.loc), person };
  }, [rows, people.data]);
  const recipients = useMemo(() => (people.data ? people.data.filter((p) => p.letters > 0).length : null), [people.data]);

  const view = useMemo(() => {
    const match = matcher(dq);
    const yearC = new Map<string, number>(), placeC = new Map<string, number>(), personC = new Map<string, number>(), azC = new Map<string, number>();
    const list: Row[] = []; const heat: LetterStub[] = [];
    let noneC = 0, chosenC = 0, jointC = 0;
    for (const r of rows) {
      if (!inLensLoose(r.l.d, lens) || !match(r.hay)) continue;
      const okY = !year || r.year === year, okP = !place || r.place === place, okA = !az || r.az === az;
      const mine = chosenIds ? chosenIds.has(r.l.id) : r.l.toSlug === person;
      const okT = !person || mine;
      const bare = layer.none?.has(r.l.id) ?? false;
      const okK = !onlyNone || bare;
      if (okP && okT && okA && okK) { inc(yearC, r.year); heat.push(r.l); }
      if (okY && okT && okA && okK) inc(placeC, r.place);
      if (okY && okP && okA && okK) { inc(personC, r.l.toSlug); if (person && mine) chosenC++; }
      if (okY && okP && okT && okK) inc(azC, r.az);
      if (okY && okP && okT && okA && bare) noneC++;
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
    // the picker counts each letter under its first-named recipient; the chosen person shows what the list shows
    const peopleOpts = opts(personC, (k) => names.person.get(k) ?? k, person).map((o) => (o.value === person ? { ...o, count: chosenC } : o))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { list, heat, words, years, places, people: peopleOpts, azC, noneC, jointC };
  }, [rows, dq, year, place, person, az, sort, names, lens, chosenIds, onlyNone, layer.none]);

  if (letters.isLoading) return <Page wide><Loading label="Opening the letter archive…" /></Page>;
  if (letters.error) return <Page wide><PageHeader title="Letters" /><ErrorState error={letters.error} /></Page>;
  const all = letters.data ?? [];
  const filtered = !!(q || year || place || person || az || onlyNone);
  const s4c = s4.data?.collections.letters;

  return (
    <Page wide>
      <PageHeader
        eyebrow={`Correspondence · ${FIRST_YEAR}–${LAST_YEAR}`}
        title="Letters"
        lede={<>{nf(all.length)} letters{recipients ? <> to {nf(recipients)} recipients</> : null}, written from {nf([...names.place.keys()].filter((k) => k !== NO_PLACE).length)} places — instructions, encouragement and management, one envelope at a time.</>}
        actions={<Link to={to.people()} className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted hover:border-accent/60 hover:text-ink"><Users className="size-4" />People</Link>}
      />

      <LensBanner className="mb-4" />
      <CalendarHeatmap letters={view.heat} year={year} onYear={(y) => setParams({ year: y })} />

      <div className="z-20 -mx-4 mt-8 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border lg:sticky lg:top-[4.25rem]">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox className="min-w-[14rem] flex-1" value={q} onChange={setQ} label="Search letters" placeholder="Search recipient, place or opening words…" />
          <FacetPicker label="Year" icon={<CalendarDays className="size-4 text-letters" aria-hidden />} value={year} options={view.years} onChange={(v) => setParams({ year: v })} />
          <FacetPicker label="Place" icon={<MapPin className="size-4 text-letters" aria-hidden />} value={place} options={view.places} onChange={(v) => setParams({ place: v })} />
          <FacetPicker label="Recipient" icon={<UserRound className="size-4 text-letters" aria-hidden />} value={person} options={view.people} onChange={(v) => setParams({ to: v })} align="right" />
          <label className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-2 text-sm text-muted">
            <span className="text-faint">Sort</span>
            <select value={sort} onChange={(e) => setParams({ sort: e.target.value === "old" ? null : e.target.value })} className="h-full cursor-pointer rounded-full bg-transparent pr-1 font-medium text-ink focus:outline-none">
              {SORTS.map((s) => <option key={s.value} value={s.value} className="bg-surface text-ink">{s.label}</option>)}
            </select>
          </label>
          {/* the one stage 4 filter: the letters whose knowledge layer has not been extracted (the count follows the other filters) */}
          <button type="button" role="switch" aria-checked={onlyNone} disabled={!onlyNone && (!layer.none || view.noneC === 0)} onClick={() => setParams({ kl: onlyNone ? null : "none" })}
            title={layer.failed ? "The stage 4 index could not be loaded" : "Show only the letters whose knowledge layer has not been extracted yet"}
            className={cn("flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors disabled:cursor-default disabled:opacity-60", onlyNone ? "border-accent/60 bg-accent-soft text-ink" : "border-line bg-surface text-muted enabled:hover:text-ink")}>
            <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full border border-danger" />
            Without knowledge layer{layer.none ? <span className="tabular-nums"> ({nf(view.noneC)})</span> : null}
          </button>
        </div>
        <div className="mt-3">
          <AzStrip label="Recipients A to Z" value={az} counts={view.azC} onChange={(l) => setParams({ az: l })} />
        </div>
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted" aria-live="polite">
        <div>
          <span className="font-display text-lg font-semibold tabular-nums text-ink">{nf(view.list.length)}</span> {view.list.length === 1 ? "letter" : "letters"}
          {(filtered || lens.active) && <> of {nf(all.length)}</>} · <span className="tabular-nums">{nf(view.words)}</span> words
          {person && names.person.get(person) && <> · <Link to={to.person(person)} className="text-accent hover:underline">About {names.person.get(person)}</Link></>}
          {person && view.jointC > 0 && <span className="text-faint"> · {nf(view.jointC)} of them {view.jointC === 1 ? "is" : "are"} addressed to several people, with another name first</span>}
        </div>
        {filtered && <button type="button" onClick={() => { setQ(""); setParams({ q: null, year: null, place: null, to: null, az: null, kl: null }); }} className="text-accent hover:underline">Clear all filters</button>}
      </div>
      {/* stage 3 → stage 4: one line for the whole collection; its place is kept so the list does not move when the numbers arrive */}
      <p className="-mt-1 mb-3 min-h-[1.25rem] text-xs text-muted">
        {s4c && s4c.stage3Files > 0 && (
          <>
            <Link to={s4To.collection("letters")} className="hover:text-accent">
              {s4c.complete === s4c.stage3Files ? <>All {nf(s4c.stage3Files)} letters have a knowledge layer</> : <>{nf(s4c.complete)} of {nf(s4c.stage3Files)} letters have a knowledge layer</>}
            </Link>
            <span className="text-faint"> · AI-extracted, pending review</span>
            {s4c.none > 0 && <> · <span aria-hidden className="mx-0.5 inline-block size-2.5 rounded-full border border-danger align-[-1px]" /> marks the {nf(s4c.none)} whose layer has not been extracted yet</>}
          </>
        )}
      </p>

      {onlyNone && !layer.none
        ? (layer.failed ? <Empty>The stage 4 index could not be loaded, so the letters without a knowledge layer cannot be told apart.</Empty> : <Loading label="Checking the knowledge layer…" />)
        : view.list.length === 0
          ? <Empty>No letters match these filters{lens.active ? " within the time lens" : ""}.</Empty>
          : <VirtualGrid label="Letters" items={view.list} rowHeight={150} minCol={330} maxCols={3} render={(r) => <LetterCard key={r.l.id} l={r.l} layer={layerOf(r.l.id, layer)} />} />}
    </Page>
  );
}

const AIRMAIL = "repeating-linear-gradient(135deg, var(--c-letters) 0 10px, transparent 10px 20px, var(--c-books) 20px 30px, transparent 30px 40px)";

/** One letter as a small envelope: stamp-style date, addressee, opening words. The whole card opens the letter. */
export const LetterCard = memo(function LetterCard({ l, hideRecipient, layer }: { l: LetterStub; hideRecipient?: boolean; layer?: LayerState }) {
  const p = dateParts(l.d);
  return (
    <article role="listitem" className="group relative flex h-full min-w-0 overflow-hidden rounded-2xl border border-line bg-surface transition-[transform,box-shadow,border-color] duration-200 focus-within:border-accent hover:-translate-y-0.5 hover:border-letters/50 hover:shadow-lg hover:shadow-black/10">
      <div className="flex min-w-0 flex-1 flex-col p-4 pb-5">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
          {isFullDate(l.d)
            ? <Link to={to.day(l.d)} className="relative z-10 shrink-0 font-medium tabular-nums hover:text-accent">{niceDate(l.d, true)}</Link>
            : <span className="shrink-0 font-medium">{niceDate(l.d)}</span>}
          {l.loc && <span aria-hidden className="text-faint">·</span>}
          {l.loc && (l.place
            ? <Link to={to.place(l.place)} className="relative z-10 truncate hover:text-accent">{l.loc}</Link>
            : <span className="truncate">{l.loc}</span>)}
        </div>
        <h3 className="mt-1 truncate font-display text-lg font-semibold leading-snug text-ink">
          <Link to={to.letter(l.id)} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
            {hideRecipient ? niceDate(l.d) : <>To {l.to}</>}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 font-serif text-[15px] leading-snug text-muted">{snippet(l.sn)}</p>
        <div className="mt-auto flex items-center gap-3 pt-2 text-xs text-faint">
          <span className="tabular-nums">{nf(l.wc)} words</span>
          {l.refs.length > 0 && <span className="tabular-nums">{plural(l.refs.length, "verse")} cited</span>}
          {/* sparkle + number of key points when the letter has a knowledge layer (kg feature); asks only once the card rests in view.
              The few letters without a stage 4 file carry the hollow mark instead, and are never asked for. */}
          {layer === "none" ? <NoLayerMark id={l.id} /> : layer === "wait" ? null : <KnowledgeBadge kind="t" id={l.id} />}
        </div>
      </div>
      <div aria-hidden className="m-3 ml-0 flex h-[4.25rem] w-14 shrink-0 flex-col items-center justify-center rounded-md border border-dashed border-letters/50 bg-letters/10 text-letters">
        {p ? (
          <>
            {p.d !== null && <span className="font-display text-xl font-semibold leading-none tabular-nums">{p.d}</span>}
            {p.m !== null && <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest">{MONTHS[p.m - 1]}</span>}
            <span className={p.m === null ? "font-display text-base font-semibold tabular-nums" : "text-[10px] tabular-nums opacity-80"}>{p.y}</span>
          </>
        ) : <span className="text-center text-[10px] font-semibold uppercase leading-tight tracking-widest">No<br />date</span>}
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 opacity-50" style={{ background: AIRMAIL }} />
    </article>
  );
});
