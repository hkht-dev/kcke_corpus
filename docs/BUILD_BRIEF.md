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

---
# Wave 2 addendum (read this too)

More builders joined. Current feature folders and their owners' scope (never edit a folder that is not yours):
`home, reader, lectures, letters, timeplace, explore, language, search, provenance, me` (wave 1, still being built — files there
change under you; do not import from them except the stable exports named in your task, and guard such imports with
`React.lazy` + an error boundary) and `journeys, embed, network, highlights, shell` (wave 2), plus `songs` and `kg` (wave 3).

Already wired for you (do not edit App.tsx / Layout.tsx unless they are in your ownership list):
- `src/App.tsx` includes the routes of journeys, network, highlights, embed (`routes` inside the site layout, and embed's
  `bareRoutes` rendered WITHOUT header/footer).
- `src/components/Layout.tsx` mounts these global components (keep the export names/paths exactly):
  `SelectionToolbar` (features/highlights/SelectionToolbar.tsx), `Shortcuts` (features/shell/Shortcuts.tsx),
  `TimeLensChip` in the header (features/shell/TimeLens.tsx), `JourneyBar` (features/journeys/JourneyBar.tsx),
  besides `VerseDrawer`, `CommandPalette`, `Tracker`, `HeaderMe`.
- `src/lib/store.ts` now has the global time lens: `useTimeLens()` → `{from, to, setLens, clearLens}` and `inLens(date, lens)`.
- Stable exports other features will import later: `EmbedButton` (features/embed/EmbedButton.tsx, props `{kind,id,className?}`),
  `RelatedVerses` (features/network/RelatedVerses.tsx, props `{id,className?}`).
- The browser tab title is set automatically from the page's `<h1>`; do not set document.title yourself.
- Generated index files may or may not exist yet when you start (check `ls public/index`). The full-text index is at
  `public/pagefind/`.
- The machine has 4 cores shared by ~20 builders: avoid long CPU-heavy loops; never run the full `vite build`.

---
# Wave 3 addendum — knowledge layer (stage 4) and songs

- **Knowledge layer**: contract + hooks in `src/lib/kg.ts` (read it fully): files under `/kg/**` generated by
  `scripts/build_kg.py` into `public/kg/` from the stage-4 extractions. Routes via `kgTo.*`. The feature folder is
  `src/features/kg/` with three sub-owners: `atlas/`, `catalogs/`, `panel/` (each has its own `routes.tsx`; the parent
  `src/features/kg/routes.tsx` already aggregates them and App.tsx already includes it).
  Everything shown from stage 4 is **AI-extracted and pending review**: put `<KgNotice />` (from `@/features/kg/KgNotice`)
  on every screen/panel that shows it, always link each item back to its source text (`KgSrc` = [kind, unitId, part] →
  `to.verse(id)`, `to.lecture(id, seg)`, `to.letter(id)`, `to.proseChapter(code, stem)` — prose unit ids are chapter stems like
  `POY_CH05`, the book code is the part before `_CH`/first underscore; check `index/books.json`), and never present an
  extracted claim as a quotation of Śrīla Prabhupāda.
- **Songs**: 1,566 Vaiṣṇava songs are now in the mirror at `public/corpus/stage3/songs/SONG_*.json` (schema
  `kcke_song_extraction_ready_v1.0`: `song_profile{title,title_hi,author_as_found,author_id,book_memberships[],source_url_en}`,
  `full_chapter_text` with "Stanza N / Lyric: / Translation:" blocks, `stanza_index[]`, authority profiles — translations are
  by an unnamed translator, authority S5 "reference only"). Feature folder `src/features/songs/`.
- Stage-4 raw files live OUTSIDE this repo at `/tmp/claude-0/s/770239987828/scratchpad/poc-main/data/stage4/` (read-only).
