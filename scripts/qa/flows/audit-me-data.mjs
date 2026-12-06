/* The audit build, package me-data — the reading record under My Atlas: the tracker, the stores, offline copies and the
 * account sync (tracker rows 8.1–8.4). Each flow keeps one finding of the review of 6 December 2026 from coming back; the
 * finding is named in its title. What the tracker records is read from this browser's storage (the stores' shapes:
 * src/features/me/store.ts). Time is the page's own clock, moved on by Playwright (page.clock), so a flow that "reads"
 * for minutes takes seconds. Ids come from public/index (t.need), never written here.
 * The account sync itself (first sign-in, notes changed on two devices, "Delete my data" on another device, sections the
 * account does not take yet) needs a database: it was checked against a stand-in of the database by the builder
 * (docs/audit/fix/handback/me-data.md), not here. */
import { SkipFlow, storage, until } from "./lib.mjs";

const TRACKER = "src/features/me/Tracker.tsx", STORE = "src/features/me/store.ts", PATHS = "src/features/me/paths.ts";
/** The tracker's day key; the flows' browser runs in UTC (timezoneId), so does this. */
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
/** The header link's name, "2m read today, of a 15-minute goal. Open My Atlas" (it begins with what it shows, A9b-12). */
const ring = (page) => page.locator('a[href="/me"][aria-label*="read today, of a"]').first().getAttribute("aria-label");

async function plant(t, values) {
  await t.ctx.addInitScript((d) => {
    try { if (sessionStorage.getItem("__md_planted")) return; sessionStorage.setItem("__md_planted", "1"); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch { /* storage off */ }
  }, values);
}
/** The reader active for `secs` seconds of the page's clock: a small mouse move, then one second. */
async function read(page, secs) {
  for (let i = 0; i < secs; i++) { await page.mouse.move(220 + (i % 9) * 7, 320 + (i % 4) * 9); await page.clock.runFor(1000); }
}
const time = async (page) => (await storage(page, "vani-time"))?.state ?? null;
const books = async (page) => (await storage(page, "vani-progress"))?.state?.books ?? {};

export default [
  {
    id: "audit-me-data-A7b-08-repaired", rows: ["8.2"], title: "A7b-08 — a stored value of the wrong shape is repaired at load; a record of another version is kept",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await plant(t, {
        "vani-time": { state: { days: { [dayKey()]: { total: 600, bySection: { scriptures: 600, nonsense: "x" } }, "not-a-day": null }, items: null, goalMinutes: 20 }, version: 0 },
        "vani-saved": { state: { items: { not: "a list" }, dirty: "no", removed: null }, version: 1 },
        "vani-progress": { state: { books: null, dirty: [1, 2] }, version: 1 },
      });
      await t.go(`/verse/${v.id}`);
      const h1 = await page.locator("main h1").first().innerText();
      t.expect(!/Something went wrong/i.test(h1), "the verse page, not the error screen", h1, STORE);
      const label = await ring(page);
      t.expect(/^10m read today, of a 20-minute goal/.test(label ?? ""), "the record saved under version 0 kept: 10 of 20 minutes today", label, STORE);
      t.step("open /me");
      await t.go("/me");
      t.expect(/My Atlas/.test(await page.locator("main h1").first().innerText()), "My Atlas, not the error screen", "", STORE);
    },
  },
  {
    id: "audit-me-data-A7b-07-storage-full", rows: ["8.1"], title: "A7b-07 — with the browser's storage full, saving and reading raise no error",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.ctx.addInitScript(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, val) { if (String(k).startsWith("vani-")) throw new DOMException("The quota has been exceeded.", "QuotaExceededError"); return set.call(this, k, val); };
      });
      await page.clock.install();
      await t.go(`/verse/${v.id}`);
      t.step("Save the verse, read 12 seconds");
      // the button's name begins with the word it shows: "Save: <title>", once saved "Saved: <title>" (A9b-12)
      await page.locator('main button[aria-pressed="false"][aria-label^="Save: "]').first().click();
      await read(page, 12);
      await page.locator('main button[aria-pressed="true"][aria-label^="Saved: "]').first().waitFor();
      // the runner fails the flow on any uncaught page error ("The quota has been exceeded." before the fix)
    },
  },
  {
    id: "audit-me-data-A7b-15-two-windows", rows: ["8.1"], title: "A7b-15 — two windows side by side count the clock once",
    async run(t) {
      const { page, ctx } = t; const v = t.need("verse");
      const t0 = Date.now();    // the tracker counts from the moment the first window shows the verse
      await t.go(`/verse/${v.id}`);
      const other = await ctx.newPage();
      await other.goto(`/verse/${v.next}`, { waitUntil: "domcontentloaded" });
      await other.locator("main h1").first().waitFor();
      t.step("move the mouse in both windows for 20 seconds");
      for (let i = 0; i < 20; i++) { await page.mouse.move(100 + i, 200); await other.mouse.move(100 + i, 220); await page.waitForTimeout(1000); }
      await page.waitForTimeout(5500);
      const secs = (Date.now() - t0) / 1000;
      const total = (await time(page))?.days?.[dayKey()]?.total ?? 0;
      t.expect(total > 0 && total <= secs + 1, `at most the ${Math.round(secs)} s that passed`, `${total} s`, TRACKER);
      await other.close();
    },
  },
  {
    id: "audit-me-data-A7b-16-ten-seconds", rows: ["8.4"], title: "A7b-16 — a verse counts as read after ten seconds of attention, not after one sample",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const entry = (id) => id.replace(/^[A-Z]+_/, "");
      const book = v.id.match(/^[A-Z]+/)[0];
      await page.clock.install();
      await t.go(`/verse/${v.id}`);
      t.step("4 seconds on the first verse");
      await read(page, 4);
      await t.go(`/verse/${v.next}`);
      t.step("12 seconds on the next");
      await read(page, 12);
      const list = (await books(page))[`v:${book}`] ?? [];
      t.expect(!list.includes(entry(v.id)), `${v.id} (4 s) not counted as read`, JSON.stringify(list), TRACKER);
      t.expect(list.includes(entry(v.next)), `${v.next} (12 s) counted as read`, JSON.stringify(list), TRACKER);
    },
  },
  {
    id: "audit-me-data-A7b-04-chapter-verses", rows: ["8.4"], title: "A7b-04 — verses read on the chapter page count as verses read",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      await page.clock.install();
      await t.go(`/read/${ch.book}/${ch.key}`, { wait: "main article[data-vid]" });
      t.step("read the chapter for half a minute, scrolling");
      for (let k = 0; k < 3; k++) { await read(page, 12); await page.mouse.wheel(0, 600); }
      const list = (await books(page))[`v:${ch.book}`] ?? [];
      const inChapter = ch.verses.map((id) => id.slice(ch.book.length + 1)).filter((e) => list.includes(e));
      t.expect(inChapter.length >= 1 && inChapter.length < ch.verses.length, "some of the chapter's verses — those on the screen long enough", `${inChapter.length} of ${ch.verses.length}`, TRACKER);
    },
  },
  {
    id: "audit-me-data-A7b-17-quiet-reading", rows: ["8.1"], title: "A7b-17 — a long purport read without touching the screen keeps counting (up to three minutes)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await page.clock.install();
      await t.go(`/verse/${v.id}`);
      await read(page, 2);
      t.step("two and a half minutes without touching anything");
      await page.clock.runFor(150_000);
      const a = (await time(page))?.days?.[dayKey()]?.total ?? 0;
      t.expect(a >= 140, "about 150 s counted", `${a} s`, TRACKER);
      await page.clock.runFor(120_000);
      const b = (await time(page))?.days?.[dayKey()]?.total ?? 0;
      t.expect(b <= 190, "no more after three minutes without a touch", `${b} s`, TRACKER);
    },
  },
  {
    id: "audit-me-data-A7b-18-midnight", rows: ["8.2"], title: "A7b-18 — a page left open past midnight shows the new day without being touched",
    async run(t) {
      const { page } = t;
      // a minute before midnight: the page's clock also runs on by itself while the page loads (slowly on a busy machine)
      const d = new Date(); d.setUTCHours(23, 59, 0, 0);
      await plant(t, { "vani-time": { state: { days: { [dayKey(d)]: { total: 150, bySection: { scriptures: 150 } } }, items: {}, goalMinutes: 15 }, version: 1 } });
      await page.clock.install({ time: d });
      await t.go("/me");
      await page.clock.runFor(2000);
      const before = await ring(page);
      // 150 s planted, and up to a minute more while the freshly loaded page counts as active
      t.expect(/^[23]m read today, of a 15-minute goal/.test(before ?? ""), "2 (or 3) of 15 minutes before midnight", before, TRACKER);
      await page.clock.runFor(70_000);
      const after = await ring(page);
      t.expect(/^0m read today, of a 15-minute goal/.test(after ?? ""), "0 of 15 minutes after midnight, without a touch", after, TRACKER);
    },
  },
  {
    id: "audit-me-data-A7b-03-songs", rows: ["8.2", "8.4"], title: "A7b-03 — a song has its own section, counts as read and comes back under “Recently read”",
    async run(t) {
      const { page } = t; const s = t.need("song");
      await page.clock.install();
      await t.go(`/songs/${s.id}`);
      await read(page, 13);
      const st = await time(page);
      const by = st?.days?.[dayKey()]?.bySection ?? {};
      t.expect((by.songs ?? 0) >= 10 && !by.other, "the time under “songs”, not “other pages”", JSON.stringify(by), PATHS);
      t.expect(((await books(page)).songs ?? []).includes(s.id), "the song counted as read (progress set “songs”)", "", TRACKER);
      const item = st?.items?.[`/songs/${s.id}`];
      t.expect(item?.kind === "song" && !/SONG_/.test(item.title), "“Recently read” names the song", JSON.stringify(item), PATHS);
    },
  },
  {
    id: "audit-me-data-A7b-35-one-name", rows: ["8.4"], title: "A7b-35 — “Recently read” gives a letter the name its bookmark has",
    async run(t) {
      const { page } = t; const l = t.need("letter");
      await page.clock.install();
      await t.go(`/letters/${l.id}`);
      await read(page, 11);
      const named = await page.locator("[data-bookmark-href]").first().getAttribute("data-bookmark-title");
      const item = (await time(page))?.items?.[`/letters/${l.id}`];
      t.expect(item && item.title === named, `the bookmark's name “${named}”`, item?.title, PATHS);
    },
  },
  {
    id: "audit-me-data-A13-24-continue-at-the-place", rows: ["8.2"], title: "A13-24 — “Continue reading” keeps the journey and the paragraph reached",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await page.clock.install();
      await t.go(`/verse/${v.id}?journey=flow-test&stop=3`);
      await page.locator("main #p2").waitFor({ state: "attached", timeout: 10_000 }).catch(() => { /* a short purport: skipped below */ });
      const ids = await page.locator("main [id^='p']").evaluateAll((els) => els.map((e) => e.id).filter((x) => /^p\d+$/.test(x)));
      if (ids.length < 2) throw new SkipFlow("the verse has fewer than two purport paragraphs");
      await page.locator(`#${ids[1]}`).scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, 150));
      await read(page, 7);
      const last = await storage(page, "vani-last");
      t.expect(/\?journey=flow-test&stop=3/.test(last?.href ?? ""), "the journey and its stop in the address", last?.href, TRACKER);
      t.expect(/#p\d+$/.test(last?.href ?? ""), "the paragraph reached (#pN) in the address", last?.href, PATHS);
    },
  },
  {
    id: "audit-me-data-A7b-37-restore", rows: ["8.2"], title: "A7b-37 — a file made by “Export my data” is read back (preview, then added)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const book = v.id.match(/^[A-Z]+/)[0];
      await t.go("/me");
      const button = page.getByRole("button", { name: "Restore from a file" });
      if (!(await button.count())) throw new SkipFlow("My Atlas does not show “Restore from a file” yet (requests/me-page--me-data--A7b-07.md)");
      const file = {
        about: "Vāṇī Atlas — everything this site holds about your reading", exportedAt: "2026-11-30T10:00:00.000Z",
        readingTime: { dailyGoalMinutes: 15, days: [{ day: "2026-11-29", total: 900, byPartOfTheSite: { scriptures: 900 } }], pages: [] },
        opened: { [`v:${book}`]: [v.id.slice(book.length + 1)] },
        bookmarks: [{ kind: "verse", id: v.id, title: v.id, href: `/verse/${v.id}`, savedAt: "2026-11-29T10:00:00.000Z", note: "from the file" }],
      };
      const chooser = page.waitForEvent("filechooser");
      await button.click();
      await (await chooser).setFiles({ name: "my-data.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
      await page.getByText(/This file .*adds:/).waitFor();
      t.step("Add to this device");
      await page.getByRole("button", { name: "Add to this device" }).click();
      await page.getByText(/^Added:/).waitFor();
      const st = await time(page);
      t.expect(st?.days?.["2026-11-29"]?.total === 900, "15 minutes on 29 November back", JSON.stringify(st?.days?.["2026-11-29"]), "src/features/me/mydata.ts");
      const saved = (await storage(page, "vani-saved"))?.state?.items ?? [];
      t.expect(saved.some((i) => i.id === v.id && i.note === "from the file"), "the bookmark and its note back", saved.length, "src/features/me/mydata.ts");
      await until(async () => (await page.getByText(/^Added:/).count()) > 0, "the result line");
    },
  },
];
