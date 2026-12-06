/* Section 8 of the feature tracker — the reader's own record: reading time (active time only), My Atlas, bookmarks and
 * notes, continue reading, highlights. Reading time is tested with Playwright's clock: minutes pass in milliseconds. */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { storage, until, sleep } from "./lib.mjs";

const TRACKER = "src/features/me/Tracker.tsx";
/* How long a reader counts as active after the last touch while on a text (a talk, a letter, a verse …): the tracker's
   READING_ACTIVE_MS — 3 minutes since 6 Dec 2026 ("a purport is read without touching the screen"); elsewhere ACTIVE_MS,
   1 minute. Read from the tracker so that a retuned window moves the test with it; the test still fails when the count
   does not stop at all. */
const textWindow = (() => {
  try {
    const src = fs.readFileSync(fileURLToPath(new URL(`../../../${TRACKER}`, import.meta.url)), "utf8");
    const ms = Number((src.match(/\bREADING_ACTIVE_MS\s*=\s*([\d_]+)/) ?? [])[1]?.replace(/_/g, ""));
    return ms >= 30_000 && ms <= 600_000 ? ms / 1000 : 180;
  } catch { return 180; }
})();
const today = () => new Date().toISOString().slice(0, 10);      // the browser runs in UTC (timezoneId), like the tracker's day key
const seconds = async (page) => { const s = await storage(page, "vani-time"); const d = s?.state?.days ?? {}; return Object.values(d).reduce((a, x) => a + (x.total ?? 0), 0); };
const near = (x, want, slack = 6) => Math.abs(x - want) <= slack;

/** Open a letter with the clock under the test's control; returns the letter. The page's clock starts at noon (UTC, as
 *  the browser) of today: the minutes the test lets pass never cross midnight, which would file them under two days. */
async function openWithClock(t) {
  const { page } = t; const letter = t.need("letter");
  await page.clock.install({ time: new Date(`${today()}T12:00:00Z`) });
  await t.go(`/letters/${letter.id}`, { wait: "main h1" });
  await page.clock.runFor(1600);      // the tracker notes the page as "last read" after 1.5 s
  return letter;
}
/** Stop the page's clock now. pauseAt needs a moment still ahead of the page's clock, read from the page; on a busy
 *  machine more than the margin can pass before Playwright pauses ("Cannot fast-forward to the past" — why 8.1-time
 *  failed now and then). The clock is stopped by then, so a second reading from the stopped clock cannot miss. */
async function pauseClock(page) {
  for (let i = 0; ; i++) {
    const at = await page.evaluate(() => Date.now() + 500);
    try { await page.clock.pauseAt(at); return; } catch (e) { if (i >= 2 || !/to the past/i.test(String(e?.message ?? e))) throw e; }
  }
}
const activity = async (page) => { await page.mouse.move(300, 420); await page.mouse.move(320, 440); };

export default [
  {
    id: "8.1-time", rows: ["8.1"], title: "Reading time counts only while the reader is active and the tab is visible",
    async run(t) {
      const { page } = t; const letter = await openWithClock(t);
      // from here the page's time moves only when the test moves it: on a busy machine the seconds the test itself
      // takes would otherwise be counted too (the reader stays "active" on a text for minutes)
      await pauseClock(page);
      const s0 = await seconds(page);
      // the letter's own figure already holds the seconds counted while the page loaded (before the pause): note them
      // with s0, so that both figures are compared from the same moment (me-data, requests/qa-flows--me-data--A7b-17.md)
      const i0 = (await storage(page, "vani-time"))?.state?.items?.[`/letters/${letter.id}`]?.seconds ?? 0;
      t.step("move the mouse, let 30 s pass");
      await activity(page);
      await page.clock.runFor(30_000);
      const s1 = await seconds(page);
      t.expect(near(s1 - s0, 30), "about 30 s counted for 30 s of reading", `${s1 - s0} s`, TRACKER);
      // on a text the reader counts as active for `textWindow` seconds after the last touch, then the count stops
      t.step(`no activity: let ${textWindow + 30} s more pass`);
      await page.clock.runFor((textWindow + 30) * 1000);
      const s2 = await seconds(page);
      t.expect(near(s2 - s0, textWindow), `the count to stop ${textWindow} s after the last activity on a text (about ${textWindow} s in all; ${TRACKER} READING_ACTIVE_MS)`, `${s2 - s0} s`, TRACKER);
      t.step("hide the tab, move the mouse, let 30 s pass");
      await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
      await activity(page);
      await page.clock.runFor(30_000);
      const s3 = await seconds(page);
      t.expect(s3 === s2, "nothing counted while the tab is hidden", `${s3 - s2} s more`, TRACKER);
      t.step("show the tab again, let 20 s pass");
      await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); document.dispatchEvent(new Event("visibilitychange")); });
      await page.clock.runFor(20_000);
      const s4 = await seconds(page);
      t.expect(near(s4 - s3, 20), "about 20 s counted once the tab is visible again", `${s4 - s3} s`, TRACKER);
      const st = await storage(page, "vani-time");
      const item = st?.state?.items?.[`/letters/${letter.id}`];
      const total = Object.values(st?.state?.days ?? {}).reduce((a, x) => a + (x.total ?? 0), 0) - s0;      // the same reading
      t.expect(!!item && near(item.seconds - i0, total, 6), `the time filed under this letter (${total} s since the start, ${i0} s before it)`, JSON.stringify(item), TRACKER);
      const day = await page.evaluate(() => new Date().toISOString().slice(0, 10));      // the page's day (its clock)
      t.expect((st?.state?.days?.[day]?.bySection?.letters ?? 0) >= total - 1, "the time filed under the Letters section of today", JSON.stringify(st?.state?.days?.[day]), TRACKER);
    },
  },
  {
    id: "8.2-dashboard", rows: ["8.2", "8.4"], title: "My Atlas shows today's minutes, the item just read and the daily goal",
    async run(t) {
      const { page } = t; const letter = await openWithClock(t);
      t.step("read actively for 2½ minutes");
      for (let i = 0; i < 3; i++) { await activity(page); await page.clock.runFor(50_000); }
      const total = await seconds(page);
      t.expect(total >= 140 && total <= 160, "about 150 s counted", `${total} s`, TRACKER);
      const mins = Math.floor(total / 60);
      // the link's name begins with the figure it shows, "2m" (finding A9b-12)
      const me = page.getByRole("link", { name: /^\d+(h \d+)?m read today, of a \d+-minute goal\. Open My Atlas$/ }).first();
      const label = await me.getAttribute("aria-label");
      t.expect(label.startsWith(`${mins}m read today`), `the header to say ${mins} minutes today`, label, TRACKER);
      t.step("open My Atlas from the header");
      await me.click();
      await page.waitForURL("**/me");
      await page.locator("main h1").first().waitFor();
      const ring = page.locator("main").getByText("min today").locator("..");
      await ring.waitFor();
      const n = Number((await ring.innerText()).match(/\d+/)?.[0]);
      t.expect(n === mins, `${mins} “min today”`, n, "src/features/me/MePage.tsx");
      await page.getByRole("heading", { name: "Recently read" }).waitFor();
      await until(async () => (await page.locator(`main a[href="/letters/${letter.id}"]`).count()) > 0, "the letter under “Recently read”");
      t.step("raise the daily goal by 5 minutes; reload");
      const goal0 = Number((label.match(/of a (\d+)-minute goal/) ?? [])[1]);
      await page.getByRole("group", { name: "Daily goal" }).getByRole("button", { name: /^Raise/ }).click();
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      const label2 = await page.getByRole("link", { name: /^\d+(h \d+)?m read today, of a/ }).first().getAttribute("aria-label");
      t.expect(label2.includes(`of a ${goal0 + 5}-minute goal`), `a goal of ${goal0 + 5} minutes kept after a reload`, label2, "src/features/me/store.ts");
    },
  },
  {
    id: "8.4-bookmark", rows: ["8.4"], title: "Bookmark with a note: kept after a reload, listed on My Atlas, removed there; continue reading on the home page",
    async run(t) {
      const { page } = t; const letter = t.need("letter");
      await t.go(`/letters/${letter.id}`, { wait: "main h1" });
      // the button's name begins with the word it shows: "Save: <title>", once saved "Saved: <title>" (finding A9b-12)
      const title = await until(async () => { const b = page.locator('main button[aria-pressed][aria-label^="Save: "]').first(); return (await b.count()) ? (await b.getAttribute("aria-label")).slice("Save: ".length) : null; }, "a Save (bookmark) button");
      t.step("Save");
      await page.getByRole("button", { name: `Save: ${title}`, exact: true }).click();
      const saved = page.getByRole("button", { name: `Saved: ${title}`, exact: true });
      await saved.waitFor();
      t.expect((await saved.getAttribute("aria-pressed")) === "true", "the button pressed", await saved.getAttribute("aria-pressed"), "src/components/BookmarkButton.tsx");
      t.step("Add a note");
      await page.getByRole("button", { name: "Add a note" }).click();
      const note = page.getByRole("dialog", { name: `Note on ${title}` });
      await note.locator("textarea").fill("flows: a private note");
      await note.getByRole("button", { name: "Done" }).click();
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await saved.waitFor();
      t.expect(await page.getByRole("button", { name: "Edit your note" }).count() > 0, "the note kept after a reload (“Edit your note”)", "no note", "src/features/me/store.ts");
      await sleep(1700);      // long enough for “Continue reading” to note the letter
      t.step("open My Atlas");
      await t.go("/me", { wait: "main h1" });
      const remove = page.getByRole("button", { name: `Remove bookmark: ${title}` });
      await remove.first().waitFor({ timeout: 8000 });
      t.expect((await page.locator("main").innerText()).includes("flows: a private note"), "the note shown with the bookmark", "not shown", "src/features/me/MePage.tsx");
      t.step("remove the bookmark there");
      await remove.first().click();
      await until(async () => (await remove.count()) === 0, "the bookmark gone from My Atlas");
      const left = await storage(page, "vani-saved");
      t.expect(!(left?.state?.items ?? []).some((i) => i.id === letter.id), "the bookmark gone from the device", JSON.stringify(left?.state?.items).slice(0, 160), "src/features/me/store.ts");
      t.step("home page: Continue reading");
      await t.go("/", { wait: "main h1" });
      const cont = page.locator(`main a[href="/letters/${letter.id}"]`).filter({ hasText: "Continue reading" });
      await until(async () => (await cont.count()) > 0, "“Continue reading” leading back to the letter", { timeout: 8000 });
      t.step("follow it");
      await cont.first().click();
      await page.waitForURL(`**/letters/${letter.id}`);
      t.step("the letter is no longer saved");
      await page.getByRole("button", { name: `Save: ${title}`, exact: true }).waitFor();
    },
  },
  {
    // on a phone (--mobile) the same flow by touch: the paragraph is selected as a long press and its handles leave it
    // (the toolbar reads the selection itself on a touch screen — SelectionToolbar.tsx), and every control is tapped
    id: "8.5-highlight", rows: ["8.5"], title: "Highlight a passage: painted, kept after a reload, found and deleted on My highlights (mouse or touch)",
    async run(t) {
      const { page } = t; const letter = t.need("letter");
      const press = (loc) => (t.mobile ? loc.tap() : loc.click());
      await t.go(`/letters/${letter.id}`, { wait: "main h1" });
      const para = page.locator("main p").filter({ hasText: /\w{4,}(\s+\w+){12,}/ }).first();
      await para.waitFor({ timeout: 10_000 });
      if (t.mobile) {
        t.step("select a paragraph (as a long press and the selection handles do)");
        await para.scrollIntoViewIfNeeded();
        await para.evaluate((p) => { const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
      } else {
        t.step("select a paragraph (triple click)");
        await para.click({ clickCount: 3 });
      }
      const bar = page.getByRole("toolbar", { name: "Selected text" });
      await until(() => bar.evaluate((el) => getComputedStyle(el).visibility === "visible"), "the selection toolbar", { timeout: 5000 });
      const chosen = (await page.evaluate(() => String(window.getSelection()))).trim();
      // the first of the reader's inks, whatever it is called (store.ts HL_COLORS: Yellow, Green, Blue, Magenta)
      const ink = bar.getByRole("button", { name: /^Highlight in \S/ }).first();
      t.step(`${t.mobile ? "tap" : "click"} ${await ink.getAttribute("aria-label") ?? "the first ink"}`);
      await press(ink);
      const stored = await until(async () => { const h = await storage(page, "vani-highlights"); const list = h?.state?.items ?? h?.state?.highlights ?? []; return Array.isArray(list) && list.length ? list : null; }, "the highlight saved (vani-highlights)");
      const painted = () => page.evaluate(() => { let n = 0; if (globalThis.CSS?.highlights) for (const [k, v] of CSS.highlights) if (/^vani-hl-\d$/.test(k)) n += v.size; return n; });
      await until(async () => (await painted()) > 0, "the passage painted (CSS highlight)");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      await until(async () => (await painted()) > 0, "the highlight painted again after a reload", { timeout: 8000 });
      t.step("open My highlights; search for a word of the passage");
      await t.go("/me/highlights", { wait: "main h1" });
      const words = chosen.split(/\s+/).filter((w) => /^[A-Za-z]{6,}$/.test(w));
      const word = words[0] ?? chosen.split(/\s+/)[0];
      const box = page.getByPlaceholder("Search quotes, notes and sources…");
      if (t.mobile) await box.tap();
      await box.fill(word);
      const del = page.getByRole("button", { name: "Delete this highlight" });
      await until(async () => (await del.count()) === 1, `the highlight found by “${word}”`);
      await box.fill("zzqxj no such words");
      await until(async () => (await del.count()) === 0, "nothing found for words that are not in it");
      await box.fill("");
      await until(async () => (await del.count()) === 1, "the highlight listed again");
      t.step("Delete this highlight");
      await press(del);
      await until(async () => (await del.count()) === 0, "the highlight gone from the list");
      // removed from the device at once (Undo puts it back; the deletion itself is kept apart, as a tombstone for the sync)
      await until(async () => { const h = await storage(page, "vani-highlights"); const list = h?.state?.items ?? h?.state?.highlights ?? []; return !list.some((x) => !x.deleted && !x.del); }, `the highlight gone from the device (vani-highlights held ${stored.length} before; src/features/highlights/store.ts)`, { timeout: 6000 });
    },
  },
];
