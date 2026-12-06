/* Helpers shared by the behaviour flows (scripts/qa/flows.mjs). No dependency beyond Node and Playwright. */

/** The site's own number format (src/components/ui.tsx `nf`): 1,234. */
export const nf = (n) => Number(n ?? 0).toLocaleString("en-US");
/** "1,234" → 1234 (NaN when there is no number). */
export const num = (s) => Number(String(s ?? "").replace(/[^\d.-]/g, "")) ;
/** Diacritics off, lower case — the site's `fold` (src/lib/refs.ts). */
export const fold = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A failed expectation inside a flow: the message is what the report shows. */
export class FlowError extends Error {
  constructor(message, detail) { super(message); this.name = "FlowError"; this.detail = detail; }
}
/** The flow cannot run here (no suitable data, a feature that is not on this build): reported as "skip", not "fail". */
export class SkipFlow extends Error { constructor(message) { super(message); this.name = "SkipFlow"; } }

/** How much slower than an idle one this machine is now: 1 to 4, set by scripts/qa/flows.mjs from the load (or --slow).
 *  Every wait of until() — and so of settledTally() and heading() — and Playwright's default waits are stretched by it.
 *  A wait is not an expectation: a fault whose result never shows still fails, only later; durations are reported as
 *  metrics, and the few time limits that are expectations are not stretched. */
export const pace = { factor: 1 };

/** Poll `fn` until it returns a truthy value (returned) or the time is up (throws FlowError with `what`). */
export async function until(fn, what, { timeout = 10_000, every = 100 } = {}) {
  const t0 = Date.now(), limit = Math.round(timeout * pace.factor);
  let last;
  for (;;) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e; }
    if (Date.now() - t0 > limit) throw new FlowError(`${what} (waited ${limit} ms)`, last instanceof Error ? String(last.message).slice(0, 300) : last);
    await sleep(every);
  }
}

/** The page's main text (inside <main>, else the body), whitespace collapsed. */
export async function mainText(page) {
  return page.evaluate(() => (document.querySelector("main") ?? document.body).innerText.replace(/\s+/g, " "));
}

/** Read the localStorage JSON value of a key (null when absent or unreadable). */
export async function storage(page, key) {
  return page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }, key);
}

/** Top of an element relative to the viewport, or null when it is not in the DOM. */
export async function topOf(page, selector) {
  return page.evaluate((s) => { const el = document.querySelector(s); return el ? Math.round(el.getBoundingClientRect().top) : null; }, selector);
}

/** True when the element's top is on screen, below the sticky header and above the lower part of the viewport. */
export async function inView(page, selector, { minTop = -4, maxFrac = 0.5 } = {}) {
  return page.evaluate(({ s, minTop, maxFrac }) => {
    const el = document.querySelector(s);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top >= minTop && r.top <= window.innerHeight * maxFrac;
  }, { s: selector, minTop, maxFrac });
}

/** The count at the start of a tally line ("1,234 talks · …"): reads `[aria-live]` blocks of the main area that match. */
export async function tally(page, noun, { scope = "main" } = {}) {
  return page.evaluate(({ noun, scope }) => {
    const re = new RegExp(`^\\s*([\\d,]+)\\s+${noun}`, "i");
    for (const el of document.querySelectorAll(`${scope} [aria-live]`)) {
      const m = (el.textContent ?? "").replace(/\s+/g, " ").match(re);
      if (m) return Number(m[1].replace(/,/g, ""));
    }
    return null;
  }, { noun, scope });
}

/** Wait until a tally line shows a number and stays the same for `settle` ms (lists that fill in steps). */
export async function settledTally(page, noun, { timeout = 15_000, settle = 700, not } = {}) {
  let last = null, since = Date.now();
  return until(async () => {
    const n = await tally(page, noun);
    if (n == null || (not != null && n === not)) { last = null; return false; }
    if (n !== last) { last = n; since = Date.now(); return false; }
    return Date.now() - since >= settle ? n : false;
  }, `a stable count of ${noun}${not != null ? ` other than ${nf(not)}` : ""}`, { timeout, every: 120 });
}

/** URL path + search + hash of the page, without the origin. */
export const here = (page) => { const u = new URL(page.url()); return u.pathname + u.search + u.hash; };

/** The main heading once it matches `want` (a RegExp, a text it must contain once folded, or a test). After an in-app
 *  navigation the previous page stays on screen until the next one has loaded, so "an <h1> is there" proves nothing. */
export async function heading(page, want, what, { timeout = 15_000 } = {}) {
  const ok = typeof want === "function" ? want : want instanceof RegExp ? (s) => want.test(s) : (s) => fold(s).includes(fold(want));
  try {
    return await until(async () => (await page.locator("main h1").allInnerTexts()).map((s) => s.trim()).find((s) => ok(s)) ?? null, what ?? `a heading matching ${want}`, { timeout });
  } catch (e) {
    const now = await page.locator("main h1").allInnerTexts().catch(() => []);
    throw new FlowError(e.message, { expected: what ?? String(want), actual: now.length ? now.map((s) => `“${s.trim()}”`).join(", ") : "no heading" });
  }
}
