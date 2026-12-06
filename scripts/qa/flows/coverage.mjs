/* Section 15 of the feature tracker — extraction coverage (stage 4): the dashboard shows the numbers of the coverage
 * tables; a verse's marker leads to its file page; the raw file opens there. */
import { heading, nf, until } from "./lib.mjs";

export default [
  {
    id: "15.3-coverage", rows: ["15.3"], title: "Coverage dashboard and a collection page show the numbers of public/index/stage4/summary.json",
    async run(t) {
      const { page } = t; t.need("coverage");
      const s4 = t.index("public/index/stage4/summary.json");
      const PIPE = "src/features/pipeline/PipelinePage.tsx";
      const order = s4.order ?? Object.keys(s4.collections);
      /* Each figure is read from its own tile, by the tile's label — not looked for anywhere in the page's text, where
         "402" is also found inside "1,402" and two figures swapped under their labels would still be "on the page". */
      const check = async (where, colls) => {
        const sum = (f) => colls.reduce((a, c) => a + f(c), 0);
        const files = sum((c) => c.stage3Files), complete = sum((c) => c.complete), partial = sum((c) => c.partial), excluded = sum((c) => c.excluded);
        const waiting = sum((c) => Math.max(0, c.none - c.excluded)), s4Files = sum((c) => c.stage4Files);
        const r = complete / files, p = Math.round(r * 1000) / 10;      // src/lib/stage4.ts s4Pct
        const pct = !files ? "–" : r >= 1 ? "100%" : r <= 0 ? "0%" : p >= 100 ? "99.9%" : p < 0.1 ? "<0.1%" : `${p.toFixed(1)}%`;
        const tiles = await until(async () => {
          const ts = await page.locator('main section[aria-label="Coverage in numbers"] > .card').evaluateAll((cs) => cs.map((c) => ({
            label: (c.querySelector(".label")?.textContent ?? "").trim(),
            value: (c.querySelector(".text-3xl, .text-5xl")?.textContent ?? "").trim(),
            text: c.innerText.replace(/\s+/g, " "),
          })));
          return ts.length >= 3 && ts.every((x) => x.value) ? ts : null;
        }, `the coverage tiles of ${where}`, { timeout: 15_000 });
        const tile = (re) => tiles.find((x) => re.test(x.label));
        const head = tiles[0];
        t.expect(head.value === pct && head.text.includes(`${nf(complete)} of ${nf(files)} `), `the headline of ${where}: ${pct}, “${nf(complete)} of ${nf(files)} …”`, `${head.value}, “${head.text.slice(0, 120)}”`, PIPE);
        const want = [[/^Knowledge files$/, nf(s4Files)], [/^Waiting$/, nf(waiting)], [/^Partly extracted$/, partial ? nf(partial) : null], [/^Not planned$/, excluded ? nf(excluded) : null]];
        for (const [re, v] of want) {
          const x = tile(re);
          if (v == null) t.expect(!x, `no tile “${re.source.slice(1, -1)}” on ${where} (none in summary.json)`, x?.value, PIPE);
          else t.expect(x?.value === v, `“${re.source.slice(1, -1)}” ${v} on ${where} (public/index/stage4/summary.json)`, x ? x.value : "no such tile", PIPE);
        }
      };
      await t.go("/pipeline", { wait: 'main section[aria-label="Coverage in numbers"]' });
      await check("/pipeline", order.map((k) => s4.collections[k]).filter(Boolean));
      const key = order.find((k) => s4.collections[k].stage3Files > 0 && s4.collections[k].complete > 0);
      t.step(`open the collection ${key}`);
      await t.go(`/pipeline/${key}`, { wait: 'main section[aria-label="Coverage in numbers"]' });
      await check(`/pipeline/${key}`, [s4.collections[key]]);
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
      // the file page of THIS verse: its heading names the verse (the same numbers as the id)
      const nums = v.id.split("_").filter((p) => /^\d+$/.test(p)).map(Number).join(".");
      await heading(page, (s) => s.includes(nums), `the knowledge-file page of ${v.id} (a heading with ${nums})`);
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
