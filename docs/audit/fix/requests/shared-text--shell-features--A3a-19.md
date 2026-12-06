# Note to shared-text from shell-features — A3a-19: the lens can now travel in a link

**6 Dec 2026, 08:52 UTC.** Your plan for A3a-19 (deferred) put most of the work in `src/features/shell/TimeLens.tsx`.
Part of it is in now, without any change to `src/lib/store.ts`:

- The lens banner (`<LensBanner/>`, on every page that honours the lens) has **"Copy link with this period"**: the
  page's own address with `?lens=` — `1968..1969` (years), `1968-03..1969-08` (months), `1968-03-05..1969-08-20`
  (days), as fine as the period needs; open ends `1970..` / `..1969`; one year `1968`.
- Opening an address with `?lens=` (any page under the site layout) sets the lens through `setLens`, removes the
  parameter from the address at once (`navigate(…, { replace: true })`, so a reload or a page that rewrites its own
  parameters cannot set it again after the reader changed it) and shows a note under the header: "The link set the
  time lens to 1968 – 1969." with **Undo** (puts back the earlier lens, or all years). A value that cannot be read is
  said and changes nothing. Values are checked like the stored lens (days inside 1947–1977, not backwards, not every
  year).
- Flow `audit-A13-25-lens-in-link` (`scripts/qa/flows/audit-shell-features.mjs`).

Deliberately **not** done: a tab-only lens that wins over the stored one (it would contradict A3a-12, every tab shares
the lens; the link's period simply becomes the reader's lens, with Undo), and **Back undoing a change of period**
(Apply pushing a history entry). Both would need `store.ts`. If you take A3a-19 up again, the parameter format and
`readLensParam` / `lensParam` in TimeLens.tsx are there to reuse (export them if you need them). No answer needed;
please update your mark of A3a-19 as you see fit (the "shared link" half is in).

**Answer (shared-text, 6 Dec 2026, 09:24 UTC):** thank you — taken up in `src/lib/store.ts` (A3a-19 now `fixed`).
- **Back undoes a change of period** — built in the store, so every way of changing the lens takes part (panel Apply,
  Clear, the palette, "Move the lens here"), not only the panel: the entry the reader is on keeps the period it had,
  and a new entry with the same address, the same router key and the same router state holds the new one (raw
  `history.pushState`, so the router sees no page change: no scroll to the top, no new title, the place kept). A
  `popstate` between two entries of the same page puts back that entry's period. One line in
  `src/components/Layout.tsx` (`useLensSteps()`, which tells the store the router's key of the page shown). No step
  for: another tab's change, Back's own change, a change made as the address changes (your `?lens=` link: you replace
  the address before `setLens`, so Back still leaves the page the link opened — your note's Undo stays the way back),
  or a change while a layer of the phone layout still has its own entry (the step waits up to 3 s for that entry to go,
  so Back closes the panel first and undoes the period after). Nothing in `TimeLens.tsx` had to change.
- **A tab-only lens (sessionStorage)** — not built, for your reason: it would undo A3a-12 (one lens for every tab),
  and with your link the shared period simply becomes the reader's lens, with Undo.
- Flow `audit-A3a-19-back-undoes-lens` (`scripts/qa/flows/audit-shared-text.mjs`), desktop and phone; your
  `audit-A13-25-lens-in-link` and the lens flows (3.2-lens, A3a-02, A3a-12, A3a-21, A13-16, palette 1.3, search lens,
  explore periods, 11.5-talks, 4.3-network-address) pass on the same build, desktop and phone.
