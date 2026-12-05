/* /knowledge/concept/:id — one concept: what it is, how often and where it is mentioned, what it is related to,
   what is said about it (always linked back to the source text) and where it appears. */
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Braces, Orbit } from "lucide-react";
import { cn } from "@/lib/cn";
import { BOOK_TITLES, to, verseLabel } from "@/lib/refs";
import { useBooks } from "@/lib/data";
import { Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline, VerseRef } from "@/components/RichText";
import { KgNotice } from "@/features/kg/KgNotice";
import { conceptShard, kgTo, kgUrl, useConcept, useKgManifest, type Concept, type KgKind, type KgSrc } from "@/lib/kg";
import { HBars, KIND, KIND_ORDER, KgPreparing, Section, YearChart, human, pill, relPhrase, relWords, useSize, useSrcInfo, type SrcInfo } from "./shared";

const VERSE_CHIP = "inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-ink no-underline hover:border-accent hover:text-accent";

export default function ConceptPage() {
  const { id } = useParams();
  const q = useConcept(id);
  const manifest = useKgManifest();
  const books = useBooks();
  const info = useSrcInfo();
  const c = q.data;
  const domSlug = useMemo(() => new Map((manifest.data?.domains ?? []).flatMap((d) => [[d.tag, d.slug], [d.slug, d.slug]] as [string, string][])), [manifest.data]);
  const bookRows = useMemo(() => {
    if (!c?.byBook) return [];
    const prose = new Map((books.data ?? []).map((b) => [b.code, b.title]));
    return Object.entries(c.byBook).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([code, n]) => {
      const verse = BOOK_TITLES[code];
      return { key: code, label: verse ?? prose.get(code) ?? code.replace(/_/g, " "), value: n, href: verse ? to.book(code) : prose.has(code) ? to.proseBook(code) : undefined, color: verse ? KIND.v.css : prose.has(code) ? KIND.b.css : "var(--accent)" };
    });
  }, [c, books.data]);
  const grouped = useMemo(() => KIND_ORDER.map((k) => [k, (c?.sources ?? []).filter((s) => s[0] === k)] as [KgKind, KgSrc[]]).filter(([, l]) => l.length), [c]);

  if (q.isLoading) return <Page><Loading label="Gathering what is said…" /></Page>;
  if (q.isError) return <Page><PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept" }]} title="Concept" /><KgNotice className="mb-6" /><KgPreparing what="This concept" /></Page>;
  if (!c || !id) {
    return (
      <Page>
        <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept" }]} title="Concept not found" lede="No concept with this identifier is in the knowledge layer. It may have been merged with another one." />
        <div className="flex flex-wrap gap-2"><Link to={kgTo.atlas()} className={pill}>Open the concept galaxy</Link><Link to={kgTo.hub()} className={pill}>Knowledge hub</Link></div>
      </Page>
    );
  }
  const total = c.n || KIND_ORDER.reduce((s, k) => s + (c.byKind?.[k] ?? 0), 0);
  return (
    <Page className="pb-14">
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept galaxy", to: kgTo.atlas() }, { label: c.label }]} eyebrow={human(c.type)} title={c.label}
        actions={<>
          <Link to={`${kgTo.atlas()}?c=${encodeURIComponent(c.id)}`} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm text-muted hover:border-accent hover:text-ink"><Orbit className="size-4" />Show in galaxy</Link>
          <BookmarkButton kind="concept" id={c.id} title={c.label} href={kgTo.concept(c.id)} />
        </>} />

      {(c.aliases?.length > 0 || c.sanskrit?.length > 0) && (
        <dl className="-mt-3 mb-5 space-y-2 text-sm">
          {c.sanskrit?.length > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><dt className="text-xs uppercase tracking-wider text-faint">Sanskrit</dt>
              <dd className="flex flex-wrap items-baseline gap-x-3 gap-y-1">{c.sanskrit.map((s) => <span key={s} className={/[ऀ-ॿ]/.test(s) ? "deva text-lg text-ink" : "font-serif text-base italic text-ink"}>{s}</span>)}</dd></div>
          )}
          {c.aliases?.length > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><dt className="text-xs uppercase tracking-wider text-faint">Also called</dt>
              <dd className="flex flex-wrap gap-1.5">{c.aliases.map((a) => <span key={a} className="chip">{a}</span>)}</dd></div>
          )}
        </dl>
      )}
      {c.desc && <p className="prose-reading max-w-3xl text-ink"><Inline text={c.desc} /></p>}
      <KgNotice className="mt-5" />

      <Section title="Mentions" hint={<><span className="tabular-nums text-ink">{nf(total)}</span> in all</>}>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {KIND_ORDER.map((k) => (
            <div key={k} className="card p-4">
              <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint"><span className={cn("size-2 rounded-full", KIND[k].dot)} />{KIND[k].many}</dt>
              <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{nf(c.byKind?.[k])}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="card p-4 sm:p-5">
            <h3 className="mb-2 text-sm font-semibold text-ink">Mentions over time <span className="font-normal text-muted">· dated talks and letters, per year</span></h3>
            <YearChart data={c.byYear ?? {}} label={`Mentions of ${c.label} per year`} />
          </div>
          <div className="card p-4 sm:p-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Mentions by book</h3>
            {bookRows.length ? <HBars rows={bookRows} unit="mentions" /> : <p className="py-8 text-center text-sm text-muted">Not mentioned in the books so far.</p>}
          </div>
        </div>
        {c.tags?.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs uppercase tracking-wider text-faint">Domains</span>
            {c.tags.map(([tag, n]) => {
              const slug = domSlug.get(tag);
              const body = <>{human(tag)} <span className="tabular-nums text-faint">{nf(n)}</span></>;
              return slug ? <Link key={tag} to={kgTo.domain(slug)} className={cn(pill, "px-2.5 py-0.5 text-xs")}>{body}</Link> : <span key={tag} className="chip">{body}</span>;
            })}
          </div>
        )}
      </Section>

      {c.related?.length > 0 && (
        <Section title="Related concepts" hint="Click a concept to re-centre on it · the link names come from the extraction and carry no direction">
          <div className="card grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <EgoGraph key={c.id} concept={c} />
            <ul className="scrollbar-thin max-h-[520px] space-y-0.5 overflow-y-auto pr-1">
              {c.related.map(([rid, label, rel]) => (
                <li key={rid}>
                  <Link to={kgTo.concept(rid)} className="group flex items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-raised">
                    <span className="min-w-0 truncate font-medium text-ink group-hover:text-accent">{label}</span>
                    <span className="shrink-0 text-xs text-faint">{relWords(rel)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      {c.claims?.length > 0 && (
        <Section title="What is said about it" hint="AI-written summaries of the sources — not quotations. Follow each link to read the original words.">
          <ul className="grid gap-3 lg:grid-cols-2">
            {c.claims.map((cl, i) => (
              <li key={i} className="card flex flex-col justify-between gap-3 p-4 sm:p-5">
                <p className="font-serif text-[17px] leading-relaxed text-ink"><Inline text={cl.t} /></p>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted">
                  <SourceLink info={info(cl.src)} />
                  <Confidence value={cl.conf} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {grouped.length > 0 && (
        <Section title="Where it appears" hint={`${nf(c.sources.length)} of the most relevant places`}>
          <div className="space-y-5">
            {grouped.map(([k, list]) => <SourceGroup key={k} kind={k} list={list} info={info} />)}
          </div>
        </Section>
      )}

      <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <a href={kgUrl(`concepts/shard/${conceptShard(c.id)}.json`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent"><Braces className="size-4" />View source JSON</a>
        <span className="text-faint">Identifier: <code className="text-xs">{c.id}</code></span>
      </p>
    </Page>
  );
}

function Confidence({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <span className="inline-flex items-center gap-2" title="How confident the extraction is that the source says this">
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-raised" aria-hidden><span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${v}%` }} /></span>
      <span><span className="tabular-nums text-ink">{v}%</span> extraction confidence</span>
    </span>
  );
}
function SourceLink({ info }: { info: SrcInfo }) {
  const K = KIND[info.kind];
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1.5 text-faint"><span className={cn("size-2 rounded-full", K.dot)} />{K.one}</span>
      {info.kind === "v" && <VerseRef id={info.id} className={VERSE_CHIP}>{info.label}</VerseRef>}
      <Link to={info.href} className="inline-flex min-w-0 items-center gap-1 font-medium text-ink hover:text-accent">
        <span className="truncate">{info.kind === "v" ? "Open the verse" : info.label}</span><ArrowUpRight className="size-3.5 shrink-0" />
      </Link>
      {info.kind !== "v" && info.sub && <span className="text-faint">{info.sub}</span>}
    </span>
  );
}
function SourceGroup({ kind, list, info }: { kind: KgKind; list: KgSrc[]; info: (s: KgSrc) => SrcInfo }) {
  const [all, setAll] = useState(false);
  const cap = kind === "v" ? 36 : 8;
  const shown = all ? list : list.slice(0, cap);
  const K = KIND[kind];
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><span className={cn("size-2 rounded-full", K.dot)} />{K.many} <span className="font-normal tabular-nums text-muted">{nf(list.length)}</span></h3>
      {kind === "v" ? (
        <div className="flex flex-wrap gap-1.5">{shown.map((s, i) => <VerseRef key={`${s[1]}-${i}`} id={s[1]} className={VERSE_CHIP}>{verseLabel(s[1])}</VerseRef>)}</div>
      ) : (
        <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {shown.map((s, i) => { const x = info(s); return (
            <li key={`${s[1]}-${s[2]}-${i}`} className="min-w-0">
              <Link to={x.href} className="group block rounded-lg px-2 py-1.5 hover:bg-raised">
                <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{x.label}</span>
                {x.sub && <span className="block truncate text-xs text-muted">{x.sub}{kind === "l" && s[2] ? ` · part ${s[2]}` : ""}</span>}
              </Link>
            </li>
          ); })}
        </ul>
      )}
      {list.length > cap && <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-sm text-accent hover:underline">{all ? "Show fewer" : `Show all ${nf(list.length)}`}</button>}
    </div>
  );
}

/* ------------------------------------------------------------------ ego graph */
/** The concept in the middle, its related concepts on a ring (grouped by kind of relation). Clicking a node re-centres: it navigates to that concept. */
function EgoGraph({ concept }: { concept: Concept }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<string | null>(null);
  const [hotRel, setHotRel] = useState<string | null>(null);
  const { nodes, groups } = useMemo(() => {
    const by = new Map<string, Concept["related"]>();
    for (const r of concept.related) { const a = by.get(r[2]) ?? []; a.push(r); by.set(r[2], a); }
    const gs = [...by].map(([rel, items]) => ({ rel, items: [...items].sort((a, b) => b[3] - a[3]), w: items.reduce((s, r) => s + r[3], 0) })).sort((a, b) => b.w - a.w);
    const flat = gs.flatMap((g) => g.items.map((r) => ({ id: r[0], label: r[1], rel: r[2], w: r[3] })));
    return { nodes: flat, groups: gs };
  }, [concept]);
  const S = Math.max(300, Math.min(w || 560, 620)); const small = S < 440;
  const L = small ? 84 : 128; const R = S / 2 - L - 12; const fs = small ? 10.5 : 12; const maxChars = Math.floor(L / (fs * 0.54));
  const maxW = Math.max(1e-9, ...nodes.map((n) => n.w)); const N = nodes.length;
  const centre = concept.label.length > 26 ? `${concept.label.slice(0, 25)}…` : concept.label;
  const words = centre.split(" "); const half = Math.ceil(words.length / 2);
  const cLines = centre.length > 13 && words.length > 1 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [centre];
  const active = hot ? nodes.find((n) => n.id === hot) : null;
  return (
    <div ref={ref} className="min-w-0">
      <svg viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} width="100%" style={{ maxHeight: 620 }} role="group" aria-label={`Concepts related to ${concept.label}`} onPointerLeave={() => setHot(null)}>
        <circle r={R} fill="none" stroke="var(--line)" strokeDasharray="2 5" />
        {nodes.map((n, i) => {
          const a = (i / N) * Math.PI * 2 - Math.PI / 2; const x = Math.cos(a) * R, y = Math.sin(a) * R; const t = n.w / maxW;
          const on = hot === n.id || (!hot && hotRel === n.rel); const dimmed = (hot && hot !== n.id) || (!hot && hotRel && hotRel !== n.rel);
          return <line key={n.id} x1={Math.cos(a) * 30} y1={Math.sin(a) * 30} x2={x} y2={y} stroke={on ? "var(--accent)" : "var(--faint)"} strokeWidth={0.75 + 2.25 * t} strokeLinecap="round" opacity={dimmed ? 0.12 : on ? 0.95 : 0.2 + 0.4 * t} />;
        })}
        {nodes.map((n, i) => {
          const a = (i / N) * Math.PI * 2 - Math.PI / 2; const deg = (a * 180) / Math.PI; const flip = Math.cos(a) < -1e-6; const t = n.w / maxW; const r = 3.5 + 4.5 * Math.sqrt(t);
          const on = hot === n.id || (!hot && hotRel === n.rel); const dimmed = (hot && hot !== n.id) || (!hot && hotRel && hotRel !== n.rel);
          const text = n.label.length > maxChars ? `${n.label.slice(0, Math.max(3, maxChars - 1))}…` : n.label;
          return (
            <motion.g key={n.id} role="link" tabIndex={0} aria-label={`${n.label}: ${relPhrase(n.rel)}. Open this concept.`} className="cursor-pointer outline-none"
              initial={reduce ? false : { opacity: 0 }} animate={{ opacity: dimmed ? 0.35 : 1 }} transition={{ duration: 0.25, delay: reduce || hot || hotRel ? 0 : Math.min(0.5, i * 0.015) }}
              onClick={() => navigate(kgTo.concept(n.id))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate(kgTo.concept(n.id)); } }}
              onPointerEnter={() => setHot(n.id)} onFocus={() => setHot(n.id)} onBlur={() => setHot(null)}>
              <g transform={`rotate(${deg})`}>
                <rect x={R - 10} y={-fs * 0.8} width={L + 20} height={fs * 1.6} fill="transparent" />
                <circle cx={R} r={r} fill={on ? "var(--accent)" : "var(--surface)"} stroke={on ? "var(--accent)" : "var(--muted)"} strokeWidth={1.5} />
                <text transform={`translate(${R + r + 5},0)${flip ? " rotate(180)" : ""}`} textAnchor={flip ? "end" : "start"} dominantBaseline="central" fontSize={fs} fontWeight={on ? 600 : 400} fill={on ? "var(--ink)" : "var(--muted)"}>{text}</text>
              </g>
            </motion.g>
          );
        })}
        <circle r={30} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} />
        <g pointerEvents="none" textAnchor="middle">
          {cLines.map((l, i) => <text key={i} y={(i - (cLines.length - 1) / 2) * (fs + 2)} dominantBaseline="central" fontSize={fs} fontWeight={600} fill="var(--ink)" stroke="var(--accent-soft)" strokeWidth={3} paintOrder="stroke">{l}</text>)}
        </g>
      </svg>
      <p className="min-h-[1.5rem] text-center text-sm text-muted" aria-live="polite">
        {active ? <><span className="font-medium text-ink">{concept.label}</span> and <span className="font-medium text-ink">{active.label}</span> · {relPhrase(active.rel)}</> : "Hover or focus a concept to see how it is linked."}
      </p>
      <ul className="mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Kinds of relation">
        {groups.map((g) => (
          <li key={g.rel}><button type="button" onPointerEnter={() => setHotRel(g.rel)} onPointerLeave={() => setHotRel(null)} onFocus={() => setHotRel(g.rel)} onBlur={() => setHotRel(null)}
            className={cn("rounded-full border px-2.5 py-0.5 text-xs transition-colors", hotRel === g.rel ? "border-accent text-ink" : "border-line text-muted")}>{relWords(g.rel)} <span className="tabular-nums text-faint">{g.items.length}</span></button></li>
        ))}
      </ul>
    </div>
  );
}
