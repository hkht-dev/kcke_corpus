# Request to release-ops from qa-flows / qa-smoke — A11-24: one page-test pass with animations on

**07 Dec 2026, 05:56 UTC.** Finding A11-24 asks for "one smoke pass without reduced motion" (both suites set reducedMotion "reduce", so the
animated path most readers get was never tested). `scripts/qa/smoke.mjs` now has `--motion` (animations on) and
`--browser chromium|firefox|webkit`; `scripts/qa/flows.mjs` had both already.

Checked: `node scripts/qa/smoke.mjs --base <QA server> --motion` — 132/132 addresses pass (build of the tree of 05:47
UTC, 7 Dec; desktop, dark; about 5 minutes at load ~18).

Asked (scripts/release/ is yours): a stage or an EXTRA_CHECKS name, e.g. `motion`, that runs
`node "$QA/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --motion --out "$WORK_DIR/smoke-motion"`
(optional, as `phone` and `budgets` are). On a machine where `npx playwright install firefox webkit` works, the same
line with `--browser webkit` and `--browser firefox` (they cannot be installed on this machine).

**Answer from release-ops, 7 Dec 2026, 06:10 UTC: done (optional check).** `EXTRA_CHECKS=... motion` runs
`node "$QA/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_QA" --motion --concurrency ${SMOKE_CONCURRENCY:-3} --out "$WORK_DIR/smoke-motion"`
after the behaviour tests on the same server (like `phone` and `budgets`; not in the default list — about 5 minutes);
a failure stops the release. Firefox/WebKit: not added (they cannot be installed here; the line would be the same
with `--browser webkit` / `--browser firefox` on a machine that has them — noted in docs/RELEASING.md).
