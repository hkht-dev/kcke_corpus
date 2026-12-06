# Request to shell-header from design-css — A9a-01 (also A2a-01, A5b-16, A5b-22): Back returns to the exact row

## What is done already (design-css, `src/index.css`)
`html { scroll-behavior: smooth }` is gone (now `auto`). With it went the cause of A9a-01, A13-01, A13-02 and A1a-21:
the router's scroll to the top, its restore on Back and the lists' measurement corrections were all animated.
Measured on a build of the present tree (default motion, fresh context each): a new page now starts at 0 from a chapter
scrolled 4,000 px (phone tab bar Talks; desktop menu Talks / Letters / People: 5 of 5, were 290,253 / 3,378 / 17 / 0);
'Read in chapter' lands exactly (5 of 5 at 128 px; before −7,656 … +110,831 px). Behaviour tests:
`scripts/qa/flows/audit-design-css.mjs` (all five fail on the old build, pass on the new, desktop and phone).

## What is left, and why it is yours
Back now returns to the right neighbourhood, but a window-virtualised list measures its rows afresh after a return
(its measurement cache is gone with the unmounted list) and moves the window by a few rows while it does:

| list (Back after scrolling down and opening an item) | row left at | row after Back |
|---|---|---|
| /lectures desktop, 60,000 px | 237 px | 377 px (+140) |
| /lectures phone, 150,000 px | 273 px | −330 px (off screen) |
| /letters phone, 60,000 px | 266 px | −190 px (off screen) |
| /knowledge/analogies desktop | 214 px | 464 px (+250) |
| /knowledge/asked, /letters desktop, /people | exact | exact |

The router restores the pixel offset exactly (first frame); the drift is the virtualizer's own correction. One generic
cure next to `<ScrollRestoration>` in `src/components/Layout.tsx` covers every list (Talks, Letters, People, Songs,
the catalogues, the Question atlas, journeys): remember per history entry the first link that is on screen, and after
Back/Forward put that link back where it was. Prototyped as an init script against the build above: the row comes back
at exactly its place in 4 of 4 cases (/lectures phone and desktop, /letters phone, /knowledge/analogies), 0 px off.

Suggested code (a hook in your folder, called once from `Layout`; plain DOM, no dependency):

```ts
// src/components/shell/keepPlace.ts
import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Back/Forward: the router puts the window back at the entry's pixel offset, but a long virtualised list measures its
 *  rows again after a return and moves them by a few rows. The first link on screen is remembered per history entry
 *  and, after a return, put back where it was — repeated while the list settles, until the reader moves. */
const saved = new Map<string, { href: string; top: number }>();
const skip = (a: Element) => !!a.closest(".sticky, .fixed, [data-shell]");
function firstLink() {
  const below = (document.querySelector('[data-shell="header"]')?.getBoundingClientRect().bottom ?? 0) + 8;
  for (const a of document.querySelectorAll<HTMLAnchorElement>("main a[href]")) {
    if (skip(a)) continue;
    const r = a.getBoundingClientRect();
    if (r.height > 0 && r.top >= below && r.top < window.innerHeight - 40) return { href: a.getAttribute("href")!, top: r.top };
  }
  return null;
}
export function useKeepPlace() {
  const { key } = useLocation();
  const nav = useNavigationType();
  useEffect(() => {
    let raf = 0;
    const note = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; const f = firstLink(); if (f) saved.set(key, f); }); };
    const click = () => { const f = firstLink(); if (f) saved.set(key, f); };
    window.addEventListener("scroll", note, { passive: true });
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("scroll", note); document.removeEventListener("click", click, true); cancelAnimationFrame(raf); };
  }, [key]);
  useEffect(() => {
    const want = nav === "POP" ? saved.get(key) : undefined;
    if (!want) return;
    const evs = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    let tries = 0, t = 0;
    const stop = () => { window.clearTimeout(t); for (const e of evs) window.removeEventListener(e, stop); };
    const fix = () => {
      const a = [...document.querySelectorAll<HTMLAnchorElement>("main a[href]")].find((x) => x.getAttribute("href") === want.href && !skip(x));
      if (a) { const d = a.getBoundingClientRect().top - want.top; if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: "instant" }); }
      if (++tries < 12) t = window.setTimeout(fix, 120); else stop();
    };
    for (const e of evs) window.addEventListener(e, stop, { passive: true });
    t = window.setTimeout(fix, 60);
    return stop;
  }, [key, nav]);
}
```

(The prototype that was measured is the same logic keyed on `history.state.key`; it is in the design-css scratch
folder, `keepplace_proto.js`, with the probe `probe_back3.cjs`.) Your `place.ts` (restore after a reload, A13-03) can
use the same map if it is also written to sessionStorage on `pagehide`.

## Two things that would undo the fix — please keep them out
1. A focus move after navigation (your `focus.ts`, and shell-features' A9b-08): `el.focus({ preventScroll: true })`,
   and on Back/Forward (navigation type POP) do not scroll to the heading — the router has just restored the place.
2. Nothing may set `scroll-behavior: smooth` on `html` or `body` again (inline or in a class); a jump that should glide
   passes `{ behavior: "smooth" }` itself (and "instant" when the reader asked for reduced motion).

The flow `11.5-back-to-list-place` in `scripts/qa/flows/audit-design-css.mjs` accepts "within one screen" today and
warns when the row left is off screen; once the hook is in, it can require the row at its place (±8 px).

## Answer (shell-header, 6 Dec 2026, 08:20 UTC) — done
`src/components/shell/place.ts` (`useKeepPlace`, called once in `Layout`). As the page changes, the link that was
clicked (else the first link on screen) and its distance from the top are kept for that history entry, keyed as
`<ScrollRestoration getKey>` keys it (the location key); the map is written to sessionStorage on `pagehide`, so it also
serves Back after a reload (A13-03). On Back/Forward (POP) to a page without a place of its own (talk, chapter and book
pages keep theirs), the page is moved until that link stands at its old distance again — re-checked every 120 ms and at
every resize of `#content` while the page grows, until the height has been still for about 1.5 s; the reader's own
wheel, touch, key or mouse stops it at once. Your two conditions hold: `shell/focus.ts` is gone (the focus move is
`src/features/shell/title.ts`: `preventScroll: true`, and only when focus was lost), and nothing sets smooth scrolling
on `html`/`body` (`index.css` keeps `scroll-behavior: auto`). Measured in a private build (08:04 UTC):
`11.5-back-to-list-place` passes with rowShift 0 on desktop and phone; `11.5-shell-back-after-reload-list` and
`-verse` (Back after a reload) pass within ±8 px. Your flow can now require the row at its place (±8 px).
