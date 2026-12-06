/* Section 6 of the feature tracker — discovery: instant search with filters, serendipity, guided journeys. */
import { SkipFlow, fold, heading, nf, num, sleep, storage, until } from "./lib.mjs";

// the list of results: section#search-results (a tab panel named by the chosen kind tab; "Results" when none is)
const HITS = 'main :is(#search-results, section[aria-label="Results"]) a[data-hit]';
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
      // every letter typed must stay in the box, also on a slow phone (--cpu): the box must not lose keys while results load
      t.expect((await box.inputValue()) === "devotional service", "the box to hold “devotional service” as typed", `“${await box.inputValue()}”`, "src/features/search/SearchPage.tsx");
      // Time limits stop a release only when something is far off: about 1.5 s on an idle machine, so 30 s is a fault,
      // not a busy machine (the time itself is reported: metric, note above 3 s, "Slowest" in summary.txt).
      await page.locator(HITS).first().waitFor({ timeout: 30_000 }).catch(() => {});
      const first = Date.now() - t0;
      t.metric("firstResultsMs", first);
      t.expect(await page.locator(HITS).count() > 0, "first results within 30 s of typing (cold start, the index loads on demand; about 1.5 s on an idle machine)", `none after ${first} ms`, "src/features/search/pagefind.ts");
      if (first > 3000) t.warn(`first results after ${first} ms (cold start)`);
      const all = await count(page);
      // the kind tabs share the results out by kind, so their numbers add up to the number of results — once they are
      // worked out, which happens after the results are on the screen
      const TABS = 'main [data-kind-tab]:not([data-kind-tab="all"])';
      const tabTexts = () => page.locator(TABS).evaluateAll((ts) => ts.map((x) => x.textContent.replace(/\s+/g, " ").trim().replace(/^(\D*?)\s*([\d,]+)$/, "$1 $2")));
      const tabSum = (xs) => xs.reduce((a, x) => a + num((x.match(/([\d,]+)\s*$/) ?? [])[1]), 0);
      const tabs0 = await tabTexts(), t0tabs = Date.now();
      const settled = await until(async () => { const c = await count(page); const xs = await tabTexts(); return tabSum(xs) === c.n ? { n: c.n, xs } : false; }, "kind tabs whose numbers add up to the number of results", { timeout: 30_000 })
        .catch(async () => ({ n: (await count(page)).n, xs: await tabTexts(), late: true }));
      const tabsLag = Date.now() - t0tabs;
      t.metric("kindTabsLagMs", tabsLag);
      t.expect(!settled.late, `kind tabs whose numbers add up to the ${nf(settled.n)} results`, `${settled.xs.join(" · ")} (sum ${nf(tabSum(settled.xs))})`, "src/features/search/SearchPage.tsx");
      if (tabsLag > 800) t.warn(`for about ${Math.round(tabsLag / 100) / 10} s after the first ${nf(all.n)} results the kind tabs showed other numbers (${tabs0.join(" · ")}) before the query's (${settled.xs.join(" · ")}) — src/features/search/SearchPage.tsx`);
      t.step("the Letters tab");
      await page.locator('main [data-kind-tab="Letter"]').click();
      await until(async () => (await page.locator('main [data-kind-tab="Letter"]').getAttribute("aria-selected")) === "true", "the Letters tab selected");
      // compared with the settled total (the first count can be read while the list still fills, on a busy machine)
      const letters = await until(async () => { const c = await count(page); return c.n < settled.n ? c : null; }, `fewer results than the ${nf(settled.n)} of all kinds together`);
      await until(async () => { const hs = await page.locator(HITS).evaluateAll((as) => as.map((a) => a.getAttribute("href"))); return hs.length > 0 && hs.every((h) => h.startsWith("/letters/")) ? hs : null; }, "only letters in the results");
      const letterTab = async () => num(((await page.locator('main [data-kind-tab="Letter"]').textContent()) ?? "").match(/([\d,]+)\s*$/)?.[1]);
      const t0tab = Date.now();
      const tabN = await until(async () => { const n = await letterTab(); return n === letters.n ? n : false; }, "the Letters tab to count the letters found", { timeout: 30_000 }).catch(() => letterTab());
      t.metric("letterTabLagMs", Date.now() - t0tab);
      t.expect(tabN === letters.n, `the Letters tab to say ${nf(letters.n)}, the number of results`, nf(tabN), "src/features/search/SearchPage.tsx");
      if (Date.now() - t0tab > 800) t.warn(`after choosing Letters the tab showed another number than the ${nf(letters.n)} results for about ${Math.round((Date.now() - t0tab) / 100) / 10} s — src/features/search/SearchPage.tsx`);
      t.step("choose the busiest year in the filters");
      const years = page.locator('main aside[aria-label="Filters"] [role="checkbox"][aria-label$=" results"]:not([disabled])');
      if (t.mobile) await page.getByRole("button", { name: /Filters/ }).first().tap().catch(() => {});
      // the year boxes come with the counts of this search ("Updating counts…" while aria-busy): wait for them, not a clock
      await until(async () => (await years.count()) > 0 && (await page.locator('main aside[aria-label="Filters"] [aria-busy="true"]').count()) === 0, "the year filters with this search's counts", { timeout: 30_000 });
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
      // a phone shows the filters in a sheet (the aside beside the results is hidden there), the years as a grid of
      // buttons that say the year and its count (SearchPage.tsx YearFacet, data-year-grid): tap the year in it
      if (t.mobile) await page.locator('[data-year-grid] [role="checkbox"]').filter({ hasText: new RegExp(`^\\s*${y}`) }).filter({ visible: true }).first().tap();
      else await page.locator(`main aside[aria-label="Filters"] [role="checkbox"][aria-label="${best}"]`).click();
      let inYear = null;
      await until(async () => { inYear = await count(page); return inYear.n === yn; }, `the results of ${y}`, { timeout: 20_000 }).catch((e) => { if (e?.name !== "FlowError") throw e; });
      t.expect(inYear?.n === yn, `${nf(yn)} results, the number the ${y} filter showed`, inYear ? nf(inYear.n) : "no count", "src/features/search/SearchPage.tsx");
      // the count can change a moment before the list does: wait for the list (and report it if it never follows)
      const hrefs = () => page.locator(HITS).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      const ofYear = (xs) => xs.length > 0 && xs.every((h) => h.startsWith(`/letters/LTR_${y}`));
      const hs = await until(async () => { const xs = await hrefs(); return ofYear(xs) ? xs : null; }, `only letters of ${y} in the list`, { timeout: 15_000 }).catch(() => hrefs());
      t.expect(ofYear(hs), `only letters of ${y}`, hs.slice(0, 4).join(", ") || "no results listed", "src/features/search/SearchPage.tsx");
      t.step("reload: the query and both filters stay");
      await page.reload({ waitUntil: "domcontentloaded" });
      let again = null;
      await until(async () => { again = await count(page); return again.n === inYear.n; }, `${nf(inYear.n)} results after a reload`, { timeout: 20_000 }).catch((e) => { if (e?.name !== "FlowError") throw e; });
      t.expect(again?.n === inYear.n, `${nf(inYear.n)} results after a reload`, again ? nf(again.n) : "no count", "src/features/search/SearchPage.tsx");
    },
  },
  {
    id: "6.2-surprise", rows: ["6.2"], title: "Surprise me opens a real item, not the same one each time; “A verse” opens a verse; r opens something at random; the verse of the day",
    async run(t) {
      const { page } = t;
      // the verse of the day (src/features/home/Home.tsx, VerseOfTheDay): the verses cited elsewhere (index/citecounts.json,
      // by id), each once in as many days in an order scattered by cycleIndex; without that file the most-cited verses
      // of stats.json in turn. The device's clock is set to a day: the same verse all that day, another the day after
      const cites = t.index("public/index/citecounts.json");
      const cited = cites ? Object.entries(cites).filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) : [];
      const top = cited.length ? cited : (t.index("public/index/stats.json")?.topCited ?? []);
      const cycleIndex = (day, n) => { const gcd = (a, b) => (b ? gcd(b, a % b) : a); const step = [7919, 6007, 4999, 3001, 1009, 101, 1].find((p) => gcd(p, n) === 1) ?? 1; return ((day % n) * step) % n; };
      const dayVerse = (iso) => {
        const d = new Date(iso), day = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86_400_000);
        return top.length ? top[cited.length ? cycleIndex(day, top.length) : day % top.length][0] : null;
      };
      const shown = async () => { const a = page.locator("main article", { hasText: "Verse of the day" }).locator('h2 a[href^="/verse/"]').first(); await a.waitFor({ timeout: 15_000 }); return (await a.getAttribute("href")).replace(/^\/verse\//, ""); };
      const DAY1 = "2028-03-10T08:00:00Z", DAY2 = "2028-03-11T08:00:00Z";
      await page.clock.setFixedTime(new Date(DAY1));
      await t.go("/", { wait: "main h1" });
      const home = (await page.locator("main h1").first().innerText()).trim();
      if (top.length > 1) {
        t.step(`the verse of the day on ${DAY1.slice(0, 10)}`);
        const v1 = await shown();
        t.expect(v1 === dayVerse(DAY1), `the verse of the day of ${DAY1.slice(0, 10)}, ${dayVerse(DAY1)} (${cited.length ? "citecounts.json" : "stats.json topCited"})`, v1, "src/features/home/Home.tsx");
      }
      const seen = [];
      for (const [name, re, times] of [["Surprise me", ITEM, 3], ["A verse", /^\/verse\//, 1]]) {
        for (let i = 0; i < times; i++) {
          t.step(`click “${name}”`);
          await page.locator("main").getByRole("button", { name, exact: true }).first().click();
          await page.waitForURL((u) => re.test(new URL(u).pathname), { timeout: 10_000 });
          const h1 = await heading(page, (s) => s !== home, "the heading of the item opened");
          t.expect(!/not found|something went wrong/i.test(h1), "a real item", `${new URL(page.url()).pathname}: “${h1}”`, "src/features/home/");
          if (name === "Surprise me") seen.push(new URL(page.url()).pathname);
          await t.go("/", { wait: "main h1" });
        }
      }
      // drawn at random: three draws that all open the same item mean it is not drawn at all
      t.expect(new Set(seen).size >= 2, "“Surprise me” to open different items over three clicks", seen.join(", "), "src/features/home/Home.tsx");
      if (top.length > 1) {
        t.step(`the next day, ${DAY2.slice(0, 10)}: reload`);
        await page.clock.setFixedTime(new Date(DAY2));
        await page.reload({ waitUntil: "domcontentloaded" });
        const v2 = await shown();
        t.expect(v2 === dayVerse(DAY2) && v2 !== dayVerse(DAY1), `another verse the next day, ${dayVerse(DAY2)}`, v2, "src/features/home/Home.tsx");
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
    id: "6.3-journey", rows: ["6.3"], title: "Guided journey: start, mark a stop read, next (marks nothing), previous, leave; the itinerary offers to continue",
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
      t.step("Next (moves on without marking the stop as read)");
      await bar.getByRole("link", { name: /^Next/ }).click();
      await page.waitForURL(/[?&]stop=3\b/);
      await until(async () => /Stop 3 of/i.test(await barText()), "the bar at stop 3");
      const afterNext = await bar.getByRole("progressbar").getAttribute("aria-valuenow");
      t.expect(afterNext === "1", "still one stop visited after “Next” (a stop is marked by the mark button, its tick, or 20 seconds on it)", afterNext, "src/features/journeys/JourneyBar.tsx");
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
      const cont = page.getByRole("link", { name: /^Continue at stop 2$/ });
      await cont.waitFor({ timeout: 8000 }).catch(async () => {
        const saved = await storage(page, "vani-journeys");
        t.expect(false, "“Continue at stop 2” after one stop read and one passed with “Next”", `no such link; vani-journeys = ${JSON.stringify(saved).slice(0, 160)}`, "src/features/journeys/JourneyPage.tsx");
      });
    },
  },
  {
    id: "6.4-meaning", rows: ["6.4"], title: "Search by meaning: a thought in other words finds its passages (timed), the closest sentence marked; Letters chip, more like this, back",
    async run(t) {
      const { page } = t;
      if (!t.index("public/index/sem/manifest.json")) throw new SkipFlow("the meaning index is not generated (public/index/sem)");
      const BOX = 'main input[aria-label="A thought, in your own words"]';
      const CARD = "main [data-unit]";
      const results = (q) => until(async () => {
        const r = page.locator(`main [data-sem-results]`).first();
        return (await r.count()) && (await r.getAttribute("data-sem-results")) === q && (await r.getAttribute("data-stale")) === "0";
      }, `the passages for “${q}”`, { timeout: 30_000 });
      const submit = async (q) => { await page.locator(BOX).fill(q); await page.locator("main form[role=search] button[type=submit]").click(); };
      await t.go("/meaning", { wait: BOX });
      // a thought that never names Jagāi and Mādhāi, whose story it tells
      const q1 = "two drunken brothers who attacked a holy man and were forgiven";
      t.step(`search for “${q1}”`);
      const t0 = Date.now();
      await submit(q1);
      await results(q1);
      t.metric("firstResultsMs", Date.now() - t0);
      t.expect(new URL(page.url()).searchParams.get("q") === q1, "the thought in the address (?q=)", page.url(), "src/features/sem/SemPage.tsx");
      const status = (await page.locator("main [data-sem-status]").innerText()).replace(/\s+/g, " ");
      const ms = num((status.match(/([\d,]+)\s*ms/) ?? [])[1]);
      t.metric("scoringMs", ms);
      // 17–24 ms on an idle machine, up to 300 ms on a busy one: only ten times the idle figure is a fault
      t.expect(ms > 0 && ms < 2500, "the ranking computed in under 2,500 ms (about 20 ms on an idle machine)", status, "src/features/sem/core.ts");
      if (ms >= 50) t.warn(`ranking took ${ms} ms (aim: under 50 ms) — src/features/sem/core.ts`);
      t.expect((await page.locator(CARD).count()) === 10, "10 passages first", await page.locator(CARD).count(), "src/features/sem/SemPage.tsx");
      await page.locator(`${CARD} [data-excerpt] [data-best]`).first().waitFor({ timeout: 20_000 });
      t.expect((await page.locator(CARD).first().locator("[data-best]").count()) === 1, "one marked sentence in the first passage", await page.locator(CARD).first().locator("[data-best]").count(), "src/features/sem/core.ts");
      // a passage loads its text when it comes near the window: scroll through the first five as a reader would
      const top5 = [];
      for (let i = 0; i < 5; i++) {
        const card = page.locator(CARD).nth(i);
        await card.scrollIntoViewIfNeeded();
        top5.push(await card.locator("[data-excerpt]").textContent({ timeout: 20_000 }));
      }
      t.expect(top5.some((x) => fold(x).includes("jagai")), "Jagāi and Mādhāi among the first five passages (the thought does not name them)", top5.map((x) => x.slice(0, 60)).join(" | "), "src/features/sem/engine.ts");
      t.step("the Letters chip");
      await page.locator('main [data-kind-chip="letter"]').click();
      await until(async () => { const ks = await page.locator(CARD).evaluateAll((cs) => cs.map((c) => c.getAttribute("data-kind"))); return new URL(page.url()).searchParams.get("kind") === "letter" && ks.length > 0 && ks.every((k) => k === "letter"); }, "letters only, and ?kind=letter in the address", { timeout: 20_000 });
      await page.locator('main [data-kind-chip="all"]').click();
      await until(async () => !new URL(page.url()).searchParams.get("kind"), "all collections again");
      t.step("More like this, under the first passage");
      await page.locator(`${CARD} [data-more]`).first().click();
      const nb = await until(async () => { const n = await page.locator("main [data-more-list] a[data-nb]").count(); return n >= 3 ? n : false; }, "passages close to the first one", { timeout: 20_000 });
      t.metric("moreLikeThis", nb);
      const q2 = "pleasure and pain come and go like summer and winter";
      t.step(`a second thought, “${q2}”, then back`);
      await submit(q2);
      await results(q2);
      await page.goBack();
      await results(q1);
      t.expect((await page.locator(BOX).inputValue()) === q1, "back: the first thought in the box again", await page.locator(BOX).inputValue(), "src/features/sem/SemPage.tsx");
      if (!t.mobile) {
        t.step("↓ from the box");
        await page.locator(BOX).focus();
        await page.keyboard.press("ArrowDown");
        t.expect(await page.evaluate(() => document.activeElement?.hasAttribute("data-hit")), "the first passage focused", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)), "src/features/sem/SemPage.tsx");
      }
    },
  },
];
