/**
 * Shared UI primitives.
 * Stable since wave 1: Page, PageHeader, Loading, ErrorState, Empty, Stat, Chip, nf, compact (props unchanged; new props are optional).
 * Added: Button, IconButton, Tabs (+TabPanel), Segmented, Tooltip, Badge, Dialog, Sheet, Kbd, SectionTitle, Skeleton, Spinner.
 * Added (audit build, 6 Dec 2026): NotFoundState, loadFailure / isNotFound, useModal, useBackCloses, usePrefetchOnIntent /
 * prefetchRoute, LegendToggle (show/hide chip); Stat `size="sm"` and `to`.
 */
import {
  cloneElement, isValidElement, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type ReactNode, type Ref, type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Link, matchRoutes, type RouteObject } from "react-router-dom";
import { QueryClientContext } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, RotateCw, Search, SearchX, TriangleAlert, WifiOff, X } from "lucide-react";
import { useUi } from "@/lib/store";
import { cn } from "@/lib/cn";

/* ───────────────────────────── layout ───────────────────────────── */

export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <main className={cn("mx-auto w-full px-4 sm:px-6 py-8", wide ? "max-w-[1400px]" : "max-w-6xl", className)}>{children}</main>;
}

/** One step of a breadcrumb trail. A step with `to` is a page above this one (a link); the LAST step without `to` is the
 *  page itself (aria-current="page"). A step in the middle without `to` is plain text: a grouping that has no page. */
export type Crumb = { label: string; to?: string };

export function PageHeader({ eyebrow, title, lede, actions, crumbs, gradient, className }: {
  eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; crumbs?: Crumb[];
  /** paint the eyebrow with the accent gradient (true) or the aurora gradient ("aurora") */
  gradient?: boolean | "aurora"; className?: string;
}) {
  return (
    <header className={cn("mb-8", className)}>
      {crumbs && (
        // on a phone a trail that wraps keeps its rows 44 px apart (20 px line + 24 px gap), so each row's links keep a
        // whole 44 px tap band (R12, A1b-08); on wider screens the rows stay close
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 max-sm:gap-y-6 text-sm text-muted">
          {crumbs.map((c, i) => {
            const here = i === crumbs.length - 1 && !c.to;     // only the last step can be the page itself
            return (
              // the chevron sits on the first line when a long step wraps (a headword of 130 signs); on a phone each link
              // has a 44 px touch area (index.css, R12)
              <span key={i} className="flex min-w-0 items-start gap-1">
                {i > 0 && <ChevronRight aria-hidden className="mt-[3px] size-3.5 shrink-0 text-faint" />}
                {c.to
                  ? <Link to={c.to} className="rounded-sm underline-offset-4 transition-colors hover:text-accent hover:underline">{c.label}</Link>
                  : <span aria-current={here ? "page" : undefined} className={cn("min-w-0 [overflow-wrap:anywhere]", here && "text-ink")}>{c.label}</span>}
              </span>
            );
          })}
        </nav>
      )}
      {eyebrow && (
        <div className="eyebrow mb-2 flex items-center gap-2">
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

/** The heading of a section of a page (R3): `.h-section` for h2, `.h-card` for a sub-section (h3, h4). One size each. */
export function SectionTitle({ eyebrow, title, lede, actions, as: Tag = "h2", className, id }: {
  eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; as?: "h2" | "h3" | "h4"; className?: string; id?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <Tag id={id} className={Tag === "h2" ? "h-section" : "h-card"}>{title}</Tag>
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

/** Why a file could not be loaded: it is not there (404, 410), the connection is lost, or something else went wrong
 *  (a server error, a broken file). The loaders throw `"<status> <url>"` (src/lib/data.ts getJSON). */
export type LoadFailure = "missing" | "offline" | "failed";
export function loadFailure(error: unknown): LoadFailure {
  const e = error as { message?: unknown; status?: unknown } | null | undefined;
  const msg = String(e?.message ?? error ?? "");
  const status = typeof e?.status === "number" ? e.status : Number(/^(\d{3})\b/.exec(msg)?.[1] ?? NaN);
  if (status === 404 || status === 410) return "missing";
  if (Number.isFinite(status)) return "failed";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (/failed to fetch|networkerror|network ?error|load failed|network request failed|err_internet|err_network/i.test(msg)) return "offline";
  return "failed";
}
/** The file asked for does not exist (as opposed to a request that failed): the page should say "… not found". */
export const isNotFound = (error: unknown) => loadFailure(error) === "missing";

const FAILURE: Record<LoadFailure, { title: string; text: string }> = {
  missing: { title: "Not found.", text: "Nothing in the collection is stored at this address. It may be mistyped, or not be in the corpus yet." },
  offline: { title: "Could not load this content.", text: "The connection seems to be lost. Check it, then try again." },
  failed: { title: "Could not load this content.", text: "The server did not send it this time. Try again in a moment." },
};

/**
 * A request that failed, said in plain words — never a file path or a status code (those go to the console).
 * "Try again" refetches whatever failed on the page (every query in error), unless the caller passes its own `onRetry`;
 * a file that is not there gets no "Try again" (asking again would not bring it), unless the caller passes `onRetry`.
 * Coming back online refetches by itself.
 */
export function ErrorState({ error, title, onRetry }: { error: unknown; title?: ReactNode; onRetry?: () => void }) {
  const kind = loadFailure(error);
  const qc = useContext(QueryClientContext);
  const [busy, setBusy] = useState(false);
  const detail = String((error as Error)?.message ?? error);
  useEffect(() => { console.info(`[load] ${detail}`); }, [detail]);
  const again = onRetry ?? (kind !== "missing" && qc
    ? () => { setBusy(true); void qc.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" }).finally(() => setBusy(false)); }
    : undefined);
  const latest = useRef(again); latest.current = again;
  const canRetry = !!again;
  useEffect(() => {
    if (kind !== "offline" || !canRetry) return;
    const back = () => latest.current?.();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [kind, canRetry]);
  const Icon = kind === "offline" ? WifiOff : kind === "missing" ? SearchX : TriangleAlert;
  return (
    <div role="alert" className="card flex items-start gap-3 p-5 text-sm text-muted">
      <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", kind === "missing" ? "bg-raised text-muted" : "bg-danger/12 text-danger")}><Icon aria-hidden className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <div className="font-medium text-ink">{title ?? FAILURE[kind].title}</div>
        <p className="mt-0.5 text-pretty text-muted">{FAILURE[kind].text}</p>
        {again && (
          <button type="button" onClick={again} disabled={busy} aria-busy={busy || undefined} className="btn btn-sm mt-3">
            {busy ? <Spinner className="size-3.5" /> : <RotateCw aria-hidden className="size-3.5" />}Try again
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The one answer of an item page to an address that matches nothing (A9a-12): eyebrow "Not in the corpus", the heading
 * "<Thing> not found" (the tab title follows it), one plain sentence, and the ways on — the list the thing belongs to,
 * then search. Render it inside the page's own <Page>. Use it when the id is unknown or the item's file answers 404
 * (`isNotFound(error)`); a request that failed otherwise is an <ErrorState> (it offers "Try again").
 */
export function NotFoundState({ thing, id, lede, crumbs, back, children }: {
  /** what was looked for, as a heading begins: "Letter", "Song", "Place" */
  thing: string;
  /** the part of the address that matched nothing, quoted in the sentence */
  id?: string;
  /** a sentence in place of the default one */
  lede?: ReactNode;
  crumbs?: Crumb[];
  /** the list the thing belongs to: the first way on */
  back?: { label: string; to: string };
  /** more ways on (buttons), after the list */
  children?: ReactNode;
}) {
  const openPalette = useUi((s) => s.setPaletteOpen);
  const said = lede ?? (id
    ? <>Nothing in the collection has the address “<span className="break-all">{id}</span>”. It may be mistyped, or it may not be in the corpus yet.</>
    : "Nothing in the collection has this address. It may be mistyped, or it may not be in the corpus yet.");
  return (
    <>
      <PageHeader crumbs={crumbs} eyebrow="Not in the corpus" title={`${thing} not found`} lede={said} />
      <div className="flex flex-wrap gap-2">
        {back && <Button to={back.to} icon={<ArrowLeft aria-hidden />}>{back.label}</Button>}
        {children}
        <Button onClick={() => openPalette(true)} icon={<Search aria-hidden />}>Search the corpus</Button>
      </div>
    </>
  );
}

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
/* A tone on its own 12 % tint: the text is the tone mixed one fifth with ink, so that small text keeps 4.5:1 on the tint over
   every surface in the three themes (the pure tone falls to 4.0:1 on --raised in light and sepia; A9b-11). */
const TONE_SOFT: Record<Tone, string> = {
  neutral: "border-line bg-raised text-muted",
  accent: "border-accent/30 bg-accent/12 text-[color-mix(in_srgb,var(--accent)_80%,var(--ink))]",
  success: "border-success/30 bg-success/12 text-[color-mix(in_srgb,var(--success)_80%,var(--ink))]",
  warn: "border-warn/30 bg-warn/12 text-[color-mix(in_srgb,var(--warn)_80%,var(--ink))]",
  danger: "border-danger/30 bg-danger/12 text-[color-mix(in_srgb,var(--danger)_80%,var(--ink))]",
  verses: "border-verses/30 bg-verses/12 text-[color-mix(in_srgb,var(--c-verses)_80%,var(--ink))]",
  lectures: "border-lectures/30 bg-lectures/12 text-[color-mix(in_srgb,var(--c-lectures)_80%,var(--ink))]",
  letters: "border-letters/30 bg-letters/12 text-[color-mix(in_srgb,var(--c-letters)_80%,var(--ink))]",
  books: "border-books/30 bg-books/12 text-[color-mix(in_srgb,var(--c-books)_80%,var(--ink))]",
  songs: "border-songs/30 bg-songs/12 text-[color-mix(in_srgb,var(--c-songs)_80%,var(--ink))]",
  convo: "border-convo/30 bg-convo/12 text-[color-mix(in_srgb,var(--c-convo)_80%,var(--ink))]",
};
const TONE_BAR: Record<Tone, string> = {
  neutral: "bg-line-strong", accent: "bg-accent", success: "bg-success", warn: "bg-warn", danger: "bg-danger",
  verses: "bg-verses", lectures: "bg-lectures", letters: "bg-letters", books: "bg-books", songs: "bg-songs", convo: "bg-convo",
};

/**
 * A figure with its label (R10): the number in ink, the collection shown by `tone` (a bar on the left edge).
 * `size="sm"`: the compact tile for a row of figures INSIDE a card or a list (an inset tile, 24 px figure).
 * `to`: the whole tile is a link.
 */
export function Stat({ label, value, sub, className, icon, tone, size = "md", to }: {
  label: string; value: ReactNode; sub?: ReactNode; className?: string; icon?: ReactNode; tone?: Tone; size?: "md" | "sm"; to?: string;
}) {
  const sm = size === "sm";
  const body = (
    <>
      {tone && <span aria-hidden className={cn("absolute left-0 w-0.5 rounded-full", sm ? "inset-y-2.5" : "inset-y-3", TONE_BAR[tone])} />}
      <div className="flex items-center justify-between gap-2">
        <div className="label">{label}</div>
        {icon && <span aria-hidden className={cn("shrink-0 [&>svg]:size-4", TONE_TEXT[tone ?? "neutral"])}>{icon}</span>}
      </div>
      <div className={cn("font-display font-semibold leading-none tabular-nums tracking-tight text-ink", sm ? "mt-1 text-2xl" : "mt-1.5 text-3xl")}>{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
    </>
  );
  const cls = cn("relative", sm ? "rounded-xl border border-line bg-bg/40 p-3.5" : "card p-4",
    to && "block transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", className);
  return to ? <Link to={to} viewTransition className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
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
      {open && (
        <span role="tooltip" id={id}
          className={cn("pointer-events-none absolute z-[80] w-max max-w-[16rem] rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium leading-snug text-bg shadow-e2 transition-opacity duration-150 starting:opacity-0", TIP_POS[side])}>
          {label}
        </span>
      )}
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
              ? <span aria-hidden className="absolute inset-0 rounded-full bg-accent-soft transition-opacity duration-200 starting:opacity-0" />
              : <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[image:var(--grad-accent)] transition-opacity duration-200 starting:opacity-0" />)}
            <span className="relative inline-flex items-center gap-1.5 [&>svg]:size-4">{t.icon}{t.label}
              {/* the count of the selected tab in ink: the accent on its own tint over --accent-soft is 3.7:1 in light (A9b-11) */}
              {t.count != null && <span className={cn("rounded-full px-1.5 text-[0.6875rem] tabular-nums", on ? "bg-accent/15 text-ink" : "bg-raised text-faint")}>{t.count}</span>}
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
/** A compact single-choice control (radiogroup) with a sliding thumb. The chosen option has the one look of "selected"
 *  among its peers (R7): accent text on --accent-soft, as a .tab. */
export function Segmented<T extends string>({ options, value, onChange, size = "md", className, full, "aria-label": ariaLabel }: {
  options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void; size?: "sm" | "md"; className?: string; full?: boolean; "aria-label": string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} onKeyDown={(e) => rove(e, (el) => onChange(el.dataset.rove as T))}
      className={cn("items-center gap-0.5 rounded-full border border-line bg-raised/70 p-0.5", full ? "flex w-full" : "inline-flex", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" data-rove={o.value} aria-checked={on} title={o.title} tabIndex={on ? 0 : -1} onClick={() => onChange(o.value)}
            className={cn("relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[0.8125rem]", full && "flex-1", on ? "text-accent [&_.text-faint]:text-muted" : "text-muted hover:text-ink")}>
            {on && <span aria-hidden className="absolute inset-0 rounded-full bg-accent-soft transition-opacity duration-200 starting:opacity-0" />}
            <span className="relative inline-flex items-center gap-1.5 [&>svg]:size-3.5">{o.icon}{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A show/hide chip of a legend — "many of many", the second pattern of R7 beside the `.tab` look of one-of-many: a dot
 *  in the series' colour and its name; when hidden, the dot fades and the name is struck through. Several of them sit in
 *  a `role="group"` with a name ("Show lanes"). */
export function LegendToggle({ on, onChange, label, color, count, className }: {
  on: boolean; onChange: (on: boolean) => void; label: ReactNode; color?: string; count?: number; className?: string;
}) {
  return (
    <button type="button" aria-pressed={on} onClick={() => onChange(!on)}
      className={cn("inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors max-sm:min-h-11",
        on ? "border-line bg-surface text-ink hover:border-line-strong" : "border-dashed border-line text-muted line-through decoration-1 hover:text-ink", className)}>
      <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full transition-opacity", !on && "opacity-35")} style={{ background: color ?? "var(--accent)" }} />
      {label}
      {count != null && <span className="tabular-nums text-muted no-underline">{nf(count)}</span>}
    </button>
  );
}

/* ───────────────────────────── Back closes a layer ───────────────────────────── */

/*
 * On a phone or a tablet (below the lg breakpoint, or a touch screen), a layer over the page — the site menu, a sheet, a
 * dialog, the verse panel, the search palette, the time lens, a toolbar menu — has an entry of its own in the browser's
 * history while it is open. The phone's Back (Android's Back, the iOS edge swipe) then closes the layer and the reader
 * stays on the page, at the same place (A13-04). The router never sees a layer's entry: it has the page's address, with
 * the router's own state copied into it, and the step back from it is not passed on to the router.
 *  · Closed by its own button, Escape or a tap outside, the layer takes its entry away again (one step back), so that no
 *    dead step is left behind. This is decided a moment after it closes: if a link was followed from inside the layer,
 *    the new page has taken the entry's place instead (below), and if another layer opened in its place (the palette
 *    opening the time lens), that layer takes the entry over.
 *  · A link followed from inside a layer takes the place of the layer's entry, so that Back from the new page returns to
 *    the page the layer was opened on, not to a copy of it.
 */
const LAYER = "vaniLayer";
type LayerEntry = { token: number; close: () => void; href: string; own: boolean; popped: boolean };
const openLayers: LayerEntry[] = [];
let layerSeq = 0;
/** a layer that has just closed, whose entry is still the current one: taken over by a layer opening at once */
let handover: { token: number; timer: number } | null = null;
/** history.back() calls of ours whose popstate has not arrived; history changes asked for meanwhile wait for it */
let pendingBack = 0;
let waiting: (() => void)[] = [];
let backTimer = 0;
/** the layer whose entry was made in this very moment (until the current effects have run) */
let fresh = 0;
let origPush: History["pushState"] | null = null;
let origReplace: History["replaceState"] | null = null;
const layerOf = (state: unknown): number => {
  const v = state && typeof state === "object" ? (state as Record<string, unknown>)[LAYER] : undefined;
  return typeof v === "number" ? v : 0;
};
const marked = (state: unknown) => !!state && typeof state === "object" && LAYER in state;
const withoutLayer = (state: unknown) => {
  if (!state || typeof state !== "object" || !(LAYER in state)) return state;
  const rest = { ...(state as Record<string, unknown>) }; delete rest[LAYER]; return rest;
};
/** the layer whose entry is replaced by someone else's state no longer has an entry of its own */
const disown = (token: number) => { const l = openLayers.find((x) => x.token === token); if (l) l.own = false; };
const backClosesHere = () => typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 1023.98px), (pointer: coarse)").matches;

function flushWaiting() {
  window.clearTimeout(backTimer);
  pendingBack = 0;
  const run = waiting; waiting = [];
  for (const f of run) f();
}
function goBack() {
  pendingBack++;
  window.clearTimeout(backTimer);
  backTimer = window.setTimeout(flushWaiting, 1500);    // a popstate that never comes must not hold the router's changes back
  history.back();
}
function hookHistory() {
  if (origPush) return;
  const push = (origPush = history.pushState.bind(history));
  const replace = (origReplace = history.replaceState.bind(history));
  history.pushState = function pushState(state: unknown, unused: string, url?: string | URL | null) {
    if (pendingBack > 0) { waiting.push(() => history.pushState(state, unused, url)); return; }
    const t = layerOf(history.state);
    if (t && url != null) { disown(t); replace(state, unused, url); return; }      // a link followed from inside a layer
    // a second hook marking the same layer as it opens (the site menu has its own, shell/history.ts): the layer has its
    // entry already, and a second one would be a dead step behind it
    if (t && t === fresh && url == null && marked(state)) return;
    push(state, unused, url);
  };
  history.replaceState = function replaceState(state: unknown, unused: string, url?: string | URL | null) {
    if (pendingBack > 0) { waiting.push(() => history.replaceState(withoutLayer(state), unused, url)); return; }
    const t = layerOf(history.state);
    replace(state, unused, url);
    if (t && !layerOf(state)) disown(t);
  };
  window.addEventListener("popstate", (e) => {
    if (pendingBack > 0) {                       // our own step back, after a layer was closed by its own button
      e.stopImmediatePropagation();
      if (--pendingBack === 0) flushWaiting();
      return;
    }
    const at = layerOf(e.state);
    const closing = openLayers.filter((l) => l.token > at);
    if (!closing.length) return;
    // Back from a layer's own entry: the page under it has the same address and the router has nothing to do
    if (closing.every((l) => l.own) && window.location.href === closing[0].href) e.stopImmediatePropagation();
    for (const l of closing.reverse()) { l.popped = true; l.close(); }
  }, true);
}

/** While `open`, Back closes the layer instead of leaving the page (phones and tablets only). Dialog and Sheet do it
 *  through useModal; a hand-made layer calls it with its own open state and close function. */
export function useBackCloses(open: boolean, onClose: () => void) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!open || !backClosesHere()) return;
    hookHistory();
    const layer: LayerEntry = { token: ++layerSeq, close: () => close.current(), href: window.location.href, own: true, popped: false };
    openLayers.push(layer);
    const enter = () => {
      layer.href = window.location.href;
      const state = { ...((history.state as object | null) ?? {}), [LAYER]: layer.token };
      if (handover && layerOf(history.state) === handover.token) {      // the entry of a layer closed a moment ago
        window.clearTimeout(handover.timer); handover = null;
        origReplace!(state, "");
      } else origPush!(state, "");
      fresh = layer.token;
      queueMicrotask(() => { if (fresh === layer.token) fresh = 0; });
    };
    if (pendingBack > 0) waiting.push(enter); else enter();
    return () => {
      const i = openLayers.indexOf(layer); if (i >= 0) openLayers.splice(i, 1);
      waiting = waiting.filter((f) => f !== enter);
      if (layer.popped || !layer.own || layerOf(history.state) !== layer.token) return;
      const timer = window.setTimeout(() => {
        if (handover?.token === layer.token) handover = null;
        if (layerOf(history.state) === layer.token) goBack();
      }, 0);
      handover = { token: layer.token, timer };
    };
  }, [open]);
}

/* ───────────────────────────── dialog & sheet ───────────────────────────── */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let locks = 0;
/**
 * Modal behaviour for an open overlay — the one primitive every overlay shares (A9b-31): focus moves in and is trapped,
 * Escape closes, the page behind does not scroll and is inert (not focusable, not read by a screen reader), Back closes
 * on a phone (useBackCloses), and focus returns to where it was on close. `panel` is the overlay's element (role="dialog",
 * aria-modal="true", tabIndex={-1}); mark what should take focus first with `data-autofocus`.
 * `{ back: false }`: the layer keeps its own step in the history (an address such as `?sing=1`, so Back closes it on
 * every device); the hook then adds no entry of its own and leaves Back to the caller.
 */
export function useModal(open: boolean, onClose: () => void, panel: RefObject<HTMLElement | null>, { back = true }: { back?: boolean } = {}) {
  const close = useRef(onClose); close.current = onClose;
  useBackCloses(open && back, onClose);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const gutter = window.innerWidth - root.clientWidth;
    if (locks++ === 0) { root.style.overflow = "hidden"; if (gutter > 0) root.style.paddingRight = `${gutter}px`; }
    // everything beside the overlay's own branch of <body> is inert while it is open (live regions keep speaking)
    const inert: HTMLElement[] = [];
    const shut = () => {
      let top: HTMLElement | null = panel.current;
      while (top && top.parentElement !== document.body) top = top.parentElement;
      if (!top || inert.length) return;
      for (const n of Array.from(document.body.children) as HTMLElement[]) {
        if (n === top || n.inert || n.matches("script, style, link, [aria-live], [role='status'], [role='alert']")) continue;
        n.inert = true; inert.push(n);
      }
    };
    shut();
    const raf = requestAnimationFrame(() => {
      shut();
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
      for (const n of inert) n.inert = false;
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
        {title && <h2 id={ids.t} className="h-card">{title}</h2>}
        {description && <p id={ids.d} className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {!hideClose && <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon btn-sm -mr-1.5"><X aria-hidden className="size-4" /></button>}
    </div>
  );
}

/** An overlay stays on screen for `ms` after it closes, so that its way out (CSS, `data-state="closed"`) can be seen;
 *  its way in is CSS too (`starting:`, i.e. @starting-style). No animation library in the frame (A9c-09); the site-wide
 *  reduced-motion rule (index.css) makes both instant. */
function usePresence(open: boolean, ms: number) {
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) { setShown(true); return; }
    const timer = window.setTimeout(() => setShown(false), ms);
    return () => window.clearTimeout(timer);
  }, [open, ms]);
  return open || shown;
}

const DIALOG_SIZE = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" } as const;
/** Centred modal dialog (portal, scrim, focus trap, Escape, scroll lock). Mark the element to focus first with `data-autofocus`. */
export function Dialog({ open, onClose, title, description, children, footer, size = "md", className, bodyClassName, hideClose, ...aria }: OverlayProps & { size?: keyof typeof DIALOG_SIZE }) {
  const panel = useRef<HTMLDivElement>(null);
  const t = useId(), d = useId();
  useModal(open, onClose, panel);
  const present = usePresence(open, 240);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      {present && (
        <div data-state={open ? "open" : "closed"} className="group/ov fixed inset-0 z-[60] grid place-items-center p-4 data-[state=closed]:pointer-events-none sm:p-6">
          <div aria-hidden onClick={onClose}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px] transition-opacity duration-200 starting:opacity-0 group-data-[state=closed]/ov:opacity-0" />
          <div ref={panel} role="dialog" aria-modal="true" aria-label={aria["aria-label"]} aria-labelledby={title ? t : undefined} aria-describedby={description ? d : undefined} tabIndex={-1}
            className={cn("relative flex max-h-[min(86dvh,48rem)] w-full flex-col overflow-hidden rounded-3xl border border-line bg-surface text-ink shadow-e3 outline-none",
              "transition-[opacity,translate,scale] duration-[240ms] ease-[cubic-bezier(0.16,1,0.3,1)] starting:translate-y-3.5 starting:scale-[0.97] starting:opacity-0",
              "group-data-[state=closed]/ov:translate-y-2 group-data-[state=closed]/ov:scale-[0.98] group-data-[state=closed]/ov:opacity-0", DIALOG_SIZE[size], className)}>
            <OverlayHeader title={title} description={description} onClose={onClose} hideClose={hideClose} ids={{ t, d }} />
            <div className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto px-5 py-4", bodyClassName)}>{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/40 px-5 py-3">{footer}</div>}
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}

const SHEET_SIDE = {
  right: { box: "inset-y-0 right-0 h-full w-[min(92vw,26rem)] border-l sm:rounded-l-3xl", from: "starting:translate-x-full group-data-[state=closed]/ov:translate-x-full" },
  left: { box: "inset-y-0 left-0 h-full w-[min(92vw,26rem)] border-r sm:rounded-r-3xl", from: "starting:-translate-x-full group-data-[state=closed]/ov:-translate-x-full" },
  bottom: { box: "inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-3xl border-t", from: "starting:translate-y-full group-data-[state=closed]/ov:translate-y-full" },
  full: { box: "inset-0 h-dvh w-full", from: "starting:translate-y-[4%] starting:opacity-0 group-data-[state=closed]/ov:translate-y-[4%] group-data-[state=closed]/ov:opacity-0" },
} as const;
/** Edge-anchored modal panel: side drawer, bottom sheet, or full-screen sheet. Same behaviour as Dialog. */
export function Sheet({ open, onClose, title, description, children, footer, side = "right", className, bodyClassName, hideClose, ...aria }: OverlayProps & { side?: keyof typeof SHEET_SIDE }) {
  const panel = useRef<HTMLDivElement>(null);
  const t = useId(), d = useId();
  useModal(open, onClose, panel);
  const present = usePresence(open, 320);
  if (typeof document === "undefined") return null;
  const s = SHEET_SIDE[side];
  return createPortal(
    <>
      {present && (
        <div data-state={open ? "open" : "closed"} className="group/ov fixed inset-0 z-[60] data-[state=closed]:pointer-events-none">
          <div aria-hidden onClick={onClose}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[3px] transition-opacity duration-200 starting:opacity-0 group-data-[state=closed]/ov:opacity-0" />
          <div ref={panel} role="dialog" aria-modal="true" aria-label={aria["aria-label"]} aria-labelledby={title ? t : undefined} aria-describedby={description ? d : undefined} tabIndex={-1}
            className={cn("absolute flex flex-col overflow-hidden border-line bg-surface text-ink shadow-e3 outline-none",
              "transition-[opacity,translate] duration-[320ms] ease-[cubic-bezier(0.16,1,0.3,1)]", s.from, s.box, className)}>
            <OverlayHeader title={title} description={description} onClose={onClose} hideClose={hideClose} ids={{ t, d }} />
            <div className={cn("scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4", bodyClassName)}>{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-raised/40 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}

/** Small helper for controlled overlays: `const d = useDisclosure(); <Button onClick={d.open}/> <Dialog open={d.isOpen} onClose={d.close}/>` */
export function useDisclosure(initial = false) {
  const [isOpen, set] = useState(initial);
  return { isOpen, open: useCallback(() => set(true), []), close: useCallback(() => set(false), []), toggle: useCallback(() => set((v) => !v), []) };
}

/* ───────────────────────────── page code fetched ahead ───────────────────────────── */

const LAZY = Symbol.for("react.lazy");
type LazyType = { $$typeof?: symbol; _init?: (payload: unknown) => unknown; _payload?: unknown; preload?: () => unknown };
/** Starts the download of every lazily loaded component in a route's element (React.lazy keeps the promise: the page then
 *  renders at once when it is opened). A failure is left for the page to show when it is opened. */
function warm(node: unknown, depth = 0): void {
  if (depth > 8 || node == null || typeof node !== "object") return;
  if (Array.isArray(node)) { for (const n of node) warm(n, depth + 1); return; }
  if (!isValidElement(node)) return;
  const type = node.type as LazyType;
  if (type && typeof type === "object" && type.$$typeof === LAZY) {
    try { if (typeof type.preload === "function") type.preload(); else type._init?.(type._payload); } catch { /* pending or failed */ }
  }
  warm((node.props as { children?: unknown } | null)?.children, depth + 1);
}
const warmed = new Set<string>();
/** Fetch the code of the page at `pathname` ahead of time (route tree as given to useRoutes / createBrowserRouter). */
export function prefetchRoute(routes: RouteObject[], pathname: string) {
  if (warmed.has(pathname)) return;
  warmed.add(pathname);
  const conn = (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection : undefined);
  if (conn?.saveData || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  for (const m of matchRoutes(routes, pathname) ?? []) warm(m.route.element);
}
/** Link intent fetches the page's code (A9c-22): a mouse resting on a link for 60 ms, a finger touching it, keyboard focus
 *  on it. Mount once, with the routes of the site. */
export function usePrefetchOnIntent(routes: RouteObject[]) {
  useEffect(() => {
    let timer = 0;
    const linkOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLAnchorElement>("a[href]") : null);
    const go = (a: HTMLAnchorElement | null) => {
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const u = new URL(a.href, window.location.href);
      if (u.origin !== window.location.origin || u.pathname === window.location.pathname) return;
      prefetchRoute(routes, u.pathname);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      window.clearTimeout(timer);
      const a = linkOf(e.target);
      if (a) timer = window.setTimeout(() => go(a), 60);
    };
    const now = (e: Event) => go(linkOf(e.target));
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("touchstart", now, { passive: true });
    document.addEventListener("focusin", now);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("touchstart", now);
      document.removeEventListener("focusin", now);
    };
  }, [routes]);
}
