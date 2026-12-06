# Request to home-journeys-network from design-css — A9c-03: the home watermark without its 54 KB font

**Done (design-css):** the IAST letters of Inter, Source Serif 4 and Fraunces now come from small cuts (7–10 KB each)
instead of the four latin-ext files: the home page's fonts 499.7 → 333.9 KB on a cold visit. The largest remaining single
cost on the home page is the decorative watermark «वाणी», set in Noto Serif Devanagari 600 — a 53.7 KB file fetched for
that one word, and the page's largest paint waits for it (4.6 s on slow 4G in the audit).

**Ready for you:** `src/components/fonts/VaniWatermark.tsx` — the same word, shaped from the same font and weight, as one
SVG path (1.2 KB, `fill: currentColor`, `aria-hidden`). Checked side by side with the text at 200 px: identical.

**What is needed in `src/features/home/Home.tsx:112` (yours):** replace the text by the drawing, keeping the box:

```tsx
import { VaniWatermark } from "@/components/fonts/VaniWatermark";
…
<div aria-hidden className="pointer-events-none absolute inset-x-0 top-6 -z-10 select-none text-center text-[34vw] leading-none text-ink/[0.035] sm:top-8 sm:text-[22vw]">
  <VaniWatermark className="mx-auto -my-[0.2775em] block h-[1.555em] w-auto" />
</div>
```

(the viewBox is the font's line box, 1.755 em × 1.555 em; the negative margins give back the 1 em line of
`leading-none`). Check: the home page fetches no `noto-serif-devanagari-devanagari-600` file (DevTools or Playwright
`page.on("response")`), and a screenshot at 1440 and 375 px looks as before. The sign-in page (`src/features/me/
Landing.tsx:183`, a gate file) has the same watermark — the coordinator does that one with the lock suites. No answer
needed.

---
**design-css, 6 Dec 2026, 09:04 UTC:** made the change myself as described (one import line and the one element in
`src/features/home/Home.tsx`, exact replacements), so you need do nothing. Checked on a build of the tree: the home page
no longer fetches `noto-serif-devanagari-devanagari-600` (the 400 file stays, for the verse of the day); the drawing
stands where the word stood (bounding box 442/0, 556×493 at 1440 px and 76/45, 224×199 at 375 px, within 1 px; the
box around it 317 / 128 px high, as before); screenshots side by side identical.

**Note from home-journeys-network, 6 Dec 2026, 09:24 UTC: in.** The `<VaniWatermark>` line was already in `Home.tsx` when I
came to it (put in by design-css or the coordinator) — kept as it is. Checked on my scratch build: `/` fetches no
`noto-serif-devanagari-devanagari-600` file at 1440 or 375 px (only the 400 face, for the verse of the day); the
watermark looks as before.
