/* Section 14 of the feature tracker — the knowledge layer: concept look-up → concept page → its source; a catalogue
 * filter; the question atlas. Every knowledge screen must carry the "AI-extracted, pending review" notice (CLAUDE.md). */
import { heading, nf, num, settledTally, until, fold } from "./lib.mjs";

const notice = (page) => page.locator("main").getByRole("note").filter({ hasText: /AI-extracted|extracted by AI/ });

export default [
  {
    id: "14.4-concept", rows: ["14.2", "14.4", "14.9"], title: "Look up a concept on the hub, open its page (with the AI notice), follow a source to the text",
    async run(t) {
      const { page } = t; const c = t.need("concept");
      await t.go("/knowledge", { wait: "main h1" });
      const box = page.getByRole("combobox", { name: /^Look up a concept/ });
      t.step(`type “${c.query}”`);
      await box.fill(c.query);
      const opt = page.getByRole("listbox", { name: "Matching concepts" }).getByRole("option").first();
      await opt.waitFor({ timeout: 10_000 });
      const label = (await opt.innerText()).split("\n")[0].trim();
      t.step(`Enter (first match: “${label}”)`);
      await box.press("Enter");
      await page.waitForURL(/\/knowledge\/concept\//);
      const h1 = await heading(page, c.query, `a concept page about “${c.query}”`);
      t.expect(await notice(page).count() > 0, "the “AI-extracted, pending review” notice on the concept page", "no notice", "src/features/kg/KgNotice.tsx");
      const where = page.locator("main section", { has: page.getByRole("heading", { name: "Where it appears" }) }).first();
      await where.waitFor({ timeout: 10_000 });
      const src = where.locator('a[href^="/lectures/"], a[href^="/letters/"], a[href^="/books/"], a[href^="/read/"]').first();
      const href = await src.getAttribute("href");
      t.step(`follow the source ${href}`);
      await src.click();
      await page.waitForURL((u) => href.startsWith(new URL(u).pathname));
      await heading(page, (s) => s !== h1, "the heading of the source text");
      const m = href.match(/#S(\d+)$/);
      if (m) await page.locator(`section#S${m[1]}`).waitFor({ state: "attached", timeout: 10_000 });
    },
  },
  {
    id: "14.5-catalogue", rows: ["14.5", "14.9"], title: "Catalogue of analogies: one domain, a source-type filter whose count is the list's, kept after a reload",
    async run(t) {
      const { page } = t;
      await t.go("/knowledge/analogies", { wait: 'main nav[aria-label="Domains"] a' });
      t.expect(await notice(page).count() > 0, "the AI notice on the catalogue", "no notice", "src/features/kg/KgNotice.tsx");
      const dom = page.locator('main nav[aria-label="Domains"] a').nth(1);
      const domN = num((await dom.innerText()).match(/([\d,]+)\s*$/)?.[1]);
      const name = (await dom.innerText()).replace(/[\d,]+\s*$/, "").trim();
      t.step(`open the domain “${name}”`);
      await dom.click();
      await page.waitForURL(/\/knowledge\/analogies\/[^/?]+/);
      const line = page.locator("main [aria-live]").filter({ hasText: /\d[\d,]*\s+analog/ }).first();
      const count = async () => num(((await line.innerText().catch(() => "")).match(/^\s*([\d,]+)/) ?? [])[1]);
      let last = -1, since = Date.now();
      const n0 = await until(async () => { const n = await count(); if (!n) return false; if (n !== last) { last = n; since = Date.now(); return false; } return Date.now() - since > 800 ? n : false; }, "the analogies of the domain", { timeout: 20_000 });
      t.expect(!domN || n0 === domN, `${nf(domN)} analogies in the list, the number on the domain chip`, nf(n0), "src/features/kg/catalogs/Explorer.tsx");
      const facets = page.locator('main [role="group"][aria-label="Source type"] button[aria-pressed="false"]:not([disabled])');
      const texts = await facets.evaluateAll((bs) => bs.map((b) => b.innerText));
      const i = texts.reduce((a, s, k) => (num(s.match(/([\d,]+)\s*$/)?.[1]) > num(texts[a].match(/([\d,]+)\s*$/)?.[1]) ? k : a), 0);
      const fn = num(texts[i].match(/([\d,]+)\s*$/)?.[1]);
      t.step(`Source type: ${texts[i].replace(/\s+/g, " ")}`);
      await facets.nth(i).click();
      const n1 = await until(async () => { const n = await count(); return n && n !== n0 ? n : (fn === n0 ? n : false); }, "the list to follow the filter");
      t.expect(n1 === fn, `${nf(fn)} analogies, the number on the chip`, nf(n1), "src/features/kg/catalogs/Explorer.tsx");
      t.expect(/ of [\d,]+ loaded/.test(await line.innerText()), "“… of N loaded” once a filter is set", await line.innerText(), "src/features/kg/catalogs/Explorer.tsx");
      t.step("reload");
      const url = page.url();
      await page.reload({ waitUntil: "domcontentloaded" });
      const n2 = await until(async () => { const n = await count(); return n === n1 ? n : false; }, `${nf(n1)} analogies again after a reload (${new URL(url).search || "no filter in the address"})`, { timeout: 20_000 });
      t.expect(n2 === n1, `${nf(n1)} after a reload`, nf(n2), "src/features/kg/catalogs/Explorer.tsx");
    },
  },
  {
    id: "14.10-asked", rows: ["14.10", "14.9"], title: "Question atlas: a year narrows the list to that year's number, also after a reload",
    async run(t) {
      const { page } = t; const a = t.need("asked");
      await t.go("/knowledge/asked", { wait: "main h1" });
      t.expect(await notice(page).count() > 0, "the AI notice on the question atlas", "no notice", "src/features/kg/KgNotice.tsx");
      const all = await settledTally(page, "questions?", { timeout: 25_000 });
      t.expect(all === a.total, `${nf(a.total)} questions (kg/asked/index.json)`, nf(all), "src/features/kg/asked/AskedPage.tsx");
      const bar = page.locator(`main [role="group"][aria-label^="Questions per year"] button[aria-label^="${a.year}:"]`);
      await bar.waitFor({ timeout: 10_000 });
      const said = num((await bar.getAttribute("aria-label")).split(":")[1].split(" questions")[0]);
      t.expect(said === a.count, `the ${a.year} bar to say ${nf(a.count)} questions (index)`, said, "src/features/kg/asked/charts.tsx");
      t.step(`choose ${a.year}`);
      await bar.click();
      await page.waitForURL(new RegExp(`[?&]y=${a.year}`));
      const n = await settledTally(page, "questions?", { not: all, timeout: 20_000 });
      t.expect(n === a.count, `${nf(a.count)} questions of ${a.year}`, nf(n), "src/features/kg/asked/AskedPage.tsx");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      const n2 = await settledTally(page, "questions?", { timeout: 20_000 });
      t.expect(n2 === n, `${nf(n)} after a reload`, nf(n2), "src/features/kg/asked/AskedPage.tsx");
    },
  },
];
