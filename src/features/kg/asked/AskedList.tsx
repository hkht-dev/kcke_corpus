/* The list of the Question atlas: a window-virtualised column of cards (never more than a screenful is in the page).
   A card shows the wording from asked/all.json at once and fills in from its year file, which is fetched only when one
   of its questions comes into view. Nothing here is a quotation: the wording and the answer points are the extraction's. */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWindowVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { catLabel, to } from "@/lib/refs";
import { getJSON } from "@/lib/data";
import { kgTo, kgUrl, useKgAsked, type ConceptSearchRow, type KgAskedItem } from "@/lib/kg";
import { Inline } from "@/components/RichText";
import { segAnchor, talkDateLabel, talkKindColor } from "@/features/lectures/lib";
import { human } from "../atlas/shared";
import { itemOf, splitWording, type Table } from "./data";
import { useSeen } from "./viz";

/** The talk page of a question, at the segment of the exchange. Talk ids carry diacritics and dots, so they are encoded. */
export const exchangeHref = (talk: string, seg: number | null | undefined) => `/lectures/${encodeURIComponent(talk)}${seg ? `#${segAnchor(seg)}` : ""}`;
const segOfId = (id: string) => { const m = /_S(\d+)_Q\d+$/.exec(id); return m ? Number(m[1]) : null; };

/* ------------------------------------------------------------------ concept names */
const labelMaps = new WeakMap<ConceptSearchRow[], Map<string, string>>();
const NAMES = "concepts/search.json";
/** The names of the concepts on the cards (1.1 MB; 285 KB compressed). Read when the list comes near the screen — the
    page opens on its charts, a screen or two above the list — or at once when the file is already at hand (coming
    back from a talk), so that the cards are drawn with their names and keep their height (review finding A9c-04). */
function useConceptNames(near: boolean): { name: (id: string) => string | null; failed: boolean } {
  const qc = useQueryClient();
  const atHand = qc.getQueryData(["kg", NAMES]) !== undefined;
  const q = useQuery({ queryKey: ["kg", NAMES], queryFn: () => getJSON<ConceptSearchRow[]>(kgUrl(NAMES)), enabled: near || atHand, staleTime: Infinity, retry: 0 });
  const map = useMemo(() => {
    if (!q.data) return null;
    let m = labelMaps.get(q.data);
    if (!m) { m = new Map(q.data.map((r) => [r[0], r[1]] as const)); labelMaps.set(q.data, m); }
    return m;
  }, [q.data]);
  return { name: useCallback((id: string) => map?.get(id) ?? null, [map]), failed: q.isError };
}
/** Only if the concept index cannot be read: the id in words ("Concept_IndividualSoul" -> "Individual soul"). */
const nameFromId = (id: string) => human(id.replace(/^[A-Za-z]+_/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2"));

/* ------------------------------------------------------------------ one question */
const CHIP = "chip no-underline hover:border-accent hover:text-accent focus-visible:border-accent max-md:min-h-11 max-md:px-3";

/** note: the extraction's remark on the question, a field of its own in newer data (older data has it in brackets after `q`) */
function Wording({ id, q, note: given, open, onToggle, width }: { id: string; q: string; note?: string; open: boolean; onToggle: () => void; width: number }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [over, setOver] = useState(false);
  const { body, note } = useMemo(() => {
    const split = splitWording(q);
    const extra = given?.trim();
    return extra ? { body: split.body, note: `(${extra.replace(/^\((.*)\)$/s, "$1")})` } : split;
  }, [q, given]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    setOver(el.scrollHeight - el.clientHeight > 2);
  }, [q, note, open, width]);
  return (
    <div>
      <h3 ref={ref} id={id} className={cn("font-sans text-base font-medium leading-relaxed text-ink [text-wrap:pretty]", !open && "line-clamp-6")}>
        <Inline text={body} />{note && <span className="font-sans text-[0.8125rem] text-muted"> {note}</span>}
      </h3>
      {(over || open) && <button type="button" aria-expanded={open} onClick={onToggle} className="mt-1 inline-flex items-center py-1 text-xs font-medium text-accent hover:underline max-md:min-h-11">{open ? "Less" : "More"}</button>}
    </div>
  );
}

const Dot = () => <span aria-hidden className="text-faint">·</span>;

function Meta({ it }: { it: KgAskedItem }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[0.8125rem] leading-5 text-muted max-md:gap-y-2.5">
      {it.who
        ? <span className="inline-flex items-center gap-1.5">Asked by{" "}
            {it.whoSlug
              ? <Link to={to.person(it.whoSlug)} className="relative rounded-full bg-raised px-2 py-0.5 font-medium text-muted no-underline transition-colors hover:text-accent max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-2.5 max-md:after:content-['']" title={`Open the page of ${it.who}`}>{it.who}</Link>
              : <span className="rounded-full bg-raised px-2 py-0.5 font-medium text-muted" title="The transcript labels this speaker but does not name them">{it.who}</span>}
          </span>
        : it.own
          ? <span className="font-medium text-muted" title="A question Śrīla Prabhupāda himself put to those present (a reviewed list)">Śrīla Prabhupāda’s own question</span>
          : <span className="text-faint" title="The transcript does not say who asked">Asker not recorded</span>}
      <Dot />
      <span className="whitespace-nowrap tabular-nums">{talkDateLabel(it)}</span>
      {it.loc && (
        <>
          <Dot />
          {/* 24 px high beside a pointer, a hit area of 44 px on a phone (as the asker's name has) */}
          {it.place ? <Link to={to.place(it.place)} className="relative py-0.5 text-muted underline-offset-4 hover:text-accent hover:underline max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-2.5 max-md:after:content-['']">{it.loc}</Link> : <span>{it.loc}</span>}
        </>
      )}
      <Dot />
      <span className="inline-flex min-w-0 items-center gap-1.5" title={`Kind of talk: ${catLabel(it.cat)}`}>
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: talkKindColor(it.cat) }} />
        <span className="truncate">{it.title || catLabel(it.cat)}</span>
      </span>
      <span className="chip ml-auto shrink-0" title="Kind of question, as the extraction classed it">{human(it.type)}</span>
    </div>
  );
}

function Answer({ it }: { it: KgAskedItem }) {
  return (
    <div className="min-w-0 lg:border-l lg:border-line lg:pl-8">
      <div className="label">Points of the answer</div>
      {it.a.length > 0 ? (
        <>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink/90">
            {it.a.map((a, j) => (
              <li key={j} className="relative pl-4 [text-wrap:pretty]"><span aria-hidden className="absolute left-0 top-[0.62em] size-1.5 rounded-full bg-line-strong" /><Inline text={a} /></li>
            ))}
          </ul>
          {!!it.more && <p className="mt-1.5 pl-4 text-xs text-faint">{it.more} more {it.more === 1 ? "point" : "points"} of this answer {it.more === 1 ? "is" : "are"} not shown here.</p>}
        </>
      ) : <p className="mt-2 text-sm text-muted">No point of the answer was extracted — read the exchange in the talk.</p>}
      <Link to={exchangeHref(it.talk, it.seg)} className="mt-3 inline-flex items-center gap-1 py-1 text-sm font-medium text-accent hover:underline max-md:min-h-11">
        Read the exchange in the talk<ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </div>
  );
}

const Card = memo(function Card({ table, row, open, onToggle, width, name, namesFailed }: {
  table: Table; row: number; open: boolean; onToggle: (id: string) => void; width: number; name: (id: string) => string | null; namesFailed: boolean;
}) {
  const r = table.rows[row], id = r[0];
  const shard = useKgAsked(table.shardIds[table.shard[row]]);
  const it = itemOf(shard.data, id, table.pos[row]);
  const hid = `q-${id}`;
  const toggle = useCallback(() => onToggle(id), [onToggle, id]);
  const fallbackLink = (
    <Link to={exchangeHref(r[3], segOfId(id))} className="inline-flex items-center gap-1 py-1 text-sm font-medium text-accent hover:underline max-md:min-h-11">
      Read the exchange in the talk<ArrowRight aria-hidden className="size-3.5" />
    </Link>
  );
  return (
    <article aria-labelledby={hid} className="card p-4 sm:p-5">
      {it ? <Meta it={it} /> : <div aria-hidden className="h-5 w-2/3 max-w-md animate-pulse rounded-full bg-raised" />}
      <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          <Wording id={hid} q={it?.q ?? r[1]} note={it?.note} open={open} onToggle={toggle} width={width} />
          {it?.w !== undefined && <p data-wording={it.w} className="mt-1 text-xs text-muted">{it.w === 2 ? "The question in the words of the transcript" : it.w === 1 ? "Close to the words of the transcript, retouched by the extraction" : "A summary of the question by the extraction — not the words that were spoken"}</p>}
          {it && it.concepts.length > 0 && (
            <ul aria-label="Concepts of this exchange" className="mt-3 flex flex-wrap gap-1.5">
              {it.concepts.map((c) => {
                const label = name(c) ?? (namesFailed ? nameFromId(c) : null);
                return <li key={c}>{label ? <Link to={kgTo.concept(c)} className={CHIP}>{label}</Link> : <span aria-hidden className="chip w-24 animate-pulse bg-raised text-transparent">…</span>}</li>;
              })}
            </ul>
          )}
          {it && it.tags.length > 0 && <p className="mt-2.5 text-xs text-faint">Themes: {it.tags.join(" · ")}</p>}
        </div>
        {it ? <Answer it={it} /> : shard.isError ? (
          <div role="alert" className="min-w-0 text-sm text-muted lg:border-l lg:border-line lg:pl-8">
            <p>The details of this question could not be loaded.</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <button type="button" onClick={() => void shard.refetch()} className="btn btn-sm">Try again</button>
              {fallbackLink}
            </div>
          </div>
        ) : shard.data ? (
          <div className="min-w-0 text-sm text-muted lg:border-l lg:border-line lg:pl-8"><p>The year file does not hold the details of this question.</p><div className="mt-2">{fallbackLink}</div></div>
        ) : (
          <div role="status" className="min-w-0 lg:border-l lg:border-line lg:pl-8">
            <span className="sr-only">Loading the answer points…</span>
            <div aria-hidden className="space-y-2.5"><div className="h-3 w-44 animate-pulse rounded-full bg-raised" /><div className="h-3.5 w-full animate-pulse rounded-full bg-raised" /><div className="h-3.5 w-11/12 animate-pulse rounded-full bg-raised" /><div className="h-3.5 w-2/3 animate-pulse rounded-full bg-raised" /></div>
          </div>
        )}
      </div>
      {it && (it.review || it.dupOf) && (
        <div className="mt-3 space-y-1 border-t border-line pt-2.5 text-xs text-faint">
          {it.review && <p>The extraction asked for a senior review of this question or of one of its answer points.</p>}
          {it.dupOf && <p>This talk is a second recording of the same event, so its questions appear twice. <Link to={exchangeHref(it.dupOf, null)} className="text-accent hover:underline">Open the first recording</Link></p>}
        </div>
      )}
    </article>
  );
});

/* ------------------------------------------------------------------ the list */
/** Measured card heights of the last visit, so that Back lands on the same question. */
let saved: { sig: string; vw: number; cache: VirtualItem[] } | null = null;

export function AskedList({ table, matches, sig }: { table: Table; matches: Int32Array; /** identifies the current selection (the query string) */ sig: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ margin: 0, width: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const upd = () => setBox((b) => {
      const margin = Math.round(el.getBoundingClientRect().top + window.scrollY), width = Math.round(el.clientWidth);
      return Math.abs(margin - b.margin) > 1 || width !== b.width ? { margin, width } : b;
    });
    upd();
    // everything above the list (charts, filter row) changes height as it loads and as filters come and go
    const ro = new ResizeObserver(upd);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
  const wide = box.width >= 900;
  const getItemKey = useCallback((i: number) => table.rows[matches[i]][0], [table, matches]);
  const initial = useMemo(() => (saved && saved.sig === sig && saved.vw === window.innerWidth && saved.cache.length === matches.length ? saved.cache : undefined), []); // eslint-disable-line react-hooks/exhaustive-deps
  const virt = useWindowVirtualizer({
    count: matches.length, overscan: 4, scrollMargin: box.margin, getItemKey, initialMeasurementsCache: initial,
    estimateSize: () => (wide ? 232 : 420),
    // the site sets `scroll-behavior: smooth` on <html>; corrections of the list must not animate
    scrollToFn: (offset, { adjustments = 0 }) => window.scrollTo({ top: offset + adjustments, behavior: "instant" }),
  });
  const virtRef = useRef(virt); virtRef.current = virt;
  const sigRef = useRef(sig); sigRef.current = sig;
  useEffect(() => () => { saved = { sig: sigRef.current, vw: window.innerWidth, cache: virtRef.current.measurementsCache }; }, []);

  // a new selection starts at its first question: if the reader is further down, bring the top of the list back into view
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = ref.current;
    if (!el) return;
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY) - 150;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  }, [sig]);

  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = useCallback((id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);
  const [seenRef, near] = useSeen<HTMLDivElement>("400px");
  const setRef = useCallback((el: HTMLDivElement | null) => { ref.current = el; seenRef(el); }, [seenRef]);
  const names = useConceptNames(near);

  return (
    <div ref={setRef} role="list" aria-label="Questions" className="relative" style={{ height: virt.getTotalSize() }}>
      {virt.getVirtualItems().map((v) => {
        const row = matches[v.index];
        return (
          <div key={v.key} data-index={v.index} ref={virt.measureElement} role="listitem" className="absolute left-0 top-0 w-full pb-3" style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
            <Card table={table} row={row} open={open.has(table.rows[row][0])} onToggle={toggle} width={box.width} name={names.name} namesFailed={names.failed} />
          </div>
        );
      })}
    </div>
  );
}
