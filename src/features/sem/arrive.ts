/**
 * Arriving on a passage — the link side. A link to a reading page may carry the passage's own words:
 *
 *   /books/POP/POP_CH04?hl=Disturbance%20is%20due%20to%20want%20of%20an%20ultimate%20goal
 *   /lectures/<id>?hl=…#S05      (the words come before a #part)
 *
 * The reading page then scrolls to those words and marks them (ArriveMark, mounted once in the layout; the work is
 * done by arriveRun.ts, loaded only when a link carries words). Nothing else on the reading pages is needed, and a page
 * on which the words are not found opens as it always did.
 */
export const MARK_PARAM = "hl";
/** characters of a passage a link carries at most (the page is searched for them, then for their beginning) */
export const MARK_MAX = 160;

/** The words to carry: on one line, without the stars of the markup, at most MARK_MAX characters, cut at a word. */
export function markText(text: string): string {
  const t = text.replace(/\*+/g, "").replace(/\s+/g, " ").replace(/\s…$/, "").trim();
  if (t.length <= MARK_MAX) return t;
  const cut = t.lastIndexOf(" ", MARK_MAX);
  return t.slice(0, cut > MARK_MAX / 2 ? cut : MARK_MAX);
}

/** `href` with the passage's words added as ?hl=… — before a #part, after parameters the address already has. */
export function withMark(href: string, text: string | null | undefined): string {
  const t = text ? markText(text) : "";
  if (t.length < 3) return href;
  const hash = href.indexOf("#");
  const base = hash < 0 ? href : href.slice(0, hash);
  return `${base}${base.includes("?") ? "&" : "?"}${MARK_PARAM}=${encodeURIComponent(t)}${hash < 0 ? "" : href.slice(hash)}`;
}

/** The words a location carries (at most four passages; each at least three characters). */
export function marksOf(search: string): string[] {
  if (!search.includes(`${MARK_PARAM}=`)) return [];
  return new URLSearchParams(search).getAll(MARK_PARAM).map((s) => s.trim()).filter((s) => s.length >= 3).slice(0, 4);
}
