/* Audit build, package shared-text — the text of the reading pages and the verse panel: the link code of the source
 * ("[[bg/4/9|[Bg. 4.9] ]]") is shown as its label and links the verse its path names (A12-02), the verse panel keeps
 * the keyboard inside it (A9b-01), and a reference to a verse the library does not hold says why (A1a-10); a letter's
 * asterisks are note signs (A12-10); controls are named by the words they show and the authority profile opens by
 * keyboard (A9b-12, A6a-26); a name from the address is looked up only when plain (A2b-30); the stored lens is checked
 * (A3a-21) and shared by every tab (A3a-12), and Back undoes a change of its period on the same page (A3a-19).
 * Every id is taken from the indexes and the files on disk (verses/toc, verses/ch, books.json, stage 3, the runner's
 * ids), never written in here. */
import { SkipFlow, until } from "./lib.mjs";

const RICH = "src/components/RichText.tsx", REFS = "src/lib/refs.ts", DRAWER = "src/components/VerseDrawer.tsx";
const DATA = "src/lib/data.ts", STORE = "src/lib/store.ts";
const lensChip = (page) => page.locator('button[aria-haspopup="dialog"][aria-label^="Time lens"]').first();

/* the rules of src/lib/refs.ts (readLinks, wikiTarget), restated for the checks (the page's code is TypeScript) */
const WIKI = /\[\[([^\s\][|]+)\|\s*((?:[^\][]|\[[^\][]*\])*?)\]*\s*\]\]/g;
const pad = (n, w) => String(parseInt(n, 10)).padStart(w, "0");
/** The verse a link's path names: bg/2/59 → BG_2_59, sb/7/5/23 → SB_7_05_023, cc/madhya/22/100 → CC_MADHYA_22_100,
 *  noi/3 → NOI_03. */
function pathTarget(p) {
  const m = /^(bg|sb|Bhāg\.|cc|iso|noi)\/(.+)$/.exec(p); if (!m) return null;
  const x = m[2].split("/");
  if (m[1] === "bg") return `BG_${parseInt(x[0], 10)}_${pad(x[1], 2)}`;
  if (m[1] === "sb" || m[1] === "Bhāg.") return `SB_${parseInt(x[0], 10)}_${pad(x[1], 2)}_${pad(x[2], 3)}`;
  if (m[1] === "cc") return `CC_${x[0].toUpperCase()}_${pad(x[1], 2)}_${pad(x[2], 3)}`;
  return `${m[1].toUpperCase()}_${pad(x[0], 2)}`;
}
const chapterKey = (id) => { const p = id.split("_"); return p[0] === "ISO" || p[0] === "NOI" ? p[0] : p.slice(0, -1).join("_"); };
/** What the page links: the label, without one pair of brackets around it ("(Bg. 9.10)" → "Bg. 9.10"). */
const inner = (label) => { const m = /^\(([^()]+)\)$|^\[([^\][]+)\]$/.exec(label); return (m ? m[1] ?? m[2] : label).trim(); };
/** The numbers of a verse id as a label writes them: SB_7_05_023 → "7.5.23". */
const nums = (id) => id.split("_").filter((x) => /^\d+$/.test(x)).map((x) => String(parseInt(x, 10))).join(".");

/** The first link of `text` whose verse the library holds (an entry of its chapter's index), when the text has no "[["
 *  or "]]" besides its link code (a text's own brackets would make the raw-code count ambiguous). */
function linkIn(t, text) {
  if (!text || !text.includes("[[")) return null;
  const rest = text.replace(WIKI, "");
  if (rest.includes("[[") || rest.includes("]]")) return null;
  for (const m of text.matchAll(WIKI)) {
    const id = pathTarget(m[1]); if (!id) continue;
    const ch = t.index(`public/index/verses/ch/${chapterKey(id)}.json`);
    if (ch?.verses?.some((v) => v.id === id) && inner(m[2])) return { id, label: m[2], text: inner(m[2]), raw: m[0] };
  }
  return null;
}
/** Each verse of a book in the order of its contents. */
function* versesOf(t, book) {
  const toc = t.index(`public/index/verses/toc/${book}.json`);
  for (const g of toc?.groups ?? []) for (const d of g.divisions ?? []) for (const v of t.index(`public/index/verses/ch/${d.key}.json`)?.verses ?? []) yield v.id;
}

/** The panel opened from reference `ref` shows verse `id` (no "not found"), Esc closes it and focus is back on `ref`. */
async function opensVerse(t, ref, id) {
  const { page } = t;
  const dlg = page.locator('[role="dialog"][aria-modal="true"]');
  t.step(`click the reference to ${id}`);
  await ref.click();
  await dlg.waitFor();
  await until(async () => !/Opening the verse/.test(await dlg.innerText()), "the verse to load in the panel", { timeout: 15_000 });
  const head = (await dlg.locator("h2").first().innerText()).replace(/\s+/g, "");
  t.expect(!(await dlg.locator("[data-not-found]").count()) && head.includes(nums(id)), `the panel to show ${id} (${nums(id)})`, head, DRAWER);
  t.step("Esc");
  await page.keyboard.press("Escape");
  await dlg.waitFor({ state: "detached" });
  t.expect(await ref.evaluate((el) => el === document.activeElement), "focus back on the reference that opened the panel", await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80)), DRAWER);
}

export default [
  {
    id: "audit-A12-02-verse", rows: ["2.3"], title: "Purport: the source's link code is shown as its label, and the link opens the verse its path names",
    async run(t) {
      const { page } = t;
      let hit = null;
      outer: for (const book of ["NOI", "ISO", "CC", "BG", "SB"]) for (const id of versesOf(t, book)) {
        const f = t.index(`public/corpus/stage3/verses/${book}/${id}.json`);
        const l = linkIn(t, f?.purport_full);
        if (l) { hit = { verse: id, ...l }; break outer; }
      }
      if (!hit) throw new SkipFlow("no verse file carries link code in its purport");
      await t.go(`/verse/${hit.verse}`, { wait: `main section[aria-label="Purport"] [data-verse="${hit.id}"]` });
      const text = await page.locator('main section[aria-label="Purport"]').innerText();
      t.expect(!/\[\[|\]\]/.test(text), `no “[[” or “]]” in the purport (the file has “${hit.raw}”)`, (/.{0,40}(\[\[|\]\]).{0,40}/.exec(text) ?? [""])[0], RICH);
      const texts = await page.locator(`main section[aria-label="Purport"] [data-verse="${hit.id}"]`).allInnerTexts();
      t.expect(texts.some((s) => s.trim() === hit.text), `a link “${hit.text}” to ${hit.id} (${REFS}: the path names the verse)`, texts.join(" | "), RICH);
      await opensVerse(t, page.locator(`main section[aria-label="Purport"] [data-verse="${hit.id}"]`, { hasText: hit.text }).first(), hit.id);
    },
  },
  {
    id: "audit-A12-02-prose", rows: ["2.3"], title: "Prose chapter: the source's link code is shown as its label, and the link opens the verse its path names",
    async run(t) {
      const { page } = t;
      const books = t.index("public/index/books.json") ?? [];
      let hit = null;
      outer: for (const b of books) for (const c of b.chapters) {
        const l = linkIn(t, t.index(`public/corpus/stage3/other_texts/${b.code}/${c.id}.json`)?.full_chapter_text);
        if (l) { hit = { code: b.code, stem: c.id, ...l }; break outer; }
      }
      if (!hit) throw new SkipFlow("no prose chapter carries link code");
      await t.go(`/books/${hit.code}/${hit.stem}`, { wait: `main article [data-verse="${hit.id}"]` });
      const text = await page.locator("main article").first().innerText();
      t.expect(!/\[\[|\]\]/.test(text), `no “[[” or “]]” in the chapter (the file has “${hit.raw}”)`, (/.{0,40}(\[\[|\]\]).{0,40}/.exec(text) ?? [""])[0], RICH);
      const texts = await page.locator(`main article [data-verse="${hit.id}"]`).allInnerTexts();
      t.expect(texts.some((s) => s.trim() === hit.text), `a link “${hit.text}” to ${hit.id}`, texts.join(" | "), RICH);
      await opensVerse(t, page.locator(`main article [data-verse="${hit.id}"]`, { hasText: hit.text }).first(), hit.id);
    },
  },
  {
    id: "audit-A9b-01-drawer-focus", rows: ["10.3"], title: "Verse panel: Tab and Shift+Tab stay inside it, the page behind is inert, Esc closes it and focus returns",
    async run(t) {
      const { page } = t; const p = t.need("purport");
      await t.go(`/verse/${p.id}`, { wait: `main [data-verse="${p.cites}"]` });
      const ref = page.locator(`main [data-verse="${p.cites}"]`).first();
      const dlg = page.locator('[role="dialog"][aria-modal="true"]');
      t.step(`click the reference to ${p.cites}`);
      await ref.click();
      await dlg.waitFor();
      await until(async () => !/Opening the verse/.test(await dlg.innerText()), "the verse to load in the panel", { timeout: 15_000 });
      const where = () => page.evaluate(() => { const d = document.querySelector('[role="dialog"][aria-modal="true"]'), a = document.activeElement; return d && a && d.contains(a) ? "in" : `${a?.tagName ?? "none"} “${(a?.textContent ?? "").trim().slice(0, 40)}”`; });
      await until(async () => (await where()) === "in", "focus to move into the panel", { timeout: 3000 });
      for (const key of ["Tab", "Shift+Tab"]) {
        t.step(`16 × ${key}`);
        for (let i = 0; i < 16; i++) {
          await page.keyboard.press(key);
          const w = await where();
          t.expect(w === "in", `focus to stay in the panel after ${i + 1} × ${key}`, w, DRAWER);
        }
      }
      t.expect(await page.evaluate(() => !!document.querySelector("main")?.closest("[inert]")), "the page behind the panel to be inert", "not inert", DRAWER);
      t.step("Esc");
      await page.keyboard.press("Escape");
      await dlg.waitFor({ state: "detached" });
      t.expect(await ref.evaluate((el) => el === document.activeElement), "focus back on the reference that opened the panel", await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80)), DRAWER);
    },
  },
  {
    id: "audit-A1a-10-drawer-missing", rows: ["2.3"], title: "Verse panel: a reference to a canto the library does not hold yet says so (not “the transcript”)",
    async run(t) {
      const { page } = t;
      const toc = t.index("public/index/verses/toc/SB.json");
      const last = toc?.groups?.at(-1)?.divisions?.at(-1);
      if (!last) throw new SkipFlow("verses/toc/SB.json is missing");
      const [lc, lch] = last.key.split("_").slice(1).map(Number);
      let hit = null;
      outer: for (const id of versesOf(t, "BG")) {
        const text = t.index(`public/corpus/stage3/verses/BG/${id}.json`)?.purport_full ?? "";
        for (const m of text.matchAll(/\((?:Bhāg\.|SB) (\d+)\.(\d+)\.(\d+)\)/g)) {
          const [c, ch, v] = [m[1], m[2], m[3]].map(Number);
          if (c > lc) { hit = { verse: id, id: `SB_${c}_${pad(ch, 2)}_${pad(v, 3)}`, canto: c }; break outer; }
        }
      }
      if (!hit) throw new SkipFlow(`no purport of the Gītā cites a canto after ${lc}`);
      await t.go(`/verse/${hit.verse}`, { wait: `main [data-verse="${hit.id}"]` });
      const ref = page.locator(`main [data-verse="${hit.id}"]`).first();
      t.step(`click the reference to ${hit.id}`);
      await ref.click();
      const box = page.locator('[role="dialog"][aria-modal="true"] [data-not-found]');
      await box.waitFor({ timeout: 15_000 });
      const said = (await box.innerText()).replace(/\s+/g, " ");
      t.expect(said.includes(`Canto ${hit.canto} is not in the library`) && said.includes(`ends with Canto ${lc}, Chapter ${lch}`) && !/transcript/i.test(said),
        `“Canto ${hit.canto} is not in the library … ends with Canto ${lc}, Chapter ${lch}”`, said, DRAWER);
      await page.keyboard.press("Escape");
    },
  },
  {
    id: "audit-A12-10-letter-signs", rows: ["11.6"], title: "Letter: its asterisks are the signs of its notes — printed raised, never read as italics (two signs on one line)",
    async run(t) {
      const { page } = t;
      const single = (s) => (String(s).match(/(^|[^*])\*(?!\*)/g) ?? []).length;
      let hit = null;
      for (const s of t.index("public/index/letters.json") ?? []) {
        const f = t.index(`public/corpus/stage3/letters/${s.id}.json`);
        const parts = [f?.body_text ?? "", f?.postscript ?? ""];
        if (parts.some((p) => p.split("\n").some((l) => single(l) >= 2))) { hit = { id: s.id, signs: single(parts[0]) + single(parts[1]) }; break; }
      }
      if (!hit) throw new SkipFlow("no letter has two note signs on one line");
      await t.go(`/letters/${hit.id}`, { wait: "main [data-letter-text]" });
      const box = page.locator("main [data-letter-text]").first();
      const got = await box.evaluate((el) => ({ em: [...el.querySelectorAll("em")].map((e) => e.textContent.slice(0, 60)), sup: [...el.querySelectorAll("sup")].map((e) => e.textContent) }));
      t.expect(!got.em.length, "no italics made of the letter's signs", got.em.join(" | "), RICH);
      t.expect(got.sup.length === hit.signs && got.sup.every((x) => x === "*"), `each of the file's ${hit.signs} signs printed as a raised “*”`, got.sup.join(" "), RICH);
    },
  },
  {
    id: "audit-A9b-12-A6a-26-names", rows: ["10.3", "9.1"], desktop: true,
    title: "Verse page: the Save button and the authority chip are named by the words they show; the chip's profile shows on keyboard focus, names written in full",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const BADGE = "src/components/AuthorityBadge.tsx", SAVE = "src/components/BookmarkButton.tsx";
      const file = t.index(`public/corpus/stage3/verses/${v.id.split("_")[0]}/${v.id}.json`);
      await t.go(`/verse/${v.id}`, { wait: 'main a[href="/about#authority"]' });
      const save = page.locator("main button[aria-pressed]").filter({ hasText: /^Saved?$/ }).first();
      const shown = (await save.innerText()).trim(), name = await save.getAttribute("aria-label");
      t.expect(name?.startsWith(`${shown}: `), `the bookmark button's name to begin with “${shown}”`, name, SAVE);
      const chip = page.locator('main a[href="/about#authority"]').first();
      const words = (await chip.innerText()).replace(/\s+/g, " ").trim(), cname = (await chip.getAttribute("aria-label")) ?? "";
      t.expect(cname.replace(/\s+/g, " ").startsWith(words), `the chip's name to begin with “${words}”`, cname, BADGE);
      t.step("Tab to the authority chip");
      let at = false;
      for (let i = 0; i < 80 && !at; i++) { await page.keyboard.press("Tab"); at = await page.evaluate(() => document.activeElement?.getAttribute("href") === "/about#authority"); }
      t.expect(at, "the chip reached with Tab", "not reached in 80 Tabs", BADGE);
      const tip = page.locator('[role="tooltip"]');
      await tip.first().waitFor({ timeout: 3000 });
      const said = await tip.first().innerText();
      if (file?.authority_profile?.authority_family === "SRILA_PRABHUPADA_PRIMARY") t.expect(said.includes("Śrīla Prabhupāda") && !/Srila prabhupada/i.test(said), "the profile to name “Śrīla Prabhupāda”", said, BADGE);
      t.expect(await chip.evaluate((el) => { const id = el.getAttribute("aria-describedby"); return !!id && !!document.getElementById(id)?.textContent; }), "the profile to be the chip's description while shown", "no aria-describedby", BADGE);
    },
  },
  {
    id: "audit-A1a-11-named-forms", rows: ["2.3"],
    title: "Purport: “Gītā (18.66)”, “[Īśo mantra 1]”, “Upadeśāmṛta (9)” and “Madhya-līlā (13.193)” are links to their verses; a līlā of the Caitanya-bhāgavata is not",
    async run(t) {
      const { page } = t;
      const FORMS = [
        { name: "Īśo", book: "SB", rx: /\[(Īśo mantra (\d{1,2}))\]/u, id: (m) => `ISO_${pad(m[2], 2)}` },
        { name: "Gītā", book: "SB", rx: /(?:^|[^\p{L}\-*])(Gītā \((\d{1,2})\.(\d{1,2})\))/u, id: (m) => `BG_${parseInt(m[2], 10)}_${pad(m[3], 2)}` },
        { name: "Upadeśāmṛta", book: "CC", rx: /(Upadeśāmṛta \((\d{1,2})\))/u, id: (m) => `NOI_${pad(m[2], 2)}` },
        { name: "līlā", book: "CC", rx: /(?:^|[^\p{L}\p{N}\-*])((Ādi|Madhya|Antya)-līlā \((\d{1,2})\.(\d{1,3})\))/u, id: (m) => `CC_${m[2].normalize("NFD").replace(/\p{M}/gu, "").toUpperCase()}_${pad(m[3], 2)}_${pad(m[4], 3)}`, not: /Caitanya-bhāgavata/ },
      ];
      const PURPORT = 'main section[aria-label="Purport"]';
      for (const f of FORMS) {
        let hit = null;
        for (const vid of versesOf(t, f.book)) {
          const text = t.index(`public/corpus/stage3/verses/${f.book}/${vid}.json`)?.purport_full ?? "";
          const m = f.rx.exec(text);
          if (!m || text.includes("[[") || (f.not && f.not.test(text.slice(Math.max(0, m.index - 80), m.index)))) continue;
          const id = f.id(m), ch = t.index(`public/index/verses/ch/${chapterKey(id)}.json`);
          if (ch?.verses?.some((v) => v.id === id)) { hit = { verse: vid, label: m[1], id }; break; }
        }
        if (!hit) { t.warn(`no purport has the ${f.name} form`); continue; }
        t.step(`${f.name}: ${hit.label} in ${hit.verse}`);
        await t.go(`/verse/${hit.verse}`, { wait: `${PURPORT} [data-verse]` });
        const texts = await page.locator(`${PURPORT} [data-verse="${hit.id}"]`).allInnerTexts();
        t.expect(texts.some((s) => s.trim() === hit.label), `“${hit.label}” to be a link to ${hit.id}`, texts.join(" | ") || "no link", RICH);
        if (f.name === "Īśo") await opensVerse(t, page.locator(`${PURPORT} [data-verse="${hit.id}"]`).first(), hit.id);
      }
      // a līlā of another life of Lord Caitanya stays text
      let other = null;
      for (const vid of versesOf(t, "CC")) {
        const text = t.index(`public/corpus/stage3/verses/CC/${vid}.json`)?.purport_full ?? "";
        const m = /Caitanya-bhāgavata, ((?:Ādi|Madhya|Antya)-līlā \d{1,2}\.\d{1,3})/u.exec(text);
        if (m && !text.includes("[[")) { other = { verse: vid, label: m[1] }; break; }
      }
      if (!other) return;
      t.step(`Caitanya-bhāgavata: ${other.label} in ${other.verse}`);
      await t.go(`/verse/${other.verse}`, { wait: PURPORT });
      t.expect((await page.locator(PURPORT).innerText()).includes(other.label), `the purport to read “${other.label}”`, "not found", RICH);
      const linked = await page.locator(`${PURPORT} [data-verse]`).allInnerTexts();
      t.expect(!linked.some((s) => s.includes(other.label)), `“${other.label}” (Caitanya-bhāgavata) not to be a link`, linked.join(" | "), RICH);
    },
  },
  {
    id: "audit-A2b-30-plain-names", rows: ["4.1"],
    title: "A person address with an encoded '../' is not looked up: “Person not found”, and the person's file is not asked for",
    async run(t) {
      const { page } = t; const person = t.need("person");
      const asked = [];
      page.on("request", (r) => { if (decodeURIComponent(new URL(r.url()).pathname).startsWith("/index/people/")) asked.push(r.url()); });
      await t.go(`/people/network%2F..%2F${person.slug}`);
      const h = (await page.locator("main h1").first().innerText()).trim();
      t.expect(/not found/i.test(h), "“Person not found”", h, DATA);
      t.expect(asked.length === 0, "no person file asked for", asked.join(" "), DATA);
      await t.go(`/people/${person.slug}`);
      const named = (await page.locator("main h1").first().innerText()).trim();
      t.expect(named === person.name, `the plain address to show ${person.name}`, named, DATA);
    },
  },
  {
    id: "audit-A3a-21-damaged-lens", rows: ["3.2"],
    title: "A damaged stored lens (not a day, or a period that runs backwards) is no lens; a sound one is kept",
    async run(t) {
      const { page } = t; const ly = t.need("lensYear");
      await t.go("/lectures");
      for (const [what, state] of [["not a day", { from: "abc", to: "xyz" }], ["numbers", { from: Number(ly.year), to: Number(ly.year) + 1 }], ["backwards", { from: `${Number(ly.year) + 1}-01-01`, to: `${ly.year}-01-01` }]]) {
        t.step(`store a lens that is ${what}, reload`);
        await page.evaluate((s) => localStorage.setItem("vani-lens", JSON.stringify({ state: s, version: 0 })), state);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("main h1").first().waitFor();
        const chip = await lensChip(page).getAttribute("aria-label");
        t.expect(/all years/.test(chip ?? ""), `the chip to read “all years” (${what})`, chip, STORE);
        t.expect(!(await page.locator("main").getByText(/^Showing .* only/).count()), `no “Showing … only” banner (${what})`, "a banner", STORE);
      }
      t.step(`store ${ly.year}, reload`);
      await page.evaluate((y) => localStorage.setItem("vani-lens", JSON.stringify({ state: { from: `${y}-01-01`, to: `${y}-12-31` }, version: 0 })), ly.year);
      await page.reload({ waitUntil: "domcontentloaded" });
      await until(async () => (await lensChip(page).getAttribute("aria-label"))?.includes(ly.year), `the chip to read ${ly.year}`);
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
    },
  },
  {
    id: "audit-A3a-12-two-tabs", rows: ["3.2"], desktop: true,
    title: "Two tabs share the lens: a period chosen in one shows in the other without a reload, and a Clear in the other reaches the first",
    async run(t) {
      const { page, ctx } = t;
      await t.go("/lectures");
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      const other = await ctx.newPage();
      await other.goto(`${t.base}/letters`, { waitUntil: "domcontentloaded" });
      await other.locator("main h1").first().waitFor();
      await page.bringToFront();
      t.step("tab A (/lectures): choose a year in the time lens, Apply");
      await lensChip(page).click();
      const panel = page.locator('div.vani-lens-pop[role="dialog"]'); await panel.waitFor();
      const years = panel.locator('[aria-label^="Single years"] button');
      await years.nth(Math.floor((await years.count()) / 2)).click();
      await panel.getByRole("button", { name: "Apply" }).click();
      await until(async () => !/all years/.test((await lensChip(page).getAttribute("aria-label")) ?? ""), "tab A's chip to show the period");
      const chosen = await lensChip(page).getAttribute("aria-label");
      t.step("look at tab B (/letters), not reloaded");
      await until(async () => (await lensChip(other).getAttribute("aria-label")) === chosen, `tab B's chip to read “${chosen}”`).catch(async () =>
        t.expect(false, `tab B's chip to read “${chosen}”`, await lensChip(other).getAttribute("aria-label"), STORE));
      t.step("tab B: Clear the lens");
      await other.bringToFront();
      await other.getByRole("button", { name: "Clear the time lens" }).first().click();
      await until(async () => /all years/.test((await lensChip(page).getAttribute("aria-label")) ?? ""), "tab A's chip to read “all years” again").catch(async () =>
        t.expect(false, "tab A's chip to read “all years” after tab B cleared", await lensChip(page).getAttribute("aria-label"), STORE));
      await other.close();
    },
  },
  {
    id: "audit-A3a-19-back-undoes-lens", rows: ["3.2"],
    title: "Back undoes a change of the time lens's period on the same page (address, place and page kept), Forward brings it again, one more Back leaves the page",
    async run(t) {
      const { page } = t;
      const chip = () => lensChip(page);
      const label = async () => (await chip().getAttribute("aria-label")) ?? "";
      const stored = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("vani-lens") ?? "null")?.state ?? null; } catch { return null; } });
      const panel = page.locator('div.vani-lens-pop[role="dialog"]');
      /** choose the n-th single year in the panel and Apply; resolves once the chip names a new period and the step is written */
      const choose = async (part) => {
        const before = await label(), len = await page.evaluate(() => history.length);
        await chip().click(); await panel.waitFor();
        const years = panel.locator('[aria-label^="Single years"] button'), count = await years.count();
        if (count < 4) throw new SkipFlow("the lens panel offers fewer than four single years");
        await years.nth(Math.floor(count * part)).click();
        await panel.getByRole("button", { name: "Apply" }).click();
        await panel.waitFor({ state: "detached" });
        await until(async () => (await label()) !== before, "the chip to name the period chosen");
        await until(() => page.evaluate((l) => history.length === l + 1 && history.state?.vaniLens !== undefined, len), "one step added to the tab's history").catch(async () =>
          t.expect(false, "one history entry added by Apply", `${await page.evaluate(() => history.length)} entries (were ${len})`, STORE));
        return label();
      };
      const back = async (dir = -1) => { await page.evaluate((d) => history.go(d), dir); await page.waitForTimeout(400); };
      await t.go("/");
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
      await t.go("/lectures");
      await page.locator("main h1").first().waitFor();
      const all = await label();
      t.expect(/all years/.test(all), "the lens off at the start", all, STORE);
      t.step("/lectures: choose a year, Apply; then another year, Apply");
      const first = await choose(1 / 3);
      const second = await choose(2 / 3);
      const s2 = await stored();
      t.expect(first !== second && !!s2?.from, "two different periods chosen", `${first} / ${second}`, STORE);
      if (t.mobile) {
        t.step("phone: open the panel, pick a year, press Back — the panel closes, the period stays");
        const len = await page.evaluate(() => history.length);
        await chip().click(); await panel.waitFor();
        await panel.locator('[aria-label^="Single years"] button').first().click();
        await back();
        await until(async () => (await panel.count()) === 0, "Back to close the lens panel");
        t.expect((await label()) === second, `the period still “${second}”`, await label(), STORE);
        t.expect(await page.evaluate((l) => history.length === l + 1, len), "the panel's own entry left behind as forward history only", String(await page.evaluate(() => history.length)), STORE);
      }
      await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(400);
      const y0 = await page.evaluate(() => Math.round(window.scrollY));
      t.step("Back: the first period again, on the same page");
      await back();
      await until(async () => (await label()) === first, `the chip to read “${first}” after Back`).catch(async () => t.expect(false, `the chip to read “${first}” after Back`, await label(), STORE));
      t.expect(new URL(page.url()).pathname === "/lectures", "still on /lectures", page.url(), STORE);
      const y1 = await page.evaluate(() => Math.round(window.scrollY));
      t.expect(Math.abs(y1 - y0) <= 4, "the page kept its place", `${y1} (was ${y0})`, STORE);
      t.step("Back: all years again");
      await back();
      await until(async () => /all years/.test(await label()), "the chip to read “all years” after a second Back").catch(async () => t.expect(false, "all years after a second Back", await label(), STORE));
      t.expect(new URL(page.url()).pathname === "/lectures", "still on /lectures", page.url(), STORE);
      const s0 = await stored();
      t.expect(!s0?.from && !s0?.to, "the stored lens cleared too (every tab follows)", JSON.stringify(s0), STORE);
      t.step("Forward: the first period again");
      await back(1);
      await until(async () => (await label()) === first, `the chip to read “${first}” after Forward`).catch(async () => t.expect(false, `the chip to read “${first}” after Forward`, await label(), STORE));
      t.step("Back twice: all years, then the page before");
      await back();
      await until(async () => /all years/.test(await label()), "all years after Back").catch(async () => t.expect(false, "all years after Back", await label(), STORE));
      await page.goBack({ waitUntil: "domcontentloaded" });          // the page before was opened as a document of its own
      await until(() => new URL(page.url()).pathname === "/", "Back to leave /lectures for the page before").catch(() => t.expect(false, "the page before (/) after the last Back", page.url(), STORE));
      await page.locator("main h1").first().waitFor();
      const s3 = await stored();
      t.expect(!s3?.from && !s3?.to, "all years kept on leaving", JSON.stringify(s3), STORE);
      t.step("a shared link's period makes no step: Back leaves the page the link opened");
      await t.go("/lectures?lens=1968..1969");
      await page.locator("[data-lens-link]").waitFor({ timeout: 15_000 });
      await page.waitForTimeout(600);
      t.expect(await page.evaluate(() => history.state?.vaniLens === undefined), "no step for the link's period", JSON.stringify(await page.evaluate(() => history.state)), STORE);
      await page.goBack({ waitUntil: "domcontentloaded" });
      await until(() => new URL(page.url()).pathname === "/", "Back from the link's page to the page before").catch(() => t.expect(false, "the page before (/) after Back", page.url(), STORE));
    },
  },
];
