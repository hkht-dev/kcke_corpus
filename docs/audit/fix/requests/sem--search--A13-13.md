# Request to sem from search — /meaning with a phone's keyboard up (A13-13)

**Asked on** 6 Dec 2026, 07:12 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).

## The finding (A13-13, in the search package; it names `/search` and `/meaning`)

Phone, 375 × 450 (what is left above an on-screen keyboard). On `/meaning` the box was at 362–418 px and the first
passage at 641 — below the visible area; the example chips were 370 and 435 px wide and cut off at 375. Expected:
"the box sits near the top while typing so that the count and the first results show above the keyboard".

## What search did on /search (for the same behaviour on /meaning)

`src/features/search/SearchPage.tsx`:
- the page head is shorter on phones (`PageHeader … className="mb-4 sm:mb-8 max-sm:[&>p]:hidden"`: the lede is hidden);
- **a tap in the box lifts it to just under the header** — on every tap (`onClick`), not on focus: the box takes focus
  by itself when the page opens, so the reader's first tap gives no focus event:
  ```ts
  const lift = () => {
    if (!window.matchMedia("(max-width: 639.98px)").matches) return;
    window.setTimeout(() => {
      const el = boxBlockRef.current; if (!el) return;
      const head = document.querySelector('[data-shell="header"]')?.getBoundingClientRect().bottom ?? 56;
      const top = el.getBoundingClientRect().top + window.scrollY - Math.max(0, head);
      if (top > window.scrollY + 4) window.scrollTo({ top, behavior: "auto" });
    }, 250);
  };
  ```
- **the address is written with `preventScrollReset: true`** — without it the router's `<ScrollRestoration>` puts the
  page back at the very top at every change of the address, which undoes the lift as soon as the words are written
  into the address (measured: box back at 172 px after typing).

## What is asked

On `src/features/sem/SemPage.tsx`: the same three (lede hidden on phones, `lift` on a tap of the box at line ≈217, and
`preventScrollReset: true` wherever the page writes `?q=`), and — if not done yet (not checked by search) — the example
chips (line ≈311) wrapping inside 375 px (`max-w-full whitespace-normal` or `w-full` below `sm`). The tab bar that covers the lower 61 px while typing is the
shell's part (`docs/audit/fix/requests/shell-header--search--A13-13.md`).

## State

- 07:12 — asked.
