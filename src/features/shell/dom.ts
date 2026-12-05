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

/**
 * @deprecated Always false, and safe to stop calling. The global dispatcher (Shortcuts.tsx) now takes the second key of a
 * "g …" chord in the capture phase, before any page-level handler runs, so a page that binds single keys of its own
 * (j / k on talk and chapter pages) never sees that key. Kept so that those pages compile unchanged.
 */
export function continuesChord(_e: KeyboardEvent): boolean {
  return false;
}
