/** Preview + options + copyable snippets for one embed target. Shared by the "Embed" dialog and the /embed page. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { Segmented } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useLecture, useLetter, useVerse } from "@/lib/data";
import { BOOK_TITLES, fmtDate, verseBook } from "@/lib/refs";
import { usePrefs } from "@/lib/store";
import { EmbedPreview } from "./Preview";
import {
  DEFAULT_OPTS, EMBED_MAX_WIDTH, SITE, THEMES, excerpt, guessCol, iframeSnippet, isFullDate, isVerseKind, plain, refLabel, scriptSnippet,
  type EmbedOpts, type EmbedTarget, type EmbedTheme, type VerseLayer,
} from "./lib";

const THEME_LABEL: Record<EmbedTheme, string> = { light: "Light", sepia: "Sepia", dark: "Dark" };
/** Accent presets that read well on all three card themes. `null` keeps the collection colour of the theme. */
const ACCENTS: { hex: string | null; name: string }[] = [
  { hex: null, name: "Default" }, { hex: "c2740c", name: "Saffron" }, { hex: "0e8f8a", name: "Teal" },
  { hex: "c94a6c", name: "Rose" }, { hex: "4a63c9", name: "Indigo" }, { hex: "8556cf", name: "Violet" },
];
/* The preview stage imitates somebody else's web page, so these two colours are deliberately not theme tokens. */
const HOST = { light: { bg: "#ffffff", bar: "#e8e8ee" }, dark: { bg: "#101114", bar: "#2a2c34" } } as const;

/** Text for the no-JS <blockquote> fallback and the iframe title; reads the same raw files the preview already fetched. */
function useFallback(t: EmbedTarget): { text?: string; label: string; title: string } {
  const verse = useVerse(t.kind === "verse" ? t.id : undefined);
  const letter = useLetter(t.kind === "letter" ? t.id : undefined);
  const talk = useLecture(t.kind === "talk" ? t.id : undefined, t.kind === "talk" && t.id ? guessCol(t.id) : undefined);
  return useMemo(() => {
    switch (t.kind) {
      case "verse": {
        const ref = refLabel(t.id ?? "");
        return { text: verse.data?.translation ? plain(verse.data.translation) : undefined, label: `${BOOK_TITLES[verseBook(t.id ?? "")] ?? "Verse"}, ${ref} · ${SITE}`, title: `${ref} · ${SITE}` };
      }
      case "letter": {
        const m = letter.data?.metadata;
        const who = m?.recipient_name ? `Letter to ${m.recipient_name}` : "Letter from Śrīla Prabhupāda";
        const label = `${who}${isFullDate(m?.date_written) ? `, ${fmtDate(m?.date_written)}` : ""}`;
        let body = (letter.data?.body_text ?? "").trim();
        const sal = m?.salutation?.trim();
        if (sal && body.startsWith(sal)) body = body.slice(sal.length);
        const text = body ? excerpt(plain(body).replace(/\s+/g, " "), 240).text : undefined;
        return { text, label: `${label} · ${SITE}`, title: `${label} · ${SITE}` };
      }
      case "talk": {
        const l = talk.data;
        const label = `${l?.lecture_title ?? "A talk by Śrīla Prabhupāda"}${isFullDate(l?.date_iso) ? `, ${fmtDate(l?.date_iso)}` : ""}`;
        return { label: `${label} · ${SITE}`, title: `${label} · ${SITE}` };
      }
      case "today": return { label: `On this day with Śrīla Prabhupāda · ${SITE}`, title: `On this day · ${SITE}` };
      case "daily-verse": return { label: `Verse of the day · ${SITE}`, title: `Verse of the day · ${SITE}` };
    }
  }, [t.kind, t.id, verse.data, letter.data, talk.data]);
}

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers / insecure context: fall through */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

function Snippet({ title, hint, code }: { title: string; hint: ReactNode; code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const pre = useRef<HTMLPreElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => setState("idle"), [code]);
  const copy = async () => {
    const ok = await copyText(code);
    if (!ok && pre.current) { const r = document.createRange(); r.selectNodeContents(pre.current); const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(r); }
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), ok ? 1800 : 4000);
  };
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-start justify-between gap-3 px-3.5 py-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p>
        </div>
        <button type="button" onClick={copy} aria-label={`Copy: ${title}`}
          className={cn("btn btn-sm shrink-0 tabular-nums", state === "copied" && "border-success/50 text-success")}>
          {state === "copied" ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {state === "copied" ? "Copied" : state === "failed" ? "Press ⌘/Ctrl+C" : "Copy"}
        </button>
      </header>
      <pre ref={pre} tabIndex={0} aria-label={`${title} code`} className="scrollbar-thin max-h-52 overflow-auto border-t border-line bg-raised/50 px-3.5 py-3 text-[12px] leading-relaxed text-ink">
        <code className="whitespace-pre-wrap font-mono [overflow-wrap:anywhere]">{code}</code>
      </pre>
      <span role="status" aria-live="polite" className="sr-only">{state === "copied" ? `${title} copied to the clipboard` : state === "failed" ? "The code is selected; copy it with the keyboard." : ""}</span>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 max-w-full">
      <div className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-faint">{label}</div>
      {children}
    </div>
  );
}
const pill = (on: boolean) => cn("rounded-full border px-3 py-1.5 text-sm transition-colors", on ? "border-accent/50 bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:text-ink");

export function Configurator({ target, className }: { target: EmbedTarget; className?: string }) {
  const siteTheme = usePrefs((s) => s.theme);
  const [opts, setOpts] = useState<EmbedOpts>(() => ({ ...DEFAULT_OPTS, theme: siteTheme }));
  const [page, setPage] = useState<"light" | "dark" | null>(null); // null: follow the card theme
  const [height, setHeight] = useState(320);
  const fb = useFallback(target);
  const pageKey = page ?? (opts.theme === "dark" ? "dark" : "light");
  const host = HOST[pageKey];
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const verseLike = isVerseKind(target.kind);
  const layerLabels: { key: VerseLayer; label: string }[] = [
    { key: "deva", label: target.kind === "verse" && target.id?.startsWith("CC_") ? "Bengali script" : "Devanāgarī" },
    { key: "iast", label: "Transliteration" }, { key: "tr", label: "Translation" }, { key: "purport", label: "Purport" },
  ];
  const toggleLayer = (k: VerseLayer) => setOpts((o) => {
    const next = o.layers.includes(k) ? o.layers.filter((x) => x !== k) : layerLabels.map((l) => l.key).filter((x) => x === k || o.layers.includes(x));
    return next.length ? { ...o, layers: next } : o; // an empty card is never useful: keep the last layer on
  });
  const script = useMemo(() => scriptSnippet(origin, target, opts, fb), [origin, target, opts, fb]);
  const iframe = useMemo(() => iframeSnippet(origin, target, opts, height, fb.title), [origin, target, opts, height, fb.title]);
  const bar = (w: string) => <div className="h-2.5 rounded-full" style={{ width: w, background: host.bar }} />;

  return (
    <div className={cn("grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]", className)}>
      <div className="min-w-0">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-faint">Live preview</div>
          <Segmented size="sm" aria-label="Preview on a white or a dark page" value={pageKey} onChange={setPage}
            options={[{ value: "light", label: "White page" }, { value: "dark", label: "Dark page" }]} />
        </div>
        {/* Stacked layouts cap the preview, so the options and the code stay within reach below it. */}
        <div tabIndex={0} role="region" aria-label="Live preview" className="rounded-2xl border border-line px-3 py-6 transition-colors duration-300 max-lg:max-h-[60vh] max-lg:overflow-y-auto sm:px-6" style={{ background: host.bg }}>
          <div className="mx-auto" style={{ maxWidth: EMBED_MAX_WIDTH }}>
            <div aria-hidden className="mb-5 space-y-2.5 px-1.5">{bar("92%")}{bar("78%")}</div>
            <EmbedPreview target={target} opts={opts} onHeight={setHeight} title={`Preview: ${fb.title}`} />
            <div aria-hidden className="mt-4 space-y-2.5 px-1.5">{bar("88%")}{bar("64%")}</div>
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Field label="Theme">
            <Segmented aria-label="Card theme" value={opts.theme} onChange={(t) => setOpts((o) => ({ ...o, theme: t }))}
              options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t] }))} />
          </Field>
          <Field label="Density">
            <button type="button" role="switch" aria-checked={opts.compact} onClick={() => setOpts((o) => ({ ...o, compact: !o.compact }))} className="group flex items-center gap-2.5 py-1 text-sm text-muted hover:text-ink">
              <span className={cn("relative h-6 w-10 shrink-0 rounded-full border transition-colors", opts.compact ? "border-accent bg-accent" : "border-line bg-raised")}>
                <span className={cn("absolute top-0.5 size-[18px] rounded-full transition-all", opts.compact ? "left-[18px] bg-accent-ink" : "left-0.5 bg-faint")} />
              </span>
              Compact card
            </button>
          </Field>
          {verseLike && (
            <Field label="Show">
              {/* on a phone: one row that scrolls sideways (design rule R12) */}
              <div className="flex flex-wrap gap-1.5 max-sm:-m-1 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 max-sm:*:whitespace-nowrap max-sm:[&::-webkit-scrollbar]:hidden">
                {layerLabels.map((l) => { const on = opts.layers.includes(l.key); return <button key={l.key} type="button" aria-pressed={on} onClick={() => toggleLayer(l.key)} className={pill(on)}>{l.label}</button>; })}
              </div>
            </Field>
          )}
          <Field label="Accent">
            <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap items-center gap-2">
              {ACCENTS.map((a) => {
                const on = opts.accent === a.hex;
                return (
                  <button key={a.name} type="button" role="radio" aria-checked={on} aria-label={a.name} title={a.name} onClick={() => setOpts((o) => ({ ...o, accent: a.hex }))}
                    className={cn("grid size-7 place-items-center rounded-full border transition-transform hover:scale-110", on ? "border-ink" : "border-line")}>
                    <span className="size-5 rounded-full" style={{ background: a.hex ? `#${a.hex}` : "conic-gradient(var(--c-verses), var(--c-letters), var(--c-lectures), var(--c-verses))" }} />
                  </button>
                );
              })}
              <label className="relative grid size-7 cursor-pointer place-items-center rounded-full border border-dashed border-line-strong text-xs text-muted hover:text-ink" title="Custom colour">
                <span aria-hidden>+</span>
                <input type="color" aria-label="Custom accent colour" value={`#${opts.accent && opts.accent.length === 6 ? opts.accent : "c2740c"}`}
                  onChange={(e) => setOpts((o) => ({ ...o, accent: e.target.value.replace("#", "").toLowerCase() }))} className="absolute inset-0 size-full cursor-pointer opacity-0" />
              </label>
            </div>
          </Field>
        </div>

        <Snippet title="Auto-resizing embed" code={script}
          hint="Paste where the card should appear. The script swaps the quote for the card and keeps its height in step; without JavaScript the quote stays." />
        <Snippet title="Plain iframe" code={iframe}
          hint="No script at all. The height is fixed (taken from this preview), so the card scrolls if your column is narrower." />
      </div>
    </div>
  );
}
