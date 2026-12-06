/* Section 15 of the feature tracker — extraction coverage (stage 4): the dashboard shows the numbers of the coverage
 * tables; a verse's marker leads to its file page; the raw file opens there. */
import { heading, nf, until } from "./lib.mjs";

export default [
  {
    id: "15.3-coverage", rows: ["15.3", "15.2", "11.4"], title: "Coverage dashboard and a collection page show the numbers of public/index/stage4/summary.json",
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
    id: "15.5-marker", rows: ["15.5", "15.4", "15.6"], title: "The stage 4 marker on a verse leads to its file page, where the raw JSON opens",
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
  {
    // row 15.5 beyond the verse (asked by qa-smoke, requests/qa-flows--qa-smoke--A6a-16.md): the one-line marker under a
    // talk, a letter, a book chapter and a song (pipeline/embeds.tsx Stage4Card) names the state of the text's knowledge
    // file and leads to /stage4/<kind>/<id> of THAT text, whose page shows the id and leads back to the text
    id: "15.5-markers", rows: ["15.5"], title: "The stage 4 marker under a talk, a letter, a book chapter and a song: its words, and it opens the file page of that text",
    timeout: 180,
    async run(t) {
      const { page } = t;
      const talk = t.ids.talk, letter = t.ids.letter, song = t.ids.song, prose = (t.ids.citingProse ?? [])[0];
      const texts = [
        talk && ["l", talk.id, `/lectures/${talk.id}`, "talk"],
        letter && ["t", letter.id, `/letters/${letter.id}`, "letter"],
        prose && ["b", prose.stem, `/books/${prose.code}/${prose.stem}`, "book chapter"],
        song && ["s", song.id, `/songs/${song.id}`, "song"],
      ].filter(Boolean);
      t.expect(texts.length === 4, "a talk, a letter, a book chapter and a song in the index (scripts/qa/flows/ids.mjs)", `${texts.length}`, "scripts/qa/flows/ids.mjs");
      // the words of each state (embeds.tsx MARKER_WORDS)
      const SAY = { complete: /^Knowledge files?: extracted\b/, partial: /^Knowledge files?: partly extracted\b/, missing: /^Knowledge files?: not extracted yet\b/, pending: /^Knowledge files?: not extracted yet\b/, excluded: /^Knowledge files?: not planned for this\b/ };
      for (const [k, id, path, what] of texts) {
        t.step(`the marker under the ${what} ${id}`);
        await t.go(path, { wait: "main h1" });
        const marker = page.locator("main p[data-s4-marker]").first();
        // the marker is at the foot of the text and appears once its status file has come
        await until(async () => { if (await marker.count()) return true; await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 1.5))); return false; }, `the stage 4 marker under the ${what} (p[data-s4-marker], pipeline/embeds.tsx)`, { timeout: 25_000, every: 300 });
        const status = await marker.getAttribute("data-s4-marker");
        const words = (await marker.innerText()).replace(/\s+/g, " ").trim();
        t.expect(/^Knowledge files?:/.test(words) && (!SAY[status] || SAY[status].test(words)), `the marker to say “Knowledge file: …” in the words of its state (${status})`, `“${words}”`, "src/features/pipeline/embeds.tsx");
        const link = marker.locator("a").first();
        const href = await link.getAttribute("href");
        t.expect(href === `/stage4/${k}/${encodeURIComponent(id)}`, `the marker to lead to /stage4/${k}/${id}`, href ?? "no link", "src/features/pipeline/embeds.tsx");
        await link.scrollIntoViewIfNeeded();
        await (t.mobile ? link.tap() : link.click());
        await page.waitForURL((u) => new URL(u).pathname === href, { timeout: 20_000 });
        await heading(page, (h) => !/^(No .* with this id|Unknown text|Status unavailable)$/.test(h), `the file page of the ${what}`);
        await until(async () => (await page.locator("main").innerText()).includes(id), `the file page to name ${id}`, { timeout: 15_000 });
        const back = page.locator(`main a[href^="${path}"]`).first();
        t.expect(await back.count() > 0, `a way back to the ${what} (${path}) on its file page`, "none", "src/features/pipeline/Stage4ItemPage.tsx");
      }
    },
  },
];
