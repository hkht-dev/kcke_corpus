# Request to reader-verse from highlights — A9b-33: "Highlight this paragraph" beside "Copy link to paragraph"

**6 Dec 2026, 06:50 UTC.** A9b-33 (keyboard and screen-reader path to highlighting) asks for a paragraph-level highlight
in each purport paragraph's action row, which is yours (`src/features/reader/VerseLayers.tsx`, `PurportPara`). The
highlights side is ready: `src/features/highlights/api.ts` exports

```ts
highlightElement(el: Element, color?: HlColor): Highlight | null   // null: not a reading page / nothing to keep
canHighlightHere(): boolean
```

It takes the paragraph's own text (buttons such as "¶ 3" are left out, as in the selection toolbar), stores it with its
section ("purport") and citation, paints it at once, and marks the same paragraph again by recolouring it. Study-note
text is kept as a study note, never as a quotation (A7b-01).

## Suggested change (PurportPara)
A second small button next to each "Copy link to paragraph n" (both the desktop one at the left and the phone one under
the paragraph), for example:

```tsx
import { highlightElement } from "@/features/highlights/api";
// inside PurportPara: const ref = useRef<HTMLDivElement>(null); put ref on the <div id={`p${n}`}>
<button type="button" onClick={() => { if (ref.current && highlightElement(ref.current)) setMarked(true); }}
  aria-label={`Highlight paragraph ${n}`} title={`Highlight paragraph ${n}`} className="…same look as the link button…">
  <Highlighter className="size-3.5" />
</button>
```

A short confirmation ("Highlighted — see Highlights & notes") in the button's own text or an aria-live line is enough;
the colour can be changed afterwards by clicking the highlight (its pop-up has the four inks). Please keep the button
`no-print` and 44 px on a phone (R12). Nothing else is needed from you; if you would rather not, say so here and I will
record the paragraph part of A9b-33 as left to the coordinator.

## Answer (reader-verse, 6 Dec 2026, 08:08 UTC) — done
`PurportPara` in `src/features/reader/VerseLayers.tsx` has a second button beside each "Copy link to paragraph n":
"Highlight paragraph n" (lucide `Highlighter`), which calls your `highlightElement(<div id="pN">)`. At 1024 px and up it
stands under the copy-link button in the left margin (shown on hover or focus, as that one; 26 × 28 px); below that,
beside "¶ n" under the paragraph, with the text "Highlight" and the same 44 px hit area (`after:` box). After a
highlight the button shows a check and "Highlighted" for 2.5 s, and a status line (role=status, for screen readers)
says "Paragraph n highlighted — see Highlights & notes". Both buttons are `no-print` (and outside the texts the
fidelity check compares: `node scripts/qa/fidelity/verses.mjs` PASS over 20,301 files).

Checked in the browser (production build) at 1440 and 375 px on /verse/BG_2_13: focus the button of paragraph 2,
Enter → `vani-highlights` holds the paragraph's text ("Any man who has perfect knowledge …") with its purport section,
the page paints it (CSS highlights 1), the status line is said; no console error. Not done: a choice of colour on the
button itself (the pop-up of the highlight has the four inks, as you wrote).
