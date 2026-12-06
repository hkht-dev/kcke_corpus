/* The knowledge layer of one item (verse, talk, letter, book chapter) — "study notes in the margin".
   Embedded on item pages by other features: <KnowledgePanel kind id seg? className? />.
   · Nothing is fetched until the panel comes within about two screens of the viewport; no data (404) → it renders nothing.
   · Until the notes arrive, the closed bar's place is held at its final height (a quiet skeleton), so the text, the
     links and the footer below it do not move when it arrives (layout shift). The bar has a fixed minimum height
     (a summary of up to two lines on a phone, one line from 640 px) for the same reason.
   · That place is held only for a text whose stage 4 coverage says it has notes (`foretell`): for one without, a held
     place would be drawn and taken away again (review finding A2a-05). Nothing is drawn before the coverage answers.
   · The bar always shows the AI notice (<KgNotice inline/>: "AI-extracted, pending review"), closed as well as open.
   · Collapsed into a short summary bar by default; open/closed state and the last tab are remembered. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronDown, Sparkles } from "lucide-react";
import { kgTo, useKgUnit, type KgKind } from "@/lib/kg";
import { S4_MAIN_KEYS, useStage4For, type S4Item } from "@/lib/stage4";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { KgNotice } from "@/features/kg/KgNotice";
import { SECTIONS, buildView, headline, isEmptyView, normaliseParts, partNoun, readPrefs, sectionCount, useNear, writePrefs, type SectionKey } from "./kgview";
import { LABEL, ReviewLine, SectionBody, type SectionCtx } from "./sections";

export interface KnowledgePanelProps { kind: KgKind; id: string; seg?: number | null; className?: string }

/** The knowledge layer of one item (verse, talk, letter, chapter), embedded on item pages. seg: limit to one lecture segment. */
export function KnowledgePanel(props: KnowledgePanelProps) {
  const known = useQueryClient().getQueryState(["kg", `unit/${props.kind}/${props.id}.json`])?.status;
  const fore = useForesight(props.kind, props.id);
  // nothing until the coverage has answered: a place held now might have to be given up again (A2a-05); notes (or a 404)
  // already in this session's cache need no foresight
  if (fore === undefined && known !== "success" && known !== "error") return null;
  // keyed, so drilling state and laziness start afresh when the host page moves on to another item
  return <Panel key={`${props.kind}/${props.id}/${props.seg ?? ""}`} {...props} hold={fore !== "none" && fore !== "empty"} />;
}

/** What the stage 4 coverage foretells about a text's knowledge notes before they are asked for. "none": no stage 4 file
    (the notes are made from it). "empty": a file in which every count the notes are made of is 0 — the relationship
    records aside, which the notes do not show. "some": anything else, or a text the coverage index does not know.
    Checked by program on 6 Dec 2026 against all 31,140 texts, with the digest of 5 Dec and with that of 6 Dec 08:11 UTC:
    "none" and "empty" are exactly the texts whose unit is absent or empty (59, then 15), and no text with notes. It decides only
    whether the bar's place is held while the notes load — they are asked for either way, so a wrong guess could cost a
    small shift of the page, never a note. */
type Foresight = "none" | "empty" | "some";
const NOTE_KEYS = S4_MAIN_KEYS.filter((k) => k !== "rels");
function foretell(item: S4Item | null): Foresight {
  if (!item) return "some";
  if (!item.exists) return "none";
  return NOTE_KEYS.every((k) => !item.counts[k]) ? "empty" : "some";
}
/** foretell() for one text, from the small detail shard that the marker under the text (Stage4Card) loads anyway — the
    same query, so no second request. undefined while it loads; "some" when it cannot be had. */
function useForesight(kind: KgKind, id: string): Foresight | undefined {
  const s4 = useStage4For(kind, id);
  if (s4.isError) return "some";
  return s4.data === undefined ? undefined : foretell(s4.data);
}

const EASE = [0.16, 1, 0.3, 1] as const;
/** The closed bar: shared by the bar and by the skeleton that holds its place, so both have the same height. On a phone
    it holds four lines (the name, the AI notice, a summary of up to two lines: 93 px), from 640 px two (58 px).
    `KnowledgeSlot` in src/components/Guarded.tsx keeps the same heights plus the border — change them together. */
const BAR = "flex min-h-[5.8125rem] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left sm:min-h-[3.625rem] sm:px-4";
const BOX = "relative rounded-2xl border border-dashed bg-raised/45 font-sans";
/** right-edge fade that hints a strip scrolls sideways */
const FADE_R = "[mask-image:linear-gradient(to_right,#000_calc(100%-1.75rem),transparent)]";

/** hold: keep the closed bar's place while the notes load (false for a text foretold to have none: then nothing is drawn
    unless notes do arrive, and they are asked for at once, there being no placeholder to watch for nearness). */
function Panel({ kind, id, seg, className, hold = true }: KnowledgePanelProps & { hold?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const near = useNear(host, "1600px");                           // well before it is reached, so it is usually there in time
  // a unit already found missing in this session is not asked for again by every panel / badge that mounts
  const missing = useQueryClient().getQueryState(["kg", `unit/${kind}/${id}.json`])?.status === "error";
  const go = (near || !hold) && !missing;
  const q = useKgUnit(go ? kind : undefined, go ? id : undefined);
  const reduce = useReducedMotion();
  const uid = useId();

  const [keptOpen] = useState(() => readPrefs().open);           // the reader keeps the notes open (remembered)
  const [opened, setOpened] = useState<boolean | null>(null);   // opened or closed here; null: as the reader keeps them
  // Decided once, when the notes arrive: if the reader has scrolled to them and their place is on screen at that moment,
  // they arrive closed even when the reader keeps them open, so the text below does not jump away under the reader's
  // eyes (layout shift). A tap opens them. While the page is still loading, they open as usual.
  const holdClosed = useRef<boolean | null>(null);
  const startY = useRef<number | null>(null);
  useEffect(() => { startY.current = window.scrollY; }, []);
  const [tab, setTab] = useState<SectionKey>(() => readPrefs().tab);
  const [pick, setPick] = useState<number | null>(null);         // part drilled into (aggregated mode only)

  const parts = useMemo(() => normaliseParts(q.data?.parts), [q.data]);
  const fixed = seg != null;
  const scope = useMemo(() => (fixed ? parts.filter((p) => p.seg === seg) : parts), [parts, fixed, seg]);
  const whole = useMemo(() => buildView(scope), [scope]);
  const view = useMemo(() => (pick == null ? whole : buildView(scope.filter((p) => p.seg === pick))), [whole, scope, pick]);

  if (missing || q.isError) return null;                          // no knowledge layer for this item (yet)
  const ready = !!q.data && !isEmptyView(whole);
  if (q.data && !ready) return null;
  const segNote = fixed ? <span className="text-faint"> · {partNoun(kind).toLowerCase()} {seg}</span> : null;
  if (!ready) return hold ? <div ref={host} className={className}><BarSkeleton>{segNote}</BarSkeleton></div> : null;   // holds the bar's place; fetches when near
  if (holdClosed.current === null) {
    const r = host.current?.getBoundingClientRect();
    const scrolled = startY.current != null && Math.abs(window.scrollY - startY.current) > 8;
    holdClosed.current = scrolled && !!r && r.top < window.innerHeight && r.bottom > 0;
  }
  const open = opened ?? (keptOpen && !holdClosed.current);

  const multi = !fixed && scope.length > 1;
  const noun = partNoun(kind);
  const tabs = SECTIONS.filter((s) => sectionCount(view, s.key) > 0);
  const cur: SectionKey = tabs.some((t) => t.key === tab) ? tab : (tabs[0]?.key ?? "brief");
  // a piece somebody else wrote (a foreword, an introduction — the reviewed list scripts/overrides/authorship.json)
  const by = typeof q.data?.by === "string" && q.data.by.trim() ? q.data.by.trim() : undefined;
  const ctx: SectionCtx = { kind, id, showSeg: multi && pick == null, limit: 6, by };
  const bodyId = `${uid}body`, tabId = (k: string) => `${uid}tab-${k}`, panelId = `${uid}panel`;
  const dur = reduce ? 0 : 0.3;

  const toggle = () => { const next = !open; setOpened(next); writePrefs({ open: next }); };
  const choose = (k: SectionKey) => { setTab(k); writePrefs({ tab: k }); };
  const onTabKeys = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((t) => tabId(t.key) === (e.target as HTMLElement).id);
    const i = at >= 0 ? at : tabs.findIndex((t) => t.key === cur);
    const j = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    choose(tabs[j].key);
    const el = document.getElementById(tabId(tabs[j].key));
    el?.focus(); el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  const pill = (on: boolean) => cn("h-11 min-w-11 shrink-0 rounded-full border px-2 text-xs font-medium tabular-nums transition-colors sm:h-7 sm:min-w-7",
    on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink");

  return (
    <div ref={host} className={className}>
      {/* takes the skeleton's place at the same size: no entrance movement, only the summary fades in */}
      <section aria-label="Knowledge layer — AI-extracted, pending review" data-kg-panel
        className={cn(BOX, "transition-colors", open ? "border-line-strong" : "border-line hover:border-line-strong")}>
        {/* the margin rule that sets these notes apart from the text itself */}
        <span aria-hidden className="absolute inset-y-3 left-0 w-0.5 rounded-full bg-accent/60" />

        <button type="button" onClick={toggle} aria-expanded={open} aria-controls={open ? bodyId : undefined} className={BAR}>
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Sparkles className="size-4" /></span>
          <span className="min-w-0 flex-1">
            <BarTitle>{segNote}</BarTitle>
            <motion.span initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: dur, ease: EASE }}
              className="mt-0.5 block text-xs leading-snug text-muted sm:text-[13px]">{headline(whole).join(" · ")}</motion.span>
          </span>
          <span className="hidden shrink-0 text-xs text-faint sm:inline">{open ? "Hide notes" : "Study notes"}</span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-300", open && "rotate-180")} />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div key="body" id={bodyId} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: dur, ease: EASE }} className="overflow-hidden">
              <div className="border-t border-dashed border-line px-3.5 pb-3.5 pt-3 sm:px-4 sm:pb-4">
                {/* the AI notice is on the bar above, in sight whether the notes are open or closed */}
                {by && <p data-by className="mb-3 text-xs text-muted"><span className="font-semibold text-ink">By {by}</span> — not Śrīla Prabhupāda’s own words; these notes are not presented as his teaching.</p>}
                {multi && (
                  <div className="mb-3 flex items-center gap-2">
                    <span className={cn(LABEL, "shrink-0")}>{noun}s</span>
                    <div role="group" aria-label={`Show one ${noun.toLowerCase()} or all`} className={cn("scrollbar-thin flex min-w-0 flex-1 gap-1 overflow-x-auto py-0.5 pr-6", FADE_R)}>
                      <button type="button" aria-pressed={pick == null} onClick={() => setPick(null)} className={pill(pick == null)}>All</button>
                      {scope.map((p) => p.seg != null && (
                        <button key={p.seg} type="button" aria-pressed={pick === p.seg} aria-label={`${noun} ${p.seg}`} onClick={() => setPick(p.seg)} className={pill(pick === p.seg)}>{p.seg}</button>
                      ))}
                    </div>
                    {pick != null && kind === "l" && (
                      <Link to={to.lecture(id, pick)} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline sm:min-h-0">Read segment {pick}<ArrowUpRight aria-hidden className="size-3" /></Link>
                    )}
                  </div>
                )}

                {tabs.length > 0 ? (
                  <>
                    <div role="tablist" aria-label="Sections of the knowledge layer" onKeyDown={onTabKeys} className={cn("scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1 pb-1.5 max-sm:pr-6 sm:flex-wrap sm:overflow-visible", "max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-1.75rem),transparent)]")}>
                      {tabs.map((t) => {
                        const on = t.key === cur, n = t.key === "brief" ? 0 : sectionCount(view, t.key);
                        return (
                          <button key={t.key} type="button" role="tab" id={tabId(t.key)} aria-selected={on} aria-controls={panelId} tabIndex={on ? 0 : -1} onClick={() => choose(t.key)}
                            className="tab min-h-11 shrink-0 px-2.5 py-1 text-xs sm:min-h-0 sm:text-[13px]">
                            <span className="sm:hidden">{t.short}</span><span className="hidden sm:inline">{t.label}</span>
                            {n > 0 && <span className={cn("tabular-nums", on ? "text-accent" : "text-faint")}>{n}</span>}
                          </button>
                        );
                      })}
                    </div>
                    <div role="tabpanel" id={panelId} aria-labelledby={tabId(cur)} tabIndex={0} className="mt-2.5 rounded-lg">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div key={`${cur}:${pick ?? "all"}`} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: reduce ? 0 : 0.16 }}>
                          <SectionBody k={cur} v={view} c={ctx} />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </>
                ) : (
                  <p className="py-2 text-sm text-muted">Nothing was extracted from this {noun.toLowerCase()}.</p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-dashed border-line pt-3">
                  <ReviewLine v={view} className="min-w-0" />
                  <Link to={kgTo.unit(kind, id)} className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-medium text-accent hover:underline sm:min-h-0">Open full knowledge view<ArrowUpRight aria-hidden className="size-3.5" /></Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}

/** The first line of the bar: the name of the panel and, always in sight, the AI notice — open or closed, on a phone as
    on a desk (it used to appear only after opening: review finding A5b-24). Side by side where the bar is wide enough
    (from about 500 px of screen), otherwise the notice takes a line of its own. The skeleton draws the same line, with
    the notice out of sight (`quiet`), so that it holds exactly the bar's height. The name is a `.label` — no title follows
    it, so it is not an `.eyebrow` (DESIGN_RULES R4; request A9d-06 of design-ui). */
function BarTitle({ quiet, children }: { quiet?: boolean; children?: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="label">Knowledge layer{children}</span>
      <KgNotice inline className={cn(quiet && "invisible")} />
    </span>
  );
}

/** The closed bar's place while the notes load: the same box and height, a line in place of the counts. Its words are
    quiet by their colour (the contrast-checked --faint), never by opacity: at 60 % opacity the name stood at 2.46:1 on
    the light theme (review finding A9b-10). */
function BarSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div aria-hidden data-kg-placeholder className={cn(BOX, "border-line")}>
      <span className="absolute inset-y-3 left-0 w-0.5 rounded-full bg-accent/25" />
      <div className={BAR}>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-faint"><Sparkles className="size-4" /></span>
        <span className="min-w-0 flex-1">
          <BarTitle quiet>{children}</BarTitle>
          <span className="mt-1.5 block h-2.5 w-3/5 max-w-xs rounded-full bg-line motion-safe:animate-pulse" />
        </span>
      </div>
    </div>
  );
}
