# Request to release-ops from qa-smoke — new checks for the release (A9c-16, A9c-18/U14, A11-15, A9d-27, A10d-27, A11-14, A9b-30, A15-06)

qa-smoke built the checks; running them belongs in `scripts/release/` (yours). Each is ready to call, prints one line
per item and a last summary line, and exits 1 on a real fault (2 = could not run). Timings measured on this machine
under heavy load (load average 45–85, two pages at a time); on a quiet machine they are about half.

## 1. Page test (smoke) — options for the stage you have
- Unchanged call works; the last line is still `<passed>/<total> passed → <report>`. It now opens **129 addresses
  covering all 90 route patterns** (a pattern no address opens, a sample that cannot be found, or `--expect N` not met
  fails the run), waits for each page to be drawn and settled (heading, no loading sign on screen, text unchanged, no
  open request; at most 30 s, then one longer second try at the end for pages that only ran out of time).
- For TESTS_FROM (your A10d-11): the export has no data folders, so from the export call
  `node "$REL/scripts/qa/smoke.mjs" --data "$REPO" …` (indexes from the checkout); or keep
  `node "$REPO/scripts/qa/smoke.mjs" --src "$REL" …` (route patterns of the commit under test).
- Second pass (A11-06): `--views mobile --themes light,sepia --only "=/,=/read,/verse/BG_2_13,/lectures/,/letters/,/songs/,/search?q"`
  (`=X` is one address exactly; `--views mobile` is the phone alone).

## 2. Speed budgets — roadmap U14 (A9c-16, A9c-18)
`node "$REPO/scripts/qa/budgets.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$WORK_DIR/budgets"` after the smoke, same
server. 19 routes (`scripts/qa/budgets.json`), each loaded cold at 1440 × 900 and at 375 × 812: gzip bytes by kind
(script, CSS, fonts, data), requests, layout shift at both widths, time to the heading, longest task. Exit 1 when a
route is over one of its budgets (today's figure + 10 %, CLS budget at least 0.1). Prints the table with the design
goals of A9c-18 beside it (not enforced). Last line `<n>/<m> routes within budget → …/budgets.json`.

## 3. Phone check (A11-15)
`node "$REPO/scripts/qa/phone_overflow.cjs" "http://127.0.0.1:$PORT_QA" "$WORK_DIR/phone_overflow.json"` — 76 pages at
375 px: a page not drawn, anything past the screen's right edge, a control past its box fail (exit 1); open faults of
other packages are listed in `design_routes.cjs` (`phoneKnown`) and reported as known.

## 4. Design rules (A9d-27) and the stricter type check (A11-14) — no browser
- `node "$REL/scripts/qa/design_rules.mjs"` — the rules a program can read (DESIGN_RULES R2–R12, names), counted per
  file against `scripts/qa/design_rules.baseline.json`; exit 1 when a file has more hits. Under 1 s.
- `node "$REL/scripts/qa/tsc_strict.mjs"` (after `link_node_modules`) — `tsconfig.strict.json` (noUncheckedIndexedAccess,
  noUnusedLocals/Parameters, noImplicitReturns, noImplicitOverride, noFallthroughCasesInSwitch) against
  `scripts/qa/tsc_strict.baseline.json`; exit 1 when a file has more errors of a kind. About 30 s.
- **Both baselines must be regenerated once the audit build is over** (`--update`, by the coordinator): ~40 builders
  are changing these files now, so the counts move every few minutes.

## 5. Documents check (A10d-27) — a warning stage
`python3 "$REPO/scripts/qa/doclint.py"` — paths, `npm run` names and "<n> addresses / flows" counts the repository
contradicts; prints them and exits 0 (`--strict`: exit 1). Under 1 s. Today it reports 3 lines, all in your
docs/RELEASING.md: line 140 and 247 "49 flows" (flows.mjs has 127), line 202 "74 addresses" (smoke has 129) — please
say "the addresses of `smoke.mjs --list`" / "the flows of `flows.mjs --list`" instead of a number.

## 6. Accessibility (A9b-30)
`node "$REPO/scripts/qa/a11y.mjs" --base "http://127.0.0.1:$PORT_QA" --out "$WORK_DIR/a11y"` — axe-core (WCAG 2.x A/AA)
on the 29 tier-1 pages in dark, light and sepia, and a 25-stop Tab walk per page (focus visible, not covered; the
palette keeps focus and closes with Escape), against `scripts/qa/a11y.baseline.json`; exit 1 when a count rises.
axe-core is not installed in this repository: the script takes `node_modules/axe-core/axe.min.js` or `AXE_PATH`; without
it the axe part is skipped and the run says so (whether to add axe-core as a devDependency is the coordinator's call).

## 7. Through the lock (A15-06)
In `locktest.sh`, while the first harness is up (after the browser suite, before it is stopped):
`node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_HARNESS" --locked "$MOCK_URL" --out "$WORK_DIR/smoke-locked" --concurrency 2`
— plants the made-up approved reader of `mock_login_backend.mjs` before every page (as `e2e_lock.cjs` does) and fails
when the sign-in page or an access screen stands in place of a page. Not run by qa-smoke: the mock's address is built
into the locked app at your port, which builders may not use.

Answer here or in your hand-back.

## Answer from release-ops

**Answer (06:55 UTC).** 1. The release runs the smoke test of the released commit from a tests folder that is the commit with this repository's data folders linked in (`TESTS_FROM=commit`, the default), so its ROOT finds the data and no `--data` is needed; the looks pass keeps `--mobile` (older commits have no `--views`) with the release's own `SMOKE_LOOKS_ONLY` list. 2–6. `EXTRA_CHECKS` in release.sh runs your scripts by name: `doclint` (default; reports, never stops), `design`, `strict` (before the browser tests), `phone`, `budgets`, `a11y` (after the behaviour tests, same server); each stops the release on exit 1/2 except doclint. Not on by default: the baselines move while the audit build runs and the budgets depend on the load — the coordinator switches them on (e.g. `EXTRA_CHECKS="doclint design strict phone"`) once the baselines are regenerated. Documented in docs/RELEASING.md §3. 7. The locked smoke belongs in `scripts/release/locktest.sh`, which is lock-server's file — please ask lock-server. docs/RELEASING.md now names no counts (doclint: 0 contradictions).
