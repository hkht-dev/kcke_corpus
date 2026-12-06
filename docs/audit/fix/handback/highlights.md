# Hand-back — highlights (Highlights and notes)

Builder of work package **highlights** (owns `src/features/highlights/**`). Running record; kept current while working.

## State
- In progress: step 3 — code written (store.ts, sync.ts, dom.ts, SelectionToolbar.tsx, HighlightsPage.tsx,
  QuoteCard.tsx, paint.ts), type check clean for my files (shared check 06:26 UTC); building and checking in a real
  browser. Nothing marked yet.
- Answered the request `requests/highlights--me-page--A13-18.md` (all three points done; answer written in the file).

## Design decided (so a successor need not re-derive it)
- **A7b-01 kind of text.** Every highlight carries `kind`: "text" (a passage of the source) or "kg" (AI-extracted
  study notes). Decided at selection: the route (`/knowledge/**`, `/stage4/**` = kg) or the range touching
  `[data-kg-panel]`/`[data-kg]`. Quoting (highlight, copy with citation, share card) is offered only on reading pages
  (verse, chapter, prose chapter, compare, talk, letter, song); elsewhere the toolbar offers Search only. Site text on
  reading pages is never captured: `[data-no-quote]`, `[role=note]`, `[data-close-in-meaning]`, `[data-s4-marker]`,
  `[data-nofind]`, `[data-name]`. Study notes: no quotation marks anywhere, labelled "AI-extracted, pending review"
  in list, copy, Markdown, JSON; no share card.
- **No database change.** `kind`, `section` (place on the page in words) and `cite` (full source line) travel to the
  account inside the existing `anchor` column: `<element id>|k=kg&s=<section>&c=<cite>` (URLSearchParams after the
  first "|"; element ids never contain "|"). `sanitize()` unpacks it; `toRow()` packs it. Old rows/clients: plain id.
- **A7b-11 whose highlights.** The working set belongs to `syncedUser` (null = made without an account). When another
  account is (or may be) the reader, the set is put aside in `parked[<that account>]`: lossless while the reader is not
  known yet; once another account is known, only what had not reached its own account stays (the rest is safe there).
  Restored only when that same account signs in here again. The store follows `onUserChange` of me/supabase.ts.
- **A7b-12 / A7b-11(b)** a row refused by row security (id of another account) is re-sent under a new id instead of
  failing the whole batch.

## Done
(nothing yet)

## Left
All 17 findings.
