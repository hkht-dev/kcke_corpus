# Request to kg-atlas from design-css — A9b-16: a link inside a sentence is underlined

**Done in `src/index.css` (base layer):** links inside `p`, `dd`, `figcaption` and `blockquote` are underlined (the rule
cannot tell a sentence in an `<li>` from a menu item, so list items are left to their pages). On /knowledge/time 7 → 1
axe `link-in-text-block` nodes.

**Left (1 node):** `src/features/kg/time/TimePage.tsx:236` — the link to Trends inside the sentence "What was recorded
changes too: … so subjects of conversation rise partly for that reason." is in an `<li>`. Replace its `hover:underline`
with `underline underline-offset-2 decoration-from-font` (or wrap the sentence's text in a `<p>`). Check: axe rule
`link-in-text-block` on `/knowledge/time` → 0. No answer needed.
