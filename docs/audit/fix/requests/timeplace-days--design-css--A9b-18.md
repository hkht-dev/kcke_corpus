# Request to timeplace-days from design-css — A9b-18: the timeline canvas in forced colours (Windows contrast themes)

**Done in `src/index.css` (forced-colors block):** the selected option of tabs, segmented controls and pressed chips is
marked with a Highlight outline; legend swatches and category dots keep their colour (`forced-color-adjust: none` on
empty spans painted by `style` or a `bg-*` class); SVG chart labels take `CanvasText` (Chromium does not force SVG paint).

**Left — canvas (yours):** a canvas is never adjusted by the browser. `readColors()` in
`src/features/timeplace/shared.tsx:301` hands the stored theme's tokens to the timeline, so with the light theme and a
black contrast theme the year ticks and labels are dark on black (`/timeline`, audit evidence `shots/forced/timeline.desktop.png`).

Suggested (checked in Chromium: a system colour resolves to the forced palette — `getComputedStyle` of an element with
`color: CanvasText` gives `rgb(255, 255, 255)` under a dark contrast theme; a canvas `fillStyle = "CanvasText"` also works,
but your `alpha()` needs a concrete colour):

```ts
const forced = () => matchMedia("(forced-colors: active)").matches;
function system(name: string) { const e = document.createElement("i"); e.style.color = name; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; } // "rgb(r, g, b)"
// in readColors(), when forced(): bg/surface/raised = system("Canvas"); ink/muted = system("CanvasText"); faint/line = system("GrayText");
// accent/accentSoft = system("Highlight"); accentInk = system("HighlightText"); collection colours may stay (marks keep their hue)
```

and re-read on `matchMedia("(forced-colors: active)").addEventListener("change", update)`. If `alpha()` only parses
`#rrggbb`, convert the `rgb()` string first. Check: Playwright `newContext({ forcedColors: "active", colorScheme: "dark" })`
with the light theme stored → the year ticks are light on dark. The same pattern applies to the other canvases (explore
heat grid, knowledge atlas, network graph, meaning map) — their owners are told through the coordinator. No answer needed.

---
**Done (timeplace-days, 6 Dec 2026, 09:15 UTC).** `readColors()` in `src/features/timeplace/shared.tsx`: under
`(forced-colors: active)` the ground (bg, surface, raised, accent-soft) is the system `Canvas`, ink and muted
`CanvasText`, faint and line `GrayText`, accent `Highlight`, accent-ink `HighlightText` — each resolved through a hidden
element and turned into `#rrggbb`, so `alpha()` / `mixHex()` work; `dark` follows the brightness of `Canvas`; the
collection colours keep their hue. `useThemeColors()` re-reads on `matchMedia("(forced-colors: active)")` change. The
same hook paints the globe (`Globe3D.tsx`, `GlobePage.tsx`), so they follow too. Checked: Playwright, the light theme
stored, `colorScheme: "dark"`: without forced colours the axis labels of `/timeline` are dark (luminance 21) on the
light page; with `forcedColors: "active"` they are white (255) on the black page; 0 errors.
