# Vāṇī Atlas — shared build brief (read fully before coding)

A public website showcasing Śrīla Prabhupāda's complete teachings (stage-3 corpus): 20,301 verses (BG, SB, CC, ISO, NOI),
3,854 lectures/conversations (1966–77), 6,582 letters (1947–77), 402 chapters of 17 prose books. The owner (BBT) wants a
site "the world has not seen": beautiful, deeply interconnected, richly visualised, fast, mobile-first.

## Hard rules
- Repo: /home/user/kcke_corpus. Several agents work here AT THE SAME TIME. Only create/edit files inside the folders you own
  (given in your task). Never edit: package.json (all deps are installed — use them; do not `npm install`), src/App.tsx,
  src/lib/*, src/components/ui.tsx, RichText.tsx, Layout.tsx, src/index.css, public/corpus/** (untouched source mirror), or
  another feature's folder. If you need a shared helper, put it in your own folder.
- Do not commit, push, or run `vite build` / dev servers that hold ports for long (a quick `npx vite --port <random>` + Playwright
  screenshot check is fine, kill it after). Type-check ONLY your files: `npx tsc -b --noEmit 2>&1 | grep "src/features/<yours>"`
  (other agents' in-progress errors are not yours).
- Register pages by editing ONLY your feature's `src/features/<name>/routes.tsx` (exports `routes: RouteObject[]`; use
  `React.lazy` + `<Suspense fallback={<Loading/>}>` for heavy pages such as three.js/d3 ones).
- Stack: React 19 + TypeScript + Vite 8 + Tailwind v4 (tokens in src/index.css) + react-router 7 + TanStack Query +
  framer-motion + d3 (+ d3-sankey, topojson-client, world-atlas) + globe.gl/three + cmdk + lucide-react + zustand +
  @tanstack/react-virtual + date-fns + html-to-image + @supabase/supabase-js. Import alias `@/` = src/.

## Data
- READ `src/lib/types.ts` (the index contract + raw file shapes), `src/lib/data.ts` (ready-made hooks: useManifest,
  useLectures, useLetters, useVerse, useXref, usePlaces, useDays, …), `src/lib/refs.ts` (ids, labels, `to.*` route builders —
  ALWAYS build links with `to.*`, `rawPath`, `fmtDate`, `catLabel`, `fold`), `src/lib/store.ts` (usePrefs, useUi).
- Generated indexes are served at `/index/**` (being generated right now by a parallel agent into public/index/ — files may
  not exist yet; code against the types, handle loading/error states gracefully, and test once files appear).
- Original files are served untouched at `/corpus/stage3/**` — you can inspect real examples on disk under
  public/corpus/stage3/ to learn exact shapes (e.g. lecture `segments[].speaker_turns[]`).
- Corpus text uses light markdown (`*italic*`, `**bold**`) — render with `<RichText text=…/>` / `<Inline/>` from
  `@/components/RichText` (auto-links scripture citations). `<VerseRef id>` opens a verse in the global side drawer.
- Large lists (thousands of rows) must be virtualised (@tanstack/react-virtual) and filter instantly.

## Shared UI
- `@/components/ui`: Page, PageHeader (crumbs/eyebrow/title/lede/actions), Loading, ErrorState, Empty, Stat, Chip, nf, compact.
- `@/components/BookmarkButton` — `<BookmarkButton kind id title href />` put it on every item page header.
- Every item page should have a small "View source JSON" link → `to.source(<path relative to corpus/stage3>)`.

## Design language
- Warm manuscript-meets-observatory look. Use the theme tokens only (bg-bg, bg-surface, bg-raised, text-ink, text-muted,
  text-faint, border-line, text/bg-accent, bg-accent-soft, text-accent-ink) and collection colours (verses, lectures, letters,
  books, convo → e.g. `text-lectures`, `bg-letters/15`; in SVG/canvas read CSS vars `var(--c-verses)` etc.). Must look right in
  light, sepia and dark themes (default dark) — never hard-code greys/whites.
- Fonts: `font-display` (Fraunces) headings, `font-serif` reading text (`.prose-reading`), `font-sans` UI, `.deva` Devanagari.
- Generous spacing, rounded-2xl cards (`.card`), subtle framer-motion entrance/hover, tabular-nums for numbers. Mobile first;
  everything usable at 375px. Keyboard accessible, aria-labels on icon buttons, respect prefers-reduced-motion.
- Charts: label axes, tooltips on hover, legends, responsive (ResizeObserver / viewBox), clickable marks navigate into the corpus.
- No lorem ipsum, no fake data: everything comes from the indexes / raw files.

## When done
Reply with: files created, routes registered, anything unfinished, and any index fields you found missing or wrong.
