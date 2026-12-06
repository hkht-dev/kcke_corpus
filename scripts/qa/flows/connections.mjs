/* Section 2 of the feature tracker — connections: the verse hub, talks side by side, the verse drawer. */
import { SkipFlow, fold, inView, num, sleep, until } from "./lib.mjs";

const HUB = "src/features/reader/VerseHub.tsx";
const DRAWER = "src/components/VerseDrawer.tsx";
/** The verse references of running text (RichText → VerseRef): buttons — since f3d2c00 spans with the button role, so
 *  that a long reference wraps like text — without a label of their own, whose text names a verse. */
const REF_TEXT = /\d{1,2}\.\d{1,3}/;
const verseRefs = (page, scope) => page.locator(`${scope} :is(button, [role="button"]):not([aria-label])`).filter({ hasText: REF_TEXT });

/** Click the first verse reference in `scope`; the drawer must open over the page without leaving it, and Esc closes it. */
async function drawerFrom(t, scope, what) {
  const { page } = t;
  const refs = verseRefs(page, scope);
  if (!(await refs.count())) return false;
  const ref = refs.first();
  const text = (await ref.innerText()).trim();
  const vid = await ref.getAttribute("data-verse");      // the verse the reference stands for (RichText → VerseRef)
  // the page itself (its #paragraph may follow the scroll position: a reading place, not another page)
  const at = () => { const u = new URL(page.url()); return u.pathname + u.search; };
  const url = at();
  t.step(`click the verse reference “${text}” in the ${what}`);
  await ref.scrollIntoViewIfNeeded();
  await ref.click();
  const drawer = page.getByRole("dialog", { name: /^Verse / });
  await drawer.waitFor({ timeout: 8000 });
  await until(async () => (await drawer.innerText()).replace(/\s+/g, " ").length > 120, `the verse text inside the panel opened from the ${what}`, { timeout: 8000 });
  t.expect(at() === url, "the page to stay where it is while the panel is open", page.url(), DRAWER);
  // the panel must show THE verse clicked — not the next one, nor the first of its chapter: its name, and the beginning
  // of its translation as the source file has it (a reference with no file of its own: the panel says so)
  t.expect(!!vid, `the reference “${text}” to name its verse (data-verse)`, "no data-verse", "src/components/RichText.tsx");
  const nums = vid.split("_").filter((p) => /^\d+$/.test(p)).map(Number).join(".");
  const name = (await drawer.getAttribute("aria-label")) ?? "";
  t.expect(/Invocation/.test(name) || name.endsWith(` ${nums}`), `the panel named after the reference clicked, ${vid} (“… ${nums}”)`, `“${name}”`, DRAWER);
  const file = t.index(`public/corpus/stage3/verses/${vid.split("_")[0]}/${vid}.json`);
  const words = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
  const body = await until(async () => { const b = words(await drawer.innerText()); return /opening the verse/.test(b) ? null : b; }, "the verse loaded in the panel", { timeout: 15_000 });
  if (file?.translation) {
    const want = words(file.translation).split(" ").slice(0, 8).join(" ");
    t.expect(body.includes(want), `the translation of ${vid} in the panel (“${want} …”)`, body.slice(0, 160), DRAWER);
  } else t.expect(/not found|translated together/.test(body), `${vid} has no file of its own: the panel to say it was not found, or to name the verses it is translated with`, body.slice(0, 160), DRAWER);
  t.step("Esc");
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "detached", timeout: 5000 });
  t.expect(at() === url, "the same page after closing the panel", page.url(), DRAWER);
  return true;
}

export default [
  {
    id: "2.1-hub", rows: ["2.1", "9.3"], title: "Verse hub: a talk that quotes the verse opens at the right segment; the year bars filter the list",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-labelledby="hub-title"]', state: "attached" });
      const hub = page.locator('main section[aria-labelledby="hub-title"]');
      await hub.scrollIntoViewIfNeeded();
      const talksTab = hub.getByRole("tab", { name: /^Talks/ });
      await talksTab.waitFor({ timeout: 15_000 });
      const tabCount = num(await talksTab.locator("span").last().innerText());
      t.expect(tabCount >= v.talks, `the Talks tab to count at least ${v.talks} talks (citation index)`, tabCount, HUB);
      const chip = hub.locator('a[title^="Open at segment"]').first();
      await chip.waitFor();
      const href = await chip.getAttribute("href");
      const m = href.match(/^\/lectures\/([^#]+)#S(\d+)$/);
      t.expect(!!m, "a segment link /lectures/<id>#Snn", href, HUB);
      t.step(`open the talk at its segment (${href})`);
      await chip.click();
      await page.waitForURL(`**${href}`);
      const seg = `section#S${m[2]}`;
      await page.locator(seg).waitFor({ timeout: 15_000 });
      await until(() => inView(page, seg, { minTop: -60, maxFrac: 0.6 }), `segment ${Number(m[2])} at the top of the screen`, { timeout: 6000 });
      t.step("back to the verse; choose the busiest year in the citation chart");
      await page.goBack();
      await page.waitForURL(`**/verse/${v.id}`);
      await hub.scrollIntoViewIfNeeded();
      const bars = hub.getByRole("group", { name: /^Talks and letters that cite this verse, by year/ }).locator("button:not([disabled])");
      await bars.first().waitFor();
      const labels = await bars.evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
      const total = (l) => [...l.matchAll(/(\d[\d,]*) (talk|letter)/g)].reduce((a, x) => a + Number(x[1].replace(/,/g, "")), 0);
      const best = labels.reduce((a, l) => (total(l) > total(a) ? l : a), labels[0]);
      const talksInYear = Number((best.match(/(\d[\d,]*) talks?/) ?? [0, "0"])[1].replace(/,/g, ""));
      // a phone shows the bars as a picture (too narrow for a finger, R12): the year is chosen in the list under them
      if (t.mobile) await hub.getByRole("combobox", { name: /^Year/ }).selectOption({ label: best });
      else await hub.locator(`button[aria-label="${best}"]`).click();
      await until(async () => (await hub.locator(`button[aria-label="${best}"]`).getAttribute("aria-pressed")) === "true", "the year bar pressed");
      const shown = await until(async () => { const s = await hub.getByRole("tab", { name: /^Talks/ }).locator("span").last().innerText(); return / of /.test(s) ? s : null; }, "the Talks tab to say “x of y”");
      const [x, y] = shown.split(" of ").map(num);
      t.expect(y === tabCount && x < y, `fewer talks than ${tabCount} once a year is chosen`, shown, HUB);
      if (talksInYear) t.expect(x === talksInYear, `${talksInYear} talks, the number on the year bar (“${best}”)`, x, HUB);
    },
  },
  {
    id: "2.2-compare", rows: ["2.2"], title: "Two talks on the same verse side by side; another talk can be chosen",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-labelledby="hub-title"]', state: "attached" });
      const link = page.getByRole("link", { name: "Compare talks side by side" });
      await link.scrollIntoViewIfNeeded().catch(() => {});
      await link.waitFor({ timeout: 15_000 });
      t.step("Compare talks side by side");
      await link.click();
      await page.waitForURL(`**/compare/${v.id}*`);
      const cols = page.locator('main section[aria-label^="Talk "]');
      await until(async () => (await cols.count()) >= 2, "two talk columns");
      await until(async () => (await cols.nth(0).locator("article").count()) > 0 && (await cols.nth(1).locator("article").count()) > 0, "the transcript in both columns", { timeout: 15_000 });
      const before = await cols.nth(1).getAttribute("aria-label");
      const select = cols.nth(1).locator("select");
      const options = await select.locator("option").evaluateAll((os) => os.filter((o) => !o.disabled).map((o) => o.value));
      const current = await select.inputValue();
      const taken = await cols.nth(0).locator("select").inputValue();
      const other = options.find((o) => o && o !== current && o !== taken);
      t.expect(!!other, "another talk to choose in the second column", options.length, "src/features/reader/Compare.tsx");
      if (t.mobile) {                     // a phone shows one column at a time
        t.step("Talk shown: the second talk");
        await page.locator('main [aria-label="Talk shown"] button').nth(1).click();
      }
      t.step(`choose another talk in the second column (${other})`);
      await select.selectOption(other);
      await until(async () => (await cols.nth(1).getAttribute("aria-label")) !== before, "the second column to show the other talk");
      await until(async () => (await cols.nth(1).locator("article").count()) > 0, "the transcript of the other talk", { timeout: 15_000 });
    },
  },
  {
    id: "2.3-drawer-purport", rows: ["2.3"], title: "A verse quoted in a purport opens in the side panel; the page stays put",
    async run(t) {
      const { page } = t; const p = t.need("purport");
      await t.go(`/verse/${p.id}`, { wait: 'main section[aria-label="Purport"]' });
      const ok = await drawerFrom(t, 'main section[aria-label="Purport"]', "purport");
      t.expect(ok, "a verse reference button in the purport (the citation index says it cites " + p.cites + ")", "none", "src/components/RichText.tsx");
    },
  },
  {
    id: "2.3-drawer-elsewhere", rows: ["2.3"], title: "Verse references in a talk, a letter and a book chapter open the side panel",
    async run(t) {
      const { page } = t;
      const sources = [
        ["talk", (t.ids.citingTalks ?? []).map((id) => `/lectures/${id}`), "main section[data-seg]"],
        ["letter", (t.ids.citingLetters ?? []).map((id) => `/letters/${id}`), "main"],
        ["book chapter", (t.ids.citingProse ?? []).map((c) => `/books/${c.code}/${c.stem}`), "main"],
      ];
      for (const [what, routes, scope] of sources) {
        // the index lists hundreds of each: none means the index or the pick in ids.mjs is broken, not a pass
        t.expect(routes.length > 0, `a ${what} that cites a verse in the index (scripts/qa/flows/ids.mjs)`, "none", "scripts/qa/flows/ids.mjs");
        let done = false;
        for (const route of routes.slice(0, 4)) {
          await t.go(route, { wait: "main h1" });
          await page.locator(`${scope}`).first().waitFor({ timeout: 15_000 });
          await sleep(300);
          if (await drawerFrom(t, scope, what)) { done = true; break; }
          t.step(`(no verse reference drawn in ${route})`);
        }
        t.expect(done, `a verse reference that opens the panel in one of ${Math.min(4, routes.length)} ${what}s whose index entry cites verses`, "none found", "src/components/RichText.tsx");
      }
    },
  },
  {
    // row 2.6: "Often quoted together" on a verse page (network/RelatedVerses.tsx) lists, closest first, the first
    // eight rows of public/index/related/<shard>.json for that verse, each with its "Together in N places"
    id: "2.6-together", rows: ["2.6"], title: "Often quoted together: a verse page lists the verses of index/related in their order and counts; a card opens its verse",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const shardOf = (id) => { const p = id.split("_"); return p[0] === "SB" || p[0] === "CC" ? `${p[0]}_${p[1]}` : p[0]; };   // src/lib/refs.ts xrefShard
      const pick = (id) => t.index(`public/index/related/${shardOf(id)}.json`)?.[id] ?? [];
      let id = v.id, rows = pick(id);
      if (rows.length < 3) {      // the verse of the other flows has too few: the first of its shard with at least three
        const all = t.index(`public/index/related/${shardOf(id)}.json`) ?? {};
        id = Object.keys(all).find((k) => (all[k]?.length ?? 0) >= 3); rows = id ? all[id] : [];
      }
      if (!id || rows.length < 3) throw new SkipFlow("no verse with three verses quoted together in public/index/related");
      const want = rows.slice(0, 8);
      await t.go(`/verse/${id}`, { wait: "main h1" });
      const box = page.locator(`main section[aria-labelledby="related-${id}"]`);
      await until(async () => { if (await box.count()) return true; await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 1.2))); return false; }, `“Often quoted together” on ${id}`, { timeout: 25_000, every: 300 });
      await box.scrollIntoViewIfNeeded();
      const cards = box.locator("ul > li");
      await until(async () => (await cards.count()) === want.length, `${want.length} cards (index/related)`, { timeout: 15_000 });
      const got = await cards.evaluateAll((lis) => lis.map((li) => [(li.querySelector('a[aria-label^="Open the page of"]')?.getAttribute("href") ?? "").replace(/^\/verse\//, ""), Number((li.textContent.match(/Together in ([\d,]+) places?/) ?? [])[1]?.replace(/,/g, ""))]));
      const off = want.map(([rid, , n], i) => (got[i]?.[0] === rid && got[i]?.[1] === n ? null : `${i + 1}. ${rid} × ${n} ≠ ${got[i]?.[0]} × ${got[i]?.[1]}`)).filter(Boolean);
      t.expect(!off.length, `the verses quoted together with ${id}, in the order and with the counts of index/related`, off.slice(0, 3).join(" · "), "src/features/network/RelatedVerses.tsx");
      const [first] = want[0];
      t.step(`open the page of ${first} from its card`);
      const open = cards.first().locator('a[aria-label^="Open the page of"]');
      await (t.mobile ? open.tap() : open.click());
      await page.waitForURL((u) => new URL(u).pathname === `/verse/${first}`, { timeout: 20_000 });
      t.step("Back");
      await page.goBack();
      await page.waitForURL((u) => new URL(u).pathname === `/verse/${id}`, { timeout: 20_000 });
    },
  },
];
