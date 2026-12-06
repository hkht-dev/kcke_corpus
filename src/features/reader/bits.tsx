/* Small presentational atoms shared by the reader pages. */
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Copy, FileJson, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { usePrefs } from "@/lib/store";
import { useBackCloses } from "@/components/ui";
import { useCopied } from "./lib";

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

/** A small uppercase label over a block of a reading page ("Word for word", "Purport"): the site's `.label`.
 *  (The accent `.eyebrow` is kept for the line above a page or section title.) With `level` it is also a heading for
 *  assistive technology, so that a screen reader's heading keys land on the blocks of the verse page (A9b-34). */
export const Eyebrow = ({ children, className, level }: { children: ReactNode; className?: string; level?: 2 | 3 }) => (
  <div className={cn("label", className)} role={level ? "heading" : undefined} aria-level={level}>{children}</div>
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
          <span className="label flex items-center gap-1.5"><ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />Previous</span>
          <span className="max-w-full truncate font-display text-lg text-ink">{prev.label}</span>
          {prev.sub && <span className={sub}>{prev.sub}</span>}
        </Link>
      ) : <span className="hidden sm:block" />}
      {next && (
        <Link to={next.href} rel="next" className={cn(cell, "sm:items-end sm:text-right")}>
          <span className="label flex items-center gap-1.5">Next<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></span>
          <span className="max-w-full truncate font-display text-lg text-ink">{next.label}</span>
          {next.sub && <span className={sub}>{next.sub}</span>}
        </Link>
      )}
    </nav>
  );
}

/* loading states live in ./skeleton (the route tables import them without the rest of this file) */
export { BodySkeleton, PageSkeleton, TextSkeleton } from "./skeleton";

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
  <Link to={to.source(path)} className={cn("inline-flex items-center gap-1.5 text-xs text-faint underline-offset-4 hover:text-accent hover:underline max-sm:min-h-11", className)}>
    <FileJson className="size-3.5" />View source JSON
  </Link>
);

/* one authority badge for the whole site */
export { AuthorityBadge } from "@/components/AuthorityBadge";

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

/** One option among its peers, in the site's one "selected" look (the .tab class: accent text on the soft accent).
 *  A radio group: Tab reaches the chosen option, the arrow keys (and Home / End) move the choice. */
export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault(); e.stopPropagation();
    const i = options.findIndex((o) => o.value === value);
    const next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : (i + d + options.length) % options.length;
    onChange(options[next].value);
    const group = e.currentTarget;
    requestAnimationFrame(() => group.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus());
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className={cn("inline-flex gap-0.5 rounded-full border border-line bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} tabIndex={value === o.value ? 0 : -1} title={o.title} onClick={() => onChange(o.value)}
          className="tab px-3 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:min-h-11">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A button with a small panel under it (a toolbar's "Layers", "More").
 *  Keys: Enter / Space / ↓ open it and move into it; ↑ ↓ Home End move between its controls; Escape closes it and gives
 *  the focus back to the button; Tab past either end closes it. A click anywhere else closes it too — except inside a
 *  dialog that one of its controls has opened, so that the dialog can hand the focus back to that control.
 *  The panel stays mounted while closed (a control may own a dialog that outlives it) and owns its keys
 *  ([data-no-shortcuts]): the page's single-key shortcuts do not fire from inside it. */
export function MenuButton({ button, label, title, children, align = "start", className, panelClassName }: {
  /** what the button shows */
  button: ReactNode;
  /** accessible name of the button and of its panel */
  label: string;
  title?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  className?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  useBackCloses(open, () => setOpen(false));          // on a phone, Back closes the panel instead of leaving the page (A13-04)
  const root = useRef<HTMLSpanElement>(null), trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = () => Array.from(panel.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]") ?? []);
  /** close and put the focus back on the button */
  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  const inDialog = (t: EventTarget | null) => t instanceof Element && !!t.closest('[role="dialog"], [aria-modal="true"]');

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node) && !inDialog(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const onKey = (e: ReactKeyboardEvent<HTMLSpanElement>) => {
    if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); close(); return; }
    const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!move && e.key !== "Home" && e.key !== "End") return;
    const onTrigger = e.target === trigger.current;
    if (!open && !(onTrigger && move === 1)) return;
    e.preventDefault(); e.stopPropagation();
    if (!open) setOpen(true);
    requestAnimationFrame(() => {
      const els = items(); if (!els.length) return;
      const i = els.indexOf(document.activeElement as HTMLElement);
      const next = e.key === "Home" || (onTrigger && move === 1) ? 0 : e.key === "End" ? els.length - 1 : (i + move + els.length) % els.length;
      els[next].focus();
    });
  };

  return (
    <span ref={root} className={cn("relative inline-flex", className)} onKeyDown={onKey}
      onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node) && !inDialog(e.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" aria-haspopup="true" aria-expanded={open} aria-controls={id} aria-label={label} title={title}
        onClick={(e) => { const byKey = e.detail === 0; setOpen((o) => !o); if (!open && byKey) requestAnimationFrame(() => items()[0]?.focus()); }}
        className={cn(btn, "justify-center max-sm:min-h-11 max-sm:min-w-11", open && "border-accent/50 text-ink")}>
        {button}
      </button>
      <div ref={panel} id={id} role="group" aria-label={label} hidden={!open} data-no-shortcuts
        className={cn("popover absolute top-full z-30 mt-2 min-w-56 rounded-2xl p-1.5", align === "end" ? "right-0" : "left-0", panelClassName)}>
        {typeof children === "function" ? children(close) : children}
      </div>
    </span>
  );
}
/** A row of a MenuButton panel. */
export const menuItem = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-[var(--hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:opacity-40 max-sm:min-h-11";

/** Thin bar showing how often something is cited, relative to a maximum. */
export function HeatBar({ value, className, color = "var(--c-verses)" }: { value: number; className?: string; color?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-raised", className)}>
      <span className="block h-full rounded-full" style={{ width: `${Math.max(value > 0 ? 3 : 0, Math.round(value * 100))}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${color} 45%, transparent), ${color})` }} />
    </span>
  );
}
