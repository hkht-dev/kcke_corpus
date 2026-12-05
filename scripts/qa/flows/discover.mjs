/* Section 6 of the feature tracker — discovery: instant search with filters, serendipity, guided journeys. */
import { heading, nf, num, sleep, storage, until } from "./lib.mjs";

const HITS = 'main section[aria-label="Results"] a[data-hit]';
const ITEM = /^\/(verse|lectures|letters|books|songs|read|day|people|places|dictionary|qa|knowledge)\//;

async function count(page) {
  return until(async () => {
    const s = await page.locator("main [aria-live]").filter({ hasText: /\d[\d,]*\s+results?\b/ }).first().innerText().catch(() => "");
    const m = s.match(/([\d,]+)\s+results?/);
    return m ? { n: Number(m[1].replace(/,/g, "")), ms: num((s.match(/([\d,]+)\s*ms/) ?? [])[1]) } : null;
  }, "the number of results", { timeout: 20_000 });
}

export default [
  {
    id: "6.1-search", rows: ["6.1"], title: "Instant search: results while typing (timed), the Letters tab and a year filter narrow them",
    async run(t) {
      const { page } = t;
      await t.go("/search", { wait: 'main input[aria-label="Search the corpus"]' });
      const box = page.locator('main input[aria-label="Search the corpus"]');
      t.step("type “devotional service”");
      const t0 = Date.now();
      await box.pressSequentially("devotional service", { delay: 25 });
      await page.locator(HITS).first().waitFor({ timeout: 20_000 });
      const first = Date.now() - t0;
      t.metric("firstResultsMs", first);
      t.expect(first <= 8000, "first results within 8 s of typing (cold start, the index loads on demand)", `${first} ms`, "src/features/search/pagefind.ts");
      if (first > 3000) t.warn(`first results after ${first} ms (cold start)`);
      const all = await count(page);
      // the kind tabs share the results out by kind, so their numbers add up to the number of results — once they are
      // worked out, which happens after the results are on the screen
      const TABS = 'main [data-kind-tab]:not([data-kind-tab="all"])';
      const tabTexts = () => page.locator(TABS).evaluateAll((ts) => ts.map((x) => x.textContent.replace(/\s+/g, " ").trim().replace(/^(\D*?)\s*([\d,]+)$/, "$1 $2")));
      const tabSum = (xs) => xs.reduce((a, x) => a + num((x.match(/([\d,]+)\s*$/) ?? [])[1]), 0);
      const tabs0 = await tabTexts(), t0tabs = Date.now();
      const settled = await until(async () => { const c = await count(page); const xs = await tabTexts(); return tabSum(xs) === c.n ? { n: c.n, xs } : false; }, "kind tabs whose numbers add up to the number of results", { timeout: 10_000 })
        .catch(async () => ({ n: (await count(page)).n, xs: await tabTexts(), late: true }));
      const tabsLag = Date.now() - t0tabs;
      t.metric("kindTabsLagMs", tabsLag);
      t.expect(!settled.late, `kind tabs whose numbers add up to the ${nf(settled.n)} results`, `${settled.xs.join(" · ")} (sum ${nf(tabSum(settled.xs))})`, "src/features/search/SearchPage.tsx");
      if (tabsLag > 800) t.warn(`for about ${Math.round(tabsLag / 100) / 10} s after the first ${nf(all.n)} results the kind tabs showed other numbers (${tabs0.join(" · ")}) before the query's (${settled.xs.join(" · ")}) — src/features/search/SearchPage.tsx`);
      t.step("the Letters tab");
      await page.locator('main [data-kind-tab="Letter"]').click();
      await until(async () => (await page.locator('main [data-kind-tab="Letter"]').getAttribute("aria-selected")) === "true", "the Letters tab selected");
      const letters = await until(async () => { const c = await count(page); return c.n < all.n ? c : null; }, "fewer results than all kinds together");
      await until(async () => { const hs = await page.locator(HITS).evaluateAll((as) => as.map((a) => a.getAttribute("href"))); return hs.length > 0 && hs.every((h) => h.startsWith("/letters/")) ? hs : null; }, "only letters in the results");
      const letterTab = async () => num(((await page.locator('main [data-kind-tab="Letter"]').textContent()) ?? "").match(/([\d,]+)\s*$/)?.[1]);
      const t0tab = Date.now();
      const tabN = await until(async () => { const n = await letterTab(); return n === letters.n ? n : false; }, "the Letters tab to count the letters found", { timeout: 8000 }).catch(() => letterTab());
      t.metric("letterTabLagMs", Date.now() - t0tab);
      t.expect(tabN === letters.n, `the Letters tab to say ${nf(letters.n)}, the number of results`, nf(tabN), "src/features/search/SearchPage.tsx");
      if (Date.now() - t0tab > 800) t.warn(`after choosing Letters the tab showed another number than the ${nf(letters.n)} results for about ${Math.round((Date.now() - t0tab) / 100) / 10} s — src/features/search/SearchPage.tsx`);
      t.step("choose the busiest year in the filters");
      const years = page.locator('main aside[aria-label="Filters"] [role="checkbox"][aria-label$=" results"]:not([disabled])');
      if (t.mobile) await page.getByRole("button", { name: /Filters/ }).first().click().catch(() => {});
      await years.first().waitFor({ timeout: 10_000 });
      // the year counts are worked out after the results: until they describe the letters shown, they add up to more
      const t1 = Date.now();
      let prev = "", since = Date.now();
      const labels = await until(async () => {
        const ls = await years.evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
        const sum = ls.reduce((a, l) => a + num(l.split(":")[1]), 0), key = ls.join("|");
        if (key !== prev) { prev = key; since = Date.now(); return false; }
        return sum <= letters.n && Date.now() - since > 600 ? ls : false;
      }, `year counts that add up to no more than the ${nf(letters.n)} letters found`, { timeout: 25_000 });
      const lag = Date.now() - t1 - 600;
      t.metric("yearCountsLagMs", Math.max(0, lag));
      if (lag > 800) t.warn(`after choosing the Letters tab the year filters showed the counts of the previous search for about ${Math.round(lag / 100) / 10} s — src/features/search/SearchPage.tsx`);
      const best = labels.reduce((a, l) => (num(l.split(":")[1]) > num(a.split(":")[1]) ? l : a), labels[0]);
      const [y, yn] = [best.split(":")[0], num(best.split(":")[1])];
      await page.locator(`main aside[aria-label="Filters"] [role="checkbox"][aria-label="${best}"]`).click();
      const inYear = await until(async () => { const c = await count(page); return c.n !== letters.n ? c : null; }, `the results of ${y}`);
      t.expect(inYear.n === yn, `${nf(yn)} results, the number the ${y} filter showed`, nf(inYear.n), "src/features/search/SearchPage.tsx");
      const hs = await page.locator(HITS).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(hs.every((h) => h.startsWith(`/letters/LTR_${y}`)), `only letters of ${y}`, hs.slice(0, 4).join(", "), "src/features/search/SearchPage.tsx");
      t.step("reload: the query and both filters stay");
      await page.reload({ waitUntil: "domcontentloaded" });
      const again = await count(page);
      t.expect(again.n === inYear.n, `${nf(inYear.n)} results after a reload`, nf(again.n), "src/features/search/SearchPage.tsx");
    },
  },
  {
    id: "6.2-surprise", rows: ["6.2"], title: "Surprise me opens a real item; “A verse” opens a verse; r opens something at random",
    async run(t) {
      const { page } = t;
      await t.go("/", { wait: "main h1" });
      const home = (await page.locator("main h1").first().innerText()).trim();
      for (const [name, re] of [["Surprise me", ITEM], ["A verse", /^\/verse\//]]) {
        t.step(`click “${name}”`);
        await page.locator("main").getByRole("button", { name, exact: true }).first().click();
        await page.waitForURL((u) => re.test(new URL(u).pathname), { timeout: 10_000 });
        const h1 = await heading(page, (s) => s !== home, "the heading of the item opened");
        t.expect(!/not found|something went wrong/i.test(h1), "a real item", `${new URL(page.url()).pathname}: “${h1}”`, "src/features/home/");
        await t.go("/", { wait: "main h1" });
      }
      if (!t.mobile) {
        t.step("press r");
        await page.keyboard.press("r");
        await page.waitForURL((u) => new URL(u).pathname !== "/", { timeout: 10_000 });
        await heading(page, (s) => s !== home, "the heading of the item opened");
        t.expect(ITEM.test(new URL(page.url()).pathname), "an item page", new URL(page.url()).pathname, "src/features/shell/Shortcuts.tsx");
      }
    },
  },
  {
    id: "6.3-journey", rows: ["6.3"], title: "Guided journey: start, mark a stop read, next, previous, leave; the itinerary offers to continue",
    async run(t) {
      const { page } = t;
      await t.go("/journeys", { wait: "main h1" });
      const card = page.locator('main a[href^="/journeys/"]').first();
      await card.waitFor({ timeout: 10_000 });
      const href = await card.getAttribute("href"); const slug = href.split("/")[2];
      t.step(`open the journey ${slug}`);
      await card.click();
      await page.waitForURL(`**/journeys/${slug}`);
      t.step("Start the journey");
      await page.getByRole("link", { name: "Start the journey" }).click();
      await page.waitForURL(new RegExp(`[?&]journey=${slug}&stop=1\\b`));
      const bar = page.getByRole("navigation", { name: /^Guided journey:/ });
      await bar.waitFor({ timeout: 15_000 });
      const barText = async () => ((await bar.textContent()) ?? "").replace(/\s+/g, " ");
      const total = num(((await barText()).match(/Stop 1 of ([\d,]+)/i) ?? [])[1]);
      t.expect(total >= 3, "“Stop 1 of N” with N ≥ 3", (await barText()).slice(0, 80), "src/features/journeys/JourneyBar.tsx");
      t.step("Mark as read and continue");
      await bar.getByRole("button", { name: "Mark as read and continue to the next stop" }).click();
      await page.waitForURL(/[?&]stop=2\b/);
      await until(async () => (await bar.getByRole("progressbar").getAttribute("aria-valuenow")) === "1", "one stop visited on the bar");
      t.step("Next");
      await bar.getByRole("link", { name: /^Next/ }).click();
      await page.waitForURL(/[?&]stop=3\b/);
      await until(async () => (await bar.getByRole("progressbar").getAttribute("aria-valuenow")) === "2", "two stops visited");
      t.step("Previous stop");
      await bar.getByRole("link", { name: "Previous stop" }).click();
      await page.waitForURL(/[?&]stop=2\b/);
      t.step("Leave the journey");
      await bar.getByRole("button", { name: "Leave the journey" }).click();
      await bar.waitFor({ state: "detached" });
      t.expect(!/journey=/.test(page.url()), "the journey gone from the address", page.url(), "src/features/journeys/JourneyBar.tsx");
      t.step("back to the itinerary, and reload");
      await t.go(`/journeys/${slug}`, { wait: "main h1" });
      await page.reload({ waitUntil: "domcontentloaded" });
      const cont = page.getByRole("link", { name: /^Continue at stop 3$/ });
      await cont.waitFor({ timeout: 8000 }).catch(async () => {
        const saved = await storage(page, "vani-journeys");
        t.expect(false, "“Continue at stop 3” after two stops read", `no such link; vani-journeys = ${JSON.stringify(saved).slice(0, 160)}`, "src/features/journeys/JourneyPage.tsx");
      });
    },
  },
];
