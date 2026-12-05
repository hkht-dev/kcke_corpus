/* Share card: a verse rendered as a folio and exported as PNG with html-to-image. */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Check, Copy, Download, Loader2, X } from "lucide-react";
import { toBlob } from "html-to-image";
import type { RawVerse } from "@/lib/types";
import { cn } from "@/lib/cn";
import { btn, iconBtn, Segmented } from "./bits";
import { isBengali, longLabel } from "./lib";

/* Export palettes — the three site themes, pinned so a card looks the same whatever theme the reader is using. */
const PALETTES = {
  dawn: { label: "Dawn", vars: { "--bg": "#faf6ee", "--surface": "#fffdf8", "--raised": "#f3ecdd", "--ink": "#1f1b16", "--muted": "#5f574b", "--faint": "#9a9080", "--line": "#e4dac6", "--accent": "#b9650a", "--accent-soft": "#f6e3c2" } },
  folio: { label: "Folio", vars: { "--bg": "#f1e7d0", "--surface": "#f6eddb", "--raised": "#e8dcc0", "--ink": "#3a2e1e", "--muted": "#6b5a43", "--faint": "#9c8a6e", "--line": "#d9c9a6", "--accent": "#a4560a", "--accent-soft": "#ecd6ad" } },
  night: { label: "Night", vars: { "--bg": "#100e19", "--surface": "#181527", "--raised": "#221e36", "--ink": "#efe9dc", "--muted": "#b1a996", "--faint": "#7a7388", "--line": "#2e2947", "--accent": "#f0ab45", "--accent-soft": "#3a2c14" } },
} as const;
type Palette = keyof typeof PALETTES;
/** The raw tokens plus their Tailwind aliases (--color-*), which are otherwise resolved once on :root and inherited. */
const paletteVars = (p: Palette): CSSProperties => Object.fromEntries(Object.entries(PALETTES[p].vars).flatMap(([k, v]) => [[k, v], [`--color-${k.slice(2)}`, v]])) as CSSProperties;
const SHAPES = { portrait: { label: "4:5", w: 540, h: 675 }, square: { label: "1:1", w: 540, h: 540 }, story: { label: "9:16", w: 450, h: 800 } } as const;
type Shape = keyof typeof SHAPES;

export function ShareCard({ verse, id, onClose }: { verse: RawVerse; id: string; onClose: () => void }) {
  const [palette, setPalette] = useState<Palette>("night");
  const [shape, setShape] = useState<Shape>("portrait");
  const [script, setScript] = useState(true);
  const [busy, setBusy] = useState<null | "png" | "copy">(null);
  const [done, setDone] = useState<null | "png" | "copy">(null);
  const [err, setErr] = useState<string | null>(null);
  const [fit, setFit] = useState(1);
  const card = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const { w, h } = SHAPES[shape];

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", key, true);
    const o = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key, true); document.documentElement.style.overflow = o; prev?.focus?.(); };
  }, [onClose]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.min(1, (el.clientWidth - 8) / w, (el.clientHeight - 8) / h)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  const dev = (verse.verse_text_devanagari ?? "").trim();
  const iast = (verse.verse_text_iast || verse.verse_text || "").trim();
  const tr = (verse.translation ?? "").replace(/\*+/g, "").trim();
  const long = iast.split("\n").filter(Boolean).length > 6;
  const showScript = script && !!dev && !long;
  // type scale by how much text has to fit on the folio
  const load = tr.length + (long ? 0 : iast.length * 0.9) + (showScript ? dev.length * 1.2 : 0);
  const area = (w * h) / (540 * 675);
  const k = Math.max(0.5, Math.min(1.25, Math.sqrt((620 * area) / Math.max(load, 180))));
  const reference = longLabel(id, verse);

  async function render(kind: "png" | "copy") {
    if (!card.current) return;
    setBusy(kind); setErr(null);
    try {
      await document.fonts?.ready;
      const opts = { pixelRatio: 2, cacheBust: true, width: w, height: h, style: { transform: "none" } };
      let blob = await toBlob(card.current, opts).catch(() => null);
      if (!blob) blob = await toBlob(card.current, { ...opts, skipFonts: true });
      if (!blob) throw new Error("empty image");
      if (kind === "copy") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = `${id}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      setDone(kind); setTimeout(() => setDone(null), 1800);
    } catch (e) {
      setErr(kind === "copy" ? "Copying images is not supported in this browser — download the PNG instead." : `Could not render the image (${(e as Error).message}).`);
    } finally { setBusy(null); }
  }

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Share this verse as an image">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
        className="relative flex max-h-dvh w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:max-h-[92dvh] sm:rounded-3xl md:flex-row">
        <div ref={stage} className="grid min-h-0 flex-1 place-items-center overflow-hidden bg-raised/60 p-1" style={{ height: "min(62dvh, 720px)" }}>
          <div style={{ width: w * fit, height: h * fit }}>
            <div style={{ width: w, height: h, transform: `scale(${fit})`, transformOrigin: "top left" }}>
              <div ref={card} style={{ ...paletteVars(palette), width: w, height: h, background: "radial-gradient(120% 80% at 50% -10%, color-mix(in oklab, var(--accent) 22%, var(--bg)) 0%, var(--bg) 55%), var(--bg)" }}
                className="relative flex flex-col overflow-hidden text-ink">
                <div className="pointer-events-none absolute inset-[14px] rounded-[10px] border border-accent/45" />
                <div className="pointer-events-none absolute inset-[19px] rounded-[7px] border border-accent/20" />
                <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-16 left-1/2 size-[340px] -translate-x-1/2 text-accent opacity-[0.07]" fill="none" stroke="currentColor" strokeWidth="0.6">
                  {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="100" cy="100" rx="28" ry="92" transform={`rotate(${i * 15} 100 100)`} />)}
                </svg>
                <div className="relative flex flex-1 flex-col items-center justify-center px-12 pb-5 pt-12 text-center">
                  <div className="font-sans text-[10px] font-semibold uppercase tracking-[0.34em] text-accent">{reference}</div>
                  <svg aria-hidden viewBox="0 0 24 12" className="mt-3 h-2.5 w-5 text-accent/80" fill="currentColor"><path d="M12 0l4 6-4 6-4-6z" /><circle cx="2.5" cy="6" r="1.3" /><circle cx="21.5" cy="6" r="1.3" /></svg>
                  {showScript && (
                    <div className="deva mt-5 text-ink" style={{ fontSize: 17 * k, lineHeight: 1.75, ...(isBengali(dev) ? { fontFamily: '"Noto Serif Bengali", "Noto Sans Bengali", var(--font-deva)' } : null) }}>
                      {dev.split("\n").map((l, i) => <div key={i}>{l}</div>)}
                    </div>
                  )}
                  {!long && (
                    <div className="mt-4 whitespace-pre-line font-serif italic text-muted" style={{ fontSize: 14.5 * k, lineHeight: 1.6 }}>{iast.replace(/\n{2,}/g, "\n")}</div>
                  )}
                  <div className="mx-auto my-5 h-px w-16 bg-accent/50" />
                  <div className="text-balance font-display text-ink" style={{ fontSize: 21 * k, lineHeight: 1.42, fontWeight: 500 }}>{tr}</div>
                </div>
                <div className="relative flex items-end justify-between gap-4 px-10 pb-9">
                  <div className="text-left">
                    <div className="font-sans text-[8.5px] uppercase tracking-[0.22em] text-faint">Translation</div>
                    <div className="mt-0.5 font-serif text-[11px] text-muted">His Divine Grace A.C. Bhaktivedanta Swami Prabhupāda</div>
                  </div>
                  <div className="shrink-0 font-display text-[13px] font-semibold tracking-tight text-accent">Vāṇī Atlas</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-line p-5 md:w-72 md:border-l md:border-t-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Share card</h2>
              <p className="mt-0.5 text-sm text-muted">Export this verse as a 2× PNG.</p>
            </div>
            <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close share card" className={iconBtn}><X className="size-4" /></button>
          </div>
          {/* plain captions, not <label>s: a label would rename (and forward clicks to) the first radio */}
          <div className="grid gap-1.5 text-xs uppercase tracking-wider text-faint"><span aria-hidden>Palette</span>
            <Segmented label="Palette" value={palette} onChange={setPalette} options={(Object.keys(PALETTES) as Palette[]).map((p) => ({ value: p, label: PALETTES[p].label }))} className="w-fit normal-case tracking-normal" />
          </div>
          <div className="grid gap-1.5 text-xs uppercase tracking-wider text-faint"><span aria-hidden>Shape</span>
            <Segmented label="Shape" value={shape} onChange={setShape} options={(Object.keys(SHAPES) as Shape[]).map((s) => ({ value: s, label: SHAPES[s].label }))} className="w-fit normal-case tracking-normal" />
          </div>
          {dev && !long && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={script} onChange={(e) => setScript(e.target.checked)} className="size-4 accent-[var(--accent)]" />
              Include {isBengali(dev) ? "Bengali" : "Devanāgarī"} script
            </label>
          )}
          <div className="mt-auto grid gap-2 pt-2">
            <button type="button" onClick={() => void render("png")} disabled={!!busy} className={cn(btn, "justify-center border-accent bg-accent py-2.5 font-medium text-accent-ink hover:text-accent-ink")}>
              {busy === "png" ? <Loader2 className="size-4 animate-spin" /> : done === "png" ? <Check className="size-4" /> : <Download className="size-4" />}
              {busy === "png" ? "Rendering…" : done === "png" ? "Saved" : "Download PNG"}
            </button>
            <button type="button" onClick={() => void render("copy")} disabled={!!busy} className={cn(btn, "justify-center py-2.5")}>
              {busy === "copy" ? <Loader2 className="size-4 animate-spin" /> : done === "copy" ? <Check className="size-4 text-accent" /> : <Copy className="size-4" />}
              {done === "copy" ? "Image copied" : "Copy image"}
            </button>
            {err && <p role="alert" className="text-xs text-letters">{err}</p>}
            <p className="text-[11px] leading-snug text-faint">Text © The Bhaktivedanta Book Trust International, Inc.</p>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
