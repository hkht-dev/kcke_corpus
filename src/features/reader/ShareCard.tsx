/* Share card: a verse rendered as a folio and exported as PNG with html-to-image.
 *
 * The text is fitted to the card after layout, never guessed from a character count (review A1b-02): the type starts
 * at its largest and shrinks until everything stands inside the frame. Where even the smallest readable type is too
 * large, the script and then the transliteration are left out (the panel says so), and a translation that is still
 * too long is shown up to a sentence end, marked "…", with a line on the card saying that it continues — no word of
 * it is changed. The attribution line and the site name stand in a footer of their own and can never leave the card.
 * The dialog is the shared one of @/components/ui: focus moves in and stays in, Esc closes, focus returns (A9b-02). */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Copy, Download, Loader2, X } from "lucide-react";
import { toBlob } from "html-to-image";
import type { RawVerse } from "@/lib/types";
import { Dialog } from "@/components/ui";
import { cn } from "@/lib/cn";
import { unwiki } from "@/lib/refs";
import { btn, iconBtn, Segmented } from "./bits";
import { isBengali, longLabel, translatorOf } from "./lib";

/* Export palettes — the site's three themes, pinned so a card looks the same whatever theme the reader is using;
   named as the site's Display menu names them. */
const PALETTES = {
  dawn: { label: "Light", vars: { "--bg": "#faf6ee", "--surface": "#fffdf8", "--raised": "#f3ecdd", "--ink": "#1f1b16", "--muted": "#5f574b", "--faint": "#9a9080", "--line": "#e4dac6", "--accent": "#b9650a", "--accent-soft": "#f6e3c2" } },
  folio: { label: "Sepia", vars: { "--bg": "#f1e7d0", "--surface": "#f6eddb", "--raised": "#e8dcc0", "--ink": "#3a2e1e", "--muted": "#6b5a43", "--faint": "#9c8a6e", "--line": "#d9c9a6", "--accent": "#a4560a", "--accent-soft": "#ecd6ad" } },
  night: { label: "Dark", vars: { "--bg": "#100e19", "--surface": "#181527", "--raised": "#221e36", "--ink": "#efe9dc", "--muted": "#b1a996", "--faint": "#7a7388", "--line": "#2e2947", "--accent": "#f0ab45", "--accent-soft": "#3a2c14" } },
} as const;
type Palette = keyof typeof PALETTES;
/** The raw tokens plus their Tailwind aliases (--color-*), which are otherwise resolved once on :root and inherited. */
const paletteVars = (p: Palette): CSSProperties => Object.fromEntries(Object.entries(PALETTES[p].vars).flatMap(([k, v]) => [[k, v], [`--color-${k.slice(2)}`, v]])) as CSSProperties;
const SHAPES = { portrait: { label: "4:5", w: 540, h: 675 }, square: { label: "1:1", w: 540, h: 540 }, story: { label: "9:16", w: 450, h: 800 } } as const;
type Shape = keyof typeof SHAPES;

/** Type scale k of the card's text (script 17 px × k, transliteration 14.5 px × k, translation 21 px × k): the largest,
 *  and the smallest that is still readable in the image — with the script, with the transliteration, the translation alone. */
const K_MAX = 1.25;
const floorOf = (script: boolean, iast: boolean) => (script ? 0.8 : iast ? 0.7 : 0.6);
/** Where a translation may be cut, as lengths of the part kept: after a sentence (".", "?" or "!", with any closing
 *  quotation mark or bracket, before a capital), and — only if not even the first sentence fits — after a word. */
function cutPoints(t: string) {
  const sentences: number[] = [], words: number[] = [];
  for (const m of t.matchAll(/[.!?]+["'”’)\]]*(?=\s+["'“‘([]?\p{Lu})/gu)) sentences.push((m.index ?? 0) + m[0].length);
  for (const m of t.matchAll(/\S(?=\s)/g)) words.push((m.index ?? 0) + 1);
  return { sentences, words };
}
/** The first `n` characters of the translation, closed with an ellipsis that never stands alone on a line. */
const shorten = (t: string, n: number) => `${t.slice(0, n).replace(/[\s,;:—–-]+$/, "")} …`;

export function ShareCard({ verse, id, onClose }: { verse: RawVerse; id: string; onClose: () => void }) {
  const [palette, setPalette] = useState<Palette>("night");
  const [shape, setShape] = useState<Shape>("portrait");
  const [script, setScript] = useState(true);
  const [busy, setBusy] = useState<null | "png" | "copy">(null);
  const [done, setDone] = useState<null | "png" | "copy">(null);
  const [err, setErr] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [fonts, setFonts] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trEl = useRef<HTMLDivElement>(null);
  const { w, h } = SHAPES[shape];

  // the preview: the card at its own size, scaled into the space the dialog has
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.max(0.2, Math.min(1, (el.clientWidth - 8) / w, (el.clientHeight - 8) / h))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);
  // a face that arrives after the first fitting changes every measure: fit again
  useEffect(() => {
    const f = typeof document !== "undefined" ? document.fonts : undefined;
    if (!f) return;
    let live = true;
    const again = () => { if (live) setFonts((n) => n + 1); };
    void f.ready.then(again);
    f.addEventListener?.("loadingdone", again);
    return () => { live = false; f.removeEventListener?.("loadingdone", again); };
  }, []);

  const dev = (verse.verse_text_devanagari ?? "").trim();
  const iast = (verse.verse_text_iast || verse.verse_text || "").trim();
  const tr = unwiki(verse.translation ?? "").replace(/\*+/g, "").trim();
  const long = iast.split("\n").filter(Boolean).length > 6;      // a verse of many lines: the translation alone
  const reference = longLabel(id, verse);
  const scriptName = isBengali(dev) ? "Bengali" : "Devanāgarī";

  /* ---- fitting: what the card holds, settled before the browser paints ---- */
  const fitKey = `${id}|${shape}|${script}|${fonts}`;
  const [fit, setFit] = useState<{ key: string; level: 0 | 1 | 2; cut: number | null }>({ key: fitKey, level: 0, cut: null });
  const cur = fit.key === fitKey ? fit : { key: fitKey, level: 0 as const, cut: null };
  const showScript = cur.level < 1 && script && !!dev && !long;
  const showIast = cur.level < 2 && !long;
  const shownTr = cur.cut == null ? tr : shorten(tr, cur.cut);
  useLayoutEffect(() => {
    const el = body.current, t = trEl.current;
    if (!el || !t) return;
    const over = () => el.scrollHeight > el.clientHeight + 1;
    const floor = floorOf(showScript, showIast);
    const setK = (k: number) => el.style.setProperty("--k", k.toFixed(3));
    let k = K_MAX;
    setK(k);
    while (over() && k > floor) { k = Math.max(floor, k * 0.95); setK(k); }
    if (!over()) return;
    // too much even in the smallest type: leave out the script, then the transliteration …
    if (cur.cut == null && (showScript || showIast)) { setFit({ key: fitKey, level: showScript ? 1 : 2, cut: null }); return; }
    // … then show the translation up to the last sentence end that fits (measured on a hidden copy of its block)
    const room = el.clientHeight - (el.scrollHeight - t.offsetHeight) - (cur.cut == null ? 30 : 0);      // 30: the line "continues"
    const probe = t.cloneNode(false) as HTMLElement;
    Object.assign(probe.style, { position: "absolute", visibility: "hidden", left: "0", top: "0", width: `${t.clientWidth}px` });
    el.appendChild(probe);
    const fits = (n: number) => { probe.textContent = shorten(tr, n); return probe.offsetHeight <= room; };
    const best = (list: number[]) => { let lo = -1, hi = list.length; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fits(list[mid])) lo = mid; else hi = mid; } return lo < 0 ? null : list[lo]; };
    const limit = cur.cut ?? tr.length, { sentences, words } = cutPoints(tr);
    const shorter = (list: number[]) => list.filter((n) => n < limit);
    const n = best(shorter(sentences)) ?? best(shorter(words)) ?? shorter(words)[0] ?? null;
    probe.remove();
    if (n != null && n !== cur.cut) setFit({ key: fitKey, level: cur.level, cut: n });
  }, [fitKey, cur.level, cur.cut, showScript, showIast, tr, shownTr]);
  const droppedScript = script && !!dev && !long && !showScript, droppedIast = !long && !showIast;
  const dropped = droppedScript && droppedIast ? `the ${scriptName} script and the transliteration` : droppedScript ? `the ${scriptName} script` : droppedIast ? "the transliteration" : "";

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

  return (
    <Dialog open onClose={onClose} aria-label="Share this verse as an image" size="xl" hideClose
      className="max-h-[min(92dvh,52rem)]" bodyClassName="flex flex-col p-0 md:flex-row md:overflow-hidden">
      {/* No transitions in the preview: for a reader who asked for less motion every element has a 0.01 ms transition
          (src/index.css), and a size still "in transition" (the card's, on a change of shape; the text's, as it is
          fitted) measures as the old one — the fitting would then work on the wrong card */}
      <div ref={stage} className="grid h-[min(50dvh,720px)] min-h-0 shrink-0 place-items-center overflow-hidden bg-raised/60 p-1 md:h-[min(62dvh,720px)] md:flex-1 [&_*]:transition-none">
        <div style={{ width: w * scale, height: h * scale }}>
          <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <div ref={card} data-share-card style={{ ...paletteVars(palette), width: w, height: h, background: "radial-gradient(120% 80% at 50% -10%, color-mix(in oklab, var(--accent) 22%, var(--bg)) 0%, var(--bg) 55%), var(--bg)" }}
              className="relative flex flex-col overflow-hidden text-ink">
              <div className="pointer-events-none absolute inset-[14px] rounded-[10px] border border-accent/45" />
              <div className="pointer-events-none absolute inset-[19px] rounded-[7px] border border-accent/20" />
              <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-16 left-1/2 size-[340px] -translate-x-1/2 text-accent opacity-[0.07]" fill="none" stroke="currentColor" strokeWidth="0.6">
                {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="100" cy="100" rx="28" ry="92" transform={`rotate(${i * 15} 100 100)`} />)}
              </svg>
              {/* the text: centred while it fits; measured, and never larger than its box (--k is set by the fitting above) */}
              <div ref={body} data-share-body className="relative flex min-h-0 flex-1 flex-col items-center justify-center-safe overflow-hidden px-12 pb-5 pt-12 text-center">
                <div className="font-sans text-[10px] font-semibold uppercase tracking-[0.34em] text-accent">{reference}</div>
                <svg aria-hidden viewBox="0 0 24 12" className="mt-3 h-2.5 w-5 shrink-0 text-accent/80" fill="currentColor"><path d="M12 0l4 6-4 6-4-6z" /><circle cx="2.5" cy="6" r="1.3" /><circle cx="21.5" cy="6" r="1.3" /></svg>
                {showScript && (
                  <div className={cn(isBengali(dev) ? "beng" : "deva", "mt-5 text-ink")} style={{ fontSize: "calc(17px * var(--k, 1))", lineHeight: 1.75 }}>
                    {dev.split("\n").map((l, i) => <div key={i}>{l}</div>)}
                  </div>
                )}
                {showIast && (
                  <div className="mt-4 whitespace-pre-line font-serif italic text-muted" style={{ fontSize: "calc(14.5px * var(--k, 1))", lineHeight: 1.6 }}>{iast.replace(/\n{2,}/g, "\n")}</div>
                )}
                <div className="mx-auto my-5 h-px w-16 shrink-0 bg-accent/50" />
                <div ref={trEl} className="text-balance font-display text-ink" style={{ fontSize: "calc(21px * var(--k, 1))", lineHeight: 1.42, fontWeight: 500 }}>{shownTr}</div>
                {cur.cut != null && <div className="mt-3 font-serif text-[12px] italic text-muted">The translation continues — {reference}</div>}
              </div>
              <div data-share-foot className="relative flex shrink-0 items-end justify-between gap-4 px-10 pb-9">
                <div className="text-left">
                  <div className="font-sans text-[8.5px] uppercase tracking-[0.22em] text-faint">Translation</div>
                  <div className="mt-0.5 font-serif text-[11px] text-muted">{translatorOf(verse)}</div>
                </div>
                <div className="shrink-0 font-display text-[13px] font-semibold tracking-tight text-accent">Vāṇī Atlas</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-4 border-t border-line p-5 md:w-72 md:overflow-y-auto md:border-l md:border-t-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="h-card">Share card</h2>
            <p className="mt-0.5 text-sm text-muted">Export this verse as a 2× PNG.</p>
          </div>
          <button type="button" data-autofocus onClick={onClose} aria-label="Close share card" className={cn(iconBtn, "max-sm:size-11")}><X className="size-4" /></button>
        </div>
        {/* plain captions, not <label>s: a label would rename (and forward clicks to) the first radio */}
        <div className="grid gap-1.5"><span aria-hidden className="label">Palette</span>
          <Segmented label="Palette" value={palette} onChange={setPalette} options={(Object.keys(PALETTES) as Palette[]).map((p) => ({ value: p, label: PALETTES[p].label }))} className="w-fit normal-case tracking-normal" />
        </div>
        <div className="grid gap-1.5"><span aria-hidden className="label">Shape</span>
          <Segmented label="Shape" value={shape} onChange={setShape} options={(Object.keys(SHAPES) as Shape[]).map((s) => ({ value: s, label: SHAPES[s].label }))} className="w-fit normal-case tracking-normal" />
        </div>
        {dev && !long && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted max-sm:min-h-11">
            <input type="checkbox" checked={script} onChange={(e) => setScript(e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Include {scriptName} script
          </label>
        )}
        {(dropped || cur.cut != null) && (
          <p role="status" className="text-xs leading-snug text-muted">
            {cur.cut != null
              ? `The translation is too long for one card${dropped ? `, even without ${dropped}` : ""}: the card shows its beginning, up to “…”, and says that it continues.`
              : `Without ${dropped}: with ${droppedScript && droppedIast ? "them" : "it"} the text would be too small to read on this card.`}
            {/* measured: a long translation keeps the most in 4:5 (a wide line), 9:16 next, 1:1 the least */}
            {shape === "square" && " The 4:5 and 9:16 shapes hold more."}
          </p>
        )}
        <div className="mt-auto grid gap-2 pt-2">
          <button type="button" onClick={() => void render("png")} disabled={!!busy} className="btn btn-primary">
            {busy === "png" ? <Loader2 className="size-4 animate-spin" /> : done === "png" ? <Check className="size-4" /> : <Download className="size-4" />}
            {busy === "png" ? "Rendering…" : done === "png" ? "Saved" : "Download PNG"}
          </button>
          <button type="button" onClick={() => void render("copy")} disabled={!!busy} className={cn(btn, "justify-center py-2.5")}>
            {busy === "copy" ? <Loader2 className="size-4 animate-spin" /> : done === "copy" ? <Check className="size-4 text-accent" /> : <Copy className="size-4" />}
            {done === "copy" ? "Image copied" : "Copy image"}
          </button>
          {err && <p role="alert" className="text-xs text-danger">{err}</p>}
          <p className="text-[11px] leading-snug text-faint">Text © The Bhaktivedanta Book Trust International, Inc.</p>
        </div>
      </div>
    </Dialog>
  );
}
