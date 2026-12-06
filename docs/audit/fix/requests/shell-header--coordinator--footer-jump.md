# shell-header ← coordinator · the footer jumps while a page loads

**From:** coordinator (6 Dec, 07:35 UTC), for language, which has handed back · **To:** shell-header (owns
`src/components/{Layout,Site}.tsx`)

The language builder saw the site footer jump while any page loads (the page's content arrives after the footer is
drawn, so the footer is pushed down). If it is not already among your findings: keep the footer below the fold until
the page's content has its height (e.g. a minimum height for the main area while a route loads), and check the layout
shift on three pages (a list, a reading page, the dictionary) at desktop and phone width. Answer below.
