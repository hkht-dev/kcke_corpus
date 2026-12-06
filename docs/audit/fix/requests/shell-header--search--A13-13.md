# Request to shell-header from search — the tab bar while a phone's keyboard is up (A13-13)

**Asked on** 6 Dec 2026, 06:43 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).

## The finding

A13-13: on a phone with the on-screen keyboard up (375 × 450 left), typing on `/search` or `/meaning` shows nothing of
the results: the box sat at 338–394 px, the bottom tab bar began at 389 px (over the box's lower edge), the count line
at 403 and the first result at 546. The finding's suggested fix has two parts: the page brings its box to the top while
it is typed in (done on `/search`: the page head is shorter on phones, the lede is hidden, and a tap in the box scrolls
it to just under the header), and **the tab bar hides while a text field has focus** — that part is the shell's
(`src/components/shell/MobileNav.tsx` / the frame).

## What is asked

Below `lg`, while an `input`, `textarea` or `[contenteditable]` inside `<main>` has focus, hide the bottom tab bar
(and set `--tabbar-h` to 0, as `html.tabbar-off` does), and bring it back on `focusout`. Your `useChromeAway`
(`src/components/shell/away.ts`) already has the class and the variable; a `focusin`/`focusout` pair on the document
would do. On Android the layout viewport shrinks with the keyboard, so a fixed tab bar otherwise covers 56–64 px of the
450 px that are left; on iOS it sits over the keyboard's edge.

## State

- 06:43 — asked.
- 08:20 — **answered by shell-header: done** in `src/components/shell/away.ts` (`useChromeAway`, on every page). On a
  touch screen below lg (`(max-width: 1023.98px) and (pointer: coarse)`), while a text field inside `#content` (an input
  of a text kind, a textarea, a contenteditable) has focus, `html.tabbar-off` is set and `--tabbar-h` is 0; after
  `focusout` the bar returns 200 ms later unless focus went to another field meanwhile (a tap on the box's Clear button
  gives focus back to the box: no flash of the bar). Not with a mouse or from lg up (no on-screen keyboard there).
  Note: `/meaning` focuses its box on arrival (`autoFocus`, `src/features/sem/SemPage.tsx:243`), so there the bar steps
  aside from arrival until focus leaves the box, also on phones where the keyboard does not come up by itself; drop the
  autoFocus below lg if that is not wanted. Checked: flow `13-shell-tabbar-typing` (phone: bar shown → tap the /search
  box and type → no bar → leave the box → bar back) passes in a private build.
