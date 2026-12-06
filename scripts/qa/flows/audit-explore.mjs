/* The audit of 6 December 2026, package explore — the pictures of the corpus (/explore/…). One flow per fault a reader
 * would notice coming back:
 *   A4b-29 a ribbon of the citation flows gives a number and never the talks behind it, and no picture counts one
 *   period · A4b-30 what a picture shows is lost on reload and cannot be linked · A4b-27 the map by meaning is listed
 *   nowhere among the pictures.
 * Every figure is counted here from the generated index (public/index), the way the page must count it; nothing is
 * written into the flows. */
import { SkipFlow, num, until } from "./lib.mjs";

const FLOWS = "src/features/explore/FlowsPage.tsx";
const TALK_KINDS = new Set(["regular_class", "room_conversation", "morning_walk", "initiation", "interview"]);
const kindOf = (cat) => (TALK_KINDS.has(cat) ? cat : "other");

/** What stands behind one ribbon, counted from the citation index (xref/*.json) as the index counts the flows: one
 *  citation per entry; a talk or letter listed once; a second transcript file of a recording left out when its first
 *  file is in the list too; `test` keeps only the dates of one period. */
function behind(t, from, target, test) {
  const stats = t.index("public/index/stats.json");
  const talks = new Map((t.index("public/index/lectures.json") ?? []).map((l) => [l.id, l]));
  const letters = new Map((t.index("public/index/letters.json") ?? []).map((l) => [l.id, l]));
  const book = target.split("_")[0];
  const divs = [...new Set((stats?.flows ?? []).map((f) => f.to).filter((x) => x.startsWith(`${book}_`)))];
  const files = target.includes("_") ? [target] : divs.length ? divs : [book];
  let total = 0; const places = new Map(), years = new Map();
  for (const f of files) {
    for (const [verse, entries] of Object.entries(t.index(`public/index/xref/${f}.json`) ?? {})) for (const [k, src] of entries) {
      let d = null;
      if (k === "L") { const x = talks.get(src); if (!x || from === "letter" || from === "book" || from === "purport" || kindOf(x.cat) !== from) continue; d = x.d; }
      else if (k === "T") { if (from !== "letter") continue; d = letters.get(src)?.d ?? null; }
      else if (k === "B") { if (from !== "book") continue; }
      else if (from !== "purport" || src === verse) continue;
      if (test && !test(d)) continue;
      total++; places.set(src, d);
      if (d) years.set(d.slice(0, 4), (years.get(d.slice(0, 4)) ?? 0) + 1);
    }
  }
  for (const id of [...places.keys()]) { const first = talks.get(id)?.dupOf; if (first && places.has(first)) places.delete(id); }
  return { total, places, years };
}

export default [
  {
    id: "audit-explore-ribbon", rows: ["2.5"], title: "Citation flows: a number of the matrix lists the talks behind it, with the index's figures; a year narrows the list; a talk opens and Back returns (A4b-29)",
    async run(t) {
      const { page } = t;
      if (!t.index("public/index/stats.json")?.flows?.length) throw new SkipFlow("stats.json has no citation flows");
      await t.go("/explore/flows?view=matrix", { wait: "main table button[aria-pressed]" });
      const cell = page.locator("main table button[aria-pressed]").first();
      const label = await cell.getAttribute("aria-label");
      t.step(`choose “${label}”`);
      await cell.click();
      await page.waitForURL((u) => new URL(u).searchParams.has("from"));
      const u = new URL(page.url()), from = u.searchParams.get("from"), target = u.searchParams.get("to");
      const want = behind(t, from, target);
      t.expect(num(label.match(/: ([\d,]+) citations/)?.[1]) === want.total, `the number of the cell to be the index's, ${want.total}`, label, FLOWS);
      const panel = page.locator("#flows-behind");
      const sub = panel.locator("h2 + p");
      await until(async () => /citations? in/.test(await sub.innerText().catch(() => "")), "the list behind the number", { timeout: 30_000 });
      const said = (await sub.innerText()).replace(/\s+/g, " ");
      const m = said.match(/^([\d,]+) citations? in ([\d,]+)/);
      t.expect(m && num(m[1]) === want.total && num(m[2]) === want.places.size, `“${want.total} citations in ${want.places.size} …” (citation index; a recording once)`, said, FLOWS);
      const best = [...want.years].sort((a, b) => b[1] - a[1])[0];
      if (best) {
        const [year] = best, inYear = [...want.places.values()].filter((d) => d?.startsWith(year)).length;
        t.step(`choose the year ${year}`);
        if (t.mobile) await panel.locator("select").selectOption(year);
        else await panel.locator(`[role="group"][aria-label^="Citations by year"] button[aria-label^="${year}:"]`).click();
        await page.waitForURL((x) => new URL(x).searchParams.get("y") === year);
        const head = await until(async () => { const h = await panel.locator("h3").first().innerText().catch(() => ""); return h.includes(year) ? h : null; }, `the list of ${year}`);
        t.expect(num(head.match(/^([\d,]+)/)?.[1]) === inYear, `${inYear} of ${year} listed`, head, FLOWS);
      }
      const link = panel.locator("ul.divide-y > li a").first();
      const href = await link.getAttribute("href");
      t.step(`open “${await link.innerText()}”`);
      await link.click();
      await page.waitForURL((x) => new URL(x).pathname === href.split("#")[0]);
      t.step("Back");
      await page.goBack();
      await until(async () => (await page.locator("#flows-behind h2").count()) > 0, "the list behind the number again after Back", { timeout: 20_000 });
      t.expect(new URL(page.url()).searchParams.get("from") === from, `the address to keep from=${from}`, page.url(), FLOWS);
    },
  },
  {
    id: "audit-explore-flows-lens", rows: ["2.5", "3.2"], title: "Citation flows under the time lens: the “Years” button opens the lens; the matrix counts that year's talks and letters only (A4b-29)",
    async run(t) {
      const { page } = t; const ly = t.need("lensYear");
      if (!t.index("public/index/stats.json")?.flows?.length) throw new SkipFlow("stats.json has no citation flows");
      await t.go("/explore/flows?view=matrix", { wait: "main table button[aria-pressed]" });
      t.step(`“Years: all”; choose ${ly.year}; Apply`);
      await page.locator("main button", { hasText: /^Years:/ }).first().click();
      const pop = page.getByRole("dialog").filter({ has: page.getByRole("group", { name: "Single years" }) });
      await pop.waitFor();
      const yb = pop.getByRole("group", { name: "Single years" }).locator(`button[aria-label^="${ly.year}"]`).first();
      await (t.mobile ? yb.tap() : yb.click());
      await until(async () => (await yb.getAttribute("aria-pressed")) === "true", `${ly.year} selected`, { timeout: 8000 });
      await pop.getByRole("button", { name: "Apply" }).click();
      await pop.waitFor({ state: "detached" });
      await until(async () => (await page.locator("main button", { hasText: /^Years:/ }).first().innerText()).includes(ly.year), `the button to read “Years: ${ly.year}”`);
      const test = (d) => !!d && d.startsWith(ly.year);
      const cell = page.locator("main table button[aria-pressed]").first();
      await cell.waitFor({ timeout: 30_000 });
      const label = await cell.getAttribute("aria-label");
      await cell.click();
      await page.waitForURL((u) => new URL(u).searchParams.has("from"));
      const u = new URL(page.url()), want = behind(t, u.searchParams.get("from"), u.searchParams.get("to"), test);
      t.expect(num(label.match(/: ([\d,]+) citations/)?.[1]) === want.total, `the number of the cell to count ${ly.year} alone, ${want.total}`, label, FLOWS);
      const sub = page.locator("#flows-behind h2 + p");
      const said = await until(async () => { const s = (await sub.innerText().catch(() => "")).replace(/\s+/g, " "); return /citations? in/.test(s) ? s : null; }, "the list behind the number", { timeout: 30_000 });
      t.expect(said.startsWith(`${want.total.toLocaleString("en-US")} citation`) && said.includes(ly.year), `“${want.total} citations in … , ${ly.year}”`, said, FLOWS);
    },
  },
  {
    id: "audit-explore-link", rows: ["7.2"], permissions: ["clipboard-read", "clipboard-write"], title: "Heat grid: the scripture, canto and list scope stay in the address; “Copy link” gives a link that opens the same grid (A4b-30)",
    async run(t) {
      const { page, ctx } = t;
      await t.go("/explore/heat", { wait: 'main [role="group"][aria-label="Scripture"]' });
      t.step("Scripture: SB; the second canto; list scope SB");
      await page.locator('main [role="group"][aria-label="Scripture"] button', { hasText: /^SB$/ }).click();
      const canto = page.locator('main [role="group"][aria-label="Canto or līlā"] button').nth(1);
      await canto.waitFor({ timeout: 20_000 });
      const cantoName = (await canto.innerText()).trim();
      await canto.click();
      await page.locator('main [role="group"][aria-label="List scope"] button').nth(1).click();
      await until(async () => { const s = new URL(page.url()).searchParams; return s.get("book") === "SB" && !!s.get("g") && s.get("scope") === "book"; }, "?book=SB&g=…&scope=book in the address");
      const pressed = (p) => p.locator('main [role="group"] button[aria-pressed="true"]').evaluateAll((bs) => bs.map((b) => b.textContent.trim()).join("|"));
      const before = await until(async () => { const s = await pressed(page); return s === `SB|${cantoName}|SB` ? s : null; }, `SB, ${cantoName} and the list scope SB chosen`);
      t.step("Copy link");
      await page.locator("main button", { hasText: "Copy link" }).first().click();
      await page.locator("main button", { hasText: "Link copied" }).first().waitFor({ timeout: 5000 });
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      t.expect(clip === page.url(), "the address on the clipboard", clip, "src/features/explore/viz.tsx");
      t.step("open the copied link in a new tab");
      const other = await ctx.newPage();
      await other.goto(clip, { waitUntil: "domcontentloaded" });
      await other.locator('main [role="group"][aria-label="Canto or līlā"] button[aria-pressed="true"]').waitFor({ timeout: 20_000 });
      const after = await pressed(other);
      t.expect(after === before && after.includes(cantoName), `the same choices (${before})`, after, "src/features/explore/HeatPage.tsx");
      await other.close();
    },
  },
  {
    id: "audit-explore-periods", rows: ["7.3", "3.2"], title: "Trends: two periods side by side count their talks, letters and words as the indexes do; a period becomes the time lens (A3a-26)",
    async run(t) {
      const { page } = t;
      const yearOf = (l) => { const s = l.d ?? (/^\d{4}(-\d{2})?$/.test(l.dp ?? "") ? l.dp : null); return s ? +s.slice(0, 4) : null; };
      const talks = (t.index("public/index/lectures.json") ?? []).filter((l) => !l.dupOf), letters = t.index("public/index/letters.json") ?? [];
      const ys = [...new Set(talks.map(yearOf).filter((y) => y != null))].sort((a, b) => a - b);
      if (ys.length < 4) throw new SkipFlow("fewer than four years of talks in lectures.json");
      const A = [ys[0], ys[1]], B = [ys[ys.length - 2], ys[ys.length - 1]];
      const count = ([a, b]) => {
        const T = talks.filter((l) => { const y = yearOf(l); return y != null && y >= a && y <= b; }), L = letters.filter((l) => { const y = yearOf(l); return y != null && y >= a && y <= b; });
        return { talks: T.length, letters: L.length, words: [...T, ...L].reduce((s, l) => s + (l.wc || 0), 0) };
      };
      const wa = count(A), wb = count(B);
      await t.go(`/explore/trends?a=${A.join("-")}&b=${B.join("-")}`, { wait: "main h1" });
      const card = page.locator("main section.card", { has: page.locator("h2", { hasText: /^Two periods side by side$/ }) });
      await card.locator("tbody tr").first().waitFor({ timeout: 30_000 });
      const row = async (name) => (await card.locator("tbody tr", { has: page.locator("th", { hasText: name }) }).first().locator("td").evaluateAll((tds) => tds.map((td) => td.firstElementChild?.textContent ?? ""))).map(num);
      const [ta, tb] = await row("Talks (recordings)"), [la, lb] = await row("Letters"), [xa, xb] = await row("Words of the talks and letters");
      const TRENDS = "src/features/explore/TrendsPage.tsx";
      t.expect(ta === wa.talks && tb === wb.talks, `talks ${wa.talks} and ${wb.talks} (lectures.json, each recording once)`, `${ta} and ${tb}`, TRENDS);
      t.expect(la === wa.letters && lb === wb.letters, `letters ${wa.letters} and ${wb.letters} (letters.json)`, `${la} and ${lb}`, TRENDS);
      t.expect(xa === wa.words && xb === wb.words, `words ${wa.words} and ${wb.words}`, `${xa} and ${xb}`, TRENDS);
      t.step(`“Set as time lens” for ${A.join("–")}`);
      await card.locator("button", { hasText: "Set as time lens" }).first().click();
      await until(async () => { const l = await page.getByRole("button", { name: /^Time lens:/ }).first().getAttribute("aria-label"); return l?.includes(String(A[0])) && l.includes(String(A[1])) ? l : null; }, `the time lens set to ${A.join("–")}`);
    },
  },
  {
    id: "audit-explore-words-keys", rows: ["7.4", "10.3"], desktop: true, title: "Sanskrit words: the bubble chart is one Tab stop; the arrow keys move from word to word in order of frequency; Enter opens the word (A9b-33, chart part)",
    async run(t) {
      const { page } = t;
      const top = t.index("public/index/dict/index.json")?.top;
      if (!top || top.length < 3) throw new SkipFlow("the dictionary index has fewer than three words");
      await t.go("/explore/words", { wait: "main svg a" });
      const bubbles = page.locator("main svg a");
      const stops = await bubbles.evaluateAll((as) => as.filter((a) => a.getAttribute("tabindex") !== "-1").length);
      t.expect(stops === 1, "one Tab stop for the whole chart", `${stops} of ${await bubbles.count()} bubbles`, "src/features/explore/WordsPage.tsx");
      const focused = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
      t.step("Tab into the chart");
      await page.locator('main [role="group"][aria-label="Words shown"] button').last().focus();
      await page.keyboard.press("Tab");
      t.expect((await focused()).startsWith(`${top[0][0]},`), `the most frequent word, “${top[0][0]}”`, await focused(), "src/features/explore/WordsPage.tsx");
      t.step("ArrowRight");
      await page.keyboard.press("ArrowRight");
      const second = await focused();
      t.expect(second.startsWith(`${top[1][0]},`), `the second word, “${top[1][0]}”`, second, "src/features/explore/WordsPage.tsx");
      t.step("Tab: out of the chart");
      await page.keyboard.press("Tab");
      t.expect(!(await page.evaluate(() => !!document.activeElement?.closest("svg"))), "the focus past the chart after one Tab", await focused(), "src/features/explore/WordsPage.tsx");
      t.step("Shift+Tab, Enter");
      await page.keyboard.press("Shift+Tab");
      t.expect((await focused()) === second, `back on “${top[1][0]}”`, await focused(), "src/features/explore/WordsPage.tsx");
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => decodeURIComponent(new URL(u).pathname).normalize("NFC") === `/dictionary/${top[1][0]}`.normalize("NFC"));
    },
  },
  {
    id: "audit-explore-map", rows: ["7.5"], title: "Explore hub: the card “Map by meaning” draws the regions of clusters.json, counts its passages, and opens /meaning/map (A4b-27)",
    async run(t) {
      const { page } = t;
      const clusters = t.index("public/index/sem/clusters.json")?.clusters;
      if (!clusters?.length) throw new SkipFlow("the meaning map is not generated (public/index/sem/clusters.json)");
      await t.go("/explore", { wait: "main h1" });
      const card = page.locator("main a.card", { has: page.locator("h2", { hasText: /^Map by meaning$/ }) });
      await card.waitFor({ timeout: 20_000 });
      t.expect((await card.getAttribute("href")) === "/meaning/map", "the card to link /meaning/map", await card.getAttribute("href"), "src/features/explore/ExploreHub.tsx");
      const passages = clusters.reduce((a, c) => a + c.size, 0);
      const fact = await until(async () => { const s = await card.locator("p.tabular-nums").innerText().catch(() => ""); return /regions/.test(s) ? s : null; }, "the card's figures", { timeout: 20_000 });
      t.expect(fact === `${passages.toLocaleString("en-US")} passages in ${clusters.length.toLocaleString("en-US")} regions`, `“${passages.toLocaleString("en-US")} passages in ${clusters.length} regions” (clusters.json)`, fact, "src/features/explore/ExploreHub.tsx");
      const dots = await card.locator("svg[aria-hidden] circle").count();
      t.expect(dots >= clusters.length, `a dot for each of the ${clusters.length} regions`, dots, "src/features/explore/ExploreHub.tsx");
      t.step("open the card");
      await card.click();
      await page.waitForURL("**/meaning/map");
      await page.locator("main h1", { hasText: "Map by meaning" }).waitFor({ timeout: 20_000 });
    },
  },
];
