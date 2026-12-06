/* Section 7 of the feature tracker — the corpus in pictures: the atlas, the verse heat grid, the Sanskrit words. */
import { SkipFlow, fold, heading, nf, num, until } from "./lib.mjs";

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
    id: "7.2-heat", rows: ["7.2"], title: "Verse heat grid: hovering a cell names the verse and its citations; a click opens it", desktop: true,
    async run(t) {
      const { page } = t;
      const ch1 = t.index("public/index/verses/ch/BG_1.json");
      const firstVerse = ch1?.verses?.[0];
      await t.go("/explore/heat", { wait: 'main canvas[role="img"][aria-label^="Grid of verses"]' });
      const canvas = page.locator('main canvas[role="img"][aria-label^="Grid of verses"]').first();
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      const box = await canvas.boundingBox();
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
];
