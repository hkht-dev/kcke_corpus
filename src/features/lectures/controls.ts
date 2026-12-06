/* Small pieces shared by the talks list and the Q&A page. */

/** A select menu that sits inside a pill-shaped label has its own outline switched off — the pill is the control the
 *  reader sees — so the pill has to show the focus: its border turns to the accent as soon as the menu has the focus,
 *  and it takes the site's 2 px focus outline when the focus came from the keyboard. Put this on the label. */
export const PILL_FOCUS = "focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";

/** A row of filter chips that stays one line high at every width and scrolls sideways when it is full (`FacetRow`
 *  wraps from 640 px up): the rows of a page whose counts arrive in parts must not grow and push the list down while
 *  the reader is already looking at it. The height is kept even while the row is still empty. */
export const ONE_LINE_ROW = "min-h-[1.875rem] max-sm:min-h-12 sm:[&>div]:flex-nowrap";

/** One Tab stop for a row (or column) of like controls: the arrow keys, Home and End move the focus between them.
 *  Put it on the container as `onKeyDown`, mark every control with `data-rove`, and give `tabIndex` 0 to exactly one of
 *  them (the chosen one, or the one the reader was on last) and -1 to the others. */
export function roveKeys(e: { key: string; currentTarget: Element; preventDefault: () => void }, axis: "x" | "y" = "x"): void {
  const els = Array.from(e.currentTarget.querySelectorAll<HTMLElement | SVGElement>("[data-rove]")).filter((el) => !el.hasAttribute("disabled"));
  const i = els.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  const next = e.key === (axis === "x" ? "ArrowRight" : "ArrowDown") ? (i + 1) % els.length
    : e.key === (axis === "x" ? "ArrowLeft" : "ArrowUp") ? (i - 1 + els.length) % els.length
      : e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : -1;
  if (next < 0) return;
  e.preventDefault();
  els[next].focus();
}
