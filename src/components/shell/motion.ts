/**
 * The pages that still animate with framer-motion follow the reader's "reduce motion" setting, without the frame
 * loading the library on every page (finding A9c-09).
 *
 * framer-motion plays every animation unless told otherwise. The frame used to wrap all pages in
 * `<MotionConfig reducedMotion="user">`, which put the library (≈ 58 KB gzip) into the script every page loads first.
 * Now only a reader who asked for less motion fetches it here — the same copy the pages use — and its global switch
 * makes every animation of it instant, as the reduced-motion rule of index.css does for CSS transitions and animations.
 * The import starts when the site starts, before any page's code has arrived, so the switch is set before a page
 * that animates can draw. Turning the setting on or off while reading is followed too.
 */
const QUERY = "(prefers-reduced-motion: reduce)";

let started = false;

export function followReducedMotion(): void {
  if (started || typeof window === "undefined" || !window.matchMedia) return;
  started = true;
  const mq = window.matchMedia(QUERY);
  let loaded = false;
  const apply = () => {
    if (!mq.matches && !loaded) return; // nothing to undo, and no reason to fetch the library
    void import("framer-motion").then(({ MotionGlobalConfig }) => {
      loaded = true;
      MotionGlobalConfig.skipAnimations = mq.matches;
    }, () => { /* offline and not kept: the pages that need it cannot load either */ });
  };
  apply();
  mq.addEventListener?.("change", apply);
}
