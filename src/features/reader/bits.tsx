/* Small presentational atoms shared by the reader pages. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Copy, FileJson, Minus, Plus, ShieldCheck } from "lucide-react";
import { Page } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { usePrefs } from "@/lib/store";
import { authorityOf, humanize, useCopied } from "./lib";

/** Hairline — diamond — hairline. */
export function Ornament({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex items-center justify-center gap-3 text-accent/70", className)}>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-line" />
      <svg viewBox="0 0 24 12" className="h-3 w-6" fill="currentColor"><path d="M12 0l4 6-4 6-4-6z" /><circle cx="2.5" cy="6" r="1.3" /><circle cx="21.5" cy="6" r="1.3" /></svg>
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-line" />
    </div>
  );
}

export const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-faint", className)}>{children}</div>
);

export const btn = "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40";
export const iconBtn = "grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Previous / next arrow for a page header. 44 px on a phone (a thumb's width), 36 px from `sm` up. */
export function NavArrow({ dir, href, label, className }: { dir: "prev" | "next"; href?: string | null; label: string; className?: string }) {
  const Icon = dir === "prev" ? ArrowLeft : ArrowRight;
  const size = "max-sm:size-11";
  if (!href) return <span aria-hidden className={cn(iconBtn, size, "opacity-30", className)}><Icon className="size-4" /></span>;
  return <Link to={href} aria-label={label} title={label} rel={dir} className={cn(iconBtn, size, className)}><Icon className="size-4" /></Link>;
}

type Step = { href: string; label: string; sub?: string };
/** Big previous / next cards at the foot of a reading page. `pending`: the neighbours are not known yet — two empty cards
 *  of the same size hold the place, so nothing below moves when they arrive. */
export function PrevNext({ prev, next, pending, className }: { prev?: Step | null; next?: Step | null; pending?: boolean; className?: string }) {
  const cell = "card group flex min-h-20 min-w-0 flex-1 flex-col justify-center gap-0.5 p-4 transition-colors hover:border-accent/60";
  const sub = "block max-w-full truncate text-sm text-muted";
  if (pending) {
    return (
      <div aria-hidden className={cn("mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2", className)}>
        {[0, 1].map((i) => <div key={i} className={cn("card flex min-h-20 flex-col justify-center gap-2 p-4", i === 1 && "sm:items-end")}><span className="skeleton h-3 w-16" /><span className="skeleton h-5 w-28" /></div>)}
      </div>
    );
  }
  if (!prev && !next) return null;
  return (
    <nav aria-label="Previous and next" className={cn("mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2", className)}>
      {prev ? (
        <Link to={prev.href} rel="prev" className={cell}>
          <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint"><ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />Previous</span>
          <span className="max-w-full truncate font-display text-lg text-ink">{prev.label}</span>
          {prev.sub && <span className={sub}>{prev.sub}</span>}
        </Link>
      ) : <span className="hidden sm:block" />}
      {next && (
        <Link to={next.href} rel="next" className={cn(cell, "sm:items-end sm:text-right")}>
          <span className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint">Next<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>
          <span className="max-w-full truncate font-display text-lg text-ink">{next.label}</span>
          {next.sub && <span className={sub}>{next.sub}</span>}
        </Link>
      )}
    </nav>
  );
}

/* ------------------------------------------------------------------ loading states
   A reading page that is still loading keeps the viewport filled: the site footer never flashes into view under a
   spinner, and what arrives takes the place of what was drawn instead of pushing it away. */
const FILL = "min-h-[calc(100svh-var(--header-h,3.5rem)-4rem)]";
const bar = (w: string, h = "h-3.5") => <span className={cn("skeleton block", h)} style={{ width: w }} />;
/** Grey lines standing in for running text (centred for verse lines). */
export function TextSkeleton({ lines, centered, className }: { lines: number; centered?: boolean; className?: string }) {
  const widths = centered ? ["46%", "58%", "50%", "62%", "44%"] : ["100%", "96%", "99%", "91%", "97%", "74%"];
  return <div aria-hidden className={cn("flex flex-col gap-3", centered && "items-center", className)}>{Array.from({ length: lines }, (_, i) => <span key={i} className="skeleton block h-3.5" style={{ width: widths[i % widths.length] }} />)}</div>;
}
/** The whole page as placeholders — the Suspense fallback of the reader's routes, before the page's own code has arrived. */
export function PageSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <Page>
      <div role="status" aria-live="polite" aria-busy="true" className={FILL}>
        <span className="sr-only">{label}</span>
        <div aria-hidden>
          <div className="mb-3 flex h-5 items-center">{bar("14rem", "h-3")}</div>
          <div className="mb-2 flex h-4 items-center">{bar("9rem", "h-2.5")}</div>
          <div className="mb-8 flex h-9 items-center sm:h-12">{bar("min(22rem, 70%)", "h-7 rounded-xl sm:h-9")}</div>
          <TextSkeleton lines={9} className="mx-auto max-w-3xl" />
        </div>
      </div>
    </Page>
  );
}
/** The body of a page whose header is already drawn: fills the rest of the viewport while the text loads. */
export function BodySkeleton({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn("min-h-[60svh]", className)}>
      <span className="sr-only">{label}</span>
      {children ?? <TextSkeleton lines={12} className="mx-auto max-w-3xl" />}
    </div>
  );
}

export function CopyButton({ text, label, done = "Copied", className, labelClassName, icon, disabled }: { text: string | (() => string); label: string; done?: string; className?: string; labelClassName?: string; icon?: ReactNode; disabled?: boolean }) {
  const [copied, copy] = useCopied();
  return (
    <button type="button" disabled={disabled} onClick={() => copy(typeof text === "function" ? text() : text)} aria-label={labelClassName ? (copied ? done : label) : undefined} className={cn(btn, className)}>
      {copied ? <Check className="size-4 text-accent" /> : (icon ?? <Copy className="size-4" />)}
      <span aria-live="polite" className={labelClassName}>{copied ? done : label}</span>
    </button>
  );
}

export const SourceLink = ({ path, className }: { path: string; className?: string }) => (
  <Link to={to.source(path)} className={cn("inline-flex items-center gap-1.5 text-xs text-faint underline-offset-4 hover:text-accent hover:underline", className)}>
    <FileJson className="size-3.5" />View source JSON
  </Link>
);

export function AuthorityBadge({ profile, className }: { profile: Record<string, unknown> | undefined | null; className?: string }) {
  const a = authorityOf(profile);
  if (!a.code && !a.status) return null;
  const tip = [a.family && humanize(a.family), a.weight && `Weight: ${humanize(a.weight)}`, a.author, a.edition].filter(Boolean).join(" · ");
  return (
    <span title={tip || undefined} className={cn("chip border-accent/30 bg-accent-soft/60 text-ink", className)}>
      <ShieldCheck className="size-3.5 text-accent" />
      {a.code && <span className="font-semibold tabular-nums tracking-wide">{a.code}</span>}
      {a.status && <span className="text-muted">{humanize(a.status)}</span>}
    </span>
  );
}

/** Reading-size stepper bound to usePrefs().readingScale. */
export function SizeControl({ className }: { className?: string }) {
  const scale = usePrefs((s) => s.readingScale);
  const set = usePrefs((s) => s.setReadingScale);
  const step = (d: number) => set(Math.round((scale + d) * 100) / 100);
  return (
    <div className={cn("inline-flex items-center rounded-full border border-line bg-surface text-muted", className)} role="group" aria-label="Reading size">
      <button type="button" aria-label="Smaller text" onClick={() => step(-0.1)} disabled={scale <= 0.8} className="grid size-9 place-items-center rounded-full hover:text-ink disabled:opacity-30"><Minus className="size-3.5" /></button>
      <button type="button" onClick={() => set(1)} title="Reset reading size" className="min-w-11 text-center text-xs tabular-nums hover:text-ink">{Math.round(scale * 100)}%</button>
      <button type="button" aria-label="Larger text" onClick={() => step(0.1)} disabled={scale >= 1.5} className="grid size-9 place-items-center rounded-full hover:text-ink disabled:opacity-30"><Plus className="size-3.5" /></button>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-full border border-line bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.title} onClick={() => onChange(o.value)}
          className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors", value === o.value ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Thin bar showing how often something is cited, relative to a maximum. */
export function HeatBar({ value, className, color = "var(--c-verses)" }: { value: number; className?: string; color?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-raised", className)}>
      <span className="block h-full rounded-full" style={{ width: `${Math.max(value > 0 ? 3 : 0, Math.round(value * 100))}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${color} 45%, transparent), ${color})` }} />
    </span>
  );
}
