/* Section 14 of the feature tracker — the knowledge layer: concept look-up → concept page → its source; the catalogues;
 * the question atlas; the panel on reading pages and the view of one item; the galaxy; review status; themes over time.
 * Every knowledge screen must carry the "AI-extracted, pending review" notice (CLAUDE.md). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { esc, heading, nf, num, settledTally, until, fold } from "./lib.mjs";

const notice = (page) => page.locator("main").getByRole("note").filter({ hasText: /AI-extracted|extracted by AI/ });
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
/** Has this verse (v), talk (l), letter (t) or book chapter (b) a knowledge file? */
const hasUnit = (k, id) => !!id && fs.existsSync(path.join(ROOT, "public/kg/unit", k, `${id}.json`));
const PANEL = "src/features/kg/panel/KnowledgePanel.tsx";
const CATALOGUES = { analogies: "analog", refuted: "views?", chains: "process", instructions: "instruction", stories: "stor", questions: "question" };

/** How many entries of a catalogue file the page lists: those with a source and a title that is not an id, each
 *  (source, title) once — the rule of rowsOf in src/features/kg/catalogs/lib.ts. */
function shownOf(items) {
  const seen = new Set();
  for (const it of items ?? []) {
    if (!it || !Array.isArray(it.src) || !it.title || /^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$/.test(it.title.trim())) continue;
    seen.add(`${it.src[0]}|${it.src[1]}|${it.src[2] ?? ""}|${it.title}`);
  }
  return seen.size;
}

/** The files of a catalogue's domain: its own, then — where the generator cut it into parts, "<key>-2", "<key>-3" …
 *  labelled "<label> (2)" … — every part in order; the page joins them into one domain (mergeParts / filesOf in
 *  src/features/kg/catalogs/lib.ts). `key` may name the domain or one of its parts. */
function domainFiles(index, key) {
  const shards = (index?.shards ?? []).filter((x) => x && x.key);
  const partOf = (x) => { const m = /^(.+)-(\d+)$/.exec(x.key); const base = m && shards.find((b) => b.key === m[1]); return m && base && +m[2] > 1 && x.label === `${base.label} (${m[2]})` ? [base.key, +m[2]] : null; };
  const self = shards.find((x) => x.key === key);
  const base = (self && partOf(self)?.[0]) ?? key;
  const parts = shards.map((x) => [x.key, partOf(x)]).filter(([, p]) => p && p[0] === base).sort((a, b) => a[1][1] - b[1][1]).map(([k]) => k);
  return [base, ...parts];
}

/** Scroll down until the knowledge panel is drawn: it is fetched only when it comes within about two screens. */
async function reachPanel(page, what) {
  const panel = page.locator("section[data-kg-panel]");
  await until(async () => {
    if (await panel.count()) return true;
    // steps grow with the page: a long chapter on a phone (the Gītā's introduction is 68,000 px tall at 375 px) is
    // otherwise not reached within the wait — the page was right, the scrolling too slow (release 15, phone flows)
    await page.evaluate(() => window.scrollBy(0, Math.round(Math.max(window.innerHeight * 1.2, document.documentElement.scrollHeight / 25))));
    return false;
  }, `the knowledge panel of the ${what} (it is fetched when it comes near the screen)`, { timeout: 20_000, every: 300 });
  return panel.first();
}

/** The number of a catalogue's count line once it is final ("1,234 analogies", not "… so far" / "… of N read"). */
async function catalogueCount(page, noun, what) {
  const line = page.locator("main [aria-live]").filter({ hasText: new RegExp(`\\d[\\d,]*\\s+${noun}`, "i") }).first();
  let last = -1, since = Date.now();
  return until(async () => {
    const s = (await line.innerText().catch(() => "")).replace(/\s+/g, " ");
    if (/so far|reading|\bread\b/i.test(s)) { last = -1; return false; }
    const n = num((s.match(/^\s*([\d,]+)/) ?? [])[1]);
    if (!n) return false;
    if (n !== last) { last = n; since = Date.now(); return false; }
    return Date.now() - since > 800 ? n : false;
  }, what, { timeout: 25_000 });
}

export default [
  {
    id: "14.4-concept", rows: ["14.2", "14.4", "14.9", "11.2"], title: "Look up a concept on the hub, open its page (with the AI notice), follow a source to the text",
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
      // a phone keeps the source-type chips in the "Filters" sheet (design rule R12), drawn outside <main>
      const sheet = page.getByRole("dialog", { name: "Filters" });
      if (t.mobile) { t.step("Filters"); await page.locator('main button[aria-haspopup="dialog"]').filter({ hasText: /^\s*Filters/ }).first().tap(); await sheet.waitFor({ timeout: 10_000 }); }
      const facets = (t.mobile ? sheet : page.locator("main")).locator('[role="group"][aria-label="Source type"] button[aria-pressed="false"]:not([disabled])');
      await facets.first().waitFor({ timeout: 10_000 });
      // read once the chips are drawn: on a loaded machine the sheet can redraw between waitFor and the read (empty list)
      const texts = await until(async () => { const s = await facets.evaluateAll((bs) => bs.map((b) => b.innerText)); return s.length && s.every((x) => /\d/.test(x)) ? s : false; }, "the source-type chips with their counts");
      const i = texts.reduce((a, s, k) => (num(s.match(/([\d,]+)\s*$/)?.[1]) > num(texts[a].match(/([\d,]+)\s*$/)?.[1]) ? k : a), 0);
      const fn = num(texts[i].match(/([\d,]+)\s*$/)?.[1]);
      t.step(`Source type: ${texts[i].replace(/\s+/g, " ")}`);
      await facets.nth(i).click();
      if (t.mobile) { await sheet.getByRole("button", { name: /^Show [\d,]+/ }).tap(); await until(async () => !(await sheet.isVisible().catch(() => false)), "the Filters sheet closed"); }
      const n1 =await until(async () => { const n = await count(); return n && n !== n0 ? n : (fn === n0 ? n : false); }, "the list to follow the filter");
      t.expect(n1 === fn, `${nf(fn)} analogies, the number on the chip`, nf(n1), "src/features/kg/catalogs/Explorer.tsx");
      // the line names the whole as well once a filter narrows it: "2,237 analogies of 3,520" (before: "… of 3,520 loaded")
      t.expect(new RegExp(`^\\s*${nf(n1)}\\s+analog\\w*\\s+of\\s+${nf(n0)}\\b`).test(await line.innerText()), `“${nf(n1)} analogies of ${nf(n0)}” once a filter is set`, await line.innerText(), "src/features/kg/catalogs/Explorer.tsx");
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
  {
    id: "14.5-catalogues", rows: ["14.5", "14.9"], timeout: 150,
    title: "The other five catalogues: each with the AI notice; a domain lists as many entries as its chip says",
    async run(t) {
      const { page } = t;
      for (const [name, noun] of Object.entries(CATALOGUES).filter(([n]) => n !== "analogies")) {
        await t.go(`/knowledge/${name}`, { wait: 'main nav[aria-label="Domains"] a' });
        await until(async () => (await notice(page).count()) > 0, `the AI notice on the catalogue /knowledge/${name}`);
        const dom = page.locator('main nav[aria-label="Domains"] a').nth(1);
        const text = (await dom.innerText()).replace(/\s+/g, " ").trim();
        const domN = num(text.match(/([\d,]+)\s*$/)?.[1]);
        t.step(`open the domain “${text}”`);
        await dom.click();
        await page.waitForURL(new RegExp(`/knowledge/${name}/[^/?]+`));
        const n = await catalogueCount(page, noun, `the ${name} of the domain`);
        // the list shows the domain's file — every file of it, where the generator cut it into parts — less the entries
        // the page leaves out on purpose (a title that is an id, an exact duplicate, within a file or across its parts:
        // rowsOf and the joining of parts in src/features/kg/catalogs/lib.ts) — counted here from the files the same way
        const shard = decodeURIComponent(new URL(page.url()).pathname.split("/").pop());
        const files = domainFiles(t.index(`public/kg/catalog/${name}/index.json`), shard);
        const kept = shownOf(files.flatMap((k) => t.index(`public/kg/catalog/${name}/${k}.json`) ?? []));
        const label = text.replace(/[\d,]+$/, "").trim();
        t.expect(n === kept, `${nf(kept)} ${name} in the list of “${label}” (kg/catalog/${name}/${files.join(".json + ")}.json less ids and duplicates)`, nf(n), "src/features/kg/catalogs/lib.ts");
        // the chip counts the generator's figure, which still includes those entries: a known fault, reported
        // (docs/audit/fix/requests/kg-generator--qa-flows--A5b-30.md) — noted until the figures agree, then checked
        if (domN && domN !== kept) t.warn(`/knowledge/${name}: the chip of “${label}” says ${nf(domN)}, the list ${nf(kept)} (entries left out by the page are still counted by scripts/build_kg.py; request kg-generator--qa-flows--A5b-30)`);
      }
    },
  },
  {
    id: "14.8-panel", rows: ["14.8", "14.6", "14.9"], timeout: 150,
    title: "Knowledge panel on a verse, a talk, a letter and a book chapter: the notice on the closed bar, opens (by keyboard too), leads to the view of the item; nothing where there is no file",
    async run(t) {
      const { page } = t;
      const verse = [t.ids.verse?.id, t.ids.purport?.id].find((id) => hasUnit("v", id));
      const talk = [...(t.ids.citingTalks ?? []), t.ids.talk?.id].find((id) => hasUnit("l", id));
      const letter = [...(t.ids.citingLetters ?? []), t.ids.letter?.id].find((id) => hasUnit("t", id));
      const chap = (t.ids.citingProse ?? []).find((c) => hasUnit("b", c.stem));
      const stops = [["verse", verse && `/verse/${verse}`, "v", verse], ["talk", talk && `/lectures/${talk}`, "l", talk],
        ["letter", letter && `/letters/${letter}`, "t", letter], ["book chapter", chap && `/books/${chap.code}/${chap.stem}`, "b", chap?.stem]];
      for (const [what, route, k, id] of stops) {
        t.expect(!!route, `a ${what} with a knowledge file (public/kg/unit/${k}/) among the ids of scripts/qa/flows/ids.mjs`, "none", "scripts/qa/flows/ids.mjs");
        await t.go(route, { wait: "main h1" });
        const panel = await reachPanel(page, what);
        const bar = panel.locator("button[aria-expanded]").first();
        await bar.waitFor();
        const said = (await bar.innerText()).replace(/\s+/g, " ").trim();
        t.expect(/AI-extracted, pending review/.test(said), `the notice “AI-extracted, pending review” on the closed bar of the ${what}'s panel`, `“${said.slice(0, 120)}”`, PANEL);
        t.expect(/\d/.test(said.replace(/AI-extracted, pending review/, "")), `the bar of the ${what} to count what was extracted (“7 main concepts · 5 key points …”)`, `“${said.slice(0, 120)}”`, PANEL);
        if ((await bar.getAttribute("aria-expanded")) !== "true") {
          if (!t.mobile && what === "verse") { t.step(`focus the bar of the ${what}'s panel, Enter`); await bar.focus(); await page.keyboard.press("Enter"); }
          else { t.step(`open the knowledge panel of the ${what}`); await bar.click(); }
          await until(async () => (await bar.getAttribute("aria-expanded")) === "true", `the panel of the ${what} to open`);
        }
        const full = panel.getByRole("link", { name: /Open full knowledge view/ });
        await full.waitFor();
        const href = (await full.getAttribute("href")) ?? "";
        const m = href.match(/^\/knowledge\/unit\/([a-z])\/([^/?#]+)$/);
        // a letter's knowledge file can carry another id than the letter (its stage-4 card names it): any file of its kind
        t.expect(!!m && m[1] === k && (k === "t" ? hasUnit(k, decodeURIComponent(m[2])) : m[2] === id), `“Open full knowledge view” leading to the ${what}'s knowledge file (/knowledge/unit/${k}/${k === "t" ? "…" : id})`, href || "no address", PANEL);
        if (what !== "verse") continue;
        t.step(`Open full knowledge view (${href})`);
        await full.click();
        await page.waitForURL(`**${href}`);
        await page.locator("main h1").first().waitFor();
        await until(async () => (await notice(page).count()) > 0, "the AI notice on the view of the verse's knowledge", { timeout: 10_000 });
        const glance = page.locator('main section[aria-label="At a glance"]');
        await glance.waitFor({ timeout: 15_000 });
        const figures = (await glance.locator("dd, [data-figure]").allInnerTexts()).map(num);   // [data-figure]: the <Stat> tiles since A9d-11
        t.expect(figures.length > 0 && figures.every((n) => n > 0), "“At a glance” counting at least one kind of note, each above 0", figures.join(", ") || "none", "src/features/kg/panel/UnitPage.tsx");
        t.step("Back");
        await page.goBack();
        await page.waitForURL((u) => new URL(u).pathname === route);
      }
      // a talk without a knowledge file: the page asks, is told there is none (404), and shows no panel and no empty box
      const bare = (t.index("public/index/lectures.json") ?? []).find((l) => !l.dupOf && l.d && !hasUnit("l", l.id));
      if (!bare) return;
      const asked = page.waitForResponse((r) => r.url().includes(`/kg/unit/l/${bare.id}.json`), { timeout: 30_000 }).catch(() => null);
      await t.go(`/lectures/${bare.id}`, { wait: "main h1" });
      t.step("scroll to the end of a talk that has no knowledge file");
      for (let i = 0; i < 6; i++) { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(250); }
      const r = await asked;
      t.expect(!r || r.status() === 404, `no knowledge file for ${bare.id} (404)`, r ? r.status() : "not asked", PANEL);
      await page.waitForTimeout(500);
      t.expect(!(await page.locator("section[data-kg-panel]").count()), `no knowledge panel on ${bare.id}, which has no knowledge file`, "a panel", PANEL);
      const box = await page.locator("#talk-knowledge").boundingBox().catch(() => null);
      t.expect(!box || box.height < 2, "no empty box where the panel would be", `${Math.round(box?.height ?? 0)} px high`, "src/features/lectures/LecturePage.tsx");
    },
  },
  {
    id: "14.9-notice", rows: ["14.9", "14.1", "14.3", "14.6", "14.7", "14.11"], timeout: 180,
    title: "The “AI-extracted, pending review” notice on every knowledge address",
    async run(t) {
      const { page } = t;
      const m = t.index("public/kg/manifest.json") ?? {};
      const units = { v: t.ids.verse?.id, l: (t.ids.citingTalks ?? []).find((id) => hasUnit("l", id)), t: (t.ids.citingLetters ?? []).find((id) => hasUnit("t", id)), b: (t.ids.citingProse ?? []).find((c) => hasUnit("b", c.stem))?.stem };
      const addresses = ["/knowledge", "/knowledge/atlas", "/knowledge/atlas?view=list", "/knowledge/review", "/knowledge/time", "/knowledge/asked", "/knowledge/browse",
        ...Object.keys(CATALOGUES).map((n) => `/knowledge/${n}`),
        m.domains?.[0]?.slug && `/knowledge/domain/${m.domains[0].slug}`, t.ids.concept?.id && `/knowledge/concept/${t.ids.concept.id}`,
        ...Object.entries(units).filter(([k, id]) => hasUnit(k, id)).map(([k, id]) => `/knowledge/unit/${k}/${id}`)].filter(Boolean);
      const without = [];
      for (const a of addresses) {
        await t.go(a, { wait: "main h1" });
        const ok = await until(async () => (await notice(page).count()) > 0, `the notice on ${a}`, { timeout: 12_000 }).catch(() => false);
        if (!ok) without.push(a);
      }
      t.expect(!without.length, `the notice on each of ${addresses.length} knowledge addresses`, `none on ${without.join(", ")}`, "src/features/kg/KgNotice.tsx");
    },
  },
  {
    id: "14.3-galaxy", rows: ["14.3"], desktop: true,
    title: "Concept galaxy: “krsna” flies to the most-mentioned Kṛṣṇa; its page and Back; the list view and Back",
    async run(t) {
      const { page } = t;
      const rows = t.index("public/kg/concepts/search.json") ?? [];
      // several concepts share the name Kṛṣṇa: the one mentioned most must come first (review finding A5a-08)
      const top = rows.filter((r) => fold(r[1]) === "krsna").sort((a, b) => b[3] - a[3])[0];
      t.expect(!!top, "concepts named Kṛṣṇa in kg/concepts/search.json", "none", "scripts/build_kg.py");
      await t.go("/knowledge/atlas", { wait: "main h1" });
      await until(async () => (await notice(page).count()) > 0, "the AI notice on the galaxy");
      const box = page.getByRole("combobox", { name: "Find a concept and fly to it" });
      t.step("type “krsna”, Enter");
      await box.fill("krsna");
      await page.getByRole("listbox", { name: "Matching concepts" }).getByRole("option").first().waitFor();
      await box.press("Enter");
      await page.waitForURL(new RegExp(`[?&]c=${esc(encodeURIComponent(top[0]))}(&|$)`)).catch(() => {});
      const c = new URL(page.url()).searchParams.get("c");
      t.expect(c === top[0], `the most-mentioned Kṛṣṇa chosen (${top[0]}, ${nf(top[3])} mentions)`, c ?? "none", "src/features/kg/atlas/shared.tsx");
      const drawer = page.locator(`aside[aria-label="About ${top[1]}"]`);
      await drawer.waitFor();
      await until(async () => (await drawer.innerText()).includes(nf(top[3])), `${nf(top[3])} mentions in the details of ${top[1]}`);
      t.step("Open concept page");
      await drawer.getByRole("link", { name: /Open concept page/ }).click();
      await page.waitForURL(`**/knowledge/concept/${top[0]}`);
      await heading(page, top[1], `the concept page of ${top[1]}`);
      t.step("Back");
      await page.goBack();
      await page.waitForURL((u) => new URL(u).pathname === "/knowledge/atlas" && new URL(u).searchParams.get("c") === top[0]);
      await drawer.waitFor();
      t.step("Browse as list");
      await page.getByRole("button", { name: "Browse as list" }).click();
      await page.waitForURL(/[?&]view=list/);
      // the list (a grid of rows, or a table): the most-mentioned concepts first, Kṛṣṇa with its mentions among them
      const list = page.locator('main [role="grid"], main table').first();
      await until(async () => { const s = (await list.innerText().catch(() => "")).replace(/\s+/g, " "); return s.includes(top[1]) && s.includes(nf(top[3])); }, `the list of concepts with ${top[1]} (${nf(top[3])} mentions)`, { timeout: 15_000 });
      t.step("Back");
      await page.goBack();
      await until(() => !/[?&]view=list/.test(page.url()), "the map again after Back (no view=list in the address)");
      await until(async () => !(await list.count()), "the list gone after Back");
    },
  },
  {
    id: "14.7-review", rows: ["14.7"], title: "Review status: the four collections read by the extraction, as many as kg/manifest.json counts",
    async run(t) {
      const { page } = t;
      const m = t.index("public/kg/manifest.json");
      t.expect(!!m?.units, "kg/manifest.json with its units", "none", "scripts/build_kg.py");
      await t.go("/knowledge/review", { wait: "main h1" });
      await until(async () => (await notice(page).count()) > 0, "the AI notice on Review status");
      const LABEL = { v: "Verses", l: "Talks", t: "Letters", b: "Book chapters" };
      const tiles = await until(async () => {
        const got = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("main .label")].map((l) => {
          const root = l.parentElement?.parentElement;
          return root && /read by the extraction/.test(root.textContent ?? "") ? [l.textContent.trim(), (root.querySelector(".font-display")?.textContent ?? "").trim()] : null;
        }).filter(Boolean)));
        return Object.keys(got).length >= 4 ? got : null;
      }, "the four tiles “… read by the extraction”", { timeout: 15_000 });
      const wrong = Object.entries(LABEL).filter(([k, l]) => num(tiles[l]) !== m.units[k]).map(([k, l]) => `${l} ${tiles[l] ?? "missing"} (manifest ${nf(m.units[k])})`);
      t.expect(!wrong.length, "each tile the count of kg/manifest.json (units)", wrong.join(" · "), "src/features/kg/atlas/ReviewPage.tsx");
    },
  },
  {
    id: "14.11-themes", rows: ["14.11"], title: "Themes over time: figures from letters and Back; a concept removed and one added, kept after a reload",
    async run(t) {
      const { page } = t;
      await t.go("/knowledge/time", { wait: 'main [role="radiogroup"][aria-label="Figures from"]' });
      await until(async () => (await notice(page).count()) > 0, "the AI notice on Themes over time");
      const from = page.getByRole("radiogroup", { name: "Figures from" });
      const letters = from.locator('[role="radio"][data-v="t"]'), talks = from.locator('[role="radio"]:not([data-v="t"])').first();
      t.step("Figures from: letters");
      await letters.click();
      await page.waitForURL(/[?&]in=t/);
      await until(async () => (await letters.getAttribute("aria-checked")) === "true", "letters chosen");
      t.step("Back");
      await page.goBack();
      await until(async () => !/[?&]in=t/.test(page.url()) && (await talks.getAttribute("aria-checked")) === "true", "talks chosen again after Back");
      const legend = page.getByRole("list", { name: "Concepts in the comparison" });
      await legend.waitFor({ timeout: 15_000 });
      const items = legend.locator("li");
      const n0 = await until(async () => (await items.count()) || null, "concepts in the comparison");
      const rm = legend.getByRole("button", { name: /^Remove “/ }).first();
      const gone = ((await rm.getAttribute("aria-label")) ?? "").match(/Remove “(.+)” from/)?.[1] ?? "?";
      t.step(`remove “${gone}”`);
      await rm.click();
      await until(async () => (await items.count()) === n0 - 1, `${n0 - 1} concepts in the comparison`);
      t.expect(/[?&]c=/.test(page.url()), "the comparison kept in the address (c=…)", page.url(), "src/features/kg/time/TimePage.tsx");
      const add = page.getByRole("combobox", { name: /^Add a concept/ });
      t.step("add “gurukula”");
      await add.fill("gurukula");
      await page.getByRole("listbox", { name: "Matching concepts" }).getByRole("option").first().waitFor();
      await add.press("Enter");
      await until(async () => fold(await legend.innerText()).includes("gurukula"), "Gurukula in the comparison");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await legend.waitFor({ timeout: 15_000 });
      await until(async () => { const s = fold(await legend.innerText()); return s.includes("gurukula") && !s.includes(fold(gone)); }, `after a reload: Gurukula in the comparison, “${gone}” not`);
    },
  },
];
