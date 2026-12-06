/* Audit build, package shared-text — the text of the reading pages and the verse panel: the link code of the source
 * ("[[bg/4/9|[Bg. 4.9] ]]") is shown as its label and links the verse its path names (A12-02), the verse panel keeps
 * the keyboard inside it (A9b-01), and a reference to a verse the library does not hold says why (A1a-10).
 * Every id is taken from the indexes and the files on disk (verses/toc, verses/ch, books.json, stage 3), never written
 * in here. */
import { SkipFlow, until } from "./lib.mjs";

const RICH = "src/components/RichText.tsx", REFS = "src/lib/refs.ts", DRAWER = "src/components/VerseDrawer.tsx";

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
];
