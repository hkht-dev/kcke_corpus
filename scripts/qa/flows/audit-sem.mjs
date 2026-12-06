/* The audit of 6 December 2026, package sem — search by meaning (/meaning), its map (/meaning/map) and "Close in
 * meaning" on the reading pages. One flow per fault a reader would notice coming back:
 *   A4b-21 no "nothing close" state · A4b-22 excerpt of scattered sentences · A4b-23/-31 a result opens the top of the
 *   page · A4b-26 one work fills the first places · A4b-35 the rail downloads the whole label table · A10b-11 the rail
 *   offers the other file of the same recording · A2a-27/A2a-05 a rail on a talk without a transcript, or one drawn and
 *   taken away again · A2b-39 an empty second line for an undated letter · A4b-38 a file name as the error text ·
 *   A10b-01 the map is drawn nowhere.
 * Ids are taken from the generated index (t.index, t.need), never written here; the thoughts are the review's own. */
import { fold, SkipFlow, until } from "./lib.mjs";

const PAGE = "src/features/sem/SemPage.tsx";
const BOX = 'main input[aria-label="A thought, in your own words"]';
const CARD = "main [data-unit]";
const MANIFEST = "public/index/sem/manifest.json";

const results = (t, q) => until(async () => {
  const r = t.page.locator("main [data-sem-results]").first();
  return (await r.count()) && (await r.getAttribute("data-sem-results")) === q && (await r.getAttribute("data-stale")) === "0";
}, `the passages for “${q}”`, { timeout: 40_000 });
const ask = async (t, q, extra = "") => { await t.go(`/meaning?q=${encodeURIComponent(q)}${extra}`, { wait: BOX }); await results(t, q); };
const skipWithout = (t, what = "the meaning index is not generated (public/index/sem)") => { if (!t.index(MANIFEST)) throw new SkipFlow(what); };
/** where the passage a link carried is on the screen: top of the mark as a share of the window height, or null */
const markTop = (page) => page.evaluate(() => {
  const h = globalThis.CSS?.highlights?.get("vani-arrive");
  if (!h) return null;
  for (const r of h) { const b = r.getBoundingClientRect(); if (b.height > 0) return b.top / innerHeight; }
  return null;
});
/** the rail file of a work, as the page builds its name (src/features/sem/engine.ts railFile) */
const railName = (kind, id) => {
  const safe = (x) => x.replace(/[^A-Za-z0-9_]/g, "_");
  if (kind === "talk") return `t/${safe(id.slice(0, 4))}`;
  const p = id.split("_");
  return `l/${safe((p.length > 1 ? p[1] : id).slice(0, 6))}`;
};

export default [
  {
    id: "audit-sem-far", rows: ["6.4"], title: "Search by meaning: a thought the texts do not hold says “No close passage” and each passage names the reader's words it has (A4b-21)",
    async run(t) {
      const { page } = t; skipWithout(t);
      const far = "how do I configure my wifi router and install printer drivers";
      await ask(t, far);
      const box = page.locator("main [data-sem-results]").first();
      t.expect((await box.getAttribute("data-sem-close")) === "0", "the list marked as not close", await box.getAttribute("data-sem-close"), PAGE);
      const status = (await page.locator("main [data-sem-status]").innerText()).replace(/\s+/g, " ");
      t.expect(/No close passage/.test(status) && !/closest first/.test(status), "“No close passage”, not “closest first”", status.slice(0, 120), PAGE);
      t.expect(/wifi/.test(await page.locator("main [data-unknown]").innerText()), "“wifi” named as a word that is not in the texts", await page.locator("main [data-unknown]").innerText(), PAGE);
      const words = await page.locator(`${CARD} [data-words]`).first().getAttribute("data-words");
      const [has, all] = (words ?? "").split("/").map(Number);
      t.expect(all >= 3 && has < all, "the first passage says it has only some of the words", words, PAGE);
      const near = "how to control the mind";
      t.step(`a thought the texts do hold: “${near}”`);
      await ask(t, near);
      t.expect((await page.locator("main [data-sem-results]").first().getAttribute("data-sem-close")) === "1", "the list marked as close", "0", PAGE);
      const s2 = (await page.locator("main [data-sem-status]").innerText()).replace(/\s+/g, " ");
      t.expect(/closest first/.test(s2) && /\d+\s*ms/.test(s2), "“… passages from … texts, closest first · n ms”", s2.slice(0, 120), PAGE);
    },
  },
  {
    id: "audit-sem-excerpt", rows: ["6.4"], title: "Search by meaning: the excerpt is one continuous piece around the closest sentence — no “…” between sentences (A4b-22)",
    async run(t) {
      const { page } = t; skipWithout(t);
      await ask(t, "why should we not eat meat");
      await page.locator(`${CARD} [data-excerpt] [data-best]`).first().waitFor({ timeout: 30_000 });
      const seen = [];
      for (let i = 0; i < 5; i++) {
        const card = page.locator(CARD).nth(i);
        await card.scrollIntoViewIfNeeded();
        await card.locator("[data-excerpt] [data-best]").waitFor({ timeout: 30_000 });
        seen.push(await card.locator("[data-excerpt]").evaluate((el) => {
          const kids = [...el.childNodes].filter((n) => !(n.nodeType === 3 && !n.data.trim()));
          const gaps = kids.map((n, k) => (n.nodeType === 1 && n.getAttribute("aria-hidden") === "true" && n.textContent.includes("…") ? k : -1)).filter((k) => k >= 0);
          const first = kids.findIndex((n) => !(n.nodeType === 1 && n.hasAttribute("data-speaker")));
          return { best: el.querySelectorAll("[data-best]").length, inner: gaps.filter((k) => k !== first && k !== kids.length - 1).length, text: el.textContent.slice(0, 90) };
        }));
      }
      t.expect(seen.every((s) => s.best === 1), "one marked sentence in each of the first five passages", JSON.stringify(seen.map((s) => s.best)), "src/features/sem/core.ts");
      t.expect(seen.every((s) => s.inner === 0), "no “…” between the sentences of an excerpt", seen.filter((s) => s.inner).map((s) => s.text).join(" | "), "src/features/sem/core.ts");
    },
  },
  {
    id: "audit-sem-arrive", rows: ["6.4", "2.1"], title: "Search by meaning: a passage of a book and of a purport opens at the passage, marked — not at the top of the page (A4b-23, A4b-31)",
    async run(t) {
      const { page } = t; skipWithout(t);
      const q = "disturbance is due to want of an ultimate goal";
      for (const kind of ["book", "verse"]) {
        t.step(`“${q}”, ${kind}s only`);
        await ask(t, q, `&kind=${kind}`);
        await page.locator(`${CARD} [data-excerpt] [data-best]`).first().waitFor({ timeout: 30_000 });
        const link = page.locator(`${CARD} a[data-hit]`).first();
        const best = (await page.locator(`${CARD} [data-best]`).first().innerText()).replace(/\s+/g, " ").trim();
        await until(async () => /[?&]hl=/.test((await link.getAttribute("href")) ?? ""), "the link to carry the passage (?hl=)", { timeout: 10_000 });
        await link.click();
        await page.waitForURL(kind === "book" ? /\/books\// : /\/verse\//);
        await until(async () => (await page.evaluate(() => document.documentElement.dataset.arrived)) === "1", "the passage found on the page", { timeout: 30_000 });
        const top = await until(async () => { const v = await markTop(page); return v !== null && v > 0.02 && v < 0.75 ? v : false; }, "the marked passage on the screen", { timeout: 10_000 });
        t.metric(`${kind}MarkAt`, Math.round(top * 100) / 100);
        const marked = await page.evaluate(() => [...(CSS.highlights.get("vani-arrive") ?? [])].map((r) => r.toString()).join(" "));
        const start = fold(best).replace(/[^a-z0-9]+/g, "").slice(0, 20);
        t.expect(fold(marked).replace(/[^a-z0-9]+/g, "").startsWith(start), "the marked words are the closest sentence of the card", marked.slice(0, 80), "src/features/sem/arriveRun.ts");
        t.step("Back");
        await page.goBack();
        await results(t, q);
      }
    },
  },
  {
    id: "audit-sem-works", rows: ["6.4"], title: "Search by meaning: a talk appears once, its other parts under its card; more than one collection on the first screen (A4b-26)",
    async run(t) {
      const { page } = t; skipWithout(t);
      await ask(t, "karma");
      const cards = await page.locator(CARD).evaluateAll((cs) => cs.map((c) => ({ kind: c.getAttribute("data-kind"), title: c.querySelector("h2")?.textContent ?? "", sub: c.querySelector("h2")?.parentElement?.nextElementSibling?.textContent ?? "", href: c.querySelector("a[data-hit]")?.getAttribute("href") ?? "" })));
      const talks = cards.filter((c) => c.kind === "talk").map((c) => c.href.replace(/[?#].*$/, ""));
      t.expect(new Set(talks).size === talks.length, "every talk once among the first ten", talks.join(" "), PAGE);
      t.expect(new Set(cards.map((c) => c.kind)).size >= 2, "at least two collections among the first ten", cards.map((c) => c.kind).join(" "), "src/features/sem/core.ts");
      const more = page.locator(`${CARD} [data-more-parts]`).first();
      t.expect((await more.count()) === 1, "a line “n more parts of this talk” under a card", await more.count(), PAGE);
      const text = (await more.innerText()).replace(/\s+/g, " ");
      t.expect(/^\d+ more (parts? of this talk|passages? of this chapter):/.test(text), "“n more parts of this talk: part …”", text.slice(0, 80), PAGE);
      const href = await more.locator("a").first().getAttribute("href");
      t.expect(/#S\d+$/.test(href ?? "") || /[?&]hl=/.test(href ?? "") || /\/books\//.test(href ?? ""), "the part linked at its place in the text", href, PAGE);
    },
  },
  {
    id: "audit-sem-rail", rows: ["11.5", "11.6", "6.4"], title: "Close in meaning: one small file per page; never the other file of the same recording; none on a talk without a transcript, not even for a moment; “Undated” for a letter without a date (A4b-35, A10b-11, A2a-27, A2a-05, A2b-39)",
    async run(t) {
      const { page } = t; skipWithout(t);
      const man = t.index(MANIFEST);
      if (!man.rail) throw new SkipFlow("the meaning index has no rail files yet");
      const RAIL = "main [data-close-in-meaning]";
      const sem = [];
      page.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/index/sem/")) sem.push({ path: u.pathname.replace(/^.*\/index\/sem\//, ""), status: r.status(), bytes: Number(r.headers()["content-length"] ?? 0) }); });
      // the rail reads its file once the page is idle and is drawn only when its passages are known; go to it
      const toRail = () => page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: "center" }), RAIL);
      const openRail = async (route) => {
        sem.length = 0;
        await t.go(route);
        await page.locator(RAIL).first().waitFor({ state: "attached", timeout: 30_000 });
        await until(async () => { await toRail(); return (await page.locator(`${RAIL} a[data-nb]`).count()) > 0; }, `the passages of “Close in meaning” on ${route}`, { timeout: 30_000, every: 250 });
      };
      const v = t.need("verse");
      await openRail(`/verse/${v.id}`);
      t.expect((await page.locator(`${RAIL} a[data-nb]`).count()) >= 6, "six to eight passages under the verse", await page.locator(`${RAIL} a[data-nb]`).count(), "src/features/sem/CloseInMeaning.tsx");
      t.expect(sem.length === 1 && /^rail\/v\//.test(sem[0].path), "one request under /index/sem/: the verse's rail file", sem.map((s) => s.path).join(" "), "src/features/sem/engine.ts");
      const railBytes = JSON.stringify(t.index(`public/index/sem/${sem[0].path}`)).length;
      t.metric("railFileBytes", railBytes);
      t.expect(railBytes < 120_000, "the rail file under 120 kB (was 1.48 MB in three files)", railBytes, "scripts/sem/build_sem.py");

      const talks = t.index("public/index/lectures.json") ?? [];
      const byId = new Map(talks.map((l) => [l.id, l]));
      const rails = new Map();
      const railOf = (kind, id) => { const n = railName(kind, id); if (!rails.has(n)) rails.set(n, t.index(`public/index/sem/rail/${n}.json`)); return rails.get(n)?.r?.[id] ? rails.get(n) : null; };
      const twin = talks.find((l) => l.dupOf && byId.has(l.dupOf) && railOf("talk", l.id));
      if (twin) {
        t.step("a talk kept in two transcript files: the second file");
        await openRail(`/lectures/${encodeURIComponent(twin.id)}`);
        const hrefs = await page.locator(`${RAIL} a[data-nb]`).evaluateAll((as) => as.map((a) => decodeURIComponent(a.getAttribute("href") ?? "")));
        t.expect(!hrefs.some((h) => h.replace(/[?#].*$/, "") === `/lectures/${twin.dupOf}`), "the other file of the same recording not offered", hrefs.find((h) => h.includes(twin.dupOf)), "scripts/sem/build_sem.py");
      } else t.warn("no talk kept in two files has a rail: that part was not checked");

      const bare = talks.find((l) => !l.dupOf && !railOf("talk", l.id));
      if (bare) {
        t.step(`a talk that holds no transcript (${bare.id})`);
        sem.length = 0;
        const route = `/lectures/${encodeURIComponent(bare.id)}`;
        // decided first, drawn once (A2a-05): the block must never be drawn on this page, not even for a moment
        await page.addInitScript((path) => {
          if (location.pathname !== path) return;
          new MutationObserver((_, mo) => { if (document.querySelector("[data-close-in-meaning]")) { globalThis.__semRailDrawn = true; mo.disconnect(); } })
            .observe(document, { childList: true, subtree: true });
        }, route);
        await t.go(route);
        // the page reads the talk's rail file once it is idle, finds nothing for this talk, and draws nothing
        await until(() => sem.some((x) => /^rail\/t\//.test(x.path)), "the talk's rail file read", { timeout: 20_000, every: 250 });
        await page.waitForTimeout(800);
        t.expect((await page.locator(RAIL).count()) === 0, "no “Close in meaning” block on a talk without a transcript", await page.locator(RAIL).count(), "src/features/sem/CloseInMeaning.tsx");
        t.expect(!(await page.evaluate(() => globalThis.__semRailDrawn === true)), "the block never drawn and taken away again (A2a-05)", "drawn, then removed", "src/features/sem/CloseInMeaning.tsx");
        t.expect(sem.length === 1 && sem[0].status === 200 && /^rail\/t\//.test(sem[0].path), "one request, the talk's rail file, and it is there (no failed request)", sem.map((x) => `${x.status} ${x.path}`).join(" "), "scripts/sem/build_sem.py");
      } else t.warn("every talk has a rail: the talk without a transcript was not checked");

      // a letter whose rail lists a letter without a date: its second line says so
      const letters = t.index("public/index/letters.json") ?? [];
      let host = null;
      for (const l of letters) {
        const f = railOf("letter", l.id);
        if (!f) continue;
        const r = f.r[l.id];
        for (let k = 0; k < r.length; k += 2) { const u = f.u[r[k]]; if (u[0] === 2 && !u[4]) { host = { id: l.id, to: u[3] }; break; } }
        if (host) break;
      }
      if (host) {
        t.step(`a letter whose rail lists an undated letter (${host.id})`);
        await openRail(`/letters/${encodeURIComponent(host.id)}`);
        const lines = await page.locator(`${RAIL} a[data-nb="letter"]`).evaluateAll((as) => as.map((a) => a.querySelector("span.text-xs")?.textContent ?? ""));
        t.expect(lines.every((x) => x.replace(/^Letter:\s*/, "").trim().length > 0), "no empty second line", JSON.stringify(lines), "src/features/sem/ui.tsx");
        t.expect(lines.some((x) => /Undated/.test(x)), "“Undated” on the letter that carries no date", JSON.stringify(lines), "src/features/sem/ui.tsx");
      } else t.warn("no rail lists an undated letter: that part was not checked");
    },
  },
  {
    id: "audit-sem-error", rows: ["6.4"], allowConsole: [/500|Failed to load resource/i],
    title: "Search by meaning: when a file cannot be fetched the page says so in plain words, and “Try again” works (A4b-38)",
    async run(t) {
      const { page } = t; skipWithout(t);
      const q = "pleasure and pain come and go like summer and winter";
      await page.route("**/index/sem/post/*", (r) => r.fulfill({ status: 500, body: "no" }));
      await t.go(`/meaning?q=${encodeURIComponent(q)}`, { wait: BOX });
      const box = page.locator("main [data-sem-error]");
      await box.waitFor({ timeout: 40_000 });
      const text = (await box.innerText()).replace(/\s+/g, " ");
      t.expect(/could not/.test(text) && !/\.bin|\b500\b|post\//.test(text), "a plain sentence, no file name or status number", text.slice(0, 160), "src/features/sem/engine.ts");
      t.step("Try again, with the server answering again");
      await page.unroute("**/index/sem/post/*");
      await box.getByRole("button", { name: "Try again" }).click();
      await results(t, q);
    },
  },
  {
    id: "audit-sem-map", rows: ["6.4"], title: "Map by meaning: the map is drawn, its regions are listed, a region opens its passages (A10b-01)",
    async run(t) {
      const { page } = t; skipWithout(t);
      const regions = t.index("public/index/sem/clusters.json");
      if (!regions) throw new SkipFlow("the map is not generated");
      await t.go("/meaning/map");
      const canvas = page.locator("main canvas[data-map-canvas]");
      await until(async () => /^\d+x\d+$/.test((await canvas.getAttribute("data-map-canvas")) ?? ""), "the map drawn", { timeout: 30_000 });
      const inked = await until(async () => {
        const n = await canvas.evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) k++; return k; });
        return n > 3000 ? n : false;
      }, "dots on the map", { timeout: 15_000 });
      t.metric("mapPixels", inked);
      const buttons = page.locator("main [data-map-regions] button[data-region]");
      t.expect((await buttons.count()) === regions.k, `the ${regions.k} regions listed as text`, await buttons.count(), "src/features/sem/MapPage.tsx");
      const big = [...regions.clusters].sort((a, b) => b.size - a.size || a.id - b.id)[0];
      t.step(`open the largest region (“${big.label}”)`);
      await buttons.first().click();
      const panel = page.locator(`main [data-map-region="${big.id + 1}"]`);
      await panel.waitFor();
      t.expect(new URL(page.url()).searchParams.get("region") === String(big.id + 1), "the region in the address", page.url(), "src/features/sem/MapPage.tsx");
      t.expect((await panel.locator("h2").innerText()).trim() === big.label, "the region's name", await panel.locator("h2").innerText(), "src/features/sem/MapPage.tsx");
      t.expect(/Named by a program/.test(await panel.innerText()), "the name said to be made by a program", "", "src/features/sem/MapPage.tsx");
      await until(async () => (await panel.locator("a[data-nb]").count()) >= Math.min(10, big.size), "passages of the region", { timeout: 30_000 });
      t.step("All regions");
      await panel.getByRole("button", { name: "All regions" }).click();
      await page.locator("main [data-map-regions]").waitFor();
    },
  },
];
