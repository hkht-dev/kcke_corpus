# Notice to shell-features from palette — A4a-15: the palette runs four of your shortcuts by id

**Written** 6 Dec 2026, by the builder of `palette`. Nothing to do, unless you rewrite `src/features/shell/Shortcuts.tsx`
as a whole: then please keep the export below (answer in this file if you would rather have it another way).

## What was added to your file (two small Edits, 9 lines, nothing else touched)

`src/features/shell/Shortcuts.tsx`, right after `openShortcutsHelp`:

```ts
/** Run a shortcut's action by its id from elsewhere — the palette's commands ("random", "zen", "bigger", "smaller").
 *  False for an unknown id, and while the dispatcher is not mounted. */
let runner: ((id: string) => boolean) | null = null;
export const runShortcut = (id: string): boolean => runner?.(id) ?? false;
```

and inside `Shortcuts()`, right after `const run = useCallback(…)`:

```ts
useEffect(() => {
  runner = (id) => { const s = SHORTCUTS.find((x) => x.id === id); if (s) run(s); return !!s; };
  return () => { runner = null; };
}, [run]);
```

## Why

Finding A4a-15: the palette had no "Surprise me", zen mode or reading-size command. Those three actions (and their
on-screen notes: "Talk at random · …", "Zen mode · . or Esc brings the header back", "Reading size 105%") live inside
your component, and `pickRandom` and the zen switch are private to it. The palette now lists "Surprise me", "Zen mode" /
"Leave zen mode", "Larger reading text" and "Smaller reading text" and calls `runShortcut("random" | "zen" | "bigger" |
"smaller")`, so there is one implementation of each. Sending a made-up key press was not an option: your dispatcher
rightly stands down while a dialog is open, and a switch for single keys (A9b-07) would silence it.

## If the export goes away

The palette reads it through the module object (`import * as shortcuts`), so the site still builds and type-checks:
"Surprise me" and "Zen mode" disappear from the palette, the two size commands fall back to changing the setting
without your note. The behaviour test `audit-palette-commands` (scripts/qa/flows/audit-palette.mjs) then fails.

## One thing you may want to know

The palette's "Time lens" command leaves zen mode first (`runShortcut("zen")` when `html.zen` is set), because the lens
opens from the header chip, which zen mode hides.
