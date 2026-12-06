/* The audit build, package me-page — My Atlas (/me) and the account page (/login), tracker rows 8.2–8.4 and 16.2.
 * Each flow keeps one finding of the review of 6 December 2026 from coming back; the finding is named in its title.
 * The reader's record is planted in this browser's storage before the page loads (the stores' own shapes, see
 * src/features/me/store.ts and src/features/highlights/store.ts); verse ids come from public/index, never written here. */
import { SkipFlow, sleep, storage, until } from "./lib.mjs";

const ME = "src/features/me/MePage.tsx", CHARTS = "src/features/me/charts.tsx", LOGIN = "src/features/me/LoginPage.tsx";
/** The tracker's day key; the flows' browser runs in UTC (timezoneId), so does this. */
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const daysAgo = (n) => dayKey(new Date(Date.now() - n * 86400e3));

/** Plant localStorage values (objects are stored as JSON) once per tab, before the app reads them. */
async function plant(t, values) {
  await t.ctx.addInitScript((d) => {
    try { if (sessionStorage.getItem("__me_planted")) return; sessionStorage.setItem("__me_planted", "1"); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ }
  }, values);
}
const timeStore = (days, items = {}, goalMinutes = 15) => ({ state: { days, items, goalMinutes, goalDirty: false, dirtyDays: [], syncedUser: null }, version: 1 });
const savedStore = (items) => ({ state: { items, dirty: [], removed: [] }, version: 1 });
const hlStore = (items) => ({ state: { items, lastColor: 1, dirty: {}, removed: {}, synced: {}, syncedUser: null }, version: 1 });
/** A highlight on the first verse of the longest Bhagavad-gītā chapter (any verse would do; it is never opened). */
function highlight(id, note, minutesAgo) {
  const at = Date.now() - minutesAgo * 60_000;
  return { id: `0b5c1e7a-${String(minutesAgo).padStart(4, "0")}-4111-8111-111111111111`, path: `/verse/${id}`, anchor: "p1", quote: "a passage marked by the flow", prefix: "", suffix: "", color: 1, note, title: id, createdAt: at, updatedAt: at };
}

export default [
  {
    id: "audit-me-A7b-02-goal-adds-up", rows: ["8.2"], title: "A7b-02 — “min today” and “min to go” add up to the daily goal (time read rounded down, time left up)",
    async run(t) {
      const { page } = t;
      await plant(t, { "vani-time": timeStore({ [dayKey()]: { total: 665, bySection: { scriptures: 665 } } }) });
      await t.go("/me");
      const ring = page.locator("main").getByText("min today").locator("..");
      await ring.waitFor();
      const today = Number((await ring.innerText()).match(/\d+/)?.[0]);
      const left = Number(((await page.locator("#today").innerText()).match(/(\d+) min to go/) ?? [])[1]);
      t.expect(today === 11, "11 “min today” for 665 s", today, ME);
      t.expect(today + left === 15, "11 + 4 = the goal of 15 min", `${today} + ${left}`, ME);
    },
  },
  {
    id: "audit-me-A11-19-goal-inside-card", rows: ["8.2"], title: "A11-19 — the daily-goal buttons stay inside the “Today” card",
    async run(t) {
      const { page } = t;
      await t.go("/me");
      const plus = await page.getByRole("group", { name: "Daily goal" }).getByRole("button", { name: /^Raise/ }).boundingBox();
      const card = await page.locator("#today").boundingBox();
      t.expect(plus && card && plus.x + plus.width <= card.x + card.width - 8, "the “+” button inside the card, clear of its edge", `button ends at ${Math.round(plus.x + plus.width)}, card at ${Math.round(card.x + card.width)}`, ME);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      t.expect(over <= 0, "nothing wider than the screen", `${over} px`, ME);
    },
  },
  {
    id: "audit-me-A7b-22-highlights-card", rows: ["8.4", "8.5"], title: "A7b-22, A13-18 — My Atlas shows the latest highlights with their notes, opens them in context and links to all of them",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      await plant(t, { "vani-highlights": hlStore([highlight(ch.verses[0], "flows: a note on a highlight", 5), highlight(ch.verses[1], "", 9)]) });
      await t.go("/me");
      const card = page.locator("#highlights");
      await card.waitFor();
      const text = (await card.innerText()).replace(/\s+/g, " ");
      t.expect(text.includes("flows: a note on a highlight"), "the highlight's note on My Atlas", text.slice(0, 200), ME);
      t.expect(/2 passages marked on 2 pages · 1 with a note/.test(text), "“2 passages marked on 2 pages · 1 with a note”", text.slice(0, 200), ME);
      t.expect(await card.locator('a[href="/me/highlights"]').count() >= 1, "a link to /me/highlights", 0, ME);
      const first = await card.locator("li a").first().getAttribute("href");
      t.expect(first === `/verse/${ch.verses[0]}#p1`, "the latest highlight opening at its place", first, ME);
    },
  },
  {
    id: "audit-me-A7b-05-offline-checked", rows: ["8.2", "10.1"], title: "A7b-05 — a book whose offline copy the browser dropped is not shown as “Saved”",
    async run(t) {
      const { page } = t;
      await plant(t, { "vani-offline": { ISO: { files: 24, bytes: 399000, savedAt: Date.now() - 3600e3 } } });
      await t.go("/me");
      if (!(await page.evaluate(() => "caches" in window))) throw new SkipFlow("this browser has no Cache Storage here");
      const row = page.locator("#offline li").filter({ hasText: "Īśopaniṣad" });
      await until(async () => /Not saved on this device/.test(await row.innerText()), "“Not saved on this device” for a book with no cache");
      const note = await storage(page, "vani-offline");
      t.expect(!note?.ISO, "the note in this browser corrected", JSON.stringify(note), ME);
    },
  },
  {
    id: "audit-me-A7b-38-next-unread", rows: ["8.4"], title: "A7b-38 — a scripture begun offers the next verse not yet read, and a strip of its chapters",
    async run(t) {
      const { page } = t;
      const c1 = t.index("public/index/verses/ch/BG_1.json"), c2 = t.index("public/index/verses/ch/BG_2.json");
      if (!c1?.verses?.length || !(c2?.verses?.length > 5)) throw new SkipFlow("the Bhagavad-gītā chapter index is missing");
      const read = [...c1.verses, ...c2.verses.slice(0, 5)].map((v) => v.id.slice(3));
      await plant(t, { "vani-progress": { state: { books: { "v:BG": read }, dirty: [] }, version: 1 }, "vani-time": timeStore({ [dayKey()]: { total: 120, bySection: { scriptures: 120 } } }) });
      await t.go("/me");
      const next = page.locator("#progress a").filter({ hasText: "Next unread" }).first();
      await next.waitFor({ timeout: 15_000 });
      t.expect((await next.getAttribute("href")) === `/verse/${c2.verses[5].id}`, `“Next unread” leading to ${c2.verses[5].id}`, await next.getAttribute("href"), ME);
      const strip = await page.locator('#progress [role="img"]').first().getAttribute("aria-label");
      t.expect(/Chapter 1, all \d+; Chapter 2, 5 of \d+/.test(strip ?? ""), "the chapter strip naming chapter 1 complete and 5 verses of chapter 2", strip, ME);
    },
  },
  {
    id: "audit-me-A7b-21-year-table", rows: ["8.2"], title: "A7b-21 — the year calendar's days can be read without a mouse (“Show … as a table”)",
    async run(t) {
      const { page } = t;
      await plant(t, { "vani-time": timeStore({ [dayKey()]: { total: 300, bySection: { talks: 300 } }, [daysAgo(2)]: { total: 1200, bySection: { letters: 1200 } } }) });
      await t.go("/me");
      const summary = page.locator("#year details summary");
      await summary.focus();
      await page.keyboard.press("Enter");
      const rows = page.locator("#year details tbody tr");
      await until(async () => (await rows.count()) >= 3, "the table open with a month row and the two days");
      const text = (await page.locator("#year details table").innerText()).replace(/\s+/g, " ");
      t.expect(/20 min/.test(text) && /5 min/.test(text), "the two days' minutes (20 min, 5 min) in the table", text.slice(0, 200), CHARTS);
    },
  },
  {
    id: "audit-me-A7b-20-focus", rows: ["8.2"], title: "A7b-20 — keyboard focus returns to the pencil after a note, and goes to “Undo” after a removal", desktop: true,
    async run(t) {
      const { page } = t; const letter = t.need("letter");
      const now = Date.now();
      await plant(t, { "vani-saved": savedStore([
        { kind: "letter", id: letter.id, title: `Letter to ${letter.to ?? "a correspondent"}`, href: `/letters/${letter.id}`, savedAt: now },
        { kind: "letter", id: `${letter.id}_FLOWCOPY`, title: "A second bookmark", href: `/letters/${letter.id}`, savedAt: now - 1000 },
      ]) });
      await t.go("/me#bookmarks");
      const active = () => page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 80));
      const pencil = page.locator("#bookmarks").getByRole("button", { name: /^Add a note to Letter to/ });
      await pencil.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.type("x");
      await page.keyboard.press("Escape");
      await until(async () => /^(Add a note to|Edit note on) Letter to/.test(await active()), "focus back on the pencil after Esc", { timeout: 3000 });
      await page.locator("#bookmarks").getByRole("button", { name: /^Remove bookmark: Letter to/ }).focus();
      await page.keyboard.press("Enter");
      await until(async () => /Undo/.test(await active()), "focus on “Undo” after a removal", { timeout: 3000 });
      await page.keyboard.press("Enter");
      await until(async () => (await page.locator("#bookmarks").getByRole("button", { name: /^Remove bookmark: Letter to/ }).count()) === 1, "the bookmark back after Undo");
    },
  },
  {
    id: "audit-me-A7b-40-jumps", rows: ["8.2"], title: "A7b-40 — My Atlas has a row of jumps under its title; a reader with nothing read sees one card where to begin",
    async run(t) {
      const { page } = t;
      await t.go("/me");
      const nav = page.getByRole("navigation", { name: "Parts of this page" });
      await nav.waitFor();
      const box = await nav.boundingBox();
      t.expect(box.height < 60, "the jumps on one row", `${Math.round(box.height)} px high`, ME);
      const labels = await nav.getByRole("link").allInnerTexts();
      t.expect(labels.includes("Start reading") && labels.includes("Bookmarks") && labels.includes("Highlights"), "jumps to the start card, bookmarks and highlights", labels.join(" · "), ME);
      t.expect(await page.getByRole("heading", { name: "Nothing read yet" }).count() === 1 && await page.getByRole("heading", { name: "Last 30 days" }).count() === 0, "one “Nothing read yet” card instead of empty charts", "", ME);
      await nav.getByRole("link", { name: "Bookmarks" }).click();
      await sleep(400);
      const top = await page.evaluate(() => document.getElementById("bookmarks").getBoundingClientRect().top);
      t.expect(top > 30 && top < 220, "the bookmarks card at the top of the window, below the header", `${Math.round(top)} px`, ME);
    },
  },
  {
    id: "audit-me-A10a-06-login", rows: ["16.2"], title: "A10a-06 — /login is reached only where it is the optional sign-in form; elsewhere it leads to My Atlas",
    async run(t) {
      const { page } = t;
      await page.goto("/login", { waitUntil: "domcontentloaded" });
      const at = () => new URL(page.url()).pathname;
      const heading = async () => (await page.locator("main h1").first().innerText().catch(() => "")).trim();
      await until(async () => at() === "/me" || (await heading()) === "Sign in", "My Atlas, or the optional sign-in form", { timeout: 10_000 });
      if (at() !== "/me") { t.warn("this build offers optional sign-in: /login is its form"); return; }
      await until(async () => (await heading()) === "My Atlas", "the heading “My Atlas”", { timeout: 10_000 });
      t.expect(at() === "/me", "My Atlas instead of a page that repeats its account bar", at(), LOGIN);
    },
  },
  {
    id: "audit-me-A7b-39-last-week", rows: ["8.2"], title: "A7b-39 — “Last week” on My Atlas, made on the device: time, days, the part read most, new highlights and bookmarks",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      // Monday of last week, 00:00 in the flows' time zone (UTC)
      const n = new Date(); const mon = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - (((n.getUTCDay() + 6) % 7) + 7) * 86400e3;
      const key = (d) => new Date(mon + d * 86400e3).toISOString().slice(0, 10), at = (d) => mon + d * 86400e3 + 10 * 3600e3;
      await plant(t, {
        "vani-time": timeStore({ [key(1)]: { total: 1800, bySection: { talks: 1800 } }, [key(3)]: { total: 600, bySection: { scriptures: 600 } }, [key(-5)]: { total: 900, bySection: { letters: 900 } } }),
        "vani-saved": savedStore([{ kind: "verse", id: ch.verses[1], title: ch.verses[1], href: `/verse/${ch.verses[1]}`, savedAt: at(4) }]),
        "vani-highlights": hlStore([{ ...highlight(ch.verses[0], "", 1), createdAt: at(2), updatedAt: at(2) }]),
      });
      await t.go("/me");
      const card = page.locator("#week");
      await card.waitFor();
      const text = (await card.innerText()).replace(/\s+/g, " ");
      t.expect(/40 min of reading on 2 days · most time in Talks · 1 new highlight · 1 new bookmark\./.test(text), "“40 min of reading on 2 days · most time in Talks · 1 new highlight · 1 new bookmark.”", text.slice(0, 200), ME);
      t.expect(/The week before: 15 min\./.test(text), "“The week before: 15 min.”", text.slice(0, 200), ME);
    },
  },
  {
    id: "audit-me-A15-05-sync-sentence", rows: ["8.3"], title: "A15-05, A15-16 — a bookmark that cannot be sent: a plain sentence, what waits, and the bookmark marked",
    async run(t) {
      if (!t.signedIn) throw new SkipFlow("needs a signed-in reader (--signin approved, against the mock login backend)");
      const { page } = t; const letter = t.need("letter");
      await page.route("**/rest/v1/saved_items**", (r) => r.abort("failed"));
      await t.go("/me");
      await page.evaluate((l) => {
        const s = JSON.parse(localStorage.getItem("vani-saved") || '{"state":{"items":[],"dirty":[],"removed":[]},"version":1}');
        s.state.items.unshift({ kind: "letter", id: l.id, title: "A bookmark the account did not get", href: `/letters/${l.id}`, savedAt: Date.now() });
        s.state.dirty.push(`letter:${l.id}`);
        localStorage.setItem("vani-saved", JSON.stringify(s));
      }, letter);
      await page.reload({ waitUntil: "domcontentloaded" });
      const bar = page.locator('section[aria-label="Your account"]');
      await bar.waitFor({ timeout: 20_000 });
      await page.getByRole("button", { name: "Sync now" }).click();
      // the sync retries a failed request a few times before it gives up (about 8 s)
      await until(async () => /could not be reached/.test(await bar.innerText()), "“Not synced — your account could not be reached”", { timeout: 20_000 });
      const text = (await bar.innerText()).replace(/\s+/g, " ");
      t.expect(!/TypeError|Failed to fetch/.test(text), "no technical message in the card", text.slice(0, 200), ME);
      t.expect(/Not yet in your account: 1 change to your bookmarks and notes/.test(text), "what waits on this device, counted", text.slice(0, 200), ME);
      const row = (await page.locator("#bookmarks li").filter({ hasText: "A bookmark the account did not get" }).innerText()).replace(/\s+/g, " ");
      t.expect(/not yet in your account/.test(row), "the bookmark marked “not yet in your account”", row.slice(0, 160), ME);
    },
  },
];
