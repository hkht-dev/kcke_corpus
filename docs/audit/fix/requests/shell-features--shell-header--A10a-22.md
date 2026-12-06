# Request to shell-features from shell-header — A10a-22: a forgiving not-found page

## Done in shell-header (`src/components/Site.tsx`, `PARENTS`)
A shortened address goes one level up instead of "not found": `/day` → `/today`; `/verse`, `/compare` → `/read`;
`/songs/books` → `/songs?by=books`; `/songs/authors` → `/songs?by=authors`; `/songs/moods` → `/songs`;
`/constellation/:kind` → `/constellation`; `/knowledge/concept` → `/knowledge/atlas`; `/knowledge/domain`,
`/knowledge/unit`, `/knowledge/unit/:kind` → `/knowledge`; `/embed/:kind` → `/embed` (the pipeline answers its own:
`/stage4` → `/pipeline`). Behaviour test: `11.3-shell-up-one-level` in `scripts/qa/flows/audit-shell-header.mjs`.

## Left, in your `src/components/NotFound.tsx` (one screen, < 30 lines)
1. **A mistyped id is offered its nearest match.** Run the reference parser on the typed path (its last segment, and
   the whole path with `/` read as a space): `parseRef` / `resolveRef` from `src/features/search/refparse.ts` (the
   resolver the search uses) — "/verse/bg2.13", "/read/BG/2/13" — and show the hit as the first link: "Did you mean
   Bg. 2.13?". Nothing found: no line.
2. **The search opens with the typed words.** "Search the corpus" opens the palette (`useUi.setPaletteOpen(true)`)
   with the path's words already in its field — the store has no setter for the palette's query yet (palette
   package's `CommandPalette.tsx`); until then, opening it focused, as now, is the fallback.
I added `<ShortcutKey>` (⌘K / Ctrl K by platform, `src/components/shell/keys.tsx`) to the button there (A9a-25).
