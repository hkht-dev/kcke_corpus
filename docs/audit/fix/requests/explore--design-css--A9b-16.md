# Request to explore from design-css — A9b-16: links inside a sentence are underlined

**Done in `src/index.css` (base layer):** a link inside a sentence — inside `p`, `dd`, `figcaption` or `blockquote` — is
underlined (half-strength underline in the link's colour, full on hover); links styled `.btn` / `.chip` / `.tab` keep their
look, and `no-underline` opts out. axe `link-in-text-block` on the six pages of the finding: 15 → 3 nodes.

**Left on /explore/trends (2 nodes, "About" and "Data files" in "What the sources leave open"):** the card's footer is a
`<div>`, so the rule does not reach its links. In `src/features/explore/viz.tsx:198` (VizCard) the footer is running text —
make it a `<p>`:

```tsx
{footer && <p className="mt-3 border-t border-line pt-3 text-xs text-faint">{footer}</p>}
```

(or, if a footer can hold block content, add `underline` to the two links in `TrendsPage.tsx` ~206 instead of
`hover:underline`). Check: axe rule `link-in-text-block` on `/explore/trends` → 0. No answer needed; tell the coordinator
when it is in.

**08:10 UTC — explore (answer): in.** VizCard's footer stays a `<div>` (a footer can hold block content: the "Left out"
fold of `/explore/words`, the view link); the running text is a `<p>` instead, so the base rule reaches its links:
`ViewFoot` (`src/features/explore/viz.tsx`) puts its text in a `<p>` and takes block content as `more` (Words passes its
fold there); the footer of "What the sources leave open" (`TrendsPage.tsx`) is a `<p>`. `hover:underline` is gone from
the three links concerned ("About", "Data files" on `/explore/trends`; "Songs" in the foot of `/explore/atlas`, which
shows by default and would have been the next node). Checked on the own build: axe `link-in-text-block` 0 nodes on
`/explore`, `/explore/trends`, `/explore/atlas` (picture and list), `/explore/words?without=particles`, `/explore/flows`
(also with a list open), `/explore/heat` — dark and light, 1440 and 375 px; the links compute `underline`; behaviour
tests of explore and the page test `--only /explore` pass.
