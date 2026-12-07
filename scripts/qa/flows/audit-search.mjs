/* The audit of 6 December 2026, package search — the search page (/search) and its index. One flow per fault a reader
 * would notice coming back:
 *   A4a-01 a kind browsed without words says 0 · A4a-02 a date sort keeps the numbers of the unsorted search ·
 *   A4a-22/A4a-34 a talk counted once per passage · A4a-07 "Krishna" finds a tenth of "krsna" · A4a-37 the same word,
 *   another count · A10b-12 no way to search by meaning · A4a-12 sixty Tab stops before the first result · A4a-04 Back
 *   never returns to the previous words · A4a-23 a reference opened with Enter pulls back to the search · A13-05 Back
 *   from a result loses the place · A10b-26/A10b-39 a name never offers its page · A4a-33/A4a-21 no place filter, one
 *   year at a time · A3a-05 the time lens ignored · A4a-09 "npm run search-index" told to readers · U4 words and
 *   meaning in one list · A4a-11/A13-13 (with --mobile) small controls on a phone, nothing seen above the keyboard.
 * Ids and figures are taken from the generated index (t.index, t.need), never written here. */
import { fold, num, SkipFlow, sleep, until } from "./lib.mjs";

const PAGE = "src/features/search/SearchPage.tsx";
const PF = "src/features/search/pagefind.ts";
const TABLE = "public/pagefind/vani-table.json";
const BOX = 'main input[aria-label="Search the corpus"]';
const COUNT = "main [data-count]";
const HIT = "main #search-results a[data-hit]";

const table = (t) => { const v = t.index(TABLE); if (!v) throw new SkipFlow("the search index has no record table (public/pagefind/vani-table.json)"); return v; };
/** the number in the count line, once it is this search's */
const counted = async (t) => { await t.page.locator(COUNT).first().waitFor({ timeout: 45_000 }); return num(await t.page.locator(COUNT).first().getAttribute("data-count")); };
const tab = (t, id) => t.page.locator(`main [data-kind-tab="${id}"]`);
const tabCount = async (t, id) => { const c = tab(t, id).locator("[data-tab-count]"); return (await c.count()) ? num(await c.getAttribute("data-tab-count")) : null; };
const search = async (t, q, extra = "") => { await t.go(`/search?q=${encodeURIComponent(q)}${extra}`, { wait: BOX }); return counted(t); };

export default [
  {
    id: "audit-search-browse-kind", rows: ["13.5", "6.1"], title: "A type of text browsed without words: its tab gives its number, the same as the list (A4a-01)",
    async run(t) {
      const { page } = t; const n = table(t).n.song;
      await t.go("/search?kind=song", { wait: BOX });
      const c = await counted(t);
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      t.expect(c === n, `${n} songs in the count line (the record table)`, c, PAGE);
      t.expect((await tab(t, "Song").getAttribute("aria-selected")) === "true", "the Songs tab selected", await tab(t, "Song").getAttribute("aria-selected"), PAGE);
      t.expect((await tabCount(t, "Song")) === n, `the Songs tab says ${n}`, await tabCount(t, "Song"), PAGE);
      t.expect((await tabCount(t, "Verse")) > 0, "the Verses tab gives its own number, not 0", await tabCount(t, "Verse"), PAGE);
    },
  },
  {
    id: "audit-search-date-sort", rows: ["6.1"], title: "Sorted by date: only talks and letters are counted and listed, and the page says so (A4a-02)",
    async run(t) {
      const { page } = t;
      await search(t, "surrender", "&sort=oldest");
      for (const k of ["Verse", "Book", "Song"]) t.expect(await tab(t, k).isDisabled(), `the ${k} tab off under a date sort`, "enabled", PAGE);
      const all = await tabCount(t, "all"), talks = await tabCount(t, "Talk"), letters = await tabCount(t, "Letter");
      t.expect(all === talks + letters, "All = Talks + Letters", `${all} vs ${talks} + ${letters}`, PAGE);
      t.expect((await counted(t)) === all, "the count line = All", `${await counted(t)} vs ${all}`, PAGE);
      t.expect(/only talks and letters/i.test(await page.locator("main [data-date-note]").innerText()), "a line that says only dated texts are listed", "none", PAGE);
      const legends = (await page.locator("#search-filters legend").allInnerTexts()).join(" | ");
      t.expect(!/\bType\b/.test(legends), "no second type filter beside the tabs", legends, PAGE);
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
    },
  },
  {
    id: "audit-search-one-per-talk", rows: ["6.1"], title: "A talk is one result, however many of its passages hold the words; its other passages unfold (A4a-22, A4a-34)",
    async run(t) {
      const { page } = t; const talks = table(t).talk.segs.length;
      const n = await search(t, "surrender", "&kind=Talk");
      t.expect(n > 0 && n <= talks, `at most ${talks} talks`, n, PAGE);
      const more = page.locator("main [data-passages-toggle]").first();
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      if (!(await more.count())) { t.warn("no talk with a second passage on the first page"); return; }
      t.step("Show the other passages");
      await more.click();
      await page.locator("main [data-passage-list] a[data-hit]").first().waitFor({ timeout: 20_000 });
      const href = await page.locator("main [data-passage-list] a[data-hit]").first().getAttribute("href");
      t.expect(/^\/lectures\/[^?#]+\?hl=[^#]+#S\d+$/.test(href ?? ""), "a passage link that opens the talk at the passage, marked", href, PF);
    },
  },
  {
    id: "audit-search-spellings", rows: ["5.3", "6.1"], title: "“Krishna” and “krsna” are each searched in the other spelling too, and give the same count on a fresh page as after other searches (A4a-07, A4a-37)",
    async run(t) {
      const { page } = t;
      const fresh = await search(t, "Krishna");
      t.expect(/krsna/.test(fold(await page.locator("main [data-also]").innerText())), "“also searched as krsna”", "none", PF);
      const k = await search(t, "krsna");
      t.expect(/krishna/.test(fold(await page.locator("main [data-also]").innerText().catch(() => ""))), "“also searched as krishna”", "none", PF);
      t.expect(fresh === k, "Krishna and krsna find the same texts", `${fresh} vs ${k}`, PF);
      t.step("search kṛṣṇa, then Krishna again, in the same page");
      const box = page.locator(BOX);
      for (const q of ["kṛṣṇa", "Krishna"]) {
        await box.fill(q);
        await until(async () => (await page.locator(COUNT).count()) > 0 && fold(page.url()).includes(`q=${encodeURIComponent(q)}`.toLowerCase()), `the results for ${q}`, { timeout: 30_000 }).catch(() => {});
        await sleep(400);
      }
      await until(async () => (await page.locator(COUNT).count()) > 0, "the count", { timeout: 30_000 });
      const again = await counted(t);
      t.expect(again === fresh, "the same number as on the fresh page", `${again} vs ${fresh}`, PF);
    },
  },
  {
    id: "audit-search-same-address", rows: ["6.1"], title: "A word of two letters (“us”) counts the same on a fresh page as after longer words that begin with it were searched (A11-10, A4a-37)",
    async run(t) {
      const { page } = t;
      // Pagefind extends a word over the index chunks it has loaded; "use", "useful", "usual" load the chunks of the
      // words that begin with "us", so a page that does not load them itself counts fewer on a fresh tab
      const fresh = await search(t, "us");
      t.step("a new page: search use, useful, usual, then us");
      await t.go("/search", { wait: BOX });
      const box = page.locator(BOX);
      for (const q of ["use", "useful", "usual", "us"]) {
        await box.fill(q);
        await until(async () => (await page.locator(COUNT).count()) > 0 && new URL(page.url()).searchParams.get("q") === q, `the results for ${q}`, { timeout: 30_000 }).catch(() => {});
        await sleep(400);
      }
      await until(async () => (await page.locator(COUNT).count()) > 0, "the count", { timeout: 30_000 });
      const typed = await counted(t);
      t.expect(typed === fresh, "the same number for “us” as on the fresh page", `${typed} after the longer words vs ${fresh} fresh`, PF);
    },
  },
  {
    id: "audit-search-meaning-link", rows: ["6.1", "6.4"], title: "Search by meaning is offered beside the count and when nothing is found (A10b-12)",
    async run(t) {
      const { page } = t;
      await search(t, "surrender");
      t.expect((await page.locator('main a[data-meaning-link][href="/meaning?q=surrender"]').count()) === 1, "a “Search by meaning” link beside the count", 0, PAGE);
      await t.go(`/search?q=${encodeURIComponent("zqxjv wvqzx")}`, { wait: "main [data-nothing]" });
      t.expect((await page.locator('main [data-nothing] a[href^="/meaning?q="]').count()) === 1, "“Search by meaning” when nothing is found", 0, PAGE);
    },
  },
  {
    id: "audit-search-keyboard", rows: ["6.1"], desktop: true, title: "Keyboard: the results come a few Tab stops after the box, and a skip link leads to them; the type tabs are a tab list over a tab panel (A4a-12)",
    async run(t) {
      const { page } = t;
      await search(t, "surrender");
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      await page.locator(BOX).focus();
      let stops = 0;
      for (; stops < 30; stops++) {
        await page.keyboard.press("Tab");
        if (await page.evaluate(() => document.activeElement?.hasAttribute("data-hit"))) break;
      }
      // the box, its Clear button, two skip links, the meaning link, the tabs, the switch, the sort, then any pages that match the name
      t.expect(stops < 16, "the first result within 16 Tab stops of the box (the filters come after the results)", `${stops + 1} stops`, PAGE);
      await page.locator(BOX).focus();
      for (let i = 0; i < 4 && !(await page.evaluate(() => document.activeElement?.getAttribute("data-skip") === "results")); i++) await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      t.expect(await page.evaluate(() => !!document.activeElement?.hasAttribute("data-hit")), "“Skip to the results” puts focus on the first result", await page.evaluate(() => document.activeElement?.tagName), PAGE);
      t.expect((await page.locator('main [role="tabpanel"]#search-results').count()) === 1, "the results are the tab panel", 0, PAGE);
      await tab(t, "all").focus();
      await page.keyboard.press("ArrowRight");
      t.expect((await page.evaluate(() => document.activeElement?.getAttribute("data-kind-tab"))) === "Verse", "→ moves to the next tab", await page.evaluate(() => document.activeElement?.getAttribute("data-kind-tab")), PAGE);
    },
  },
  {
    id: "audit-search-history", rows: ["6.1"], title: "Back returns to the previous words and tab; Enter on a reference stays on the verse (A4a-04, A4a-23, A11-02)",
    async run(t) {
      const { page } = t;
      await t.go("/search", { wait: BOX });
      const box = page.locator(BOX);
      await box.focus();
      t.step("type “krsna”, pause, type “ consciousness”, pause, choose Talks");
      await page.keyboard.type("krsna", { delay: 30 }); await sleep(2000);
      await page.keyboard.type(" consciousness", { delay: 30 }); await sleep(2000);
      await counted(t);
      await tab(t, "Talk").click();
      await until(() => /kind=Talk/.test(page.url()), "kind=Talk in the address");
      t.step("Back");
      await page.goBack();
      await until(async () => !/kind=/.test(page.url()) && (await box.inputValue()) === "krsna consciousness", "the words without the tab", { timeout: 10_000 });
      t.step("Back");
      await page.goBack();
      await until(async () => (await box.inputValue()) === "krsna", "the words before the pause", { timeout: 10_000 });
      t.step("type a reference and press Enter at once");
      await t.go("/search", { wait: BOX });
      await page.locator(BOX).focus();
      await page.keyboard.type("bg 2.13", { delay: 10 });
      await sleep(120);
      await page.keyboard.press("Enter");
      await page.waitForURL(/\/verse\//, { timeout: 15_000 });
      await sleep(1500);
      t.expect(/\/verse\//.test(page.url()), "still on the verse a moment later", page.url(), PAGE);
    },
  },
  {
    id: "audit-search-back-place", rows: ["6.1"], title: "Back from a result: the results loaded by scrolling are there again (A13-05)",
    async run(t) {
      const { page } = t;
      await search(t, "why do we suffer");
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      const cards = page.locator("main #search-results > ol > li article");
      t.step("scroll until three pages are loaded");
      for (let i = 0; i < 8 && (await cards.count()) < 30; i++) { await page.mouse.wheel(0, 5000); await sleep(900); }
      const n = await cards.count();
      if (n < 25) throw new SkipFlow(`only ${n} results loaded`);
      t.step(`open result ${n - 1}`);
      await cards.nth(n - 2).locator("a[data-hit]").first().click();
      await page.waitForURL((u) => !u.pathname.startsWith("/search"), { timeout: 15_000 });
      await sleep(800);
      t.step("Back");
      await page.goBack();
      await until(async () => (await cards.count()) >= n, `${n} results again`, { timeout: 20_000 });
      t.expect((await page.evaluate(() => document.activeElement?.tagName)) !== "INPUT", "the box does not take focus on Back", "INPUT", PAGE);
    },
  },
  {
    id: "audit-search-names", rows: ["6.1"], title: "A name typed in the box offers its page above the text hits (A10b-26, A10b-39)",
    async run(t) {
      const { page } = t; const p = t.need("person");
      await search(t, p.name);
      await page.locator("main [data-names]").waitFor({ timeout: 30_000 });
      const hrefs = await page.locator("main [data-names] a[data-name-kind]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(hrefs.includes(`/people/${p.slug}`), `a link to /people/${p.slug}`, hrefs.join(" "), PAGE);
    },
  },
  {
    id: "audit-search-dict-word", rows: ["6.1", "5.3"], title: "A word typed as Sanskrit (with its diacritics) shows its dictionary entry above the text hits; an English word fetches no dictionary file (A10b-39)",
    async run(t) {
      const { page } = t;
      const dict = t.index("public/index/dict/index.json");
      const hit = (dict?.top ?? []).find(([w]) => w.length >= 4 && /^[^\s']+$/.test(w) && /[āīūṛṅñṭḍṇśṣṁḥ]/.test(w));
      if (!hit) throw new SkipFlow("no dictionary word with diacritics in public/index/dict/index.json");
      const [word, n] = hit;
      const dictFiles = [];
      page.on("request", (r) => { if (/\/index\/dict\//.test(r.url())) dictFiles.push(r.url()); });
      await search(t, word);
      const entry = page.locator("main [data-dict-word] a[data-dict-entry]");
      await entry.waitFor({ timeout: 30_000 });
      const href = await entry.getAttribute("href");
      t.expect(href === `/dictionary/${encodeURIComponent(word)}`, `a link to the word's page /dictionary/${word}`, href, PAGE);
      const text = await entry.innerText();
      t.expect(text.includes(word) && /Given in [\d,]+ verses?/.test(text), `the word and the number of verses (${n} uses in the index)`, text.replace(/\s+/g, " "), PAGE);
      const box = await page.locator("main [data-dict-word]").boundingBox(), first = await page.locator(HIT).first().boundingBox();
      t.expect(box && first && box.y < first.y, "the entry above the text hits", `entry at ${box?.y}, first hit at ${first?.y}`, PAGE);
      dictFiles.length = 0;
      await search(t, "surrender");
      await sleep(800);
      t.expect((await page.locator("main [data-dict-word]").count()) === 0 && dictFiles.length === 0, "no dictionary entry and no dictionary file for an English word", dictFiles.join(" ") || "an entry shown", PAGE);
    },
  },
  {
    id: "audit-search-filters", rows: ["6.1"], desktop: true, title: "Place filter; several years at once, each with its number (A4a-33, A4a-21)",
    async run(t) {
      const { page } = t;
      const all = await search(t, "surrender");
      const places = page.locator('#search-filters [data-facet="place"] button[role=checkbox]');
      t.expect((await places.count()) > 0, "a Place filter", 0, PAGE);
      const bars = page.locator("#search-filters [data-year-bars] button:not([disabled])");
      const ys = await bars.evaluateAll((b) => b.map((x) => x.getAttribute("aria-label")?.slice(0, 4)));
      if (ys.length < 2) throw new SkipFlow("fewer than two years with results");
      const [a, b] = ys.slice(-2);
      // the address changes at once; the page draws the new count a moment later (the router renders in a transition),
      // so each count is read once it has changed
      await page.locator(`#search-filters [data-year-bars] button[aria-label^="${a}:"]`).click();
      await until(() => page.url().includes(`year=${a}`), `year=${a}`);
      const one = await until(async () => { const n = await counted(t); return n !== all ? n : null; }, `the count of ${a}`, { timeout: 20_000 });
      await page.locator(`#search-filters [data-year-bars] button[aria-label^="${b}:"]`).click();
      await until(() => decodeURIComponent(page.url()).includes(`year=${a},${b}`), `year=${a},${b}`);
      const two = await until(async () => { const n = await counted(t); return n !== one ? n : null; }, `the count of ${a} and ${b}`, { timeout: 20_000 });
      t.expect(one < two && two <= all, `two years give more than one, and no more than all (${all})`, `${one} → ${two}`, PAGE);
    },
  },
  {
    id: "audit-search-lens", rows: ["3.2", "6.1"], title: "The time lens limits the talks and letters of a search, and the page says so (A3a-05)",
    async run(t) {
      const { page } = t; const y = t.need("lensYear");
      const before = await search(t, "Krishna");
      await page.evaluate((yr) => localStorage.setItem("vani-lens", JSON.stringify({ state: { from: `${yr}-01-01`, to: `${yr}-12-31` }, version: 0 })), typeof y === "object" ? y.year ?? y : y);
      await page.reload();
      const after = await counted(t);
      t.expect(after < before, "fewer results inside the lens", `${after} vs ${before}`, PAGE);
      t.expect(/Time lens/.test(await page.locator("main [data-lens-note]").innerText()), "a line that names the lens", "none", PAGE);
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
    },
  },
  {
    id: "audit-search-unavailable", rows: ["6.1"], title: "The index cannot be loaded: a plain message and Try again — no build command (A4a-09)",
    async run(t) {
      const { page } = t;
      t.allow(/pagefind|Failed to load resource|ERR_FAILED/);
      await page.route("**/pagefind/**", (r) => r.abort());
      await t.go("/search?q=surrender", { wait: "main [data-search-unavailable]" });
      const text = await page.locator("main [data-search-unavailable]").innerText();
      t.expect(!/npm run/.test(text), "no npm command for a reader", text.slice(0, 120), PAGE);
      await page.unroute("**/pagefind/**");
      t.step("Try again");
      await page.locator("main [data-retry]").click();
      t.expect((await counted(t)) > 0, "the results after Try again", 0, PAGE);
    },
  },
  {
    id: "audit-search-phone", rows: ["6.1"], title: "A phone: 44 px controls, the filters in a sheet that ends with “Show N results”, the sort inside it; with the keyboard up the box goes to the top and the count shows (A4a-11, A13-13)",
    async run(t) {
      const { page } = t;
      if (!t.mobile) throw new SkipFlow("a phone check: run with --mobile");
      await search(t, "surrender");
      const low = async (sel) => (await page.locator(sel).evaluateAll((els) => els.filter((e) => e.offsetParent !== null).map((e) => Math.round(e.getBoundingClientRect().height)))).filter((h) => h < 44);
      for (const [what, sel] of [["the type tabs", "main [data-kind-tab]"], ["Filters", "main [data-filters-button]"], ["the switch", 'main [role="radiogroup"] [role="radio"]'], ["Clear", 'main button[aria-label="Clear search"]']]) {
        t.expect(!(await low(sel)).length, `${what} at least 44 px high`, (await low(sel)).join(", "), PAGE);
      }
      t.step("Filters");
      await page.locator("main [data-filters-button]").tap();
      const sheet = page.getByRole("dialog", { name: "Filters" });
      await sheet.waitFor({ timeout: 10_000 });
      t.expect((await sheet.locator("[data-sheet-sort]").count()) === 1, "the sort in the sheet", 0, PAGE);
      t.expect(/^Show [\d,]+ results?$/.test(await sheet.locator("[data-sheet-done]").innerText()), "“Show N results” at the foot of the sheet", await sheet.locator("[data-sheet-done]").innerText(), PAGE);
      const rows = await sheet.locator('[data-facet] button[role="checkbox"], [data-year-grid] button').evaluateAll((b) => b.map((e) => Math.round(e.getBoundingClientRect().height)).filter((h) => h > 0 && h < 44));
      t.expect(!rows.length, "filter rows and years at least 44 px high", rows.join(", "), PAGE);
      await sheet.locator("[data-sheet-done]").tap();
      await until(async () => !(await sheet.isVisible().catch(() => false)), "the sheet closed");
      t.step("the keyboard up: 375 × 450; tap the box and type");
      await page.setViewportSize({ width: 375, height: 450 });
      await t.go("/search", { wait: BOX });
      await page.locator(BOX).tap();
      await sleep(500);
      await page.keyboard.type("why do we suffer", { delay: 20 });
      await counted(t);
      await sleep(600);
      const at = await page.evaluate(() => ({ box: document.querySelector('main input[aria-label="Search the corpus"]')?.getBoundingClientRect().top ?? 999, count: document.querySelector("main [data-count-line]")?.getBoundingClientRect().bottom ?? 999 }));
      t.expect(at.box < 130, "the box near the top", Math.round(at.box), PAGE);
      t.expect(at.count < 380, "the count above the keyboard and the tab bar", Math.round(at.count), PAGE);
    },
  },
  {
    id: "audit-search-both", rows: ["6.1", "6.4"], title: "Words and meaning in one list: each row says why it is there (U4, A4a-35)",
    async run(t) {
      const { page } = t;
      if (!t.index("public/index/sem/manifest.json")) throw new SkipFlow("the meaning index is not generated (public/index/sem)");
      await search(t, "why do we suffer", "&mode=both");
      await page.locator("main #search-results [data-why]").first().waitFor({ timeout: 60_000 });
      const whys = await page.locator("main #search-results [data-why]").evaluateAll((p) => p.map((x) => x.getAttribute("data-why")));
      t.expect(whys.includes("meaning") || whys.includes("both"), "rows found by meaning among the first", whys.slice(0, 12).join(" "), PAGE);
      t.expect(whys.includes("words") || whys.includes("both"), "rows found by the words among the first", whys.slice(0, 12).join(" "), PAGE);
      // a row found by meaning only, or by both (which rows the first page holds depends on the index of the day)
      const byMeaning = page.locator('main #search-results article:has([data-why="meaning"]) a[data-hit], main #search-results article:has([data-why="both"]) a[data-hit]').first();
      const href = await byMeaning.getAttribute("href", { timeout: 20_000 });
      t.expect(/[?&]hl=/.test(href ?? ""), "a passage found by meaning opens at its sentence (?hl=)", href, PAGE);
    },
  },
  {
    id: "audit-search-journeys", rows: ["6.1"], title: "Words that ask for a journey show the guided journeys above the text hits; an ordinary search loads none (A10b-39)",
    async run(t) {
      const { page } = t;
      const asked = [];
      page.on("request", (r) => { if (/\/index\/lectures\.json/.test(r.url())) asked.push(r.url()); });
      await search(t, "surrender");
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      t.expect((await page.locator("main [data-journeys]").count()) === 0, "no journeys for an ordinary search", "a journeys block", PAGE);
      t.expect(asked.length === 0, "the journeys' indexes are not fetched for an ordinary search", asked.join(" "), PAGE);
      t.step("search for: journeys 1976");
      await search(t, "journeys 1976");
      const links = page.locator("main [data-journeys] a[data-journey]");
      await links.first().waitFor({ timeout: 60_000 });
      const labels = await links.allInnerTexts();
      t.expect(labels.length > 0 && labels.every((l) => l.includes("1976")), "every journey listed has 1976 in its name", labels.join(" | "), PAGE);
      const href = await links.first().getAttribute("href");
      t.expect(/^\/journeys\/[^/]+$/.test(href ?? ""), "a journey opens its page", href, PAGE);
    },
  },
  {
    id: "audit-search-letters-to", rows: ["6.1", "4.1"], title: "Search the letters to one person: the person page links to it, the list holds exactly their letters (A4a-36)",
    async run(t) {
      const { page } = t;
      const person = t.need("person", "the index has no person with letters and talks");
      const res = await page.request.get(`${t.base}/pagefind/vani-to.json`);
      const rec = res.ok() && /json/.test(res.headers()["content-type"] ?? "") ? await res.json() : null;
      if (!rec?.to) throw new SkipFlow("the search index does not yet name the recipients of the letters (pagefind/vani-to.json: scripts/build_search.mjs, next search run)");
      await t.go(`/people/${person.slug}`, { wait: "main [data-search-to]" });
      await page.locator("main [data-search-to]").click();
      await page.waitForURL(/\/search\?to=/);
      const n = await counted(t);
      t.expect(n === person.letters, `${person.letters} letters to ${person.name} (their page lists as many)`, n, PAGE);
      t.expect(/Letters to/.test(await page.locator("main [data-chips]").innerText()), "a chip says whose letters are searched", await page.locator("main [data-chips]").innerText(), PAGE);
      await page.locator(HIT).first().waitFor({ timeout: 30_000 });
      const hrefs = await page.locator(HIT).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(hrefs.length > 0 && hrefs.every((h) => /^\/letters\//.test(h ?? "")), "only letters are listed", hrefs.slice(0, 3).join(" "), PAGE);
    },
  },
];
