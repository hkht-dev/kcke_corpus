/* Small pieces shared by the talks list and the Q&A page. */

/** A select menu that sits inside a pill-shaped label has its own outline switched off — the pill is the control the
 *  reader sees — so the pill has to show the focus: its border turns to the accent as soon as the menu has the focus,
 *  and it takes the site's 2 px focus outline when the focus came from the keyboard. Put this on the label. */
export const PILL_FOCUS = "focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";

/** A row of filter chips that stays one line high at every width and scrolls sideways when it is full (`FacetRow`
 *  wraps from 640 px up): the rows of a page whose counts arrive in parts must not grow and push the list down while
 *  the reader is already looking at it. The height is kept even while the row is still empty. */
export const ONE_LINE_ROW = "min-h-[1.875rem] max-sm:min-h-12 sm:[&>div]:flex-nowrap";
