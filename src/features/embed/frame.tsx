/** The chrome-less shell every embed renders in: sets the theme on <html> (inside the iframe only), keeps the page
 *  background transparent so the rounded card sits on any host page, and reports its height to the host. */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { cn } from "@/lib/cn";
import { usePrefs } from "@/lib/store";
import { setPageTitle } from "@/features/shell/title";
import { HEIGHT_MSG, OPTS_MSG, SITE, parseOpts, type EmbedOpts } from "./lib";

export interface FrameOpts extends EmbedOpts {
  /** the host resizes the frame to the reported height, so never show scrollbars */
  fit: boolean;
  /** optional ?id= echoed in the height message (lets a host page find the right iframe) */
  frameId: string | null;
}

/** Runs as soon as this feature's code is evaluated, before React renders: the site paints a dark page by default, so an
 *  embed frame must turn transparent (and take its own theme) as early as possible to avoid flashing on the host page. */
export function primeEmbedDocument() {
  if (typeof document === "undefined" || !/^\/embed\/./.test(window.location.pathname)) return;
  const html = document.documentElement;
  const o = parseOpts(new URLSearchParams(window.location.search));
  html.classList.remove("light", "sepia", "dark");
  html.classList.add(o.theme);
  html.style.background = "transparent";
  html.style.colorScheme = "light";
  html.style.filter = "none";
  if (document.body) document.body.style.background = "transparent";
  // A frame is a thin copy of a page that already exists on the site: keep it out of search indexes.
  let robots = document.querySelector('meta[name="robots"]');
  if (!robots) { robots = document.createElement("meta"); robots.setAttribute("name", "robots"); document.head.appendChild(robots); }
  robots.setAttribute("content", "noindex, follow");
}

export function useEmbedOpts(): FrameOpts {
  const [sp] = useSearchParams();
  // A same-origin parent (the in-site live preview) may push new options without reloading the frame.
  const [live, setLive] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || window.parent === window) return;
      const d = e.data as { type?: string; query?: unknown } | null;
      if (d && d.type === OPTS_MSG && typeof d.query === "string") setLive(d.query);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  return useMemo(() => {
    const o = parseOpts(live != null ? new URLSearchParams(live) : sp);
    const fit = sp.get("fit");
    return { ...o, fit: fit === "1" || fit === "true", frameId: sp.get("id") };
  }, [sp, live]);
}

function inkFor(hex: string): string {
  const x = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const n = parseInt(x, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1a1408" : "#fffaf0";
}

export function EmbedShell({ id, opts, tone, label, children }: { id: string; opts: FrameOpts; tone: string; label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const post = useRef<() => void>(() => {});

  // Theme, accent and transparency live on <html>/<body> of this document, i.e. inside the iframe only.
  useLayoutEffect(() => {
    const html = document.documentElement, body = document.body;
    html.classList.remove("light", "sepia", "dark");
    html.classList.add(opts.theme);
    html.style.background = "transparent";
    body.style.background = "transparent";
    html.style.colorScheme = "light"; // a canvas that matches the <iframe> element stays transparent on dark host pages
    html.style.filter = "none"; // the theme class "sepia" is also Tailwind's sepia() filter utility: keep the card's true colours
    html.style.overflow = opts.fit ? "hidden" : "";
    if (opts.accent) {
      const hex = `#${opts.accent}`;
      html.style.setProperty("--accent", hex);
      html.style.setProperty("--accent-soft", `color-mix(in srgb, ${hex} 18%, var(--surface))`);
      html.style.setProperty("--accent-ink", inkFor(opts.accent));
      html.style.setProperty("--ring", hex);
    }
    return () => {
      // Hand the document back the way the site expects it (its own saved theme, opaque page background).
      html.classList.remove("light", "sepia", "dark");
      html.classList.add(usePrefs.getState().theme);
      html.style.background = ""; body.style.background = ""; html.style.colorScheme = ""; html.style.filter = ""; html.style.overflow = "";
      ["--accent", "--accent-soft", "--accent-ink", "--ring"].forEach((v) => html.style.removeProperty(v));
    };
  }, [opts.theme, opts.accent, opts.fit]);

  // A frame opened on its own (a new tab, a screen reader's frame list) says what it shows.
  useEffect(() => setPageTitle(label.replace(" — ", " · ")), [label]);

  // Height → host page. ResizeObserver covers reflow; the explicit calls cover frames whose rendering is throttled.
  const msgId = opts.frameId ?? id;
  useEffect(() => {
    const el = root.current;
    if (!el || window.parent === window) return;
    let last = -1;
    post.current = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0 && h !== last) { last = h; window.parent.postMessage({ type: HEIGHT_MSG, id: msgId, height: h }, "*"); }
    };
    post.current();
    const ro = new ResizeObserver(() => post.current());
    ro.observe(el);
    const again = () => post.current();
    document.fonts?.ready.then(again).catch(() => {});
    window.addEventListener("load", again);
    return () => { ro.disconnect(); window.removeEventListener("load", again); post.current = () => {}; };
  }, [msgId]);
  useEffect(() => { post.current(); });

  return (
    <div ref={root} className={cn("font-sans text-ink antialiased", opts.compact ? "px-1 pb-2 pt-1" : "px-1.5 pb-3 pt-1.5")} style={{ "--tone": tone } as CSSProperties}>
      <article aria-label={label} className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.05),0_4px_10px_-4px_rgb(0_0_0/0.14)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: "linear-gradient(90deg, var(--tone), color-mix(in srgb, var(--tone) 28%, transparent))" }} />
        {children}
      </article>
    </div>
  );
}

/* ---------- card parts ---------- */
export const TONE = "text-[color:var(--tone)]";

export function CardHead({ eyebrow, title, meta, aside, compact }: { eyebrow: ReactNode; title?: ReactNode; meta?: ReactNode; aside?: ReactNode; compact?: boolean }) {
  return (
    <header className={cn("flex items-start justify-between gap-4", compact ? "px-4 pt-4" : "px-5 pt-6 sm:px-7")}>
      <div className="min-w-0">
        <div className={cn("text-[11px] font-semibold uppercase tracking-[0.18em]", TONE)}>{eyebrow}</div>
        {title && <h1 className={cn("mt-1 font-display font-semibold tracking-tight text-ink [text-wrap:balance]", compact ? "text-lg leading-snug" : "text-[1.45rem] leading-tight")}>{title}</h1>}
        {meta && <div className={cn("text-muted", compact ? "mt-0.5 text-xs" : "mt-1 text-sm")}>{meta}</div>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}

const CREDIT = "Texts © The Bhaktivedanta Book Trust International, Inc.";
/** Brand and credit on the left, the way to the full item on the right. Links open in a new tab. */
export function CardFoot({ href, cta, brandSuffix, compact }: { href: string; cta?: string; brandSuffix?: string; compact?: boolean }) {
  const arrow = "size-3.5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5";
  return (
    <footer className={cn("flex items-center justify-between gap-3 border-t border-line bg-raised/40", compact ? "px-4 py-2" : "px-5 py-3 sm:px-7")}>
      <div className="flex min-w-0 items-center gap-2.5">
        <a href={cta ? "/" : href} target="_blank" rel="noopener" className="group flex min-w-0 items-center gap-2 rounded-sm text-[13px] text-muted hover:text-ink">
          <span className="grid size-5 shrink-0 place-items-center rounded-md bg-accent text-accent-ink"><BookOpen className="size-3" aria-hidden /></span>
          <span className="truncate"><span className="font-display font-semibold text-ink">{SITE}</span>{brandSuffix && <> <span className="text-faint">·</span> {brandSuffix}</>}</span>
          {!cta && <ArrowUpRight className={cn(arrow, TONE)} aria-hidden />}
        </a>
        {cta && <span className="shrink-0 text-[10px] text-faint max-[400px]:hidden" title={CREDIT}>© BBT</span>}
      </div>
      {cta
        ? <a href={href} target="_blank" rel="noopener" className={cn("group flex shrink-0 items-center gap-1 rounded-sm text-[13px] font-medium hover:underline", TONE)}>{cta}<ArrowUpRight className={arrow} aria-hidden /></a>
        : <span className="shrink-0 text-[10px] text-faint" title={CREDIT}>© BBT</span>}
    </footer>
  );
}

/** Hairline · lotus · hairline (the site's ornament, tinted with the card's tone): separates Sanskrit from translation. */
const LOTUS = "var(--ornament, radial-gradient(circle, #000 34%, transparent 36%)) center / contain no-repeat";
export const Ornament = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn("flex items-center justify-center gap-3", className)}>
    <span className="h-px w-14 bg-gradient-to-r from-transparent to-line" />
    <span className="size-[18px] bg-[color:var(--tone)]" style={{ mask: LOTUS, WebkitMask: LOTUS }} />
    <span className="h-px w-14 bg-gradient-to-l from-transparent to-line" />
  </div>
);

export function CardSkeleton({ compact, lines = 4 }: { compact?: boolean; lines?: number }) {
  const bar = "skeleton rounded-full bg-raised";
  return (
    <div role="status" aria-label="Loading" className={cn(compact ? "px-4 py-4" : "px-5 py-6 sm:px-7")}>
      <div className={cn(bar, "h-2.5 w-28")} />
      <div className={cn(bar, "mt-3 h-5 w-2/5")} />
      <div className="mt-6 space-y-2.5">{Array.from({ length: lines }, (_, i) => <div key={i} className={cn(bar, "h-3")} style={{ width: `${[96, 88, 93, 64, 90, 72][i % 6]}%` }} />)}</div>
    </div>
  );
}

export function CardMessage({ title, children, compact }: { title: string; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn(compact ? "px-4 py-5" : "px-5 py-7 sm:px-7")}>
      <div className="font-display text-lg font-semibold text-ink">{title}</div>
      {children && <p className="mt-1 text-sm text-muted">{children}</p>}
    </div>
  );
}

/** Inline corpus markdown (**bold**, *italic*) without the in-site verse drawer links, which have no drawer here. */
export function Md({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return <>{parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}>{p.slice(1, -1)}</em>;
    return <Fragment key={i}>{p}</Fragment>;
  })}</>;
}
