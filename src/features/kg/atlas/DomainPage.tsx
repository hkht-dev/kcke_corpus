/* /knowledge/domain/:slug — one domain tag: how much is tagged with it, where and when, its leading concepts and sources. */
import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Braces } from "lucide-react";
import { cn } from "@/lib/cn";
import { fold, verseLabel } from "@/lib/refs";
import { Loading, Page, PageHeader, nf } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, kgUrl, useCatalogIndex, useDomain, useKgManifest, type CatalogName, type KgKind } from "@/lib/kg";
import { CATALOGS, CATALOG_ORDER } from "@/features/kg/catalogs/lib";
import { HBars, KIND, KIND_ORDER, KgPreparing, Section, YearChart, human, labelOf, pill, useSrcInfo } from "./shared";

/** How many items a catalogue holds for one domain (catalogue shards are keyed by domain slug). */
function useCatalogCount(name: CatalogName, slug?: string) {
  const ix = useCatalogIndex(name).data;
  return ix?.shards.find((x) => x.key === slug)?.n ?? 0;
}

export default function DomainPage() {
  const { slug } = useParams();
  const q = useDomain(slug);
  const manifest = useKgManifest();
  const info = useSrcInfo();
  const d = q.data;
  const { rank, total, prev, next } = useMemo(() => {
    const all = manifest.data?.domains ?? []; const i = all.findIndex((x) => x.slug === slug);
    return { rank: i, total: all.length, prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
  }, [manifest.data, slug]);
  const crumbs = [{ label: "Knowledge", to: kgTo.hub() }, { label: "Domains", to: kgTo.hub() }, { label: d ? labelOf(d.tag) : "Domain" }];
  const inCatalog: Record<CatalogName, number> = {
    questions: useCatalogCount("questions", slug), analogies: useCatalogCount("analogies", slug), refuted: useCatalogCount("refuted", slug),
    chains: useCatalogCount("chains", slug), instructions: useCatalogCount("instructions", slug), stories: useCatalogCount("stories", slug),
  };
  // one name is often recorded under several concept ids: list a name once, with its most-mentioned record
  const leading = useMemo(() => {
    const seen = new Set<string>();
    return (d?.topConcepts ?? []).filter(([, label]) => { const k = fold(label); if (seen.has(k)) return false; seen.add(k); return true; });
  }, [d]);

  if (q.isLoading) return <Page wide><Loading label="Surveying the domain…" /></Page>;
  if (q.isError || !d) return <Page wide><PageHeader crumbs={crumbs} title={slug ? human(slug) : "Domain"} /><KgNotice className="mb-6" /><KgPreparing what="This domain" /></Page>;

  const kinds = KIND_ORDER.map((k) => ({ k, n: d.byKind?.[k] ?? 0 }));
  const sum = kinds.reduce((s, x) => s + x.n, 0) || 1;
  const topN = Math.max(1, ...leading.map((c) => c[2]));
  const shelves = CATALOG_ORDER.filter((n) => inCatalog[n] > 0);
  const verses = d.topSources.filter((s) => s[0] === "v");
  const others = d.topSources.filter((s) => s[0] !== "v");
  return (
    <Page wide className="pb-14">
      <PageHeader crumbs={crumbs} eyebrow="Domain of the teaching" title={labelOf(d.tag)}
        lede={<>Passages that the extraction tagged with this subject area{rank >= 0 ? <> — the {ordinal(rank + 1)} most discussed of {nf(total)} domains</> : null}.</>} />
      <KgNotice className="mb-6" />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="card col-span-2 p-4 sm:col-span-1">
          <dt className="text-xs uppercase tracking-wider text-faint">Tagged passages</dt>
          <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{nf(d.n)}</dd>
        </div>
        {kinds.map(({ k, n }) => (
          <div key={k} className="card p-4">
            <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint"><span className={cn("size-2 rounded-full", KIND[k].dot)} />{KIND[k].many}</dt>
            <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{nf(n)}</dd>
            <dd className="text-xs tabular-nums text-muted">{Math.round((n / sum) * 100)}%</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="card p-4 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">Where it is discussed <span className="font-normal text-muted">· tagged passages by kind of source</span></h2>
          <HBars unit="tagged passages" rows={kinds.map(({ k, n }) => ({ key: k, label: KIND[k as KgKind].many, value: n, color: KIND[k as KgKind].css }))} />
        </div>
        <div className="card p-4 sm:p-5">
          <h2 className="mb-2 text-sm font-semibold text-ink">When it is discussed <span className="font-normal text-muted">· dated talks and letters, per year</span></h2>
          <YearChart data={d.byYear ?? {}} unit="tagged passages" label={`Passages tagged ${labelOf(d.tag)} per year`} height={200} />
        </div>
      </div>

      {leading.length > 0 && (
        <Section title="Leading concepts" hint="Most mentioned within this domain">
          <ul className="flex flex-wrap items-center gap-2">
            {leading.map(([id, label, n]) => (
              <li key={id}><Link to={kgTo.concept(id)} className={pill} style={{ fontSize: `${(0.8 + 0.35 * Math.sqrt(n / topN)).toFixed(3)}rem` }}>{label} <span className="text-xs tabular-nums text-faint">{nf(n)}</span></Link></li>
            ))}
          </ul>
        </Section>
      )}

      {shelves.length > 0 && (
        <Section title="In the catalogues" hint="What the catalogues hold for this domain">
          <ul className="flex flex-wrap gap-2">
            {shelves.map((n) => { const C = CATALOGS[n]; return (
              <li key={n}><Link to={kgTo.catalog(n, d.slug)} className={pill}><C.icon aria-hidden className="size-4 text-faint" />{C.short} <span className="text-xs tabular-nums text-faint">{nf(inCatalog[n])}</span></Link></li>
            ); })}
          </ul>
        </Section>
      )}

      {d.topSources.length > 0 && (
        <Section title="Where to read about it" hint="The sources most concerned with this domain">
          {verses.length > 0 && (
            <div className="mb-5">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><span className={cn("size-2 rounded-full", KIND.v.dot)} />Verses <span className="font-normal tabular-nums text-muted">{nf(verses.length)}</span></h3>
              <div className="flex flex-wrap gap-1.5">
                {verses.map((s, i) => <VerseRef key={`${s[1]}-${i}`} id={s[1]} className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-ink no-underline hover:border-accent hover:text-accent">{verseLabel(s[1])}</VerseRef>)}
              </div>
            </div>
          )}
          {others.length > 0 && (
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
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

      <nav className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Neighbouring domains">
        {prev ? <Link to={kgTo.domain(prev.slug)} className={pill}><ArrowLeft className="size-3.5" />{labelOf(prev.tag)}</Link> : <span />}
        <a href={kgUrl(`domains/${d.slug}.json`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-muted hover:text-accent"><Braces className="size-4" />Knowledge digest file (JSON)</a>
        {next ? <Link to={kgTo.domain(next.slug)} className={pill}>{labelOf(next.tag)}<ArrowRight className="size-3.5" /></Link> : <span />}
      </nav>
    </Page>
  );
}
const ordinal = (n: number) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n === 1 ? "single" : `${nf(n)}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`; };
