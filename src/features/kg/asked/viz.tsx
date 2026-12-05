/* Chart pieces shared by the Question atlas and Themes over time: the chart card, the tooltip (pointer and keyboard
   focus), legend marks and number formats. Colours are CSS variables only, so dark, light and sepia all work. */
import { useCallback, useEffect, useId, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ numbers */
/** A share (0…1) as a percentage: "18.7%", "6.5%", "0.35%", "0%". Small shares keep two decimals so they never read as zero. */
export function pct(v: number): string {
  const p = v * 100;
  if (p === 0) return "0%";
  if (p < 0.005) return "<0.01%";
  return `${p >= 1 ? p.toFixed(1) : p.toFixed(2)}%`;
}
/** A change between two shares, in percentage points: "+3.1", "−15.4". */
export function points(v: number): string {
  const p = v * 100;
  const s = Math.abs(p) >= 1 ? Math.abs(p).toFixed(1) : Math.abs(p).toFixed(2);
  return `${p > 0 ? "+" : p < 0 ? "−" : ""}${s}`;
}

/* ------------------------------------------------------------------ card */
/** One chart: a title, the unit in plain words under it, optional controls, the plot, an optional note. */
export function ChartCard({ title, unit, actions, children, note, className, as: Tag = "h3" }: {
  title: ReactNode; unit?: ReactNode; actions?: ReactNode; children: ReactNode; note?: ReactNode; className?: string; as?: "h2" | "h3";
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("card flex min-w-0 flex-col p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <Tag id={id} className="h-card">{title}</Tag>
          {unit && <p className="mt-0.5 text-xs text-muted">{unit}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
      {note && <div className="mt-3 text-xs leading-relaxed text-faint">{note}</div>}
    </section>
  );
}

/* ------------------------------------------------------------------ tooltip */
export interface TipState { x: number; y: number; content: ReactNode; /** anchored above a focused mark instead of following the pointer */ pin?: boolean }
const TIP = "pointer-events-none fixed z-[80] w-max max-w-[270px] rounded-xl border border-line bg-raised px-3 py-2 font-sans text-xs leading-snug text-ink shadow-e2";

/** Tooltip state with ready-made handlers for a mark: it follows the mouse, and sits above the mark on keyboard focus. */
export function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const at = useCallback((x: number, y: number, content: ReactNode, pin = false) => setTip({ x, y, content, pin }), []);
  const hide = useCallback(() => setTip(null), []);
  const bind = useCallback((content: () => ReactNode) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType !== "touch") setTip({ x: e.clientX, y: e.clientY, content: content() }); },
    onPointerMove: (e: PointerEvent) => { if (e.pointerType !== "touch") setTip({ x: e.clientX, y: e.clientY, content: content() }); },
    onPointerLeave: () => setTip(null),
    onFocus: (e: FocusEvent<Element>) => {
      if (!e.currentTarget.matches(":focus-visible")) return; // a tap or click focuses too; only the keyboard gets the anchored tip
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, content: content(), pin: true });
    },
    onBlur: () => setTip(null),
  }), []);
  // a tooltip must not outlive a scroll that moves its mark away
  useEffect(() => {
    if (!tip) return;
    const off = () => setTip(null);
    window.addEventListener("scroll", off, { passive: true, once: true });
    return () => window.removeEventListener("scroll", off);
  }, [tip]);
  return { tip, at, hide, bind };
}
/** The tooltip itself, portalled to <body> so no ancestor can clip or offset it. */
export function Tip({ tip }: { tip: TipState | null }) {
  if (!tip || typeof document === "undefined") return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  if (tip.pin) {
    const above = tip.y > 130;
    const x = Math.min(vw - 145, Math.max(145, tip.x));
    return createPortal(<div role="tooltip" className={TIP} style={{ left: x, top: above ? tip.y - 8 : tip.y + 30, transform: `translate(-50%, ${above ? "-100%" : "0"})` }}>{tip.content}</div>, document.body);
  }
  const flipX = tip.x > vw - 300, flipY = tip.y > vh - 200;
  return createPortal(
    <div role="tooltip" className={TIP} style={{ left: flipX ? undefined : tip.x + 14, right: flipX ? vw - tip.x + 14 : undefined, top: flipY ? undefined : tip.y + 16, bottom: flipY ? vh - tip.y + 12 : undefined }}>
      {tip.content}
    </div>, document.body);
}
export const TipTitle = ({ children }: { children: ReactNode }) => <div className="mb-1 font-semibold text-ink">{children}</div>;
/** One line of a tooltip: the mark, what it is, and the value (the value leads the eye: it is set in ink and bold). */
export const TipRow = ({ mark, label, value, sub }: { mark?: ReactNode; label: ReactNode; value: ReactNode; sub?: ReactNode }) => (
  <div className="flex items-baseline gap-2 tabular-nums">
    {mark !== undefined && <span className="inline-flex w-3.5 shrink-0 translate-y-[1px] justify-center">{mark}</span>}
    <span className="min-w-0 text-muted">{label}</span>
    <span className="ml-auto whitespace-nowrap pl-3 text-right font-semibold text-ink">{value}{sub && <span className="font-normal text-faint"> {sub}</span>}</span>
  </div>
);
export const TipHint = ({ children }: { children: ReactNode }) => <div className="mt-1.5 text-[11px] text-faint">{children}</div>;

/* ------------------------------------------------------------------ marks */
/** A square swatch for bars; `hollow` draws the outlined variant (same hue, nothing inside). */
export const Swatch = ({ color, hollow, className }: { color: string; hollow?: boolean; className?: string }) => (
  <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)}
    style={hollow ? { boxShadow: `inset 0 0 0 1.5px ${color}`, background: `color-mix(in oklab, ${color} 16%, transparent)` } : { background: color }} />
);
/** A short stroke for line series; `dash` draws the dashed variant. */
export const LineSwatch = ({ color, dash }: { color: string; dash?: boolean }) => (
  <svg aria-hidden width="18" height="8" className="shrink-0"><line x1="1" x2="17" y1="4" y2="4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray={dash ? "4 3.5" : undefined} /></svg>
);

/** Five marker shapes, one per line of a comparison, so that a line is never told apart by its colour alone. */
export const SHAPES = ["circle", "square", "diamond", "up", "down"] as const;
export type Shape = (typeof SHAPES)[number];
export function shapePath(shape: Shape, r: number): string {
  switch (shape) {
    case "square": { const s = r * 0.9; return `M${-s},${-s}H${s}V${s}H${-s}Z`; }
    case "diamond": { const s = r * 1.25; return `M0,${-s}L${s},0L0,${s}L${-s},0Z`; }
    case "up": { const s = r * 1.2; return `M0,${-s}L${s * 1.05},${s * 0.8}L${-s * 1.05},${s * 0.8}Z`; }
    case "down": { const s = r * 1.2; return `M0,${s}L${s * 1.05},${-s * 0.8}L${-s * 1.05},${-s * 0.8}Z`; }
    default: return `M${r},0A${r},${r} 0 1 1 ${-r},0A${r},${r} 0 1 1 ${r},0Z`;
  }
}
/** A marker inside an SVG, with a ring in the surface colour so that it stays legible where lines cross. */
export const Marker = ({ shape, color, r = 4, x = 0, y = 0, ring = true }: { shape: Shape; color: string; r?: number; x?: number; y?: number; ring?: boolean }) => (
  <path d={shapePath(shape, r)} transform={`translate(${x},${y})`} fill={color} stroke={ring ? "var(--surface)" : "none"} strokeWidth={ring ? 2 : 0} paintOrder="stroke" />
);
/** The same marker as a tiny inline picture, for legends and tooltips. */
export const ShapeMark = ({ shape, color, size = 12 }: { shape: Shape; color: string; size?: number }) => (
  <svg aria-hidden width={size} height={size} viewBox="-7 -7 14 14" className="shrink-0"><path d={shapePath(shape, 4.4)} fill={color} /></svg>
);

/* ------------------------------------------------------------------ small hooks */
/** True once the element has come near the viewport (and stays true). `const [ref, seen] = useSeen()` then `<div ref={ref}>`;
    the element may mount later (a tab that is opened), the observer follows it. */
export function useSeen<T extends Element>(margin = "200px") {
  const [el, setEl] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [el, seen, margin]);
  return [setEl, seen] as const;
}
