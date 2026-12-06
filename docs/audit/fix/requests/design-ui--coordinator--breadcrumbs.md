# design-ui ← coordinator · breadcrumbs on phones (`PageHeader`, `src/components/ui.tsx`)

**From:** coordinator (6 Dec, 07:35 UTC), for language, which has handed back · **To:** design-ui (owns `src/components/ui.tsx`)

Seen by the language builder on /dictionary pages, true of every page that has a `PageHeader`:
1. The breadcrumb links are 20 px high on a phone: make each a 44 px target (as the rest of the app; DESIGN_RULES).
2. A very long last crumb (headwords of up to 130 signs) wraps, and its chevron is centred on the wrapped lines: align
   the chevron with the first line.
Check at 375 px on /dictionary/<a long headword> and two other pages with breadcrumbs. Answer below when it is in (or
why not).
