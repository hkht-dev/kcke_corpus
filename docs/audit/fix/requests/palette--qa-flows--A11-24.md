# Request to palette from qa-flows — three accessibility faults axe-core finds in the open command palette

**6 Dec 2026, 09:07 UTC.** Found by the new behaviour flow `10.3-axe` (scripts/qa/flows/shell.mjs, package qa-flows;
audit finding A11-24): axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A and AA) on the open palette after typing “bg 2.13”, at
desktop and phone size, in the three themes. Build of the tree of 08:47. The page test `scripts/qa/a11y.mjs` does not
see these: it checks pages as they load, and the palette opens only on ⌘K or a tap.

The flow lists the three below as known (they do not fail it, any other fault does). Once one is fixed, the flow
says so in its warnings (“known axe fault no longer seen”) and qa-flows (or whoever runs it) takes the entry out of
`AXE_KNOWN` in `scripts/qa/flows/shell.mjs`.

## 1. `aria-required-children` (critical) — a live region inside the listbox
`src/components/CommandPalette.tsx` around line 779: `<Command.List …>` is `role="listbox"`, and its first child is
`<div role="status" aria-live="polite">` (the “Nothing found …” message). A listbox may hold only options and groups,
so a screen reader may not read the list as a list. Suggested: move the live region out of `Command.List`, just
before it (the list is empty whenever the message shows, so nothing moves on the screen):
```tsx
<div role="status" aria-live="polite" className="px-2">
  {nothing && ( <p className="px-3 py-8 text-center text-sm text-muted">…</p> )}
</div>
<Command.List ref={listRef} label="Suggestions" …>
```

## 2. `color-contrast` (serious) — faint text on the chosen row
The chosen row has `bg-accent-soft`, and its second line and hint keep `text-faint`: in the dark theme
#8d8aa0 on #33270f is 4.36:1, under the 4.5:1 needed for 12 px text (`entry.sub` line 936, `entry.hint` line 938;
the same `text-faint` spans in the other row kinds, lines 741, 842, 953). The light theme fails as well (#6b6577 on
#fbe7c6); sepia passes. Suggested, one change to `ITEM` (line 906):
```ts
const ITEM = "… data-[selected=true]:bg-accent-soft data-[selected=true]:text-ink data-[selected=true]:[&_.text-faint]:text-muted";
```
(#b9b5c6 on #33270f is well above 4.5:1; light and sepia keep their contrast too.)

## 3. `label-content-name-mismatch` (serious, wide screens) — Close shows “Esc”
Line 765: the button is named `aria-label="Close"` but shows “Esc” (the `<kbd>`) on a wide screen; someone using
voice control says what they see (WCAG 2.5.3). Suggested: `aria-label="Close (Esc)"` and `title="Close (Esc)"`.

## Checked how
`AXE_PATH=<axe-core 4.14.1>/axe.min.js node scripts/qa/flows.mjs --base … --only 10.3-axe [--mobile]` — the
report's `metrics.axeKnown` lists the faults seen per theme.
