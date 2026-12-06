/* The audit build, package plans — roadmap U9 parts 2 and 3: "continue where you stopped" on every device, and reading
 * plans (/plans; tracker row 8.4, "continue where you left off"). What the reader read is planted in this browser's storage in the stores' shapes
 * (src/features/me/store.ts: vani-time items with the place reached, vani-progress); ids come from public/index
 * (t.need), never written here. The places of OTHER devices come from the account: that half was checked by the builder
 * against the mock login backend with two browsers signed in as the same reader (docs/audit/fix/handback/plans.md). */
import { storage, until } from "./lib.mjs";

const PAGE = "src/features/plans/PlansPage.tsx", CARD = "src/features/plans/PlanCard.tsx", CONT = "src/features/plans/Continue.tsx";

async function plant(t, values) {
  await t.ctx.addInitScript((d) => {
    try { if (sessionStorage.getItem("__plans_planted")) return; sessionStorage.setItem("__plans_planted", "1"); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off */ }
  }, values);
}
const entry = (id) => id.slice(id.indexOf("_") + 1);   // "BG_2_13" → "2_13", as the progress keeps verses
const plansH = (page) => page.locator('section[aria-labelledby="plans-h"]');

export default [
  {
    id: "audit-plans-continue", rows: ["8.4"], title: "U9 part 2 — continue where you stopped: the last place per book and talk, when and where, and the link returns to it",
    async run(t) {
      const { page } = t; const v = t.need("verse"); const talk = t.need("talk");
      const now = Date.now();
      await plant(t, { "vani-time": { state: { days: {}, items: {
        [`/verse/${v.id}`]: { title: v.id, kind: "verse", seconds: 90, last: now - 3 * 3600e3, resume: `/verse/${v.id}#p2` },
        [`/lectures/${talk.id}`]: { title: talk.title, kind: "lecture", seconds: 300, last: now - 20 * 60e3, resume: `/lectures/${talk.id}#S03` },
      }, goalMinutes: 15 }, version: 1 } });
      await t.go("/plans");
      t.expect(/Reading plans/.test(await page.locator("main h1").first().innerText()), "the page “Reading plans”", "", PAGE);
      const list = page.locator('section[aria-labelledby="continue-h"] ul li');
      await until(async () => (await list.count()) >= 2, "two places listed");
      const first = await list.nth(0).innerText();
      t.expect(first.includes(talk.title) && /segment 3/.test(first) && /on this \w+, 20 minutes ago/.test(first), `the talk first: its title, “segment 3”, “on this …, 20 minutes ago”`, first, CONT);
      const second = await list.nth(1).innerText();
      t.expect(/Bhagavad-gītā/.test(second) && /paragraph 2 of the purport/.test(second) && /3 hours ago/.test(second), "then the Gītā at “paragraph 2 of the purport”, 3 hours ago", second, CONT);
      t.step("open the talk from the list");
      await list.nth(0).locator("a").click();
      await page.waitForURL((u) => u.pathname === `/lectures/${encodeURIComponent(talk.id)}` || u.pathname === `/lectures/${talk.id}`);
      t.expect(new URL(page.url()).hash === "#S03", "the address keeps the place reached (#S03)", page.url(), CONT);
    },
  },
  {
    id: "audit-plans-plan", rows: ["8.4"], title: "U9 part 3 — a reading plan counts the verses already read, says where the reader stands and leads to the next unread verse; it is kept, and removed",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      const read = ch.verses.map(entry);
      await plant(t, { "vani-progress": { state: { books: { [`v:${ch.book}`]: read }, dirty: [], base: {} }, version: 1 } });
      await t.go("/plans");
      t.step("start “Bhagavad-gītā in 90 days”");
      await page.locator("select").first().selectOption(ch.book);
      await page.getByLabel("In 90 days").check();
      await page.getByRole("button", { name: "Start the plan" }).click();
      const card = plansH(page).locator("article").first();
      await card.waitFor();
      await until(async () => /verses read/.test(await card.innerText()), "the plan's figures");
      const text = await card.innerText();
      t.expect(new RegExp(`\\b${read.length} of [\\d,]+ verses read`).test(text), `“${read.length} of … verses read” (the chapter planted as read)`, text, CARD);
      t.expect(/In 90 days · day 1 of 90/.test(text), "“In 90 days · day 1 of 90”", text, CARD);
      t.expect(/days? ahead/.test(text), "a chapter read on the first day: some days ahead of the pace", text, CARD);
      const next = card.getByRole("link", { name: /^Next unread:/ });
      const href = await next.getAttribute("href");
      t.expect(/^\/verse\/BG_/.test(href ?? "") && !ch.verses.includes(decodeURIComponent(href.slice(7))), "“Next unread” leads to a verse not yet read", href, CARD);
      t.step("reload: the plan is kept");
      await page.reload();
      await plansH(page).locator("article").first().waitFor();
      const kept = (await storage(page, "vani-plans"))?.state?.plans ?? [];
      t.expect(kept.length === 1 && kept[0].pace === "d90", "one plan in this browser's storage, pace d90", JSON.stringify(kept), CARD);
      t.step("remove it");
      await plansH(page).getByRole("button", { name: "Remove…" }).click();
      await plansH(page).getByRole("button", { name: "Remove", exact: true }).click();
      await until(async () => /No plan yet/.test(await plansH(page).innerText()), "the plan gone");
    },
  },
  {
    id: "audit-plans-days", rows: ["8.4"], title: "U9 part 3 — “On this day” through a year: today's date opens On this day and counts as read",
    async run(t) {
      const { page } = t;
      await t.go("/plans");
      await page.locator("select").first().selectOption("days");
      await page.getByRole("button", { name: "Start the plan" }).click();
      const card = plansH(page).locator("article").first();
      await card.waitFor();
      const mark = card.getByRole("button", { name: "Mark today as read" });
      await mark.click();
      await until(async () => (await card.getByRole("button", { name: "Read today" }).getAttribute("aria-pressed")) === "true", "the day marked (aria-pressed)");
      t.expect(/1 of 366 days read/.test(await card.innerText()), "“1 of 366 days read”", await card.innerText(), CARD);
      t.step("today's link opens On this day for the date");
      const link = card.getByRole("link", { name: /^On this day:/ });
      const href = await link.getAttribute("href");
      t.expect(/^\/today\?md=\d{2}-\d{2}$/.test(href ?? ""), "/today?md=MM-DD", href, CARD);
      await link.click();
      await page.waitForURL((u) => u.pathname === "/today");
    },
  },
];
