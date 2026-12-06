/* "Elsewhere in the library" on a concept page (review findings A5a-26, A13-14, A5a-31, A5b-34): the same person, place
   or word in the rest of the site, the concept's curve over the years, the questions and the catalogues that name it,
   and the search of the texts. A concept page used to be an island.

   Person and place pages are tied by rule, not by a list, until the digest carries the tie itself (asked of the
   generator: docs/audit/fix/requests/kg-generator--kg-atlas--A5a-26.md; a record's `xref` is used when it is there):
   · a person page — the concept is of kind "person", its name is the name of exactly one person page, at least one of
     the letters or talks it is recorded in belongs to that page, and no more than a quarter of its mentions are in
     verses and books (Hanumān of the Rāmāyaṇa is not sent to the page of a disciple of that name);
   · a place page — the concept is of kind "place" and its name, or the place named in its brackets, is the name of a
     place page.
   Names are compared the way the concept search compares them (./search.ts). */
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookA, TrendingUp, MapPin, MessageCircleQuestion, Search, UserRound } from "lucide-react";
import { nf } from "@/components/ui";
import { usePeople, usePerson, usePlaces } from "@/lib/data";
import { fold, to } from "@/lib/refs";
import { kgTo, useKgTimeline, type CatalogName, type Concept } from "@/lib/kg";
import { plainKey, spellKey } from "./search";
import { Section, pill } from "./shared";

/** The name a reader would look for: the label without a gloss in brackets ("Individual soul (jīva)" -> "Individual soul"). */
export const plainName = (label: string) => label.replace(/\s*\([^()]*\)\s*$/, "").trim() || label;
const nameKey = (s: string) => spellKey(plainKey(s));
/** The forms a concept's own name takes: the whole label, the label without its gloss, the gloss. */
function nameForms(label: string): string[] {
  const m = /^([^()]+?)\s*\(([^()]+)\)\s*$/.exec(label);
  return m ? [label, m[1], m[2]] : [label];
}

/** A concept's ties to the rest of the library as the digest may carry them one day (`xref` in the record). Read with
    care: the page must keep working with a digest that has none of it, or that names it differently. */
interface Xref { person?: string; place?: string; words?: string[]; catalogs?: Partial<Record<CatalogName, number>> }
function readXref(c: Concept): Xref {
  const x = (c as { xref?: unknown }).xref;
  if (!x || typeof x !== "object") return {};
  const o = x as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const cats: Partial<Record<CatalogName, number>> = {};
  if (o.catalogs && typeof o.catalogs === "object") for (const [k, v] of Object.entries(o.catalogs as Record<string, unknown>)) if (typeof v === "number" && v > 0) cats[k as CatalogName] = v;
  return {
    person: str(o.person), place: str(o.place),
    words: Array.isArray(o.words) ? o.words.filter((w): w is string => typeof w === "string" && w.length > 0).slice(0, 3) : undefined,
    catalogs: Object.keys(cats).length ? cats : undefined,
  };
}

const CATS: [CatalogName, string][] = [["questions", "Questions"], ["analogies", "Analogies"], ["stories", "Stories"], ["instructions", "Instructions"], ["refuted", "Views answered"], ["chains", "Processes"]];
/** dated mentions below which a concept cannot be among the concepts of "Themes over time" (its last one has 103) */
const YEARS_FLOOR = 50;

const Pill = ({ to: href, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) => (
  <Link to={href} className={pill}><span className="shrink-0 text-accent" aria-hidden>{icon}</span><span className="min-w-0">{children}</span></Link>
);

/** The person page of a concept of kind "person" (see the rule at the head of this file). Loads the list of people. */
function PersonLink({ concept: c, given }: { concept: Concept; given?: string }) {
  const people = usePeople().data;
  const cand = useMemo(() => {
    if (!people) return null;
    if (given) return people.find((p) => p.slug === given) ?? null;
    const n = c.n || 1;
    if (((c.byKind?.v ?? 0) + (c.byKind?.b ?? 0)) / n > 0.25) return null;
    const keys = new Set(nameForms(c.label).slice(0, 2).map(nameKey));
    const hit = people.filter((p) => keys.has(nameKey(p.name)));
    return hit.length === 1 ? hit[0] : null;
  }, [people, c, given]);
  const detail = usePerson(cand && !given ? cand.slug : undefined).data;
  if (!cand) return null;
  if (!given) {
    if (!detail) return null;
    const own = new Set([...(detail.letterIds ?? []), ...(detail.lectureIds ?? [])]);
    if (!(c.sources ?? []).some((s) => (s[0] === "l" || s[0] === "t") && own.has(s[1]))) return null;
  }
  return <Pill to={to.person(cand.slug)} icon={<UserRound className="size-4" />}>Person page: {cand.name}</Pill>;
}
/** The place page of a concept of kind "place". Loads the list of places. */
function PlaceLink({ concept: c, given }: { concept: Concept; given?: string }) {
  const places = usePlaces().data;
  const place = useMemo(() => {
    if (!places) return null;
    if (given) return places.find((p) => p.slug === given) ?? null;
    const keys = new Set(nameForms(c.label).map(nameKey));
    return places.find((p) => keys.has(nameKey(p.name))) ?? null;
  }, [places, c, given]);
  return place ? <Pill to={to.place(place.slug)} icon={<MapPin className="size-4" />}>Place page: {place.name}</Pill> : null;
}
/** "Themes over time" draws the 400 concepts most mentioned in dated talks and letters: the link is shown for those. */
function YearsLink({ id }: { id: string }) {
  const tl = useKgTimeline().data;
  if (!tl?.concepts?.some((x) => x.id === id)) return null;
  return <Pill to={`${kgTo.time()}?c=${encodeURIComponent(id)}`} icon={<TrendingUp className="size-4" />}>Across the years</Pill>;
}

export function Elsewhere({ concept: c }: { concept: Concept }) {
  const x = useMemo(() => readXref(c), [c]);
  const name = plainName(c.label);
  /* Sanskrit words to look up: the record's one-word Sanskrit labels in Roman letters (13,330 of the 15,629 records that
     have one are headwords of the dictionary; the dictionary page searches, so a word it does not hold shows its nearest). */
  const words = useMemo(() => {
    if (x.words) return x.words;
    const seen = new Set<string>(); const out: string[] = [];
    for (const s of c.sanskrit ?? []) {
      const w = s.trim();
      if (!w || /[ऀ-ॿ]/.test(w) || /[\s-]/.test(w) || seen.has(fold(w))) continue;
      seen.add(fold(w)); out.push(w);
      if (out.length === 2) break;
    }
    return out;
  }, [c, x.words]);
  const dated = Object.values(c.byYear ?? {}).reduce((s, n) => s + n, 0);
  const q = encodeURIComponent(name);
  return (
    <Section title="Elsewhere in the library" id="elsewhere">
      <div className="flex flex-wrap gap-2">
        {(x.person || c.type === "person") && <PersonLink concept={c} given={x.person} />}
        {(x.place || c.type === "place") && <PlaceLink concept={c} given={x.place} />}
        {words.map((w) => <Pill key={w} to={x.words ? to.word(w) : `${to.dictionary()}?q=${encodeURIComponent(w)}`} icon={<BookA className="size-4" />}>Dictionary: <span lang="sa-Latn" className="italic">{w}</span></Pill>)}
        {dated >= YEARS_FLOOR && <YearsLink id={c.id} />}
        <Pill to={`${kgTo.asked()}?q=${q}`} icon={<MessageCircleQuestion className="size-4" />}>Questions people asked</Pill>
        <Pill to={to.search(name)} icon={<Search className="size-4" />}>Search the library for “{name}”</Pill>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="label mr-1">In the catalogues</span>
        {CATS.map(([cat, label]) => (
          <Link key={cat} to={`${kgTo.catalog(cat)}?q=${q}`} className={pill}>{label}{x.catalogs?.[cat] ? <span className="tabular-nums text-faint">{nf(x.catalogs[cat]!)}</span> : null}</Link>
        ))}
      </div>
      <p className="mt-2 max-w-3xl text-xs text-muted">The questions, the catalogues and the search look for the name “{name}” in their own words, so they also find passages this page does not list.</p>
    </Section>
  );
}
