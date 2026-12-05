import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Hourglass } from "lucide-react";
import { kgTo, useCatalogIndex, type CatalogName } from "@/lib/kg";
import { Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { CATALOGS, CATALOG_ORDER } from "./lib";

function CatalogCard({ name, i }: { name: CatalogName; i: number }) {
  const meta = CATALOGS[name];
  const q = useCatalogIndex(name);
  const reduce = useReducedMotion();
  const idx = q.data && Array.isArray(q.data.shards) ? q.data : undefined;
  const shards = idx ? [...idx.shards].sort((a, b) => b.n - a.n) : [];
  const total = idx?.total ?? 0;
  const Icon = meta.icon;
  return (
    <motion.section initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: reduce ? 0 : i * 0.05 }}
      className="card flex flex-col p-5" aria-label={meta.title}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden><Icon className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="h-card"><Link to={kgTo.catalog(name)} className="hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{meta.title}</Link></h2>
          <p className="mt-0.5 text-sm tabular-nums text-muted">
            {q.isLoading ? "Counting…" : idx ? <><span className="font-semibold text-ink">{nf(total)}</span> {total === 1 ? meta.one : meta.many} in {nf(shards.length)} {shards.length === 1 ? "domain" : "domains"}</>
              : <span className="inline-flex items-center gap-1.5"><Hourglass className="size-3.5" />The knowledge layer is being prepared</span>}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">{meta.lede}</p>
      {shards.length > 0 && (
        <>
          {/* share of each domain, largest first */}
          <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
            {shards.slice(0, 12).map((s, j) => <span key={s.key} style={{ width: `${(s.n / Math.max(1, total)) * 100}%`, opacity: 1 - j * 0.07 }} className="border-r border-surface bg-accent last:border-0" />)}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {shards.slice(0, 8).map((s) => (
              <Link key={s.key} to={kgTo.catalog(name, s.key)} className="chip !py-0.5 transition-colors hover:!border-accent/60 hover:!text-accent max-sm:min-h-11 max-sm:!px-3">{s.label} <span className="tabular-nums text-faint">{nf(s.n)}</span></Link>
            ))}
            {shards.length > 8 && <Link to={kgTo.catalog(name)} className="chip !border-dashed !py-0.5 hover:!text-accent max-sm:min-h-11 max-sm:!px-3">+{shards.length - 8} more</Link>}
          </div>
        </>
      )}
      <div className="mt-auto pt-5">
        {/* six equal doors: plain buttons — a page has one primary action at most (R6) */}
        <Link to={kgTo.catalog(name)} className="btn max-sm:h-11">
          {name === "questions" ? "Ask a question" : `Open ${meta.short.toLowerCase()}`}<ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </motion.section>
  );
}

export default function BrowsePage() {
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Catalogues" }]} eyebrow="Knowledge layer"
        title="Catalogues"
        lede="Six catalogues of the teachings: the questions the texts answer, analogies, views answered, processes, practical instructions and stories. Each entry is gathered from a passage and linked straight back to it." />
      <KgNotice className="mb-8" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {CATALOG_ORDER.map((n, i) => <CatalogCard key={n} name={n} i={i} />)}
      </div>
    </Page>
  );
}
