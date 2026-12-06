/**
 * What other parts of the site may ask of the highlights package without a mouse selection — for example a paragraph's
 * own button "Highlight this paragraph" (a keyboard and screen-reader path, finding A9b-33). The same rules as the
 * selection toolbar apply: only on reading pages, the site's own words are never taken, and AI-extracted study notes
 * are kept as study notes (store.ts `kind`), never as a quotation.
 */
import { capture, mainOf, pageKind } from "./dom";
import { normPath, useHighlights, type Highlight, type HlColor } from "./store";

/** Highlight the whole text of `el` (a paragraph of the page now shown). The highlight, or null when the page is not a
 *  reading page or the element holds no text that can be kept. Marking the same paragraph again recolours it. */
export function highlightElement(el: Element, color?: HlColor): Highlight | null {
  const path = normPath(window.location.pathname);
  if (pageKind(path) === null) return null;
  const main = mainOf(el);
  if (!main) return null;
  const range = document.createRange();
  range.selectNodeContents(el);
  let cap: ReturnType<typeof capture> = null;
  try { cap = capture(range, main, path); } catch { cap = null; }
  if (!cap) return null;
  return useHighlights.getState().add({
    path, anchor: cap.anchor, quote: cap.quote, prefix: cap.prefix, suffix: cap.suffix, title: cap.title,
    kind: cap.kind, section: cap.section, cite: cap.cite, color,
  });
}

/** Whether the page now shown takes highlights at all (a reading page or a knowledge page). */
export const canHighlightHere = (): boolean => pageKind(normPath(window.location.pathname)) !== null;
