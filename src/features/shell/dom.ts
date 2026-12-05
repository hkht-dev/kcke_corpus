/** Small DOM helpers shared by the shell's floating layers (shortcuts overlay, time-lens popover). */

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Keep Tab / Shift+Tab inside `root` — call it from the layer's onKeyDown. */
export function trapTab(e: { key: string; shiftKey: boolean; preventDefault: () => void }, root: HTMLElement | null) {
  if (e.key !== "Tab" || !root) return;
  const items = Array.from(root.querySelectorAll<HTMLElement | SVGElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1], active = document.activeElement;
  if (e.shiftKey && (active === first || !root.contains(active))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (active === last || !root.contains(active))) { e.preventDefault(); first.focus(); }
}

/** True while the user is typing somewhere a single-key shortcut must not fire. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return false;
  return !!t.closest('input, textarea, select, audio, video, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"]');
}

/** True when focus sits inside a widget that owns its own keys (dialogs, menus, sliders …). */
export function isWidgetTarget(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return false;
  return !!t.closest('[role="dialog"], [role="menu"], [role="listbox"], [role="slider"], [aria-modal="true"], [data-no-shortcuts]');
}

/* The global dispatcher (Shortcuts.tsx) opens a two-key "go to" chord on "g": g j = Journeys, g e = Explore, … A page that
   binds single keys of its own (j / k on talk and chapter pages) has to leave the key that follows a "g" to that chord —
   it runs before the dispatcher, and a preventDefault from the page cancels the chord. */
const CHORD_PREFIX = "g", CHORD_MS = 1600;      // keep in step with CHORD / CHORD_MS in Shortcuts.tsx
let chordAt = -Infinity;
/** Call once per keydown from a page-level single-key handler, after its own modifier and typing checks.
    True when this key press completes a "g …" chord, i.e. it is not the page's to handle. */
export function continuesChord(e: KeyboardEvent): boolean {
  if (e.key === "Shift") return false;
  const pending = e.timeStamp - chordAt < CHORD_MS;
  chordAt = !pending && !e.repeat && e.key.toLowerCase() === CHORD_PREFIX ? e.timeStamp : -Infinity;
  return pending;
}
