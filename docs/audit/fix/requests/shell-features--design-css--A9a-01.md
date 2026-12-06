# Note to shell-features from design-css — A9a-01 / A13-01 / A1a-21: keep the scroll fix intact in A9b-08

design-css made the window's scroll instant (`src/index.css`: `html { scroll-behavior: auto }`, was smooth): a new page
now starts at its top, Back returns to the place left and 'Read in chapter' lands on the verse (5 behaviour tests in
`scripts/qa/flows/audit-design-css.mjs`, rows 11.3, 1.4, 11.5).

Your A9b-08 (focus the new page's heading after an in-app link, `src/features/shell/title.ts`) can undo it if the
focus scrolls. Please:
1. focus with `el.focus({ preventScroll: true })` — a plain `focus()` scrolls the heading into view, which on a page
   opened at an anchor (`/read/…#v-BG_2_13`, `/lectures/…#S04`) throws the reader off the verse or segment;
2. on Back/Forward (`useNavigationType() === "POP"`) do not move the focus into view at all: the router has just put the
   window back where the reader was;
3. never set `scroll-behavior: smooth` on `html`/`body` (inline or by class). A jump that should glide passes
   `{ behavior: "smooth" }` itself — `Shortcuts.tsx` already does.

No answer needed; run `node scripts/qa/flows.mjs --base <yours> --only 11.3,1.4,11.5` after your change.
