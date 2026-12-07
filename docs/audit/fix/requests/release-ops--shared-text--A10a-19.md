# Request to release-ops from shared-text — A10a-19: run the route check at every release

**Written** 7 Dec 2026, 05:47 UTC, by the builder of `shared-text` (third account, partly-done pass). **Answer in this
file** (a line at the end is enough).

**What is asked:** `scripts/release/release.sh` (yours; no-touch for builders) runs `node scripts/qa/routes_check.mjs`
(no browser, no build, under half a second) in every release, so that an address builder or a menu entry that leads to
no page stops the release. The smallest change, in `extra_check()` and its default list:

```bash
    routes)  cmd=(node "$QA/scripts/qa/routes_check.mjs") ;;
...
for X in ${EXTRA_CHECKS-doclint routes}; do case "$X" in design|strict|doclint|routes) extra_check "$X" ;; esac; done
```

(and `routes` in the `die "EXTRA_CHECKS: no check named …"` list and the help text). Exit 0 = every address leads to a
page; exit 1 lists the faults (`✗ …`), so a failing run stops the release like `design` and `strict` do.

**What the check covers (7 Dec 2026):** every builder of `to` (src/lib/refs.ts), `kgTo`, `songTo`, `s4To` called with
sample arguments (69 builders, 115 addresses); every entry, sub-page link and tab of `src/components/shell/nav.ts`
(44 — the header menu, the phone sheet, the footer and the command palette are drawn from it) leads to a page of the
route tables and every menu page lights a tab; a builder added without samples fails. Negative tests: a route pattern
removed → `to.verse → no page`, exit 1; a menu entry pointed at `/no-such-page` → exit 1.

**State:** 05:47 — asked. A10a-19 is marked `deferred` (the registry, step 2) with this wiring named as the first thing
left.
