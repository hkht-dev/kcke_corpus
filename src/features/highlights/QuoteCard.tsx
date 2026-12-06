/* Share card for a selected passage of a source text: quote + source + site name, three theme-aware styles, exported
   as a 2× PNG. Never offered for AI-extracted study notes (SelectionToolbar): those are not words of the text.
   The credit follows the collection: Śrīla Prabhupāda's works name the Book Trust; a song names no rights holder and says
   that its English is a reference rendering by a translator the source does not name. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Download, Loader2, Share2, X } from "lucide-react";
import { toBlob } from "html-to-image";
import { cn } from "@/lib/cn";

const SITE = "Vāṇī Atlas";
const STYLES = { folio: "Folio", aurora: "Aurora", ink: "Ink" } as const;
type Style = keyof typeof STYLES;
const SHAPES = { square: { label: "1:1", w: 540, h: 540 }, portrait: { label: "4:5", w: 540, h: 675 }, story: { label: "9:16", w: 450, h: 800 } } as const;
type Shape = keyof typeof SHAPES;
type Job = "png" | "share" | "copy";

const clip = (s: string, max: number) => { if (s.length <= max) return s; const cut = s.slice(0, max); return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40)).replace(/[\s,;:—–-]+$/, "")}…`; };
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48).toLowerCase() || "quote";

/* ---- fonts for the export -------------------------------------------------------------------------------------
   html-to-image would inline every @font-face of every family in the font stacks (≈30 subset files, several MB),
   which makes rendering slow and janky. The card only needs the subsets its own characters fall into. */
const fontData = new Map<string, Promise<string | null>>();
const inlineFont = (url: string) => {
  let p = fontData.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => new Promise<string | null>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(null); fr.readAsDataURL(b); }))
      .catch(() => null);
    fontData.set(url, p);
  }
  return p;
};
const famKey = (f: string) => f.trim().replace(/^["']|["']$/g, "").toLowerCase();
function inRange(range: string, cps: number[]): boolean {
  if (!range.trim()) return true;
  for (const part of range.split(",")) {
    const m = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part);
    if (!m) continue;
    const lo = parseInt(m[1].replace(/\?/g, "0"), 16), hi = parseInt(m[2] ?? m[1].replace(/\?/g, "f"), 16);
    for (const c of cps) if (c >= lo && c <= hi) return true;
  }
  return false;
}
function fontFaceRules(list: CSSRuleList, out: CSSFontFaceRule[] = []): CSSFontFaceRule[] {
  for (const r of list) {
    if (r instanceof CSSFontFaceRule) out.push(r);
    else if ("cssRules" in r) { try { fontFaceRules((r as CSSGroupingRule).cssRules, out); } catch { /* cross-origin */ } }
  }
  return out;
}
async function leanFontCss(node: HTMLElement): Promise<string> {
  const cps = [...new Set([...(node.textContent ?? "")].map((ch) => ch.codePointAt(0) ?? 32))];
  const families = new Set<string>();
  for (const el of [node, ...node.querySelectorAll<HTMLElement>("*")]) getComputedStyle(el).fontFamily.split(",").forEach((f) => families.add(famKey(f)));
  const rules: CSSFontFaceRule[] = [];
  for (const sheet of document.styleSheets) { try { fontFaceRules(sheet.cssRules, rules); } catch { /* cross-origin sheet */ } }
  const parts = await Promise.all(rules.map(async (r) => {
    const st = r.style;
    const style = st.getPropertyValue("font-style") || "normal";
    if (!families.has(famKey(st.getPropertyValue("font-family"))) || /italic|oblique/.test(style)) return "";
    const range = st.getPropertyValue("unicode-range");
    if (!inRange(range, cps)) return "";
    const src = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(st.getPropertyValue("src"));
    if (!src) return "";
    let abs = src[1];
    if (!abs.startsWith("data:")) { try { abs = new URL(abs, r.parentStyleSheet?.href ?? document.baseURI).href; } catch { return ""; } }
    const data = abs.startsWith("data:") ? abs : await inlineFont(abs);
    if (!data) return "";
    const weight = st.getPropertyValue("font-weight") || "400";
    const stretch = st.getPropertyValue("font-stretch");
    return `@font-face{font-family:${st.getPropertyValue("font-family")};font-style:${style};font-weight:${weight};${stretch ? `font-stretch:${stretch};` : ""}src:url(${data});${range ? `unicode-range:${range};` : ""}}`;
  }));
  return parts.filter(Boolean).join("\n");
}

function Pills<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-fit rounded-full border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className="tab px-3 py-1.5 max-sm:min-h-11">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The line under the buttons, by collection (see the head of this file). */
const CREDIT = {
  bbt: "Text © The Bhaktivedanta Book Trust International, Inc.",
  song: "Song text as given in the source file. The English is a reference rendering; the source does not name its translator.",
} as const;

export default function QuoteCard({ quote, title, url, credit = null, onClose }: { quote: string; title: string; url: string; credit?: "bbt" | "song" | null; onClose: () => void }) {
  const [style, setStyle] = useState<Style>("folio");
  const [shape, setShape] = useState<Shape>("square");
  const [busy, setBusy] = useState<Job | null>(null);
  const [done, setDone] = useState<Job | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fit, setFit] = useState(1);
  const reduce = useReducedMotion();
  const card = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const ready = useRef<{ key: string; blob: Blob } | null>(null);
  const { w, h } = SHAPES[shape];
  const shown = clip(quote.trim(), 900);
  const key = `${style}|${shape}|${shown.length}`;
  const keyRef = useRef(key); keyRef.current = key;
  let where = "";
  try { const u = new URL(url); where = `${u.host}${u.pathname}`; } catch { where = url; }
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const source = clip(title || SITE, 140);
  // a song's English on the card itself, where a cropped picture still carries it
  const rendering = credit === "song" && /translation|rendering/i.test(title) ? "English: reference rendering, translator not named" : null;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", onKey, true);
    const o = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey, true); document.documentElement.style.overflow = o; prev?.focus?.({ preventScroll: true }); };
  }, [onClose]);

  // scale the fixed-size card to the space available
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.max(0.2, Math.min(1, (el.clientWidth - 16) / w, (el.clientHeight - 16) / h))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  // set the quote as large as the card allows
  useLayoutEffect(() => {
    const b = box.current, t = text.current;
    if (!b || !t) return;
    const area = (w * h) / (540 * 540);
    let size = Math.max(12, Math.min(style === "folio" ? 30 : 33, Math.sqrt((170_000 * area) / Math.max(shown.length, 40))));
    t.style.fontSize = `${size}px`;
    for (let i = 0; i < 40 && size > 10.5 && t.scrollHeight > b.clientHeight; i++) { size -= 0.75; t.style.fontSize = `${size}px`; }
  }, [shown, style, w, h]);

  const render = useCallback(async (): Promise<Blob> => {
    const node = card.current;
    if (!node) throw new Error("nothing to render");
    try { await document.fonts?.ready; } catch { /* ignore */ }
    const css = await leanFontCss(node).catch(() => "");
    const base = { pixelRatio: 2, width: SHAPES[shape].w, height: SHAPES[shape].h, style: { transform: "none" } };
    let blob = await toBlob(node, { ...base, ...(css ? { fontEmbedCSS: css } : { skipFonts: true }) }).catch(() => null);
    if (!blob) blob = await toBlob(node, { ...base, skipFonts: true });
    if (!blob) throw new Error("empty image");
    return blob;
  }, [shape]);

  // render ahead of time: download is instant, and the system share sheet can open inside the tap (it needs a live user gesture)
  useEffect(() => {
    ready.current = null;
    const mine = key;
    let idle = 0;
    const go = () => { void render().then((blob) => { if (keyRef.current === mine) ready.current = { key: mine, blob }; }).catch(() => undefined); };
    const t = window.setTimeout(() => { if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(go, { timeout: 1500 }); else go(); }, 500);
    return () => { window.clearTimeout(t); if (idle) window.cancelIdleCallback?.(idle); };
  }, [key, render]);

  const run = async (job: Job) => {
    setErr(null);
    const cached = ready.current?.key === key ? ready.current.blob : null;
    if (!cached) setBusy(job);
    try {
      const blob = cached ?? await render();
      const name = `${slug(title || SITE)}.png`;
      if (job === "png") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      } else if (job === "copy") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      } else {
        const file = new File([blob], name, { type: "image/png" });
        const caption = `${title ? `${title} — ` : ""}${SITE}`;
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: caption, text: `${caption}\n${url}` });
        else await navigator.share({ title: caption, text: `“${shown}” — ${title}`, url });
      }
      setDone(job); window.setTimeout(() => setDone((d) => (d === job ? null : d)), 1800);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        setErr(job === "copy" ? "Copying images is not supported in this browser — download the PNG instead."
          : job === "share" ? "Sharing was not possible here — download the PNG instead."
          : `Could not render the image (${(e as Error)?.message ?? "unknown error"}).`);
      }
    } finally { setBusy(null); }
  };

  /* ---- the three faces (theme tokens only, so each follows light / sepia / dark) ---- */
  const pad = shape === "story" ? 40 : 48;
  const face: CSSProperties = style === "folio"
    ? { background: "radial-gradient(120% 80% at 50% -10%, color-mix(in oklab, var(--accent) 20%, var(--bg)) 0%, var(--bg) 58%), var(--bg)", color: "var(--ink)" }
    : style === "aurora"
      ? { background: "radial-gradient(70% 60% at 8% 0%, color-mix(in oklab, var(--aurora-violet) 34%, transparent), transparent 70%), radial-gradient(60% 55% at 100% 12%, color-mix(in oklab, var(--aurora-teal) 26%, transparent), transparent 72%), radial-gradient(80% 60% at 60% 110%, color-mix(in oklab, var(--aurora-rose) 26%, transparent), transparent 72%), var(--surface)", color: "var(--ink)" }
      : { background: "var(--grad-accent)", color: "var(--accent-ink)" };

  return createPortal(
    <div data-vani-ui className="fixed inset-0 z-[80] flex items-end justify-center font-sans sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Share this passage as an image">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 backdrop-blur-sm" style={{ background: "var(--scrim, rgb(0 0 0 / 0.6))" }} onClick={onClose} />
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
        className="relative flex max-h-dvh w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-e3 sm:max-h-[92dvh] sm:rounded-3xl md:flex-row">
        <div ref={stage} className="grid min-h-0 flex-1 place-items-center overflow-hidden bg-raised/60" style={{ height: "min(56dvh, 700px)" }}>
          <div style={{ width: w * fit, height: h * fit }}>
            <div style={{ width: w, height: h, transform: `scale(${fit})`, transformOrigin: "top left" }}>
              <div ref={card} style={{ ...face, width: w, height: h, padding: pad }} className="relative flex flex-col overflow-hidden">
                {style === "folio" && <>
                  <div className="pointer-events-none absolute inset-[14px] rounded-[10px] border border-accent/45" />
                  <div className="pointer-events-none absolute inset-[19px] rounded-[7px] border border-accent/20" />
                  <svg aria-hidden viewBox="0 0 24 12" className="relative mx-auto mb-3 mt-2 h-2.5 w-5 shrink-0 text-accent" fill="currentColor"><path d="M12 0l4 6-4 6-4-6z" /><circle cx="2.5" cy="6" r="1.3" /><circle cx="21.5" cy="6" r="1.3" /></svg>
                </>}
                {style !== "folio" && (
                  <div aria-hidden className={cn("relative -mb-3 shrink-0 font-serif text-[92px] font-semibold leading-[0.8]", style === "aurora" ? "text-accent" : "opacity-45")}>“</div>
                )}
                <div ref={box} className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden", style === "folio" ? "justify-center text-center" : "justify-start pt-1")}>
                  {/* the reading serif, not the display face: it carries every IAST diacritic (Kṛṣṇa, Bhīṣma) cleanly at any weight */}
                  <div ref={text} className="text-pretty font-serif" style={{ lineHeight: 1.42, fontWeight: style === "ink" ? 600 : style === "folio" ? 500 : 450 }}>
                    {style === "folio" ? `“${shown}”` : shown}
                  </div>
                </div>
                {style === "folio" ? (
                  <div className="relative mt-4 shrink-0 text-center">
                    <div className="mx-auto mb-3 h-px w-14 bg-accent/55" />
                    <div className="font-sans text-[11px] font-semibold uppercase leading-snug tracking-[0.2em] text-accent">{source}</div>
                    {rendering && <div className="mt-1 font-sans text-[10px] tracking-wide text-muted">{rendering}</div>}
                    <div className="mt-2 font-serif text-[13.5px] font-semibold tracking-tight text-ink">{SITE}</div>
                    <div className="mt-0.5 truncate font-sans text-[8.5px] tracking-wide text-faint">{where}</div>
                  </div>
                ) : (
                  <div className="relative mt-5 flex shrink-0 items-end justify-between gap-5">
                    <div className="min-w-0">
                      <div className={cn("font-sans text-[9px] font-semibold uppercase tracking-[0.24em]", style === "aurora" ? "text-faint" : "opacity-70")}>Source</div>
                      <div className="mt-0.5 font-serif text-[15px] font-semibold leading-snug">{source}</div>
                      {rendering && <div className={cn("mt-0.5 font-sans text-[10px] tracking-wide", style === "aurora" ? "text-muted" : "opacity-80")}>{rendering}</div>}
                      <div className={cn("mt-0.5 truncate font-sans text-[8.5px] tracking-wide", style === "aurora" ? "text-faint" : "opacity-70")}>{where}</div>
                    </div>
                    <div className={cn("shrink-0 font-serif text-[15px] font-semibold tracking-tight", style === "aurora" && "text-accent")}>{SITE}</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3.5 overflow-y-auto border-t border-line p-5 md:w-72 md:border-l md:border-t-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="h-card">Share card</h2>
              <p className="mt-0.5 text-sm text-muted">Your passage as a 2× PNG, in the theme you are reading in. The address printed on it opens for invited readers only.</p>
            </div>
            <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close share card" className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink"><X className="size-4" /></button>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 md:flex-col md:items-start">
            <div className="grid gap-1.5"><span className="label">Style</span>
              <Pills label="Card style" value={style} onChange={setStyle} options={(Object.keys(STYLES) as Style[]).map((s) => ({ value: s, label: STYLES[s] }))} />
            </div>
            <div className="grid gap-1.5"><span className="label">Shape</span>
              <Pills label="Card shape" value={shape} onChange={setShape} options={(Object.keys(SHAPES) as Shape[]).map((s) => ({ value: s, label: SHAPES[s].label }))} />
            </div>
          </div>
          {quote.trim().length > shown.length && <p className="text-xs text-faint">Long passage — the card shows the first {shown.length} characters.</p>}
          <div className="mt-auto grid gap-2 pt-1">
            <button type="button" onClick={() => void run("png")} disabled={!!busy} className="btn btn-primary w-full">
              {busy === "png" ? <Loader2 className="size-4 animate-spin" /> : done === "png" ? <Check className="size-4" /> : <Download className="size-4" />}
              {busy === "png" ? "Rendering…" : done === "png" ? "Saved" : "Download PNG"}
            </button>
            <div className={cn("grid gap-2", canShare && "grid-cols-2")}>
              {canShare && (
                <button type="button" onClick={() => void run("share")} disabled={!!busy} className="btn w-full">
                  {busy === "share" ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}Share…
                </button>
              )}
              <button type="button" onClick={() => void run("copy")} disabled={!!busy} className="btn w-full">
                {busy === "copy" ? <Loader2 className="size-4 animate-spin" /> : done === "copy" ? <Check className="size-4 text-accent" /> : <Copy className="size-4" />}
                {done === "copy" ? "Copied" : "Copy image"}
              </button>
            </div>
            {err && <p role="alert" className="text-xs text-danger">{err}</p>}
            {credit && <p className="text-xs leading-snug text-faint">{CREDIT[credit]}</p>}
          </div>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
