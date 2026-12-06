/* Section 7 of the feature tracker — the corpus in pictures: the atlas, the verse heat grid, the Sanskrit words, the
 * trends, the explore hub and the corpus pulse. */
import { SkipFlow, fold, heading, nf, num, settledTally, until } from "./lib.mjs";

export default [
  {
    id: "7.1-atlas", rows: ["7.1"], title: "Corpus atlas: zoom into a block, back out by the breadcrumb, a leaf opens its item",
    async run(t) {
      const { page } = t;
      await t.go("/explore/atlas", { wait: 'main [role="group"][aria-label="Shown as"]' });
      if (t.mobile) {                     // a phone opens the atlas as a list: switch to the treemap
        t.step("Shown as: Treemap");
        await page.locator('main [role="group"][aria-label="Shown as"] button').filter({ hasText: /^Treemap$/ }).click();
      }
      await page.locator('main button[aria-label$=", zoom in"]').first().waitFor({ timeout: 20_000 });
      const zoomables = () => page.locator('main button[aria-label$=", zoom in"]');
      const top = await zoomables().evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
      const first = top[0];
      const plainButtons = () => page.locator("main button:not([aria-label])").evaluateAll((bs) => bs.map((b) => (b.textContent ?? "").trim()).filter(Boolean));
      const before = new Set(await plainButtons());
      t.step(`zoom into “${first}”`);
      await zoomables().first().click();
      await until(async () => { const now = await page.locator('main button[aria-label$=", zoom in"], main button[aria-label$=", open"]').evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label"))); return now.length && !now.includes(first) ? now : null; }, "the blocks inside it");
      const rootName = await until(async () => (await plainButtons()).find((x) => !before.has(x)) ?? null, "a breadcrumb back to the whole corpus", { timeout: 4000 });
      t.step(`breadcrumb “${rootName}”`);
      await page.locator("main button:not([aria-label])", { hasText: rootName }).first().click();
      await until(async () => (await zoomables().evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")))).includes(first), "the whole corpus again");
      t.step("zoom in until a leaf can be opened");
      for (let depth = 0; depth < 6 && !(await page.locator('main button[aria-label$=", open"]').count()); depth++) {
        const before = await zoomables().first().getAttribute("aria-label");
        await zoomables().first().click();
        await until(async () => (await page.locator('main button[aria-label$=", open"]').count()) > 0 || (await zoomables().first().getAttribute("aria-label").catch(() => null)) !== before, "a deeper level");
      }
      const leaf = page.locator('main button[aria-label$=", open"]').first();
      t.expect(await leaf.count() > 0, "a block that opens an item", "none after six levels", "src/features/explore/AtlasPage.tsx");
      const name = await leaf.getAttribute("aria-label");
      t.step(`open “${name}”`);
      await leaf.click();
      await page.waitForURL((u) => !new URL(u).pathname.startsWith("/explore/atlas"), { timeout: 10_000 });
      await heading(page, (s) => s !== "Corpus atlas", "the heading of the item opened");
    },
  },
  {
    // on a phone (--mobile) by touch: a finger has no hover, so the first tap names the verse under the grid, Next steps
    // to the following verse, and “Open the verse” opens it (HeatPage.tsx `choose`)
    id: "7.2-heat", rows: ["7.2"], title: "Verse heat grid: hovering (or, on a phone, tapping) a cell names the verse and its citations; it opens the verse",
    async run(t) {
      const { page } = t;
      const ch1 = t.index("public/index/verses/ch/BG_1.json");
      const firstVerse = ch1?.verses?.[0];
      await t.go("/explore/heat", { wait: 'main canvas[role="img"][aria-label^="Grid of verses"]' });
      const canvas = page.locator('main canvas[role="img"][aria-label^="Grid of verses"]').first();
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const box = await canvas.boundingBox();
      if (t.mobile) {
        const second = ch1?.verses?.[1];
        const chosen = page.getByRole("group", { name: "The verse of the chosen cell" });
        const said = async () => ((await chosen.count()) ? (await chosen.innerText()).replace(/\s+/g, " ") : "");
        t.step("tap the first cell of the grid");
        await page.touchscreen.tap(box.x + 33, box.y + 5);
        await chosen.waitFor({ timeout: 10_000 });
        if (firstVerse) {
          await until(async () => (await said()).includes(firstVerse.label), `the chosen verse named under the grid (${firstVerse.label})`, { timeout: 8000 }).catch(() => {});
          const s = await said();
          t.expect(s.includes(firstVerse.label) && /cited [\d,]+×|not cited/.test(s), `${firstVerse.label} and its citations under the grid`, s.slice(0, 120), "src/features/explore/HeatPage.tsx");
        }
        t.expect(/\/explore\/heat/.test(page.url()), "the first tap only chooses (the page stays)", page.url(), "src/features/explore/HeatPage.tsx");
        if (second) {
          t.step("tap Next");
          await chosen.getByRole("button", { name: "Next" }).tap();
          await until(async () => (await said()).includes(second.label), `the next verse named (${second.label})`, { timeout: 8000 });
        }
        const want = second ?? firstVerse;
        t.step("tap “Open the verse”");
        await chosen.getByRole("link", { name: "Open the verse" }).tap();
        await page.waitForURL(/\/verse\//, { timeout: 10_000 });
        if (want) t.expect(page.url().endsWith(`/verse/${want.id}`), `/verse/${want.id}`, page.url(), "src/features/explore/HeatPage.tsx");
        await heading(page, (s) => !/heat/i.test(s), "the verse page");
        return;
      }
      t.step("hover the first cell of the grid");
      await page.mouse.move(box.x + 33, box.y + 5);
      const tip = page.getByRole("tooltip").filter({ hasText: "Cited elsewhere" });
      await tip.waitFor({ timeout: 5000 });
      const text = (await tip.innerText()).replace(/\s+/g, " ");
      if (firstVerse) t.expect(text.includes(firstVerse.label), `the tooltip of ${firstVerse.label}`, text.slice(0, 100), "src/features/explore/HeatPage.tsx");
      t.step("click it");
      await page.mouse.click(box.x + 33, box.y + 5);
      await page.waitForURL(/\/verse\//, { timeout: 10_000 });
      if (firstVerse) t.expect(page.url().endsWith(`/verse/${firstVerse.id}`), `/verse/${firstVerse.id}`, page.url(), "src/features/explore/HeatPage.tsx");
      await heading(page, (s) => !/heat/i.test(s), "the verse page");
    },
  },
  {
    id: "7.4-words", rows: ["7.4", "5.1"], title: "Sanskrit words: the top thirty match the dictionary index; a bubble opens its word with the same count",
    async run(t) {
      const { page } = t;
      const top = t.index("public/index/dict/index.json")?.top ?? [];
      if (top.length < 3) throw new SkipFlow("the dictionary index has no list of frequent words (public/index/dict/index.json top)");
      await t.go("/explore/words", { wait: "main h1" });
      const list = page.locator("main ol li a");
      await list.first().waitFor({ timeout: 15_000 });
      const rows = await list.evaluateAll((as) => as.map((a) => [...a.querySelectorAll(":scope > span")].map((s) => s.textContent.trim())));
      const want = top.slice(0, 30);
      const off = want.map(([w, n], i) => (rows[i]?.[1] === w && num(rows[i]?.[2]) === n ? null : `${i + 1}. ${w} ${nf(n)} ≠ ${rows[i]?.[1]} ${rows[i]?.[2]}`)).filter(Boolean);
      t.expect(rows.length === want.length && !off.length, `the top ${want.length} words and counts of dict/index.json`, off.length ? off.slice(0, 3).join(" · ") : `${rows.length} rows`, "src/features/explore/WordsPage.tsx");
      const [w, n] = top[2];
      t.step(`click the bubble of “${w}”`);
      const bubble = page.locator(`main svg a[aria-label="${w}, ${nf(n)} occurrences"]`);
      await bubble.waitFor({ timeout: 10_000 });
      await bubble.click();
      await page.waitForURL((u) => fold(decodeURIComponent(new URL(u).pathname)) === `/dictionary/${fold(w)}`);
      await heading(page, (s) => fold(s) === fold(w), `the dictionary page of “${w}”`);
      const text = await until(async () => { const s = (await page.locator("main").innerText()).replace(/\s+/g, " "); return s.includes(nf(n)) ? s : null; }, `${nf(n)} occurrences on the word page`, { timeout: 8000 })
        .catch(async () => (await page.locator("main").innerText()).replace(/\s+/g, " "));
      t.expect(text.includes(nf(n)), `${nf(n)} occurrences, as on the bubble`, text.slice(0, 160), "src/features/language/WordPage.tsx");
    },
  },
  {
    id: "7.3-trends", rows: ["7.3"], title: "Trends: a year's talks and letters in the yearly table open the lists with exactly those numbers; Back",
    async run(t) {
      const { page } = t;
      await t.go("/explore/trends", { wait: "main h1" });
      const table = page.locator("main table").filter({ has: page.locator("caption", { hasText: "Talks by kind, letters and words for each year" }) });
      // the yearly table sits in a closed "Show the yearly figures as a table" (details): open it
      const open = async () => {
        const sum = page.locator("main details > summary").filter({ hasText: /yearly figures as a table/i }).first();
        await sum.waitFor({ timeout: 20_000 });
        if (!(await sum.evaluate((el) => el.parentElement.open))) { t.step("Show the yearly figures as a table"); await sum.click(); }
        await table.waitFor({ timeout: 15_000 });
      };
      await open();
      // the busiest year of talks: the row with the largest figure in the "talks" column (a link to /lectures?year=Y)
      const rows = await table.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => {
        const a = [...tr.querySelectorAll("a[href]")];
        const talk = a.find((x) => /^\/lectures\?year=\d{4}$/.test(x.getAttribute("href") ?? ""));
        const letter = a.find((x) => /^\/letters\?year=\d{4}$/.test(x.getAttribute("href") ?? ""));
        return talk && letter ? { year: talk.getAttribute("href").slice(-4), talks: Number(talk.textContent.replace(/\D/g, "")), letters: Number(letter.textContent.replace(/\D/g, "")) } : null;
      }).filter(Boolean));
      t.expect(rows.length > 0, "years in the table with links to their talks and letters", "none", "src/features/explore/TrendsPage.tsx");
      const r = rows.reduce((a, x) => (x.talks > a.talks ? x : a), rows[0]);
      for (const [kind, noun, n] of [["lectures", "talks?", r.talks], ["letters", "letters?", r.letters]]) {
        t.step(`the ${noun.replace("?", "")} of ${r.year} in the table (${nf(n)})`);
        const link = table.locator(`a[href="/${kind}?year=${r.year}"]`).filter({ hasText: /^\s*[\d,]+\s*$/ }).first();
        await link.scrollIntoViewIfNeeded();
        await link.click();
        await page.waitForURL(`**/${kind}?year=${r.year}`);
        const got = await settledTally(page, noun, { timeout: 25_000 });
        t.expect(got === n, `${nf(n)} ${noun.replace("?", "")} in the list of ${r.year}, as the table says`, nf(got), kind === "lectures" ? "src/features/lectures/LecturesPage.tsx" : "src/features/letters/LettersPage.tsx");
        t.step("Back");
        await page.goBack();
        await page.waitForURL("**/explore/trends");
        await open();
      }
    },
  },
  {
    id: "7.5-hub", rows: ["7.5"], title: "Explore hub: the headline numbers are the index's; a year of the corpus pulse opens the timeline on that year",
    async run(t) {
      const { page } = t;
      const m = t.index("public/index/manifest.json"), c = m?.counts, q = t.index("public/index/stats.json")?.quality;
      t.expect(!!c, "index/manifest.json with its counts", "none", "scripts/build_index.py");
      const talks = (t.index("public/index/lectures.json") ?? []).filter((l) => !l.dupOf).length;
      t.expect(talks === c.lectures - (q?.duplicateRecordings ?? 0), `the talks of lectures.json (${nf(talks)}, each recording once) to be the manifest's ${nf(c.lectures)} less the ${nf(q?.duplicateRecordings ?? 0)} second files`, nf(c.lectures - (q?.duplicateRecordings ?? 0)), "scripts/build_index.py");
      await t.go("/explore", { wait: "main h1" });
      // book chapters: the chapters themselves (manifest prose.chapters), not every prose file (front matter included)
      const want = { Verses: c.verses, Talks: talks, Letters: c.letters, "Book chapters": m.prose?.chapters ?? c.bookChapters };
      const got = await until(async () => {
        const tiles = await page.evaluate((labels) => Object.fromEntries([...document.querySelectorAll("main .label")].filter((l) => labels.includes(l.textContent.trim())).map((l) => [l.textContent.trim(), (l.parentElement?.parentElement?.querySelector(".font-display")?.textContent ?? "").trim()])), Object.keys(want));
        return Object.keys(want).every((k) => /\d/.test(tiles[k] ?? "")) ? tiles : null;
      }, "the headline numbers of the hub", { timeout: 15_000 });
      const wrong = Object.entries(want).filter(([k, n]) => num(got[k]) !== n).map(([k, n]) => `${k} ${got[k]} (index ${nf(n)})`);
      t.expect(!wrong.length, "Verses, Talks, Letters and Book chapters as the index counts them", wrong.join(" · "), "src/features/explore/ExploreHub.tsx");
      // the corpus pulse (home page): one link per year, "1972: 409 talks, 659 letters — open on the timeline"
      await t.go("/", { wait: "main h1" });
      const cols = page.locator('main a[aria-label$="— open on the timeline"]');
      await until(async () => { if (await cols.count()) return true; await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.8))); return false; }, "the corpus pulse on the home page (a link per year)", { timeout: 20_000, every: 400 });
      const labels = await cols.evaluateAll((as) => as.map((a) => a.getAttribute("aria-label")));
      const year = labels.map((l) => l.match(/^(\d{4}): ([\d,]+) talks?/)).filter(Boolean).reduce((a, m) => (num(m[2]) > num(a[2]) ? m : a))[1];
      t.step(`the pulse column of ${year}`);
      const col = page.locator(`main a[aria-label^="${year}:"][aria-label$="— open on the timeline"]`).first();
      await col.scrollIntoViewIfNeeded();
      await col.click();
      await page.waitForURL(new RegExp(`/timeline\\?year=${year}$`));
      await until(async () => (await page.locator(`main button[data-year="${year}"]`).getAttribute("aria-pressed")) === "true", `the timeline open on ${year} (its year button pressed)`, { timeout: 20_000 });
    },
  },
  {
    id: "2.5-flows", rows: ["2.5"], title: "Citation flows: a canto's block opens the Bhāgavatam on that canto; Back returns to the diagram",
    async run(t) {
      const { page } = t;
      await t.go("/explore/flows?view=flows", { wait: "main h1" });      // the diagram: a phone opens the table (Matrix) unless the address asks
      const blocks = page.locator('main svg g[role="link"]');
      await until(async () => (await blocks.count()) > 3, "the blocks of the diagram (each a link)", { timeout: 20_000 });
      const labels = await blocks.evaluateAll((gs) => gs.map((g) => g.getAttribute("aria-label") ?? ""));
      // the canto with the most citations: "Śrīmad-Bhāgavatam · Canto 10: 1,234 citations"
      const cantos = labels.map((l) => l.match(/ · Canto (\d+): ([\d,]+) citations/)).filter(Boolean);
      t.expect(cantos.length > 0, "a block for a canto of the Śrīmad-Bhāgavatam", labels.slice(0, 6).join(" | "), "src/features/explore/FlowsPage.tsx");
      const best = cantos.reduce((a, m) => (num(m[2]) > num(a[2]) ? m : a));
      const canto = Number(best[1]);
      t.step(`the block “${best.input}” (focus, Enter)`);
      const block = blocks.nth(labels.indexOf(best.input));
      await block.focus();
      await page.keyboard.press("Enter");
      // the book's address (src/lib/refs.ts to.book: /read/<BOOK>) with the canto in ?g
      await page.waitForURL((u) => /^\/(read|books)\/[^/]+$/.test(new URL(u).pathname) && new URL(u).searchParams.has("g"));
      const g = new URL(page.url()).searchParams.get("g");
      t.expect(Number((g.match(/(\d+)$/) ?? [])[1]) === canto, `the address of canto ${canto} (?g=…${canto})`, page.url(), "src/features/explore/FlowsPage.tsx");
      const tab = page.getByRole("tablist", { name: "Cantos" }).locator('[role="tab"][aria-selected="true"]');
      await tab.waitFor({ timeout: 20_000 });
      const said = (await tab.innerText()).replace(/\s+/g, " ").trim();
      t.expect(new RegExp(`(^|\\D)${canto}(\\D|$)`).test(said), `canto ${canto} chosen on the book page`, `“${said}”`, "src/features/reader/BookToc.tsx");
      t.step("Back");
      await page.goBack();
      await page.waitForURL((u) => new URL(u).pathname === "/explore/flows");
      await until(async () => (await blocks.count()) > 3, "the diagram again after Back", { timeout: 20_000 });
    },
  },
  {
    // row 2.4: the graph and the list beside it hold the same connections (ConstellationPage.tsx); an item of the list
    // re-centres the constellation — address, side panel and trail — and "Back to the previous centre" returns
    id: "2.4-constellation", rows: ["2.4"], title: "Constellation: an item listed around a verse re-centres it (address, panel, trail); Back to the previous centre returns",
    timeout: 120,
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const press = (loc) => (t.mobile ? loc.tap() : loc.click());
      const side = page.locator('main aside[aria-label^="Connections of "]');
      const centre = async () => ((await side.count()) ? (await side.getAttribute("aria-label")).replace(/^Connections of /, "") : "");
      const home = `/constellation/verse/${encodeURIComponent(v.id)}`;
      await t.go(home, { wait: "main h1" });
      const items = side.locator("section[aria-label] li button");
      await until(async () => (await items.count()) > 0, `the connections of ${v.id} listed beside the graph`, { timeout: 30_000 });
      const first = await centre();
      const pick = items.first();
      const label = ((await pick.innerText()).split("\n")[0] ?? "").trim();
      t.step(`choose “${label}” in the list`);
      await pick.scrollIntoViewIfNeeded();
      await press(pick);
      await page.waitForURL((u) => /^\/constellation\/[a-z]+\/[^/]+$/.test(new URL(u).pathname) && new URL(u).pathname !== home, { timeout: 20_000 });
      const kindNow = new URL(page.url()).pathname.split("/")[2];
      const now = await until(async () => { const c = await centre(); return c && c !== first ? c : null; }, "the side panel to name the new centre", { timeout: 20_000 });
      const key = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
      const head = (s) => key(s).split(" ").slice(0, 2).join(" ");
      t.expect(key(now).includes(head(label)) || key(label).includes(head(now)), `the new centre to be “${label}”`, `“${now}” (${kindNow})`, "src/features/network/ConstellationPage.tsx");
      await until(async () => (await side.locator("section[aria-label] li").count()) > 0 || /No connections are recorded/.test(await side.innerText()), `the connections of “${now}”`, { timeout: 30_000 });
      const trail = page.getByRole("navigation", { name: "Where you have been" });
      const crumbs = (await trail.innerText()).replace(/\s+/g, " ");
      t.expect(key(crumbs).includes(head(first)), `the trail to keep ${first}`, crumbs.slice(0, 120), "src/features/network/ConstellationPage.tsx");
      t.step("Back to the previous centre");
      await press(trail.getByRole("button", { name: "Back to the previous centre" }));
      await page.waitForURL((u) => new URL(u).pathname === home, { timeout: 20_000 });
      await until(async () => (await centre()) === first, `the side panel to name ${first} again`, { timeout: 20_000 });
    },
  },
];
