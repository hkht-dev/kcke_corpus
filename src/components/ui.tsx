/**
 * Shared UI primitives.
 * Stable since wave 1: Page, PageHeader, Loading, ErrorState, Empty, Stat, Chip, nf, compact (props unchanged; new props are optional).
 * Added: Button, IconButton, Tabs (+TabPanel), Segmented, Tooltip, Badge, Dialog, Sheet, Kbd, SectionTitle, Skeleton, Spinner.
 */
import {
  cloneElement, useCallback, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type ReactNode, type Ref, type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

/* ───────────────────────────── layout ───────────────────────────── */

export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <main className={cn("mx-auto w-full px-4 sm:px-6 py-8", wide ? "max-w-[1400px]" : "max-w-6xl", className)}>{children}</main>;
}

export function PageHeader({ eyebrow, title, lede, actions, crumbs, gradient, className }: {
  eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[];
  /** paint the eyebrow with the accent gradient (true) or the aurora gradient ("aurora") */
  gradient?: boolean | "aurora"; className?: string;
}) {
  return (
    <header className={cn("mb-8", className)}>
      {crumbs && (
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight aria-hidden className="size-3.5 text-faint" />}
              {c.to
                ? <Link to={c.to} className="rounded-sm underline-offset-4 transition-colors hover:text-accent hover:underline">{c.label}</Link>
                : <span aria-current="page" className="text-ink">{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      {eyebrow && (
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          <span aria-hidden className="h-px w-6 shrink-0 bg-[image:var(--grad-accent)]" />
          <span className={cn("min-w-0", gradient === "aurora" ? "gradient-text-aurora" : gradient ? "gradient-text" : undefined)}>{eyebrow}</span>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-ink">{title}</h1>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {lede && <p className="mt-3 max-w-3xl text-pretty text-lg text-muted">{lede}</p>}
    </header>
  );
}

export function SectionTitle({ eyebrow, title, lede, actions, as: Tag = "h2", className, id }: {
  eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; as?: "h2" | "h3" | "h4"; className?: string; id?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <Tag id={id} className={cn("font-display font-semibold tracking-tight text-ink", Tag === "h2" ? "text-2xl sm:text-3xl" : Tag === "h3" ? "text-xl sm:text-2xl" : "text-lg")}>{title}</Tag>
        {lede && <p className="mt-1.5 max-w-2xl text-pretty text-sm text-muted sm:text-base">{lede}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ───────────────────────────── feedback ───────────────────────────── */

/** Two counter-rotating arcs: the page's loading mark. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-block size-4 shrink-0", className)}>
      <span className="absolute inset-0 rounded-full border-2 border-line" />
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent [animation-duration:0.8s]" />
    </span>
  );
}

export function Skeleton({ className, lines, style }: { className?: string; lines?: number; style?: CSSProperties }) {
  if (lines && lines > 1) {
    return (
      <div aria-hidden className={cn("space-y-2.5", className)} style={style}>
        {Array.from({ length: lines }, (_, i) => <span key={i} className="skeleton h-3.5" style={{ width: `${[100, 94, 97, 88, 99, 72][i % 6]}%` }} />)}
      </div>
    );
  }
  return <span aria-hidden className={cn("skeleton h-4 w-full", className)} style={style} />;
}

export const Loading = ({ label = "Loading…", variant = "spinner", className }: { label?: string; variant?: "spinner" | "skeleton"; className?: string }) => (
  variant === "skeleton" ? (
    <div role="status" aria-live="polite" aria-busy="true" className={cn("mx-auto w-full max-w-6xl px-4 py-8 sm:px-6", className)}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-3 w-28" />
      <Skeleton className="mt-4 h-10 w-2/3 max-w-xl rounded-xl" />
      <Skeleton className="mt-4 h-4 w-full max-w-2xl" />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="card p-5"><Skeleton className="h-4 w-1/2" /><Skeleton className="mt-4" lines={3} /></div>)}
      </div>
    </div>
  ) : (
    <div role="status" aria-live="polite" className={cn("flex items-center justify-center gap-2.5 py-16 text-sm text-muted", className)}><Spinner />{label}</div>
  )
);

export const ErrorState = ({ error, title = "Could not load this content.", onRetry }: { error: unknown; title?: ReactNode; onRetry?: () => void }) => (
  <div role="alert" className="card flex items-start gap-3 p-5 text-sm text-muted">
    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-danger/12 text-danger"><TriangleAlert aria-hidden className="size-4" /></span>
    <div className="min-w-0 flex-1">
      <div className="font-medium text-ink">{title}</div>
      <div className="mt-0.5 break-words text-faint">{String((error as Error)?.message ?? error)}</div>
      {onRetry && <button type="button" onClick={onRetry} className="btn btn-sm mt-3">Try again</button>}
    </div>
  </div>
);

export const Empty = ({ children, icon, title, action, className }: { children?: ReactNode; icon?: ReactNode; title?: ReactNode; action?: ReactNode; className?: string }) => (
  <div className={cn("py-16 text-center text-muted", className)}>
    {icon && <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-line bg-surface text-faint shadow-e1 [&>svg]:size-5">{icon}</div>}
    {title && <div className="mb-1 font-display text-xl font-semibold text-ink">{title}</div>}
    {children && <div className="mx-auto max-w-md text-pretty">{children}</div>}
    {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
  </div>
);

/* ───────────────────────────── data display ───────────────────────────── */

/** The five collection tones are reserved: verses, lectures (every kind of talk), letters, books, songs. "convo" is the old
 *  name of the violet now used for songs — do not use it in new code. Everything else is accent or a status tone. */
export type Tone = "neutral" | "accent" | "success" | "warn" | "danger" | "verses" | "lectures" | "letters" | "books" | "songs" | "convo";
const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-muted", accent: "text-accent", success: "text-success", warn: "text-warn", danger: "text-danger",
  verses: "text-verses", lectures: "text-lectures", letters: "text-letters", books: "text-books", songs: "text-songs", convo: "text-convo",
};
const TONE_SOFT: Record<Tone, string> = {
  neutral: "border-line bg-raised text-muted", accent: "border-accent/30 bg-accent/12 text-accent", success: "border-success/30 bg-success/12 text-success",
  warn: "border-warn/30 bg-warn/12 text-warn", danger: "border-danger/30 bg-danger/12 text-danger", verses: "border-verses/30 bg-verses/12 text-verses",
  lectures: "border-lectures/30 bg-lectures/12 text-lectures", letters: "border-letters/30 bg-letters/12 text-letters",
  books: "border-books/30 bg-books/12 text-books", songs: "border-songs/30 bg-songs/12 text-songs", convo: "border-convo/30 bg-convo/12 text-convo",
};
const TONE_BAR: Record<Tone, string> = {
  neutral: "bg-line-strong", accent: "bg-accent", success: "bg-success", warn: "bg-warn", danger: "bg-danger",
  verses: "bg-verses", lectures: "bg-lectures", letters: "bg-letters", books: "bg-books", songs: "bg-songs", convo: "bg-convo",
};

export function Stat({ label, value, sub, className, icon, tone }: { label: string; value: ReactNode; sub?: ReactNode; className?: string; icon?: ReactNode; tone?: Tone }) {
  return (
    <div className={cn("card relative p-4", className)}>
      {tone && <span aria-hidden className={cn("absolute inset-y-3 left-0 w-0.5 rounded-full", TONE_BAR[tone])} />}
      <div className="flex items-center justify-between gap-2">
        <div className="label">{label}</div>
        {icon && <span aria-hidden className={cn("shrink-0 [&>svg]:size-4", TONE_TEXT[tone ?? "neutral"])}>{icon}</span>}
      </div>
      <div className="mt-1.5 font-display text-3xl font-semibold leading-none tabular-nums tracking-tight text-ink">{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export const Chip = ({ children, className, ...p }: HTMLAttributes<HTMLSpanElement>) => <span className={cn("chip", className)} {...p}>{children}</span>;

export function Badge({ children, tone = "neutral", dot, className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold leading-4 tracking-wide", TONE_SOFT[tone], className)} {...p}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}{children}
    </span>
  );
}

export const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => <kbd className={cn("kbd", className)}>{children}</kbd>;

export const nf = (n: number | undefined | null) => (n ?? 0).toLocaleString("en-US");
export const compact = (n: number | undefined | null) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n ?? 0);

/* ───────────────────────────── buttons ───────────────────────────── */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
export type ButtonSize = "sm" | "md" | "lg";
const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: "btn-primary", secondary: "", ghost: "btn-ghost",
  outline: "bg-transparent shadow-none hover:bg-[var(--hover)]",
  danger: "border-danger/40 bg-danger/12 text-danger shadow-none hover:border-danger/70 hover:bg-danger/20",
};
const BTN_SIZE: Record<ButtonSize, string> = { sm: "btn-sm", md: "", lg: "btn-lg" };

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode; iconRight?: ReactNode; loading?: boolean;
  /** render as a router link (with a view transition) instead of a <button> */
  to?: string; children?: ReactNode; ref?: Ref<HTMLButtonElement>;
}
export function Button({ variant = "secondary", size = "md", icon, iconRight, loading, to, className, children, type = "button", disabled, ref, ...rest }: ButtonProps) {
  const cls = cn("btn [&>svg]:size-4 [&>svg]:shrink-0", BTN_VARIANT[variant], BTN_SIZE[size], className);
  const inner = <>{loading ? <Spinner className="size-3.5" /> : icon}{children}{iconRight}</>;
  if (to != null && !disabled) {
    return <Link to={to} viewTransition className={cls} id={rest.id} title={rest.title} aria-label={rest["aria-label"]}>{inner}</Link>;
  }
  return <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={cls} {...rest}>{inner}</button>;
}

export interface IconButtonProps extends Omit<ButtonProps, "icon" | "iconRight" | "children"> {
  /** accessible name; also shown as a tooltip unless `tooltip={false}` */
  label: string; children: ReactNode; tooltip?: boolean; tooltipSide?: "top" | "bottom" | "left" | "right";
}
export function IconButton({ label, children, tooltip = true, tooltipSide = "bottom", variant = "ghost", className, ...rest }: IconButtonProps) {
  const btn = <Button aria-label={label} variant={variant} className={cn("btn-icon", className)} {...rest}>{children}</Button>;
  return tooltip ? <Tooltip label={label} side={tooltipSide}>{btn}</Tooltip> : btn;
}

/* ───────────────────────────── tooltip ───────────────────────────── */

const TIP_POS = {
  top: "bottom-full left-1/2 mb-2 -translate-x-1/2", bottom: "top-full left-1/2 mt-2 -translate-x-1/2",
  left: "right-full top-1/2 mr-2 -translate-y-1/2", right: "left-full top-1/2 ml-2 -translate-y-1/2",
} as const;
/** Hover / focus hint for a single interactive child. The label is linked with aria-describedby. */
export function Tooltip({ label, children, side = "top", delay = 320, className }: {
  label: ReactNode; children: ReactElement; side?: keyof typeof TIP_POS; delay?: number; className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const show = (d: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(true), d); };
  const hide = () => { window.clearTimeout(timer.current); setOpen(false); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <span className={cn("relative inline-flex", className)}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") show(delay); }} onPointerLeave={hide} onPointerDown={hide}
      onFocus={(e) => { if ((e.target as HTMLElement).matches(":focus-visible")) show(0); }} onBlur={hide}
      onKeyDown={(e) => { if (e.key === "Escape") hide(); }}>
      {cloneElement(children as ReactElement<Record<string, unknown>>, { "aria-describedby": open ? id : undefined })}
      <AnimatePresence>
        {open && (
          <motion.span key="tip" role="tooltip" id={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}
            className={cn("pointer-events-none absolute z-[80] w-max max-w-[16rem] rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium leading-snug text-bg shadow-e2", TIP_POS[side])}>
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ───────────────────────────── tabs & segmented ───────────────────────────── */

/** Arrow / Home / End roving focus across the enabled buttons of a tablist or radiogroup. */
function rove(e: ReactKeyboardEvent<HTMLElement>, onPick: (el: HTMLElement) => void) {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-rove]:not([disabled])"));
  const i = els.indexOf(document.activeElement as HTMLElement);
  if (!els.length) return;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : (i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + els.length) % els.length;
  els[next].focus(); onPick(els[next]);
}

export interface TabItem<T extends string = string> { id: T; label: ReactNode; icon?: ReactNode; count?: ReactNode; disabled?: boolean }
/** Accessible tablist. Pair with <TabPanel idBase id active> (same idBase) or render the panel yourself. */
export function Tabs<T extends string>({ tabs, value, onChange, className, variant = "pill", idBase, "aria-label": ariaLabel }: {
  tabs: TabItem<T>[]; value: T; onChange: (id: T) => void; className?: string; variant?: "pill" | "underline"; idBase?: string; "aria-label"?: string;
}) {
  const auto = useId(); const base = idBase ?? auto;
  const reduce = useReducedMotion();
  return (
    <div role="tablist" aria-label={ariaLabel} onKeyDown={(e) => rove(e, (el) => onChange(el.dataset.rove as T))}
      className={cn("scrollbar-thin flex max-w-full items-center overflow-x-auto", variant === "pill" ? "gap-1 rounded-full border border-line bg-surface p-1 shadow-e1 w-fit" : "gap-5 border-b border-line", className)}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} type="button" role="tab" data-rove={t.id} id={`${base}-tab-${t.id}`} aria-selected={on} aria-controls={`${base}-panel-${t.id}`}
            tabIndex={on ? 0 : -1} disabled={t.disabled} onClick={() => onChange(t.id)}
            className={cn("relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors disabled:opacity-45 [&>svg]:size-4",
              variant === "pill" ? "rounded-full px-3.5 py-1.5" : "-mb-px px-0.5 pb-2.5 pt-1", "max-sm:min-h-11",   // R12: 44 px on phones
              on ? "text-accent" : "text-muted hover:text-ink")}>
            {on && (variant === "pill"
              ? <motion.span layoutId={`${base}-thumb`} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} className="absolute inset-0 rounded-full bg-accent-soft" />
              : <motion.span layoutId={`${base}-thumb`} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[image:var(--grad-accent)]" />)}
            <span className="relative inline-flex items-center gap-1.5 [&>svg]:size-4">{t.icon}{t.label}
              {t.count != null && <span className={cn("rounded-full px-1.5 text-[0.6875rem] tabular-nums", on ? "bg-accent/15" : "bg-raised text-faint")}>{t.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function TabPanel({ idBase, id, active, children, className }: { idBase: string; id: string; active: boolean; children: ReactNode; className?: string }) {
  return <div role="tabpanel" id={`${idBase}-panel-${id}`} aria-labelledby={`${idBase}-tab-${id}`} hidden={!active} tabIndex={0} className={className}>{active && children}</div>;
}

export interface SegmentedOption<T extends string = string> { value: T; label: ReactNode; icon?: ReactNode; title?: string }
/** A compact single-choice control (radiogroup) with a sliding thumb. */
export function Segmented<T extends string>({ options, value, onChange, size = "md", className, full, "aria-label": ariaLabel }: {
  options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void; size?: "sm" | "md"; className?: string; full?: boolean; "aria-label": string;
}) {
  const id = useId();
  const reduce = useReducedMotion();
  return (
    <div role="radiogroup" aria-label={ariaLabel} onKeyDown={(e) => rove(e, (el) => onChange(el.dataset.rove as T))}
      className={cn("items-center gap-0.5 rounded-full border border-line bg-raised/70 p-0.5", full ? "flex w-full" : "inline-flex", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" data-rove={o.value} aria-checked={on} title={o.title} tabIndex={on ? 0 : -1} onClick={() => onChange(o.value)}
            className={cn("relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[0.8125rem]", full && "flex-1", on ? "text-ink" : "text-muted hover:text-ink")}>
            {on && <motion.span layoutId={`${id}-seg`} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 560, damping: 42 }} className="absolute inset-0 rounded-full border border-line bg-surface shadow-e1" />}
            <span className="relative inline-flex items-center gap-1.5 [&>svg]:size-3.5">{o.icon}{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── dialog & sheet ───────────────────────────── */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let locks = 0;
/** Modal behaviour for an open overlay: focus moves in and is trapped, Escape closes, the page behind does not scroll, focus returns on close. */
function useModal(open: boolean, onClose: () => void, panel: RefObject<HTMLElement | null>) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const gutter = window.innerWidth - root.clientWidth;
    if (locks++ === 0) { root.style.overflow = "hidden"; if (gutter > 0) root.style.paddingRight = `${gutter}px`; }
    const raf = requestAnimationFrame(() => {
      const el = panel.current; if (!el || el.contains(document.activeElement)) return;
      (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      const el = panel.current; if (!el) return;
      if (e.key === "Escape") { e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab") return;
      const f = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null || n === document.activeElement);
      if (!f.length) { e.preventDefault(); el.focus(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (e.shiftKey && (a === first || a === el || !el.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !el.contains(a))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(raf); document.removeEventListener("keydown", onKey, true);
      if (--locks === 0) { root.style.overflow = ""; root.style.paddingRight = ""; }
      if (prev && document.contains(prev)) prev.focus({ preventScroll: true });
    };
  }, [open, panel]);
}

interface OverlayProps {
  open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode;
  className?: string; bodyClassName?: string; "aria-label"?: string; hideClose?: boolean;
}
function OverlayHeader({ title, description, onClose, hideClose, ids }: Pick<OverlayProps, "title" | "description" | "onClose" | "hideClose"> & { ids: { t: string; d: string } }) {
  if (!title && !description && hideClose) return null;
  return (
    <div className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0 flex-1">
        {title && <h2 id={ids.t} className="font-display text-xl font-semibold tracking-tight text-ink">{title}</h2>}
        {description && <p id={ids.d} className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {!hideClose && <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon btn-sm -mr-1.5"><X aria-hidden className="size-4" /></button>}
    </div>
  );
}

const DIALOG_SIZE = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" } as const;
/** Centred modal dialog (portal, scrim, focus trap, Escape, scroll lock). Mark the element to focus first with `data-autofocus`. */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", className, bodyClassName, hideClose, ...aria }: OverlayProps & { size?: keyof typeof DIALOG_SIZE }) {
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const t = useId(), d = useId();
  useModal(open, onClose, panel);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="dialog" className="fixed inset-0 z-[60] grid place-items-center p-4 sm:p-6">
          <motion.div aria-hidden onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]" />
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-label={aria["aria-label"]} aria-labelledby={title ? t : undefined} aria-describedby={description ? d : undefined} tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={cn("relative flex max-h-[min(86dvh,48rem)] w-full flex-col overflow-hidden rounded-3xl border border-line bg-surface text-ink shadow-e3 outline-none", DIALOG_SIZE[size], className)}>
            <OverlayHeader title={title} description={description} onClose={onClose} hideClose={hideClose} ids={{ t, d }} />
            <div className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 py-4", bodyClassName)}>{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/40 px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const SHEET_SIDE = {
  right: { box: "inset-y-0 right-0 h-full w-[min(92vw,26rem)] border-l sm:rounded-l-3xl", from: { x: "100%" } },
  left: { box: "inset-y-0 left-0 h-full w-[min(92vw,26rem)] border-r sm:rounded-r-3xl", from: { x: "-100%" } },
  bottom: { box: "inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-3xl border-t", from: { y: "100%" } },
  full: { box: "inset-0 h-dvh w-full", from: { y: "4%" } },
} as const;
/** Edge-anchored modal panel: side drawer, bottom sheet, or full-screen sheet. Same behaviour as Dialog. */
export function Sheet({ open, onClose, title, description, children, footer, side = "right", className, bodyClassName, hideClose, ...aria }: OverlayProps & { side?: keyof typeof SHEET_SIDE }) {
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const t = useId(), d = useId();
  useModal(open, onClose, panel);
  if (typeof document === "undefined") return null;
  const s = SHEET_SIDE[side];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div key="sheet" className="fixed inset-0 z-[60]">
          <motion.div aria-hidden onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px]" />
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-label={aria["aria-label"]} aria-labelledby={title ? t : undefined} aria-describedby={description ? d : undefined} tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { opacity: side === "full" ? 0 : 1, ...s.from }} animate={{ opacity: 1, x: 0, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: side === "full" ? 0 : 1, ...s.from }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className={cn("absolute flex flex-col overflow-hidden border-line bg-surface text-ink shadow-e3 outline-none", s.box, className)}>
            <OverlayHeader title={title} description={description} onClose={onClose} hideClose={hideClose} ids={{ t, d }} />
            <div className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4", bodyClassName)}>{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/40 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Small helper for controlled overlays: `const d = useDisclosure(); <Button onClick={d.open}/> <Dialog open={d.isOpen} onClose={d.close}/>` */
export function useDisclosure(initial = false) {
  const [isOpen, set] = useState(initial);
  return { isOpen, open: useCallback(() => set(true), []), close: useCallback(() => set(false), []), toggle: useCallback(() => set((v) => !v), []) };
}
