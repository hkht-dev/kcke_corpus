/* The sections of the knowledge layer, shared by the embedded panel (one tab each) and the full knowledge view.
   Everything here is an AI paraphrase of the source: set in the UI sans, never in quotation marks or as a
   block quote. That includes the note kept with each scripture citation: the digest fills it with the passage as it
   appears in the text when the extraction recorded one, otherwise with the extraction's own pointer — the two cannot
   be told apart here, so it is labelled a note, not a quotation. */
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Check, HelpCircle, Lightbulb, Link2, ListChecks, MapPin, MessageSquareReply, ScrollText, ShieldAlert, Users, Workflow } from "lucide-react";
import { kgTo, useKgManifest, type KgKind } from "@/lib/kg";
import { fold, to, verseLabel } from "@/lib/refs";
import { Inline, VerseRef } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { FamilyMark } from "@/features/kg/FamilyMark";
import { conceptFamily, domainSlug, doorAnswer, familiesOf, humanize, onceNote, partNoun, qAnchor, type ConceptRow, type KgView, type SectionKey } from "./kgview";
import { useConceptDoor, useDoors } from "./door";

export interface SectionCtx {
  kind: KgKind; id: string;
  showSeg: boolean;      // items carry a "§3" marker of the part they come from (aggregated views)
  limit: number;         // rows shown before "Show all" (Infinity on the full page)
  anchors?: boolean;     // give questions an in-page anchor (full page only — one per document)
  domains?: boolean;     // false: leave the domain tags out of "In brief" (the page already shows them once, at a glance)
}

/** A machine code (snake_case / SCREAMING_SNAKE) rather than a written label. */
const isCode = (s: string) => /^[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+$/.test(s);
/** Small-caps margin label: the shared `.label` (11 px, 12 px on a phone). */
export const LABEL = "label";
const NOTE = "rounded-xl border border-line bg-surface px-3 py-2.5";
/** A small text control ("Show all 12", "+7 more", "fewer"): the words stay small; on a phone the control itself is
    44 px high and at least as wide (R12 — it was 16 px high: review findings A5b-25, A5b-20). */
const MORE = "text-xs font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center";

/* ------------------------------------------------------------------ atoms */
function SegMark({ c, seg }: { c: SectionCtx; seg: number | null }) {
  if (!c.showSeg || seg == null) return null;
  const name = `${partNoun(c.kind).toLowerCase()} ${seg}`;
  const cls = "shrink-0 rounded-md border border-line px-1.5 py-px text-xs font-medium tabular-nums text-faint";
  /* In a talk the mark is a link to that segment. The mark keeps its size; on a phone the link around it is a 44 px
     square (R12 — it was 29 × 20 px), which also keeps the marks of two short rows from sharing a touch area. */
  return c.kind === "l"
    ? (
      <Link to={to.lecture(c.id, seg)} title={`Read ${name} of the talk`} aria-label={`Read ${name} of the talk`} className="group/seg shrink-0 rounded-md max-sm:grid max-sm:size-11 max-sm:place-items-center">
        <span className={cn(cls, "block transition-colors group-hover/seg:border-accent group-hover/seg:text-accent")}>§{seg}</span>
      </Link>
    )
    : <span title={`From ${name}`} className={cls}><span className="sr-only">From {name}</span><span aria-hidden>§{seg}</span></span>;
}

function TypeBadge({ type, title }: { type: string; title?: string }) {
  if (!type) return null;
  return <span title={title} className="label rounded-md border border-line bg-raised px-1.5 py-px text-muted">{humanize(type)}</span>;
}

/** Confidence meter: the extraction model's own estimate — an integer percentage (0–100) in the digest. */
function Confidence({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(value) ? value : 0)));
  return (
    <span className="inline-flex items-center gap-1.5" title={`Extraction confidence ${pct}% — the model's own estimate`}>
      <span className={LABEL}>Confidence</span>
      <span role="meter" aria-label="Extraction confidence" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="relative block h-1.5 w-14 overflow-hidden rounded-full bg-line-strong/70">
        <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span className="tabular-nums text-muted">{pct}%</span>
    </span>
  );
}

function ReviewMark() {
  return (
    <span title="Flagged by the extraction pipeline for review by senior devotees" className="label inline-flex items-center gap-1 rounded-md border border-warn/45 bg-warn/10 px-1.5 py-px text-warn">
      <ShieldAlert className="size-3" aria-hidden />Needs senior review
    </span>
  );
}

/** A list that shows the first `limit` rows and offers the rest. */
function Capped<T>({ items, limit, className, children }: { items: T[]; limit: number; className?: string; children: (item: T, i: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const over = items.length > limit + 2;            // never fold away just one or two rows
  const shown = all || !over ? items : items.slice(0, limit);
  return (
    <>
      <ul className={className}>{shown.map(children)}</ul>
      {over && (
        <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className={cn(MORE, "mt-2.5 max-sm:mt-0.5")}>
          {all ? "Show fewer" : `Show all ${items.length.toLocaleString("en-US")}`}
        </button>
      )}
    </>
  );
}

function CopyLink({ href, what }: { href: string; what: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    const url = new URL(href, window.location.origin).toString();
    try { await navigator.clipboard.writeText(url); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = url; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch { /* nothing more we can do */ }
      ta.remove();
    }
    setDone(true);
    window.setTimeout(() => setDone(false), 1600);
  };
  return (
    <button type="button" onClick={copy} aria-label={done ? "Link copied" : `Copy a link to ${what}`} title={done ? "Link copied" : `Copy a link to ${what}`}
      className={cn("grid size-11 shrink-0 place-items-center rounded-md transition-colors hover:bg-raised sm:size-7", done ? "text-success" : "text-faint hover:text-accent")}>
      {done ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
      <span className="sr-only" aria-live="polite">{done ? "Link copied" : ""}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ sections */
/** Domain tags of a view, each a link into its domain page (most frequent first; the long tail folds away). */
export function DomainTags({ tags, max = 10, className }: { tags: KgView["tags"]; max?: number; className?: string }) {
  const man = useKgManifest();
  const [all, setAll] = useState(false);
  if (!tags.length) return null;
  const slugOf = (tag: string) => man.data?.domains?.find((d) => d.tag === tag)?.slug ?? domainSlug(tag);
  const over = tags.length > max + 2;
  const shown = all || !over ? tags : tags.slice(0, max);
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <span className={cn(LABEL, "mr-0.5")}>Domains</span>
      {shown.map(({ tag, n }) => (
        <Link key={tag} to={kgTo.domain(slugOf(tag))} title={`Explore the domain “${tag}”`} className="chip hover:border-accent hover:text-accent max-sm:min-h-11 max-sm:px-3">
          {tag}{n > 1 && <span className="tabular-nums text-faint">×{n}</span>}
        </Link>
      ))}
      {over && <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className={cn(MORE, "max-sm:justify-center")}>{all ? "fewer" : `+${tags.length - max} more`}</button>}
    </div>
  );
}

function Brief({ v, c }: { v: KgView; c: SectionCtx }) {
  // Aggregated over several parts: one line per part (its opening summary); a single part: its whole digest.
  const bullets = c.showSeg && v.nParts > 1 ? v.summary.filter((s) => s.lead) : v.summary;
  return (
    <div className="space-y-3.5">
      {bullets.length > 0 && (
        <Capped items={bullets} limit={c.limit} className="space-y-2">
          {(s, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink">
              <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-accent" />
              <span className="min-w-0 flex-1"><Inline text={s.t} /></span>
              <SegMark c={c} seg={s.seg} />
            </li>
          )}
        </Capped>
      )}
      {c.domains !== false && <DomainTags tags={v.tags} />}
    </div>
  );
}

function KeyPoints({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <>
      <p className="mb-2.5 text-xs text-faint">Paraphrased by AI from the source — not Śrīla Prabhupāda’s own words. Read the original for those.</p>
      <Capped items={v.claims} limit={c.limit} className="space-y-2">
        {(cl, i) => (
          <li key={i} className={NOTE}>
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink"><Inline text={cl.t} /></p>
              <SegMark c={c} seg={cl.seg} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
              <TypeBadge type={cl.type || "claim"} title="Kind of statement" />
              <Confidence value={cl.conf} />
              {cl.review && <ReviewMark />}
              {cl.ev && <span className="text-faint" title="Where in the source this rests">{humanize(cl.ev).toLowerCase()}</span>}
            </div>
          </li>
        )}
      </Capped>
    </>
  );
}

/** One concept as a chip. A link only when the page knows the concept has a page of its own (door.ts): the concepts the
    extraction recorded once have none, and their chip is the chip alone — dashed, with nothing to follow. */
function ConceptChip({ x, kind, noun, onHot, onAnswer }: { x: ConceptRow; kind: KgKind; noun: string; onHot: (id: string | null) => void; onAnswer: (x: ConceptRow, has: boolean | null) => void }) {
  const fam = conceptFamily(x.type);
  const type = humanize(x.type).toLowerCase() || "concept";
  const { door, busy, props } = useConceptDoor(x.id, x.page, (has) => onAnswer(x, has));
  const none = door === "none";
  return (
    <a {...props} data-door={door} title={none ? `${x.label} — ${type}; ${onceNote(kind)}` : `${x.label} — ${type}`}
      onMouseEnter={() => onHot(x.id)} onMouseLeave={() => onHot(null)} onFocus={() => onHot(x.id)} onBlur={() => onHot(null)}
      className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors max-sm:min-h-11 max-sm:px-3",
        none ? "cursor-default border-dashed border-line-strong text-muted" : cn("cursor-pointer text-ink", fam.chip), busy && "cursor-progress")}>
      <FamilyMark fam={fam} size={10} />
      <span className="truncate">{x.label}</span>
      <span className="sr-only">({type}{none ? `; ${onceNote(kind)}` : ""})</span>
      {x.n > 1 && <span className="shrink-0 tabular-nums text-faint" title={`In ${x.n} ${noun}s`}>×{x.n}</span>}
    </a>
  );
}

function Concepts({ v, c }: { v: KgView; c: SectionCtx }) {
  const [hot, setHot] = useState<string | null>(null);
  const [said, setSaid] = useState<{ id: string; t: string } | null>(null);   // the answer of the last look-up that did not lead to a page
  const doorOf = useDoors();
  const fams = familiesOf(v.concepts);
  const hov = hot ? v.concepts.find((x) => x.id === hot) : undefined;
  const noun = partNoun(c.kind).toLowerCase();
  const once = v.concepts.filter((x) => doorOf(x.id, x.page) === "none").length;
  const onHot = (id: string | null) => { setHot(id); if (id) setSaid((s) => (s && s.id !== id ? null : s)); };   // the answer stays until the reader turns to another concept
  const onAnswer = (x: ConceptRow, has: boolean | null) => { const t = doorAnswer(x.label, c.kind, has); setSaid(t ? { id: x.id, t } : null); };
  return (
    <div>
      <Capped items={v.concepts} limit={c.limit === Infinity ? Infinity : c.limit * 4} className="flex flex-wrap gap-1.5">
        {(x) => <li key={x.id} className="max-w-full"><ConceptChip x={x} kind={c.kind} noun={noun} onHot={onHot} onAnswer={onAnswer} /></li>}
      </Capped>
      {/* the legend keeps its place; the concept under the pointer or the focus is named over it, on one line — nothing below moves */}
      <div className="relative mt-3 text-xs text-muted">
        <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", hov && "invisible")}>
          {fams.map(({ fam, n }) => (
            <span key={fam.key} className="inline-flex items-center gap-1.5"><FamilyMark fam={fam} size={10} />{fam.label}<span className="tabular-nums text-faint">{n}</span></span>
          ))}
          {once > 0 && (
            <span data-once={once}>
              <span aria-hidden className="mr-1.5 inline-block h-2.5 w-4 rounded-full border border-dashed border-line-strong align-[-1px]" />Dashed: {onceNote(c.kind)} <span className="tabular-nums text-faint">{once}</span>
            </span>
          )}
        </div>
        {hov && (
          <p className="absolute inset-x-0 top-0 truncate">
            <span className="font-medium text-ink">{hov.label}</span> · {humanize(hov.type).toLowerCase() || "concept"}{hov.n > 1 ? ` · in ${hov.n} ${noun}s` : ""}{doorOf(hov.id, hov.page) === "none" && said?.id !== hov.id ? ` · ${onceNote(c.kind)}` : ""}
          </p>
        )}
      </div>
      <p role="status" className={cn("text-xs text-muted", said && "mt-2")}>{said?.t}</p>
    </div>
  );
}

function Questions({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.questions} limit={c.limit} className="space-y-0.5">
      {(q, i) => (
        <li key={i} id={c.anchors ? qAnchor(q.t) : undefined} className="-mx-1.5 flex scroll-mt-28 items-start gap-2 rounded-lg px-1.5 py-1 hover:bg-raised/70">
          <HelpCircle aria-hidden className="mt-1.5 size-3.5 shrink-0 text-accent" />
          <Link to={`${kgTo.catalog("questions")}?q=${encodeURIComponent(q.t)}`} title="Find this question across all the teachings" className="min-w-0 flex-1 py-1 text-sm leading-snug text-ink hover:text-accent max-sm:min-h-11">{q.t}</Link>
          <span className="mt-1.5"><SegMark c={c} seg={q.seg} /></span>
          <CopyLink href={`${kgTo.unit(c.kind, c.id)}#${qAnchor(q.t)}`} what="this question" />
        </li>
      )}
    </Capped>
  );
}

function Analogies({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.analogies} limit={c.limit} className="space-y-2">
      {(a, i) => (
        <li key={i} className={cn(NOTE, "flex items-start gap-2.5")}>
          <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            {a.title && <div className="text-sm font-semibold text-ink"><Inline text={a.title} /></div>}
            {a.text && <p className={cn("text-sm leading-relaxed text-ink", a.title && "mt-0.5 text-muted")}><Inline text={a.text} /></p>}
            {a.illustrates && <p className="mt-1.5 text-xs leading-relaxed text-muted"><span className={cn(LABEL, "mr-1.5")}>Illustrates</span><Inline text={a.illustrates} /></p>}
          </div>
          <SegMark c={c} seg={a.seg} />
        </li>
      )}
    </Capped>
  );
}

/** A chain of reasoning or practice as a numbered stepper. */
function Steps({ v, c }: { v: KgView; c: SectionCtx }) {
  // The digest trims every sequence to its first steps (as few as three in a talk segment) and carries no count of what was
  // dropped, so say so once rather than let a cut list read as the whole process.
  return (
    <>
    <p className="mb-2.5 text-xs text-faint">A sequence may be shortened here to its first steps — the source has all of it.</p>
    <Capped items={v.chains} limit={c.limit} className="space-y-2">
      {(ch, i) => (
        <li key={i} className={cn(NOTE, "py-3")}>
          <div className="flex items-start gap-2">
            <Workflow aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-semibold text-ink"><Inline text={ch.title || "Sequence"} /></span>
              <TypeBadge type={ch.type} title="Kind of sequence" />
            </div>
            <SegMark c={c} seg={ch.seg} />
          </div>
          {ch.steps.length > 0 && (
            <ol className="mt-3 pl-0.5">
              {ch.steps.map((s, j) => (
                <li key={j} className="relative flex gap-3 pb-3 last:pb-0">
                  {j < ch.steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-6 w-px bg-line-strong" />}
                  <span aria-hidden className="relative grid size-[23px] shrink-0 place-items-center rounded-full border border-accent/50 bg-accent-soft text-xs font-semibold tabular-nums text-accent">{j + 1}</span>
                  <span className="min-w-0 pt-0.5 text-sm leading-snug text-ink"><span className="sr-only">Step {j + 1}: </span><Inline text={s} /></span>
                </li>
              ))}
            </ol>
          )}
        </li>
      )}
    </Capped>
    </>
  );
}

function Views({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.refuted} limit={c.limit} className="space-y-2">
      {(r, i) => (
        <li key={i} className={cn(NOTE, "flex items-start gap-2.5")}>
          <MessageSquareReply aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink"><Inline text={r.label || "A view"} /></div>
            {r.holder && <p className="mt-0.5 text-xs text-muted"><span className={cn(LABEL, "mr-1.5")}>Held by</span>{r.holder}</p>}
            {r.text && <p className="mt-1.5 text-sm leading-relaxed text-muted"><span className={cn(LABEL, "mr-1.5")}>The view</span><Inline text={r.text} /></p>}
            {r.reply && <p className="mt-2 border-t border-dashed border-line pt-2 text-sm leading-relaxed text-ink"><span className={cn(LABEL, "mr-1.5 text-accent")}>The reply</span><Inline text={r.reply} /></p>}
          </div>
          <SegMark c={c} seg={r.seg} />
        </li>
      )}
    </Capped>
  );
}

function Stories({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.stories} limit={c.limit} className="space-y-2">
      {(s, i) => (
        <li key={i} className={cn(NOTE, "flex items-start gap-2.5")}>
          <ScrollText aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            {s.title && <div className="text-sm font-semibold text-ink"><Inline text={s.title} /></div>}
            {s.text && <p className="mt-0.5 text-sm leading-relaxed text-muted"><Inline text={s.text} /></p>}
            {(s.who.length > 0 || s.where.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                {s.who.length > 0 && <span className="inline-flex min-w-0 items-start gap-1.5"><Users aria-hidden className="mt-0.5 size-3 shrink-0 text-faint" /><span><span className="sr-only">Who: </span>{s.who.join(" · ")}</span></span>}
                {s.where.length > 0 && <span className="inline-flex min-w-0 items-start gap-1.5"><MapPin aria-hidden className="mt-0.5 size-3 shrink-0 text-faint" /><span><span className="sr-only">Where: </span>{s.where.join(" · ")}</span></span>}
              </div>
            )}
          </div>
          <SegMark c={c} seg={s.seg} />
        </li>
      )}
    </Capped>
  );
}

function Instructions({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.instr} limit={c.limit} className="space-y-2">
      {(x, i) => (
        <li key={i} className={cn(NOTE, "flex items-start gap-2.5")}>
          <ListChecks aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-relaxed text-ink"><Inline text={x.t} /></p>
            {(x.type || x.dom.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-faint">
                <TypeBadge type={x.type} title="Kind of instruction" />
                {x.dom.map((d) => <span key={d} title="Where it applies">{humanize(d).toLowerCase()}</span>).flatMap((el, j) => (j ? [<span key={`s${j}`} aria-hidden>·</span>, el] : [el]))}
              </div>
            )}
          </div>
          <SegMark c={c} seg={x.seg} />
        </li>
      )}
    </Capped>
  );
}

function Cites({ v, c }: { v: KgView; c: SectionCtx }) {
  return (
    <Capped items={v.cites} limit={c.limit} className="space-y-2">
      {(ci, i) => {
        const label = ci.id ? verseLabel(ci.id) : ci.ref;
        const also = ci.id && ci.ref && fold(ci.ref).replace(/[^a-z0-9]/g, "") !== fold(label).replace(/[^a-z0-9]/g, "") ? ci.ref : null;
        return (
          <li key={i} className={cn(NOTE, "flex items-start gap-2.5")}>
            <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                {ci.id ? <VerseRef id={ci.id} className="font-semibold">{label}</VerseRef> : <span className="font-semibold text-ink">{label}</span>}
                {also && <span className="text-xs text-faint">{also}</span>}
              </div>
              {ci.quote && (
                <p className="mt-1 text-sm leading-relaxed text-muted" title="What the extraction recorded for this citation — the passage as it appears in the text, or only a pointer to it. Read the original for the exact words.">
                  <span className={cn(LABEL, "mr-1.5")}>Citation note</span><Inline text={ci.quote} />
                </p>
              )}
            </div>
            <SegMark c={c} seg={ci.seg} />
          </li>
        );
      }}
    </Capped>
  );
}

export function SectionBody({ k, v, c }: { k: SectionKey; v: KgView; c: SectionCtx }) {
  switch (k) {
    case "brief": return <Brief v={v} c={c} />;
    case "points": return <KeyPoints v={v} c={c} />;
    case "concepts": return <Concepts v={v} c={c} />;
    case "questions": return <Questions v={v} c={c} />;
    case "analogies": return <Analogies v={v} c={c} />;
    case "steps": return <Steps v={v} c={c} />;
    case "views": return <Views v={v} c={c} />;
    case "stories": return <Stories v={v} c={c} />;
    case "instr": return <Instructions v={v} c={c} />;
    case "cites": return <Cites v={v} c={c} />;
  }
}

/** The extraction's closing status + siddhānta review topics, as one quiet line of margin notes. The status is the
    run's own self-check ("pass with warnings"), not a review by a person — hence "Extraction status". */
export function ReviewLine({ v, max = 4, className }: { v: KgView; max?: number; className?: string }) {
  const [all, setAll] = useState(false);
  if (!v.status.length && !v.flags.length) return null;
  const flags = all ? v.flags : v.flags.slice(0, max);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted", className)}>
      {v.status.length > 0 && (
        <span className="inline-flex flex-wrap items-center gap-x-1.5">
          <span className={LABEL} title="The closing status the extraction run gave itself — a self-check by the AI, not a review by senior devotees">Extraction status</span>
          {v.status.map(({ s, n }, i) => <span key={s}>{i > 0 && <span aria-hidden className="mr-1.5 text-faint">·</span>}{humanize(s)}{v.status.length > 1 && <span className="tabular-nums text-faint"> ×{n}</span>}</span>)}
        </span>
      )}
      {v.flags.length > 0 && (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className={cn(LABEL, "inline-flex items-center gap-1")}><ShieldAlert aria-hidden className="size-3 text-warn" />Siddhānta review</span>
          {flags.map((f) => <span key={f} title={isCode(f) ? f : undefined} className="max-w-full break-words rounded-md border border-warn/35 bg-warn/5 px-1.5 py-px text-xs text-muted">{isCode(f) ? humanize(f) : f}</span>)}
          {v.flags.length > max && <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className={cn(MORE, "max-sm:justify-center")}>{all ? "fewer" : `+${v.flags.length - max} more`}</button>}
        </span>
      )}
    </div>
  );
}
