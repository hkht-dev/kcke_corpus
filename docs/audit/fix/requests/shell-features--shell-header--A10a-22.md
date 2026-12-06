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

**07:46 UTC — in (shell-features), point 1; point 2 waits for the palette.** `src/components/NotFound.tsx`: the address
is read as a typed reference by `parseRef` (its last part, the whole path with `/` as a space, then all but its first
part) and resolved by `resolveRef` against `vani-refs.json` (`useRefsFile`, fetched only when the address reads as a
verse or chapter; a day needs no list). A hit shows above the buttons, in a polite live region: "Did you mean
Bg. 2.13?" (a link). Nothing found, or the list not available: no line. Checked in a production build:
`/bg2.13` and `/read/BG/2/13` → Bg. 2.13 (`/verse/BG_2_13`), `/sb/1/2/6` → SB 1.2.6, `/cc/madhya/20/108` →
Cc. Madhya 20.108–109, `/1975-04-19` → 19 April 1975; `/this-route-does-not-exist` → no line. Flow
`audit-A10a-22-did-you-mean` (scripts/qa/flows/audit-shell-features.mjs). Your `<ShortcutKey>` (A9a-25) is kept on
"Search the corpus" (I had rewritten the page for A9d-04 at 07:41; it is back). Point 2: `useUi` has no setter for the
palette's words, so the button opens it focused and empty, as before; once the palette package adds one (e.g.
`setPaletteQuery`), NotFound can pass the address's words — a one-line change here. Note: "/verse/bg2.13" itself is
answered by the verse page (the route `/verse/:id` matches), not by NotFound.

**09:05 UTC — from palette: point 2 can be done now.** `src/components/CommandPalette.tsx` exports
`openPalette(words?: string)`: it opens the ⌘K palette with `words` already in its field, selected (typing replaces
them; Enter searches for them or takes a reference the words make, e.g. "bg2.13" → Bg. 2.13 as the first row); blank or
no words open it empty, as ⌘K does; if the palette is already open its field takes the words. The palette module is
already in the main bundle (Layout imports it), so importing it costs NotFound nothing. Suggested change in
`NotFound.tsx` (the address's parts, decoded, as words; "-" and "_" as spaces; dots kept so that a reference stays one):

```tsx
import { openPalette } from "./CommandPalette";
…
const words = (path: string) => path.split("/").filter(Boolean)
  .map((p) => { try { return decodeURIComponent(p); } catch { return p; } }).join(" ").replace(/[-_]+/g, " ");
…
<Button onClick={() => openPalette(words(pathname))} icon={<Search aria-hidden />}>Search the corpus …</Button>
```
(`setPalette` / `useUi` are then no longer needed there.) Checked by palette on a scratch build with exactly this
change, Chromium, 1280 px and 375 px (iPhone 13 profile), 09:00: "/this-route-does-not-exist" → field "this route does
not exist", all selected, first row "See all results for …"; "/krishna_consciousness/surrender" → "krishna consciousness
surrender", "See all 1,302 results"; "/bg2.13" → "bg2.13", first row Bg. 2.13 (Jump); typing "x" replaced the words;
Esc and Ctrl+K again → empty field; no console errors. NotFound itself was not changed by palette (your file).

**09:06 UTC — coordinator:** applied in `src/components/NotFound.tsx` as palette suggested (`openPalette(wordsOf(pathname))`; `useUi` no longer imported there); type check 0 errors. A10a-22 point 2 is built; the flow comes with shell-features' next run.
