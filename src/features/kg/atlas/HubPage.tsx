/* /knowledge — the knowledge hub: live numbers, a teaser of the concept galaxy, the subject areas, the catalogues,
   an instant concept search and the most discussed concepts. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { animate, motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, BookOpen, Compass, Lightbulb, ListOrdered, MessageCircleQuestion, Orbit, ShieldX, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { useManifest } from "@/lib/data";
import { fmtDate, fold, to } from "@/lib/refs";
import { Page, PageHeader, Stat, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, useConceptTop, useKgAskedIndex, useKgManifest, type CatalogName, type ConceptStub, type KgKind, type KgManifest } from "@/lib/kg";
import { GalaxyCanvas } from "./GalaxyCanvas";
import { ConceptSearch, HBars, KIND, KIND_ORDER, KgPreparing, PARTS_SENTENCE, SHAPES, SUBJECT_AREAS_ID, Section, Skeleton, familyMark, labelOf, pill, tile, useMedia, usePal } from "./shared";

const CATALOGS: { name: CatalogName; count: keyof KgManifest["counts"]; title: string; text: string; icon: LucideIcon }[] = [
  { name: "questions", count: "questions", title: "Questions the teachings answer", text: "The questions each passage answers: start from what you want to know.", icon: MessageCircleQuestion },
  { name: "analogies", count: "analogies", title: "Analogies", text: "The everyday pictures used to make subtle points clear, and what each one illustrates.", icon: Lightbulb },
  { name: "chains", count: "chains", title: "Processes", text: "How one thing leads to another: the stages of a practice, a fall or an awakening.", icon: ListOrdered },
  { name: "refuted", count: "refuted", title: "Views answered", text: "Opposing positions as they are stated, who holds them and how they are answered.", icon: ShieldX },
  { name: "instructions", count: "instructions", title: "Instructions", text: "Practical directions for daily life and devotional practice, by area of life.", icon: Compass },
  { name: "stories", count: "stories", title: "Stories", text: "Histories and anecdotes told along the way, with the people and places in them.", icon: BookOpen },
];

/** The two pages that read the teachings year by year (built by the time builder; listed here like the catalogues). */
const YEARS: { key: string; to: string; title: string; text: string; icon: LucideIcon }[] = [
  { key: "asked", to: kgTo.asked(), title: "Question atlas", text: "The questions put to Śrīla Prabhupāda in the recorded talks, by year, kind and asker.", icon: MessageCircleQuestion },
  { key: "time", to: kgTo.time(), title: "Themes over time", text: "How subject areas and concepts rose and fell across the years of the dated talks and letters.", icon: TrendingUp },
];

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (reduce) { el.textContent = nf(value); return; }
    const c = animate(0, value, { duration: 1.2, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { el.textContent = nf(Math.round(v)); } });
    return () => c.stop();
  }, [value, reduce]);
  return <span ref={ref}>{nf(value)}</span>;
}

export default function HubPage() {
  const manifest = useKgManifest();
  const library = useManifest().data;   // 2 KB: how many texts the library holds, beside how many were read
  const top = useConceptTop();
  const asked = useKgAskedIndex();   // 3 KB: the count on the "Question atlas" tile
  const navigate = useNavigate();
  const { hash } = useLocation();
  const m = manifest.data;
  // an address that names a section (the breadcrumb of a subject area: /knowledge#subject-areas) opens at it once it is drawn
  useEffect(() => { if (m && hash.length > 1) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" }); }, [hash, m]);
  // the same name is often recorded under several concept ids ("Kṛṣṇa" six times): show a name once, with its most-mentioned record
  const mostDiscussed = useMemo(() => {
    const seen = new Set<string>(); const out: ConceptStub[] = [];
    for (const c of [...(top.data ?? [])].sort((a, b) => b.n - a.n)) { const k = fold(c.label); if (seen.has(k)) continue; seen.add(k); out.push(c); if (out.length >= 30) break; }
    return out;
  }, [top.data]);
  // the big figures are everything the extraction found; a catalogue holds a ranked selection of it — say how many
  const held = (name: CatalogName, fallback: string) => { const n = m?.catalogued?.[name]; return n != null ? `${nf(n)} in the catalogue` : fallback; };
  /* every figure is a <Stat> (R10) and a way in: the claims lead to how sure the extraction is of them (there is no list of
     claims: they are read on each concept page and beside each text) — review finding A5a-23 */
  const numbers: { label: string; value: number; to: string; sub: string }[] = m ? [
    { label: "Concepts", value: m.counts.concepts, to: kgTo.atlas(), sub: `${nf(m.counts.conceptMentions)} mentions` },
    { label: "Claims", value: m.counts.claims, to: `${kgTo.review()}#confidence`, sub: "each traced to a source" },
    { label: "Questions", value: m.counts.questions, to: kgTo.catalog("questions"), sub: held("questions", "what each passage answers") },
    { label: "Analogies", value: m.counts.analogies, to: kgTo.catalog("analogies"), sub: held("analogies", "pictures that explain") },
    { label: "Processes", value: m.counts.chains, to: kgTo.catalog("chains"), sub: held("chains", "how one thing leads to another") },
    { label: "Views answered", value: m.counts.refuted, to: kgTo.catalog("refuted"), sub: held("refuted", "positions answered") },
    { label: "Stories", value: m.counts.stories, to: kgTo.catalog("stories"), sub: held("stories", "histories and anecdotes") },
    { label: "Instructions", value: m.counts.instructions, to: kgTo.catalog("instructions"), sub: held("instructions", "practical directions") },
  ] : [];
  /* how many texts the library holds of each kind, beside how many were read ("3,716 of the 3,854 talks") */
  const inLibrary: Partial<Record<KgKind, number>> = library ? { v: library.counts.verses, l: library.counts.lectures, t: library.counts.letters, b: library.counts.bookChapters } : {};
  const unread = m ? KIND_ORDER.some((k) => (inLibrary[k] ?? 0) > (m.units[k] ?? 0)) : false;

  return (
    <Page wide className="pb-14">
      <PageHeader eyebrow="Knowledge layer" title="Knowledge hub"
        lede="The teachings as a map of ideas. Nearly every verse, talk, letter and chapter has been read for the ideas it carries: the concepts it names, what it says about them, the questions it answers and the pictures it uses. Explore them as one connected map, and step from any point straight back to the original words."
        actions={<Link to={kgTo.review()} className="btn max-sm:h-11"><Activity className="size-4" aria-hidden />Review status</Link>} />
      <KgNotice className="mb-6" />
      <ConceptSearch onPick={(r) => navigate(kgTo.concept(r[0]))} label="Look up a concept" placeholder="Look up a concept — try “karma”, “guru”, “ātmā”…" shortPlaceholder="Look up a concept" className="mb-8 max-w-xl" limit={12} />

      {manifest.isError ? <KgPreparing what="The knowledge hub" /> : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(m ? numbers : Array.from({ length: 8 }, () => null)).map((s, i) => {
              if (!s) return <li key={i}><Skeleton className="h-[104px] rounded-2xl" /></li>;
              return (
                <motion.li key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.3 }}>
                  <Link to={s.to} className="group block h-full rounded-2xl">
                    <Stat label={s.label} value={<CountUp value={s.value} />} sub={s.sub} className="card-hover h-full group-hover:border-accent/60" />
                  </Link>
                </motion.li>
              );
            })}
          </ul>
          {m && (
            <p className="mt-3 text-sm text-muted">
              Drawn from {KIND_ORDER.filter((k) => m.units[k]).map((k, i, a) => {
                const all = inLibrary[k] ?? 0; const read = m.units[k] ?? 0;
                return <span key={k}>{i > 0 && (i === a.length - 1 ? " and " : ", ")}<span className="tabular-nums text-ink">{nf(read)}</span>{all > read ? <> of the <span className="tabular-nums">{nf(all)}</span></> : null} {KIND[k].units.toLowerCase()}</span>;
              })}
              {m.generatedAt ? <> · digest of {fmtDate(m.generatedAt.slice(0, 10))}</> : null}.
              {unread && <> The others await extraction: <Link to={to.pipeline()} className="text-accent underline-offset-2 hover:underline">Extraction coverage</Link>.</>}
            </p>
          )}

          <Section title="The concept galaxy" hint={<Link to={kgTo.atlas()} className="inline-flex min-h-11 items-center gap-1 text-accent hover:underline sm:min-h-0">Open the full map <ArrowRight className="size-3.5" /></Link>}>
            <GalaxyTeaser stubs={top.data} failed={top.isError} />
          </Section>

          {m && m.domains.length > 0 && (
            <Section id={SUBJECT_AREAS_ID} className="scroll-mt-20" title="The subject areas of the teaching" hint={`${nf(m.domains.length)} subject areas · tagged passages`}>
              <SubjectAreas domains={m.domains} />
            </Section>
          )}

          <Section title="Catalogues" hint="Six ways into the same teachings">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CATALOGS.map((c, i) => (
                <motion.li key={c.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.04, duration: 0.3 }}>
                  <Link to={kgTo.catalog(c.name)} className={cn(tile, "group flex h-full gap-4 p-5")}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><c.icon className="size-5" /></span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="h-card group-hover:text-accent">{c.title}</span>
                        {m && (m.catalogued?.[c.name] != null
                          ? <span className="text-sm tabular-nums text-muted">{nf(m.catalogued[c.name])} <span className="text-xs text-faint">of {nf(m.counts[c.count])} extracted</span></span>
                          : <span className="text-sm tabular-nums text-muted">{nf(m.counts[c.count])}</span>)}
                      </span>
                      <span className="mt-1 block text-sm text-muted">{c.text}</span>
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </Section>

          <Section title="Across the years" hint="The questions and the themes, year by year">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {YEARS.map((c, i) => (
                <motion.li key={c.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.04, duration: 0.3 }}>
                  <Link to={c.to} className={cn(tile, "group flex h-full gap-4 p-5")}>
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><c.icon className="size-5" /></span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="h-card group-hover:text-accent">{c.title}</span>
                        {c.key === "asked" && asked.data && <span className="text-sm tabular-nums text-muted">{nf(asked.data.total)} <span className="text-xs text-faint">questions</span></span>}
                      </span>
                      <span className="mt-1 block text-sm text-muted">{c.text}</span>
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </Section>

          <Section title="Most discussed concepts" hint={top.data ? `the ${nf(mostDiscussed.length)} most-mentioned names among ${nf(m?.counts.concepts ?? top.data.length)} concepts` : undefined}>
            {top.isError ? <p className="text-sm text-muted">The concept list is still being prepared.</p> : !top.data ? <Skeleton className="h-24" /> : (
              <ul className="flex flex-wrap gap-2">
                {mostDiscussed.map((c) => (
                  <li key={c.id}><Link to={kgTo.concept(c.id)} className={pill}>{c.label} <span className="text-xs tabular-nums text-faint">{nf(c.n)}</span></Link></li>
                ))}
              </ul>
            )}
          </Section>

          <Link to={kgTo.review()} className={cn(tile, "group mt-10 flex items-center justify-between gap-4 p-5")}>
            <span className="flex min-w-0 items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-muted"><Activity className="size-5" /></span>
              <span className="min-w-0">
                <span className="h-card block group-hover:text-accent">Review status</span>
                <span className="block text-sm text-muted">How much has been extracted, how confident the extraction is and what still awaits review.</span>
              </span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-faint group-hover:text-accent" />
          </Link>
        </>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ galaxy teaser */
function GalaxyTeaser({ stubs, failed }: { stubs?: ConceptStub[]; failed: boolean }) {
  const pal = usePal();
  // same marks as the full map: hue + shape of the concept's kind
  const marks = useMemo(() => (stubs ?? []).map((s) => familyMark(s.type, pal)), [stubs, pal]);
  const colors = useMemo(() => marks.map((k) => k.color), [marks]);
  const shapes = useMemo(() => Uint8Array.from(marks, (k) => SHAPES.indexOf(k.shape)), [marks]);
  const pass = useMemo(() => new Uint8Array(stubs?.length ?? 0).fill(1), [stubs]);
  const caption = stubs?.length ? <>The <span className="tabular-nums text-ink">{nf(stubs.length)}</span> most-discussed concepts, placed so that ideas discussed together sit together.</> : null;
  return (
    <>
      <Link to={kgTo.atlas()} aria-label="Open the concept galaxy" className="group relative block h-[300px] overflow-hidden rounded-2xl border border-line transition-colors hover:border-accent/60 sm:h-[420px]"
        style={{ background: "radial-gradient(120% 90% at 50% 38%, color-mix(in oklab, var(--raised) 60%, var(--bg)) 0%, var(--bg) 64%)" }}>
        {stubs?.length ? <GalaxyCanvas teaser stubs={stubs} pal={pal} colors={colors} shapes={shapes} pass={pass} />
          : <div className="grid h-full place-items-center px-6 text-center text-sm text-muted">{failed ? "The galaxy is still being charted — the concepts will appear here soon." : "Charting the concepts…"}</div>}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-end gap-3 bg-gradient-to-t from-bg/90 to-transparent p-4 pt-16 sm:justify-between">
          <span className="hidden max-w-md text-sm text-muted sm:block">{caption}</span>
          <span className="btn btn-primary shrink-0 transition-transform group-hover:translate-x-0.5"><Orbit className="size-4" aria-hidden />Enter the galaxy</span>
        </span>
      </Link>
      {/* on a phone the caption would run across the picture: it goes underneath */}
      {caption && <p className="mt-2 text-sm text-muted sm:hidden">{caption}</p>}
    </>
  );
}

/* ------------------------------------------------------------------ subject areas
   One list with every subject area, its full name, an exact figure and a bar on a linear scale — two columns on a wide
   screen, the first twelve and "Show all" on a narrower one. A wheel used to stand beside the first twelve of the same
   list: it repeated it with 13 of 24 names cut, no figures, lengths on a square-root scale and 24 tab stops (review
   findings A9d-25, A5a-33; R11: no chart that only repeats the list beside it). */
function SubjectAreas({ domains }: { domains: KgManifest["domains"] }) {
  const roomy = useMedia("(min-width: 1024px)");
  const [all, setAll] = useState(false);
  const FIRST = 12;
  const rows = useMemo(() => domains.map((d) => ({ key: d.slug, label: labelOf(d.tag), value: d.n, href: kgTo.domain(d.slug) })), [domains]);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const shown = roomy || all ? rows : rows.slice(0, FIRST);
  const half = roomy ? Math.ceil(shown.length / 2) : shown.length;
  return (
    <div className="card p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-x-10 gap-y-1.5 lg:grid-cols-2">
        <HBars unit="tagged passages" max={max} rows={shown.slice(0, half)} />
        {half < shown.length && <HBars unit="tagged passages" max={max} rows={shown.slice(half)} />}
      </div>
      {!roomy && rows.length > FIRST && (
        <button type="button" aria-expanded={all} onClick={() => setAll((x) => !x)} className="mt-3 min-h-11 px-1 text-sm text-accent hover:underline">
          {all ? "Show fewer" : `Show all ${nf(rows.length)} subject areas`}
        </button>
      )}
      <p className="mt-3 text-xs text-muted">Bar length: how many passages carry the subject area’s tag — each {PARTS_SENTENCE} counts once. Choose one to explore it.</p>
    </div>
  );
}
