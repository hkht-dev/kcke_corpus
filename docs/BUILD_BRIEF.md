# Vāṇī Atlas — builder brief (read fully before touching anything)

This is the brief every builder (a person or an AI agent) follows. The **current rules** come first; the older wave
addenda further down are kept for their reference material and are marked where they are out of date.
Where things stand and what is being built: `HANDOFF.md` (repository root). Design rules: `docs/DESIGN_RULES.md`.

## What this is
A React 19 + TypeScript + Vite + Tailwind v4 single-page app in this repository that presents the complete teachings
of Śrīla Prabhupāda (20,301 verses, 3,854 talks, 6,582 letters, 402 book chapters, 1,566 songs) plus an AI-extracted
knowledge layer ("stage 4"). It is published on Lovable behind a sign-in lock: only readers an administrator has
approved see anything. The owner (BBT) wants a site "the world has not seen": modern, precise, beautiful, with rich
visualisation. Every defect removed and every rough edge polished is visible to them at the next release.

## Hard rules
1. NEVER alter, move or delete anything under `public/corpus/stage3/` or `data/stage4/` (byte-for-byte mirrors of the
   source repository). Never edit generated data by hand (`public/index/**`, `public/kg/**`, `public/pagefind/**`) —
   change the generator script instead, and only if your task says the script is yours.
2. Stay inside the folders your task gives you. Other builders edit other folders at the same time. If a fix needs a
   file outside your area, make the smallest possible change and list it in your hand-back.
3. `src/` must type-check at every step: write an export before the import that needs it; run
   `npx tsc --noEmit -p .` (≈5 s) after every multi-file change. Releases are made from whatever the tree holds at a
   moment when it type-checks — a broken tree blocks every release. When many builders work at once the coordinator
   may run one shared check (`scripts/ops/tsc_loop.sh`); read its latest result with
   `LOCK_DIR=<the coordinator's lock folder> bash scripts/ops/tsc_status.sh <your folder>`.
4. Builders do NOT run git commands that write (no add/commit/push/stash/checkout/reset). The coordinator commits
   (`scripts/ops/savepoint.sh`) and releases (`scripts/ops/wait_and_release.sh`, `docs/RELEASING.md`).
5. Do NOT start `vite dev` servers (file-watcher limits). Test on a production build:
   `BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir <your scratch>/dist --emptyOutDir` (≈3 s; Vite 8 allows
   one build of this project at a time and otherwise stops with "Found another Vite build process" — a build into
   your own scratch folder may add `--bypass-lock`), then
   `node scripts/qa/serve.mjs --dist <your scratch>/dist --port <your port>` (serves public/ and data/stage4 next to
   the build, SPA fallback) and drive it with Playwright (`require('playwright')`; `chromium.launch()`; never install
   Playwright). Kill your own server when done; never kill a process you did not start.
6. Scratch files go into your own scratch folder — never into the repository.
7. The lock: QA builds have no login backend configured, so the gate is open there (intended). Do not touch
   `src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*`, `lovable/**`
   or `supabase/**` unless your task names them.
8. Wording and tone: this is sacred literature. Plain, respectful, exact. Names with diacritics exactly as in the data
   (Śrīla Prabhupāda, Kṛṣṇa, Bhagavad-gītā). No invented quotes, no paraphrase presented as quotation. Anything from
   the knowledge layer is "AI-extracted, pending review" and stays labelled so (`<KgNotice/>`).
9. Privacy: never put a person's e-mail address, a key, a token or a password into the repository, a log that is
   committed, or a request to an outside service.

## How to work
- Use the app like a demanding reader: click everything in your area, use the keyboard, resize to 375 px, switch the
  three themes (class on `<html>`: dark | light | sepia; the reader's choice is in localStorage `vani-prefs`), open
  deep links, go back and forward. Watch the console: zero errors is the bar.
- Fix what you find, in your area, at the root cause; re-test the fix in the browser. Prefer ten solid fixes to one
  new feature — unless your task asks for a feature.
- Design system: `src/index.css` (tokens `--bg --surface --raised --ink --muted --faint --line --accent …`; its first
  line must stay exactly `@import "tailwindcss";`), shared UI in `src/components/ui.tsx`, shell in
  `src/components/shell`, helpers in `src/lib` (`data.ts` loaders, `refs.ts` ids and links `to.*`, `types.ts`). Reuse
  them; do not re-invent buttons, cards, tabs, dialogs. `docs/DESIGN_RULES.md` is binding (one colour per
  collection, one heading/label scale, one card, one primary button per view, `grid-cols-1` on every responsive grid,
  44 px controls and 12 px text on phones, charts with title + unit + legend on linear scales).
- Data loads through `getJSON()` in `src/lib/data.ts` from `/index/**`, `/corpus/stage3/**`, `/kg/**`,
  `/corpus/stage4/**`. Field meanings: `src/lib/types.ts`, `src/lib/kg.ts`, `src/lib/stage4.ts`.
- Whole-app smoke test: `node scripts/qa/smoke.mjs --base http://127.0.0.1:<port> [--only /a,/b] [--themes dark,light,sepia] [--mobile] [--shots] --out <scratch>/r1`.
  Run it for your routes before you hand back; all must pass. New pages: add them to its route list.
- Other probes: `scripts/qa/phone_overflow.cjs` (what sticks out at 375 px), `scripts/qa/shots.cjs` (screenshots),
  `scripts/qa/chunkgraph.py` (what a built entry pulls in), `scripts/qa/liveprobe.cjs` (the published site, signed out).

## Hand-back (your final message — it is all the coordinator sees)
- What you verified in a real browser on the real data (routes × themes × widths × interactions), stated exactly.
- Defects found → fixed (file, one line each); defects found → NOT fixed (why).
- Files changed (full paths). Anything outside your area, flagged.
- What you did NOT verify. No optimism: "not checked" is a useful answer.
- Suggestions worth building next (short).

---
# Reference material from the earlier waves

Kept for the data, UI and design sections. **Out of date:** the site is no longer public (it is locked); `package.json`
may now be changed by the coordinator; stage 4 is mirrored inside this repository at `data/stage4/` (served at
`/corpus/stage4/…`), not outside it; `--c-convo` is now `--c-songs`; builders do not commit.

## Wave 1 brief
A public website showcasing Śrīla Prabhupāda's complete teachings (stage-3 corpus): 20,301 verses (BG, SB, CC, ISO, NOI),
3,854 lectures/conversations (1966–77), 6,582 letters (1947–77), 402 chapters of 17 prose books. The owner (BBT) wants a
site "the world has not seen": beautiful, deeply interconnected, richly visualised, fast, mobile-first.

## Hard rules (wave 1 — superseded by the current rules above)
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
- The browser tab title is set automatically (`src/features/shell/title.ts`: the page's name in the site menu, else
  its `main h1` with what places it); a page that needs another title calls `usePageTitle(…)` from that file.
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
- Stage-4 raw files are mirrored inside this repository at `data/stage4/` (read-only, like stage 3; served at
  `/corpus/stage4/…`, helpers in `src/lib/stage4.ts`). An earlier wave named a temporary copy in a session's scratch
  folder here; use the mirror instead.
