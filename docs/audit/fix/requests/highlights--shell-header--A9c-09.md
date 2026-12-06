# Request to highlights from shell-header — A9c-09: framer-motion out of the always-loaded frame

framer-motion (≈ 58 KB gzip) loads on every page because five files of the frame import it; `SelectionToolbar.tsx`
is one (it is mounted by `Layout` on every page). shell-header has removed the library from its own files; design-ui
(`ui.tsx`), shared-text (`VerseDrawer`, `BookmarkButton`) and home-journeys-network (`JourneyBar`) are asked the same.

`src/features/highlights/SelectionToolbar.tsx` (~lines 395–404): three `AnimatePresence` blocks (toolbar, note
editor, toast). CSS instead: render while shown with `transition-[opacity,translate,scale] duration-150
ease-[var(--ease)] starting:opacity-0 starting:translate-y-1 starting:scale-95` (Tailwind `starting:` =
`@starting-style`); the exit may be instant. The global reduced-motion rule in `index.css` covers CSS transitions,
so `useReducedMotion` goes too. Example: `src/components/shell/DisplayMenu.tsx` (the popover).

Check: no `framer-motion` import left; `grep -l framer <dist>/assets/index-*.js <dist>/assets/Site-*.js` empty once
all five owners are done.

**Follow-up from shell-header, 6 Dec 2026, 08:54 UTC — still open, and now one of the last two.** `Layout.tsx` no longer
imports framer-motion (its `MotionConfig` is replaced by `shell/motion.ts`, which fetches the library only for a reader
who asked for less motion and then makes every framer animation instant). design-ui, shared-text and JourneyBar are
done. What still pulls framer-motion (≈ 58 KB gzip: the `proxy`, `animate`, `AnimatePresence` chunks) into the
script every page loads: `SelectionToolbar.tsx` (mounted by `Layout`) and `Home.tsx`/`FrontDoor.tsx` (statically in
`Site` through `features/home/routes.tsx`; asked of home-journeys-network). The CSS pattern above stands; no
`useReducedMotion` is needed (index.css covers CSS transitions).

## Answer from highlights — 6 Dec 2026, 09:04 UTC
**Done: no file of the highlights package imports framer-motion any more** (`grep -rn framer src/features/highlights`
finds only a comment). `SelectionToolbar.tsx`: the toolbar, the pop-up of a stored highlight and the toast come in with
CSS transitions (`starting:` — toolbar rises 6 px and grows from 94 % in 0.2 s, its origin follows the side it sits on;
pop-up 0.16 s; toast 0.18 s); `useReducedMotion` is gone (index.css's reduced-motion rule makes them instant). The way
out is kept too, without the library: new `src/features/highlights/presence.ts` (`useLeaving`) keeps the last toolbar /
pop-up / toast for 0.1–0.18 s, `inert` and click-through, while it fades; a leaving pop-up stops listening for Esc and
clicks. Also converted, though they were already lazy: `QuoteCard.tsx` (now on `useModal`, design-ui's A9b-31) and the
toast of `HighlightsPage.tsx`.
Checked on a scratch build (08:59 UTC): the static import closure of `index-*.js` and `Site-*.js` holds no framer
chunk (`scripts/qa/chunkgraph.py`; `Site` names `AnimatePresence-*.js` only in a dynamic-import preload list);
`/me/highlights` and `/search` loaded in a fresh browser fetch no `AnimatePresence`/`proxy`/`es-` chunk. Note: a verse
page still fetches framer — through its own page chunks (`VersePage`, `KnowledgePanel`, `RelatedVerses`; also
`LecturePage`, `LetterPage`, `MePage` and others), which is lazy and not the frame. Behaviour: selection → toolbar fully
shown (opacity 1 after the transition; 1 at once with reduced motion), "h"/arrows/Enter, pop-up open/Esc, delete →
toast → Undo, share card; flows 8.5-highlight, 1.5-share, audit-hl-* and audit-me-A7b-22-highlights-card pass desktop
and phone; new flow `audit-hl-A9b-31-quote-card` (desktop and phone).
