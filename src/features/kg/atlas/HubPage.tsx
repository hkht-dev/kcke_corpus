/* /knowledge — the knowledge hub: live numbers, a teaser of the concept galaxy, the domain wheel, the catalogues,
   an instant concept search and the most discussed concepts. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { animate, motion, useReducedMotion } from "framer-motion";
import { arc, scaleRadial } from "d3";
import { Activity, ArrowRight, BookOpen, Compass, Lightbulb, ListOrdered, MessageCircleQuestion, Orbit, ShieldX, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtDate, fold } from "@/lib/refs";
import { Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, useConceptTop, useKgAskedIndex, useKgManifest, type CatalogName, type ConceptStub, type KgManifest } from "@/lib/kg";
import { GalaxyCanvas } from "./GalaxyCanvas";
import { ConceptSearch, HBars, KIND, KIND_ORDER, KgPreparing, SHAPES, Section, Skeleton, familyMark, labelOf, pill, tile, usePal, useSize } from "./shared";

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
  const top = useConceptTop();
  const asked = useKgAskedIndex();   // 3 KB: the count on the "Question atlas" tile
  const navigate = useNavigate();
  const m = manifest.data;
  // the same name is often recorded under several concept ids ("Kṛṣṇa" six times): show a name once, with its most-mentioned record
  const mostDiscussed = useMemo(() => {
    const seen = new Set<string>(); const out: ConceptStub[] = [];
    for (const c of [...(top.data ?? [])].sort((a, b) => b.n - a.n)) { const k = fold(c.label); if (seen.has(k)) continue; seen.add(k); out.push(c); if (out.length >= 30) break; }
    return out;
  }, [top.data]);
  // the big figures are everything the extraction found; a catalogue holds a ranked selection of it — say how many
  const held = (name: CatalogName, fallback: string) => { const n = m?.catalogued?.[name]; return n != null ? `${nf(n)} in the catalogue` : fallback; };
  const numbers: { label: string; value: number; to?: string; sub: string }[] = m ? [
    { label: "Concepts", value: m.counts.concepts, to: kgTo.atlas(), sub: `${nf(m.counts.conceptMentions)} mentions` },
    { label: "Claims", value: m.counts.claims, sub: "each traced to a source" },
    { label: "Questions", value: m.counts.questions, to: kgTo.catalog("questions"), sub: held("questions", "what each passage answers") },
    { label: "Analogies", value: m.counts.analogies, to: kgTo.catalog("analogies"), sub: held("analogies", "pictures that explain") },
    { label: "Processes", value: m.counts.chains, to: kgTo.catalog("chains"), sub: held("chains", "how one thing leads to another") },
    { label: "Views answered", value: m.counts.refuted, to: kgTo.catalog("refuted"), sub: held("refuted", "positions answered") },
    { label: "Stories", value: m.counts.stories, to: kgTo.catalog("stories"), sub: held("stories", "histories and anecdotes") },
  ] : [];

  return (
    <Page wide className="pb-14">
      <PageHeader eyebrow="Knowledge layer" title="Knowledge hub"
        lede="The teachings as a map of ideas. Every verse, talk, letter and chapter has been read for the ideas it carries: the concepts it names, what it says about them, the questions it answers and the pictures it uses. Explore them as one connected map, and step from any point straight back to the original words."
        actions={<Link to={kgTo.review()} className="btn max-sm:h-11"><Activity className="size-4" aria-hidden />Review status</Link>} />
      <KgNotice className="mb-6" />
      <ConceptSearch onPick={(r) => navigate(kgTo.concept(r[0]))} placeholder="Look up a concept — try “karma”, “guru”, “ātmā”…" className="mb-8 max-w-xl" limit={12} />

      {manifest.isError ? <KgPreparing what="The knowledge hub" /> : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {(m ? numbers : Array.from({ length: 7 }, () => null)).map((s, i) => {
              if (!s) return <li key={i}><Skeleton className="h-[104px] rounded-2xl" /></li>;
              const body = (
                <>
                  <div className="label">{s.label}</div>
                  <div className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink"><CountUp value={s.value} /></div>
                  <div className="mt-0.5 text-xs text-muted">{s.sub}</div>
                </>
              );
              return (
                <motion.li key={s.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.3 }}>
                  {s.to ? <Link to={s.to} className={cn(tile, "block h-full p-4")}>{body}</Link> : <div className="card h-full p-4">{body}</div>}
                </motion.li>
              );
            })}
          </ul>
          {m && (
            <p className="mt-3 text-sm text-muted">
              Drawn from {KIND_ORDER.filter((k) => m.units[k]).map((k, i, a) => <span key={k}>{i > 0 && (i === a.length - 1 ? " and " : ", ")}<span className="tabular-nums text-ink">{nf(m.units[k])}</span> {KIND[k].units.toLowerCase()}</span>)}
              {m.generatedAt ? <> · digest of {fmtDate(m.generatedAt.slice(0, 10))}</> : null}.
            </p>
          )}

          <Section title="The concept galaxy" hint={<Link to={kgTo.atlas()} className="inline-flex min-h-11 items-center gap-1 text-accent hover:underline sm:min-h-0">Open the full map <ArrowRight className="size-3.5" /></Link>}>
            <GalaxyTeaser stubs={top.data} failed={top.isError} />
          </Section>

          {m && m.domains.length > 0 && (
            <Section title="The domains of the teaching" hint={`${nf(m.domains.length)} subject areas · click one to explore it`}>
              <div className="card grid grid-cols-1 items-center gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                <DomainWheel domains={m.domains} />
                <div>
                  <h3 className="label mb-3">Most discussed domains · tagged passages</h3>
                  <HBars unit="tagged passages" rows={m.domains.slice(0, 12).map((d) => ({ key: d.slug, label: labelOf(d.tag), value: d.n, href: kgTo.domain(d.slug) }))} />
                  {m.domains.length > 12 && (
                    <details className="mt-4 text-sm">
                      <summary className="flex min-h-11 cursor-pointer items-center text-accent hover:underline sm:min-h-0">All {nf(m.domains.length)} domains</summary>
                      <div className="scrollbar-thin mt-3 flex max-h-64 flex-wrap gap-1.5 overflow-y-auto">
                        {m.domains.map((d, i) => <Link key={`${d.slug}-${i}`} to={kgTo.domain(d.slug)} className={cn(pill, "px-2.5 py-0.5 text-xs")}>{labelOf(d.tag)} <span className="tabular-nums text-faint">{nf(d.n)}</span></Link>)}
                      </div>
                    </details>
                  )}
                </div>
              </div>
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

/* ------------------------------------------------------------------ domain wheel */
function DomainWheel({ domains }: { domains: KgManifest["domains"] }) {
  const navigate = useNavigate();
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  const top = useMemo(() => domains.slice(0, 24), [domains]);
  const N = top.length; const max = Math.max(1, ...top.map((d) => d.n));
  const labels = w >= 430;
  const r0 = 58, R = 150, V = labels ? 272 : 158;
  const scale = useMemo(() => scaleRadial().domain([0, max]).range([r0, R]), [max]);
  const wedge = useMemo(() => arc<{ a0: number; a1: number; r: number }>().innerRadius(r0).outerRadius((d) => d.r).startAngle((d) => d.a0).endAngle((d) => d.a1).cornerRadius(3), []);
  const h = hot != null ? top[hot] : null;
  // the hovered domain's name, wrapped to the width of the hub (≤ 16 characters a line, at most three lines)
  const lines = useMemo(() => {
    if (!h) return [];
    const out: string[] = []; let cur = "";
    for (const word of labelOf(h.tag).split(/\s+/)) { if (cur && word !== "/" && `${cur} ${word}`.length > 16) { out.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word; }
    if (cur) out.push(cur);
    return out.length > 3 ? [out[0], out[1], out.slice(2).join(" ")] : out;
  }, [h]);
  return (
    <div ref={ref} className="mx-auto w-full max-w-[560px]">
      <svg viewBox={`${-V} ${-V} ${V * 2} ${V * 2}`} className="block w-full" role="group" aria-label={`Radial chart of the ${N} most discussed domains`} onPointerLeave={() => setHot(null)}>
        {top.map((d, i) => {
          const a0 = (i / N) * Math.PI * 2 + 0.012, a1 = ((i + 1) / N) * Math.PI * 2 - 0.012; const mid = (a0 + a1) / 2;
          const deg = (mid * 180) / Math.PI - 90; const flip = mid > Math.PI;
          const name = labelOf(d.tag);
          return (
            <g key={`${d.slug}-${i}`} role="link" tabIndex={0} aria-label={`${name}: ${nf(d.n)} tagged passages`} className="cursor-pointer outline-none"
              onClick={() => navigate(kgTo.domain(d.slug))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate(kgTo.domain(d.slug)); } }}
              onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)}>
              <path d={wedge({ a0, a1, r: R }) ?? ""} fill="var(--raised)" opacity={hot === i ? 0.9 : 0.45} />
              <path d={wedge({ a0, a1, r: Math.max(r0 + 3, scale(d.n)) }) ?? ""} fill="var(--accent)" opacity={hot == null || hot === i ? 0.9 : 0.4} />
              {labels && (
                <text transform={`rotate(${deg}) translate(${R + 8},0)${flip ? " rotate(180)" : ""}`} textAnchor={flip ? "end" : "start"} dominantBaseline="middle" fontSize={11.5} fill={hot === i ? "var(--ink)" : "var(--muted)"} fontWeight={hot === i ? 600 : 400}>
                  {name.length > 16 ? `${name.slice(0, 15)}…` : name}
                </text>
              )}
            </g>
          );
        })}
        <g pointerEvents="none" textAnchor="middle">
          {h ? (
            <>
              {lines.map((l, i) => <text key={i} y={(i - (lines.length - 1) / 2) * 14 - 8} fontSize={12} fontWeight={600} fill="var(--ink)">{l.length > 16 ? `${l.slice(0, 15)}…` : l}</text>)}
              <text y={lines.length > 2 ? 30 : lines.length > 1 ? 24 : 14} fontSize={12} fill="var(--muted)" className="tabular-nums">{nf(h.n)}</text>
            </>
          ) : (
            <>
              <text y={-2} fontSize={24} fontWeight={600} fill="var(--ink)" className="font-display tabular-nums">{nf(domains.length)}</text>
              <text y={16} fontSize={11} fill="var(--muted)">domains</text>
            </>
          )}
        </g>
      </svg>
      <p className={cn("mt-1 text-center text-xs text-faint", !labels && "mt-2")}>The {N} most discussed domains — bar length shows how many passages carry the tag.</p>
    </div>
  );
}
