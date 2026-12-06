import { useEffect, useRef, useState } from "react";
import { Check, Coffee, Moon, RotateCcw, Sun, type LucideIcon } from "lucide-react";
import { usePrefs, type Theme } from "@/lib/store";
import { cn } from "@/lib/cn";
import { ShortcutsSwitch } from "@/features/shell/Shortcuts";

/** Swatches are literal on purpose: each tile previews its own theme whatever theme is active. */
const THEMES: { id: Theme; label: string; icon: LucideIcon; bg: string; ink: string; accent: string; line: string }[] = [
  { id: "light", label: "Light", icon: Sun, bg: "#fbf8f1", ink: "#16131f", accent: "#a65206", line: "#e5dece" },
  { id: "sepia", label: "Sepia", icon: Coffee, bg: "#f3e9d2", ink: "#30251a", accent: "#8e4504", line: "#d8c8a4" },
  { id: "dark", label: "Dark", icon: Moon, bg: "#0a0b14", ink: "#f3efe6", accent: "#f6b94c", line: "#262a41" },
];
const themeIcon = (t: Theme) => THEMES.find((x) => x.id === t)?.icon ?? Moon;

/** Three explicit theme choices (radiogroup of preview tiles). */
export function ThemeSwitch({ className }: { className?: string }) {
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const pick = (dir: number) => {
    const next = THEMES[(THEMES.findIndex((t) => t.id === theme) + dir + THEMES.length) % THEMES.length].id;
    setTheme(next);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-theme-option="${next}"]`)?.focus());
  };
  return (
    <div role="radiogroup" aria-label="Colour theme" className={cn("grid grid-cols-3 gap-2", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); pick(1); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); pick(-1); }
      }}>
      {THEMES.map((t) => {
        const on = t.id === theme;
        return (
          <button key={t.id} type="button" role="radio" aria-checked={on} data-theme-option={t.id} tabIndex={on ? 0 : -1} onClick={() => setTheme(t.id)}
            className={cn("group relative rounded-2xl border p-1.5 text-left transition-colors", on ? "border-accent bg-accent-soft/60" : "border-line hover:border-line-strong hover:bg-[var(--hover)]")}>
            <span aria-hidden className="block h-12 overflow-hidden rounded-xl border p-2" style={{ background: t.bg, borderColor: t.line }}>
              <span className="block h-1.5 w-7 rounded-full" style={{ background: t.accent }} />
              <span className="mt-1.5 block h-1 w-full rounded-full" style={{ background: t.ink, opacity: 0.8 }} />
              <span className="mt-1 block h-1 w-2/3 rounded-full" style={{ background: t.ink, opacity: 0.4 }} />
            </span>
            <span className={cn("mt-1.5 flex items-center gap-1.5 px-1 pb-0.5 text-xs font-medium", on ? "text-accent" : "text-muted group-hover:text-ink")}>
              <t.icon aria-hidden className="size-3.5" />{t.label}
              {on && <Check aria-hidden className="ml-auto size-3.5" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const snap = (n: number) => Math.round(n * 20) / 20;
/** Reading-text size (usePrefs().readingScale, 80 % – 150 %): affects .prose-reading everywhere. */
export function ReadingSize({ className }: { className?: string }) {
  const scale = usePrefs((s) => s.readingScale);
  const setScale = usePrefs((s) => s.setReadingScale);
  const pct = Math.round(scale * 100);
  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Smaller reading text" disabled={scale <= 0.8} onClick={() => setScale(snap(scale - 0.05))} className="btn btn-icon btn-sm font-serif text-xs">A</button>
        <input type="range" min={0.8} max={1.5} step={0.05} value={scale} onChange={(e) => setScale(snap(Number(e.target.value)))}
          aria-label="Reading text size" aria-valuetext={`${pct} percent`} className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]" />
        <button type="button" aria-label="Larger reading text" disabled={scale >= 1.5} onClick={() => setScale(snap(scale + 0.05))} className="btn btn-icon btn-sm font-serif text-lg">A</button>
        <output aria-hidden className="w-10 text-right text-xs tabular-nums text-muted">{pct}%</output>
        <button type="button" aria-label="Reset reading text size" disabled={scale === 1} onClick={() => setScale(1)} className="btn btn-ghost btn-icon btn-sm"><RotateCcw aria-hidden className="size-3.5" /></button>
      </div>
      <p aria-hidden className="mt-3 line-clamp-2 rounded-xl border border-line bg-bg px-3 py-2 font-serif leading-snug text-ink" style={{ fontSize: `calc(1rem * ${scale})` }}>
        <span className="deva text-accent">धर्मक्षेत्रे</span> — on the field of dharma.
      </p>
    </div>
  );
}

/**
 * Header popover: theme + reading size, on every width. Not modal: the page stays in view (and readable) below it while
 * the size changes. On a phone it spans the width under the header (the root is not positioned there, so the popover
 * takes the header as its frame); from sm it hangs from its button. It enters with a CSS transition (`starting:`).
 */
export function DisplayMenu({ className }: { className?: string }) {
  const theme = usePrefs((s) => s.theme);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const Icon = themeIcon(theme);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("pointerdown", onDown); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={root} className={cn("shrink-0 sm:relative", className)} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={btn} type="button" aria-label={`Display settings — theme: ${theme}`} title="Theme, reading size and keyboard" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={cn("grid size-11 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink lg:size-9", open && "border-line-strong text-ink")}>
        <Icon aria-hidden className="size-4" />
      </button>
      {open && (
        <div role="dialog" aria-label="Display settings"
          className="popover absolute inset-x-3 top-full z-10 mt-2 origin-top rounded-3xl p-4 transition-[opacity,translate,scale] duration-200 ease-[var(--ease)] starting:-translate-y-2 starting:scale-[0.97] starting:opacity-0 sm:inset-x-auto sm:right-0 sm:mt-3 sm:w-[19.5rem] sm:origin-top-right">
          <div className="eyebrow mb-2.5">Theme</div>
          <ThemeSwitch />
          <div className="eyebrow mb-2.5 mt-5">Reading size</div>
          <ReadingSize />
          <div className="eyebrow mb-1 mt-5">Keyboard</div>
          <ShortcutsSwitch />
        </div>
      )}
    </div>
  );
}
