/* /compare/:id — two or three talks on the same verse, side by side. */
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { useLecture, useLectureMap, useVerse, useXref } from "@/lib/data";
import type { LectureStub, RawSegment } from "@/lib/types";
import { catLabel, fmtDate, rawPath, to, verseBook } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader } from "@/components/ui";
import { Inline, RichText } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { btn, Eyebrow, Segmented, SizeControl, SourceLink } from "./bits";
import { fullLabel, parseId, sameVerse, useDocTitle } from "./lib";

interface Option { id: string; stub: LectureStub; segs: number[]; topical: boolean }
const SLOTS = ["a", "b", "c"] as const;

/** Is this lecture a class on the verse itself (rather than one that merely quotes it)? Lecture ids carry their topic: 681129_BG_2_13_LOS_ANGELES. */
function isTopical(lectureId: string, title: string, verseId: string): boolean {
  const p = parseId(verseId);
  if (!p) return false;
  const m = lectureId.match(/^\d+_(BG|SB|CC|ISO|NOI)_((?:ADI|MADHYA|ANTYA)_)?(\d+(?:_\d+)*)(?:_|$)/);
  if (m && m[1] === p.book) {
    const ref = `${m[1]}_${m[2] ?? ""}${m[3]}`;
    if (sameVerse(ref, verseId)) return true;
  }
  // title ranges such as "Bhagavad-gītā 5.7–13"
  const t = title.match(/(\d+)\.(\d+)(?:\.(\d+))?\s*[–-]\s*(\d+)\s*$/);
  if (t && verseBook(verseId) === (m?.[1] ?? "")) {
    const head = [t[1], t[2], t[3]].filter(Boolean).map(Number);
    const start = head[head.length - 1], end = Number(t[4]);
    const v = p.nums[p.nums.length - 1];
    return head.length === p.nums.length && head.slice(0, -1).every((x, i) => x === p.nums[i]) && v >= start && v <= end;
  }
  return false;
}

export default function Compare() {
  const { id = "" } = useParams();
  const verse = useVerse(id);
  const x = useXref(id);
  const lm = useLectureMap();
  const [sp, setSp] = useSearchParams();
  const [mobile, setMobile] = useState(0);
  const label = fullLabel(id, verse.data);
  useDocTitle(`Compare talks on ${label}`);

  const options = useMemo<Option[]>(() => {
    if (!x.data || !lm.data) return [];
    const by = new Map<string, number[]>();
    for (const [k, src, seg] of x.data) { if (k !== "L") continue; const a = by.get(src) ?? []; if (seg != null && !a.includes(seg)) a.push(seg); by.set(src, a); }
    return [...by].flatMap(([lid, segs]) => { const stub = lm.data!.get(lid); return stub ? [{ id: lid, stub, segs: segs.sort((a, b) => a - b), topical: isTopical(lid, stub.t, id) }] : []; })
      .sort((a, b) => Number(b.topical) - Number(a.topical) || b.segs.length - a.segs.length || (a.stub.d ?? "9").localeCompare(b.stub.d ?? "9"));
  }, [x.data, lm.data, id]);

  const n = Math.min(Math.max(Number(sp.get("n")) || 2, 2), Math.min(3, Math.max(2, options.length)));
  const whole = sp.get("all") === "1";
  const picks = useMemo(() => {
    const out: (Option | undefined)[] = [];
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const want = sp.get(SLOTS[i]);
      const o = options.find((o) => o.id === want && !used.has(o.id)) ?? options.find((o) => !used.has(o.id));
      if (o) used.add(o.id);
      out.push(o);
    }
    return out;
  }, [options, sp, n]);
  const patch = (kv: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(kv)) { if (v == null) next.delete(k); else next.set(k, v); }
    setSp(next, { replace: true });
  };

  const loading = x.isLoading || lm.isLoading;
  const dated = options.filter((o) => o.stub.d).map((o) => o.stub.d!).sort();
  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Scriptures", to: to.library() }, { label: label, to: to.verse(id) }, { label: "Compare talks" }]}
        eyebrow="Side by side"
        title={<>Talks on {label}</>}
        lede={options.length ? <>Śrīla Prabhupāda spoke on this verse in <span className="tabular-nums text-ink">{options.length}</span> recorded talks{dated.length > 1 && <> between {fmtDate(dated[0], { year: "numeric" })} and {fmtDate(dated[dated.length - 1], { year: "numeric" })}</>}. Choose {n === 3 ? "three" : "two"} and read the relevant passages together.</> : undefined}
      />

      {verse.data && (
        <figure className="card mx-auto mb-8 max-w-3xl p-5 text-center sm:p-7">
          <div lang="sa-Latn" className="whitespace-pre-line font-serif text-lg italic leading-relaxed text-muted">{(verse.data.verse_text_iast || verse.data.verse_text || "").replace(/\n{2,}/g, "\n")}</div>
          <figcaption className="mt-4 text-pretty font-serif text-lg font-semibold leading-snug text-ink"><Inline text={verse.data.translation} /></figcaption>
          <Link to={to.verse(id)} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">Open {label}<ArrowUpRight className="size-3.5" /></Link>
        </figure>
      )}

      {loading ? <Loading label="Finding talks on this verse…" />
        : x.error ? <ErrorState error={x.error} />
        : options.length < 2 ? (
          <div className="card p-8 text-center text-muted">
            {options.length === 1 ? "Only one recorded talk cites this verse, so there is nothing to compare yet." : "No recorded talk cites this verse."}
            <div className="mt-4 flex justify-center gap-2">
              {options[0] && <Link to={to.lecture(options[0].id, options[0].segs[0])} className={btn}>Open the talk</Link>}
              <Link to={to.verse(id)} className={btn}>Back to the verse</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Segmented label="Passages shown" value={whole ? "all" : "rel"} onChange={(v) => patch({ all: v === "all" ? "1" : null })}
                options={[{ value: "rel", label: "Passages on the verse", title: "Only the segments that cite or discuss this verse" }, { value: "all", label: "Whole talks" }]} />
              {options.length > 2 && (
                <button type="button" onClick={() => { patch({ n: n === 3 ? null : "3" }); setMobile(0); }} className={btn}>
                  {n === 3 ? <Minus className="size-4" /> : <Plus className="size-4" />}{n === 3 ? "Two columns" : "Add a third talk"}
                </button>
              )}
              <SizeControl className="ml-auto" />
            </div>
            <div className="mb-3 md:hidden">
              <Segmented label="Column shown" value={String(mobile)} onChange={(v) => setMobile(Number(v))} className="w-full [&>button]:flex-1 [&>button]:justify-center"
                options={picks.map((p, i) => ({ value: String(i), label: p ? fmtDate(p.stub.d, { year: "numeric", month: "short" }) : `Talk ${i + 1}` }))} />
            </div>
            <div className={cn("grid grid-cols-1 gap-5 md:gap-6", n === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
              {picks.map((p, i) => (
                <Column key={`${i}-${p?.id}`} slot={i} option={p} options={options} taken={picks.filter((o, j) => j !== i && o).map((o) => o!.id)} verseId={id} whole={whole}
                  onPick={(lid) => patch({ [SLOTS[i]]: lid })} className={i === mobile ? "" : "hidden md:block"} />
              ))}
            </div>
          </>
        )}
    </Page>
  );
}

function Column({ slot, option, options, taken, verseId, whole, onPick, className }: { slot: number; option?: Option; options: Option[]; taken: string[]; verseId: string; whole: boolean; onPick: (id: string) => void; className?: string }) {
  const q = useLecture(option?.id, option?.stub.col);
  const lec = q.data;
  const segs = useMemo<{ list: RawSegment[]; exact: boolean }>(() => {
    if (!lec || !option) return { list: [], exact: true };
    const all = lec.segments ?? [];
    if (whole) return { list: all, exact: true };
    let list = all.filter((s) => option.segs.includes(s.segment_index));
    if (!list.length) list = all.filter((s) => [...(s.segment_discussed_refs ?? []), ...(s.verse_refs ?? [])].some((r) => sameVerse(r, verseId)));
    return list.length ? { list, exact: true } : { list: all.slice(0, 2), exact: false };
  }, [lec, option, whole, verseId]);
  if (!option) return null;
  const s = option.stub;
  const label = (o: Option) => `${fmtDate(o.stub.d, { year: "numeric", month: "short", day: "numeric" })} · ${o.stub.loc ?? "Unknown place"} — ${o.stub.t}`;
  const topical = options.filter((o) => o.topical), rest = options.filter((o) => !o.topical);
  return (
    <section aria-label={`Talk ${slot + 1}: ${s.t}`} className={cn("min-w-0", className)}>
      <header className="sticky top-14 z-10 -mx-1 rounded-b-2xl border-b border-line bg-bg/95 px-1 pb-3 pt-3 backdrop-blur">
        <label className="sr-only" htmlFor={`cmp-${slot}`}>Choose talk {slot + 1}</label>
        <select id={`cmp-${slot}`} value={option.id} onChange={(e) => onPick(e.target.value)}
          className="w-full truncate rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent">
          {topical.length > 0 && <optgroup label="Classes on this verse">{topical.map((o) => <option key={o.id} value={o.id} disabled={taken.includes(o.id)}>{label(o)}</option>)}</optgroup>}
          {rest.length > 0 && <optgroup label="Talks that cite it">{rest.map((o) => <option key={o.id} value={o.id} disabled={taken.includes(o.id)}>{label(o)}</option>)}</optgroup>}
        </select>
        <div className="mt-2.5 flex items-baseline justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="font-display text-xl font-semibold tabular-nums leading-tight text-ink">{fmtDate(s.d)}</div>
            <div className="truncate text-sm text-muted">{s.loc ?? "Place unknown"} · <span className={s.col === "CONV" ? "text-convo" : "text-lectures"}>{catLabel(s.cat)}</span></div>
          </div>
          <Link to={to.lecture(option.id, option.segs[0])} className="inline-flex shrink-0 items-center gap-1 text-sm text-accent hover:underline">Full talk<ArrowUpRight className="size-3.5" /></Link>
        </div>
      </header>
      <div className="pt-5">
        <h2 className="mb-1 font-display text-lg font-medium leading-snug text-ink">{s.t}</h2>
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-faint">
          {option.topical && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">Class on this verse</span>}
          <span className="tabular-nums">{whole ? `${s.ns} segments` : `${segs.list.length} of ${s.ns} segments`}</span>
          <SourceLink path={rawPath.lecture(option.id, s.col)} />
        </div>
        {q.isLoading ? <Loading label="Loading the transcript…" /> : q.error ? <ErrorState error={q.error} /> : (
          <>
            {!segs.exact && <p className="mb-4 rounded-xl bg-raised px-3 py-2 text-sm text-muted">The passage citing the verse could not be pinpointed — showing the opening of the talk.</p>}
            {segs.list.map((seg) => (
              <article key={seg.segment_id} className="mb-8">
                <Eyebrow className="mb-2 flex items-center justify-between gap-2">
                  <span>Segment {seg.segment_index} of {seg.total_segments}</span>
                  <Link to={to.lecture(option.id, seg.segment_index)} className="inline-flex items-center gap-1 normal-case tracking-normal text-faint hover:text-accent">in context<ArrowUpRight className="size-3" /></Link>
                </Eyebrow>
                <RichText text={seg.text} className="text-ink/95" />
              </article>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
