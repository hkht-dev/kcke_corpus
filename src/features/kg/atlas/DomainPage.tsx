/* /knowledge/domain/:slug — one subject area (a domain tag of the extraction): how much is tagged with it, where and
   when, its leading concepts and sources. The page says "subject area" throughout (DESIGN_RULES names; review finding
   A5a-23); "domain" stays only in the data and the address. */
import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Braces } from "lucide-react";
import { cn } from "@/lib/cn";
import { fold, verseLabel } from "@/lib/refs";
import { Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, kgUrl, useCatalogIndex, useDomain, useKgManifest, type CatalogName } from "@/lib/kg";
import { CATALOGS, CATALOG_ORDER, mergeParts } from "@/features/kg/catalogs/lib";
import { KIND, KIND_ORDER, KgPreparing, PARTS_SENTENCE, SUBJECT_AREAS, Section, YearChart, labelOf, pill, useSrcInfo } from "./shared";

/** How many items a catalogue holds for one domain (catalogue shards are keyed by domain slug). */
function useCatalogCount(name: CatalogName, slug?: string) {
  const ix = useCatalogIndex(name).data;
  // a domain the generator wrote in parts ("slug", "slug-2" …) counts all of them (mergeParts)
  return (ix && Array.isArray(ix.shards) ? mergeParts(ix) : undefined)?.shards.find((x) => x.key === slug)?.n ?? 0;
}

export default function DomainPage() {
  const { slug } = useParams();
  const manifest = useKgManifest();
  /* the manifest lists every subject area: an address it does not know is said to be unknown, without asking for a file
     that is not there (review finding A5a-16: a typing mistake read "The knowledge layer is being prepared", with a 404).
     null while the manifest loads; when it cannot be read, the file itself is tried. */
  const known = manifest.data ? manifest.data.domains.some((x) => x.slug === slug) : manifest.isError ? true : null;
  const q = useDomain(known ? slug : undefined);
  const info = useSrcInfo();
  const d = q.data;
  const { rank, total, prev, next } = useMemo(() => {
    const all = manifest.data?.domains ?? []; const i = all.findIndex((x) => x.slug === slug);
    return { rank: i, total: all.length, prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
  }, [manifest.data, slug]);
  const crumbs = [{ label: "Knowledge", to: kgTo.hub() }, { label: "Subject areas", to: SUBJECT_AREAS }, { label: d ? labelOf(d.tag) : "Subject area" }];
  const inCatalog: Record<CatalogName, number> = {
    questions: useCatalogCount("questions", slug), analogies: useCatalogCount("analogies", slug), refuted: useCatalogCount("refuted", slug),
    chains: useCatalogCount("chains", slug), instructions: useCatalogCount("instructions", slug), stories: useCatalogCount("stories", slug),
  };
  // one name is often recorded under several concept ids: list a name once, with its most-mentioned record
  const leading = useMemo(() => {
    const seen = new Set<string>();
    return (d?.topConcepts ?? []).filter(([, label]) => { const k = fold(label); if (seen.has(k)) return false; seen.add(k); return true; });
  }, [d]);

  if (known === false) {
    return (
      <Page wide>
        <PageHeader crumbs={crumbs} title="Subject area not found" lede="No subject area of the knowledge layer has this address. It may be mistyped, or it may name a subject area that is no longer used." />
        <KgNotice compact className="mb-6" />
        <div className="flex flex-wrap gap-2">
          <Link to={SUBJECT_AREAS} className={pill}>All subject areas</Link>
          <Link to={kgTo.atlas()} className={pill}>Open the concept galaxy</Link>
          <Link to={kgTo.hub()} className={pill}>Knowledge hub</Link>
        </div>
      </Page>
    );
  }
  if (known === null || q.isLoading) return <Page wide><Loading label="Surveying the subject area…" /></Page>;
  if (q.isError || !d) return <Page wide><PageHeader crumbs={crumbs} title="Subject area" /><KgNotice className="mb-6" /><KgPreparing what="This subject area" /></Page>;

  const kinds = KIND_ORDER.map((k) => ({ k, n: d.byKind?.[k] ?? 0 }));
  const sum = kinds.reduce((s, x) => s + x.n, 0) || 1;
  const topN = Math.max(1, ...leading.map((c) => c[2]));
  const shelves = CATALOG_ORDER.filter((n) => inCatalog[n] > 0);
  const verses = d.topSources.filter((s) => s[0] === "v");
  const others = d.topSources.filter((s) => s[0] !== "v");
  return (
    <Page wide className="pb-14">
      <PageHeader crumbs={crumbs} eyebrow="Subject area" title={labelOf(d.tag)}
        lede={<>Passages that the extraction tagged with this subject area{rank >= 0 ? <> — the {ordinal(rank + 1)} most discussed of {nf(total)} subject areas</> : null}.</>} />
      <KgNotice className="mb-6" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat className="col-span-2 sm:col-span-1" label="Tagged passages" value={nf(d.n)} sub="in all" />
        {kinds.map(({ k, n }) => <Stat key={k} label={KIND[k].parts} value={nf(n)} sub={`${Math.round((n / sum) * 100)}%`} tone={KIND[k].tone} />)}
      </div>
      {/* the figures count passages, not talks or books (review finding A5a-21: "Talks 14,681" beside 3,854 talks in the library) */}
      <p className="mt-2 max-w-3xl text-xs text-muted">A passage is counted once in each {PARTS_SENTENCE} tagged with this subject area. A talk is read in segments and a book chapter in passages, so these are not numbers of talks or of books.</p>

      {/* the four tiles above already say where it is discussed; a four-bar chart of the same numbers would only repeat them (R11) */}
      <div className="card mt-3 p-5">
        <h2 className="h-card mb-2">When it is discussed <span className="font-sans text-sm font-normal text-muted">· in talks and letters with a known year</span></h2>
        <YearChart data={d.byYear ?? {}} unit="tagged passages" label={`Passages tagged ${labelOf(d.tag)} per year`} height={200}
          undated={Math.max(0, (d.byKind?.l ?? 0) + (d.byKind?.t ?? 0) - Object.values(d.byYear ?? {}).reduce((s, n) => s + n, 0))} undatedIn="talks and letters without a known year" />
      </div>

      {leading.length > 0 && (
        <Section title="Leading concepts" hint="Most mentioned within this subject area">
          <ul className="flex flex-wrap items-center gap-2">
            {leading.map(([id, label, n]) => (
              <li key={id}><Link to={kgTo.concept(id)} className={pill} style={{ fontSize: `${(0.8 + 0.35 * Math.sqrt(n / topN)).toFixed(3)}rem` }}>{label} <span className="text-xs tabular-nums text-faint">{nf(n)}</span></Link></li>
            ))}
          </ul>
        </Section>
      )}

      {shelves.length > 0 && (
        <Section title="In the catalogues" hint="What the catalogues hold for this subject area">
          <ul className="flex flex-wrap gap-2">
            {shelves.map((n) => { const C = CATALOGS[n]; return (
              <li key={n}><Link to={kgTo.catalog(n, d.slug)} className={pill}><C.icon aria-hidden className="size-4 text-faint" />{C.short} <span className="text-xs tabular-nums text-faint">{nf(inCatalog[n])}</span></Link></li>
            ); })}
          </ul>
        </Section>
      )}

      {d.topSources.length > 0 && (
        <Section title="Where to read about it" hint="The sources most concerned with this subject area">
          {verses.length > 0 && (
            <div className="mb-5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><span className={cn("size-2 rounded-full", KIND.v.dot)} />Verses <span className="font-normal tabular-nums text-muted">{nf(verses.length)}</span></h3>
              <div className="flex flex-wrap gap-1.5">
                {verses.map((s, i) => <VerseRef key={`${s[1]}-${i}`} id={s[1]} className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-ink no-underline hover:border-accent hover:text-accent max-sm:min-h-11 max-sm:px-3">{verseLabel(s[1])}</VerseRef>)}
              </div>
            </div>
          )}
          {others.length > 0 && (
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
              {others.map((s, i) => { const x = info(s); return (
                <li key={`${s[1]}-${s[2]}-${i}`} className="min-w-0">
                  <Link to={x.href} className="group flex items-baseline gap-2.5 rounded-lg px-2 py-1.5 hover:bg-raised">
                    <span className={cn("mt-1.5 size-2 shrink-0 self-start rounded-full", KIND[x.kind].dot)} title={KIND[x.kind].one} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{x.label}</span>
                      <span className="block truncate text-xs text-muted">{KIND[x.kind].one}{x.sub ? ` · ${x.sub}` : ""}</span>
                    </span>
                  </Link>
                </li>
              ); })}
            </ul>
          )}
        </Section>
      )}

      <nav className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Neighbouring subject areas">
        {prev ? <Link to={kgTo.domain(prev.slug)} className={pill}><ArrowLeft className="size-3.5" />{labelOf(prev.tag)}</Link> : <span />}
        <a href={kgUrl(`domains/${d.slug}.json`)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-muted hover:text-accent sm:min-h-0"><Braces className="size-4" />Knowledge digest file (JSON)</a>
        {next ? <Link to={kgTo.domain(next.slug)} className={pill}>{labelOf(next.tag)}<ArrowRight className="size-3.5" /></Link> : <span />}
      </nav>
    </Page>
  );
}
const ordinal = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n === 1 ? "single" : `${nf(n)}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`; };
