/* Section 15 of the feature tracker — extraction coverage (stage 4): the dashboard shows the numbers of the coverage
 * tables; a verse's marker leads to its file page; the raw file opens there. */
import { nf, until } from "./lib.mjs";

const text = async (page) => (await page.locator("main").innerText()).replace(/\s+/g, " ");

export default [
  {
    id: "15.3-coverage", rows: ["15.3"], title: "Coverage dashboard and a collection page show the numbers of public/index/stage4/summary.json",
    async run(t) {
      const { page } = t; const cov = t.need("coverage");
      const s4 = t.index("public/index/stage4/summary.json");
      await t.go("/pipeline", { wait: "main h1" });
      await until(async () => (await text(page)).includes(nf(cov.files)), `${nf(cov.files)} texts on the page`, { timeout: 15_000 });
      const all = await text(page);
      const checks = [
        [`${nf(cov.complete)} of ${nf(cov.files)}`, `“${nf(cov.complete)} of ${nf(cov.files)}” texts with their knowledge file`],
        [nf(cov.stage4Files), `${nf(cov.stage4Files)} knowledge files`],
      ];
      for (const [needle, what] of checks) t.expect(all.includes(needle), what, `not on the page (“${all.slice(0, 240)}…”)`, "src/features/pipeline/PipelinePage.tsx");
      const key = (s4.order ?? Object.keys(s4.collections)).find((k) => s4.collections[k].stage3Files > 0 && s4.collections[k].complete > 0);
      const c = s4.collections[key];
      t.step(`open the collection ${key}`);
      await t.go(`/pipeline/${key}`, { wait: "main h1" });
      await until(async () => (await text(page)).includes(nf(c.stage3Files)), `${nf(c.stage3Files)} on the ${key} page`, { timeout: 15_000 });
      const one = await text(page);
      t.expect(one.includes(nf(c.complete)) && one.includes(nf(c.stage3Files)), `${nf(c.complete)} of ${nf(c.stage3Files)} for ${key}`, one.slice(0, 240), "src/features/pipeline/PipelinePage.tsx");
      t.expect(one.includes(nf(c.stage4Files)), `${nf(c.stage4Files)} knowledge files for ${key}`, "not on the page", "src/features/pipeline/PipelinePage.tsx");
    },
  },
  {
    id: "15.5-marker", rows: ["15.5", "15.4"], title: "The stage 4 marker on a verse leads to its file page, where the raw JSON opens",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      const link = page.locator(`main a[href="/stage4/v/${v.id}"]`).first();
      await link.waitFor({ state: "attached", timeout: 15_000 });
      t.step(`follow “${(await link.innerText()).trim()}”`);
      await link.scrollIntoViewIfNeeded();
      await link.click();
      await page.waitForURL(`**/stage4/v/${v.id}`);
      await page.locator("main h1").first().waitFor();
      t.step("View raw JSON");
      const open = page.getByRole("button", { name: "View raw JSON" }).first();
      await open.waitFor({ timeout: 10_000 });
      await open.click();
      const loaded = page.getByRole("button", { name: "Copy JSON" }).first();
      const missing = page.locator("main").getByText("The raw file is not served from this site.");
      await until(async () => (await loaded.count()) > 0 || (await missing.count()) > 0, "the raw file to load", { timeout: 20_000 });
      t.expect(await loaded.count() > 0, "the raw stage 4 file shown (the QA server serves data/stage4)", "“The raw file is not served from this site.”", "src/features/pipeline/RawJson.tsx");
    },
  },
];
