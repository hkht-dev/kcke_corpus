/* Audit build, package reader-verse — the verse page: an address cut short, the focus sheet's keyboard, the hub's
 * tabs, the share card's fit and focus, the compare page's addresses. Every id comes from t.need(...) or from the
 * indexes on disk (verses/ch, verses/toc), never written in here. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SkipFlow, here, until } from "./lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const VERSE = "src/features/reader/VersePage.tsx", HUB = "src/features/reader/VerseHub.tsx";
const SHARE = "src/features/reader/ShareCard.tsx", COMPARE = "src/features/reader/Compare.tsx";

/** The verse whose translation is the longest of the corpus (from the chapter indexes: `tr` of every entry). */
function longestTranslation(t) {
  let best = null;
  let names = [];
  try { names = fs.readdirSync(path.join(ROOT, "public/index/verses/ch")).filter((f) => f.endsWith(".json")); } catch { /* absent */ }
  for (const f of names) for (const s of t.index(`public/index/verses/ch/${f}`)?.verses ?? []) if (!best || (s.tr ?? "").length > best.len) best = { id: s.id, len: (s.tr ?? "").length };
  if (!best) throw new SkipFlow("public/index/verses/ch has no entries");
  return best;
}
/** A verse of the Gītā that is one of a grouped text ("1.16–18" → its second verse) and the file that holds it. */
function groupedVerse(t) {
  const toc = t.index("public/index/verses/toc/BG.json");
  for (const d of (toc?.groups ?? []).flatMap((g) => g.divisions ?? [])) {
    for (const s of t.index(`public/index/verses/ch/${d.key}.json`)?.verses ?? []) {
      const m = /[–-](\d+)$/.exec(s.label ?? "");
      const first = Number(s.id.split("_").pop());
      if (m && Number(m[1]) > first) return { file: s.id, asked: `${s.id.split("_").slice(0, -1).join("_")}_${String(first + 1).padStart(2, "0")}` };
    }
  }
  throw new SkipFlow("no grouped text in the Gītā's chapter indexes");
}
/** A verse with a note on its source file (index/source_notes.json), one without, and the first verse of the Gītā whose
 *  purport ends in the source file with the next chapter's heading as a paragraph of its own ("## Chapter 2"). */
function sourceCases(t) {
  const notes = t.index("public/index/source_notes.json");
  if (!notes) throw new SkipFlow("public/index/source_notes.json is not there (an index written before it)");
  const noted = Object.keys(notes).find((id) => /^(BG|SB|CC|ISO|NOI)_/.test(id) && /\btranslation\b/.test(notes[id]));
  const plain = t.need("verse").id;
  let stray = null;
  const dir = path.join(ROOT, "public/corpus/stage3/verses/BG");
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    const paras = (JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).purport_paragraphs ?? []).map((p) => p.text ?? "");
    if (paras.length > 1 && /^\s*#{1,6}\s*Chapter\s+\d+\s*$/.test(paras[paras.length - 1])) { stray = { id: f.slice(0, -5), heading: paras[paras.length - 1].replace(/^\s*#+\s*/, "").trim(), n: paras.length }; break; }
  }
  if (!noted || notes[plain]) throw new SkipFlow("no verse with a note on its translation, or the sample verse has a note");
  return { noted, note: notes[noted], plain, stray };
}
const focusInfo = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return { label: a?.getAttribute("aria-label") ?? (a?.textContent ?? "").trim().slice(0, 40), inSheet: !!a?.closest("[data-reading-sheet]"), inModes: !!a?.closest("[data-reading-modes]") };
});

export default [
  {
    id: "audit-verse-not-found", rows: ["1.1"], title: "A1a-04 — an address cut short (/verse/BG, /verse/BG_2) answers “Verse not found” with a link to the book, never “NaN”",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const book = v.id.split("_")[0];
      for (const id of [book, v.chapter]) {
        await t.go(`/verse/${id}`, { wait: "main h1" });
        await until(async () => /Verse not found/.test(await page.locator("main h1").first().innerText()), `“Verse not found” on /verse/${id}`, { timeout: 15_000 });
        const text = `${await page.title()} ${await page.locator("main").innerText()}`;
        t.expect(!/NaN|undefined/.test(text), `no “NaN” on /verse/${id}`, text.match(/.{0,30}(NaN|undefined).{0,30}/)?.[0], VERSE);
        const toBook = await page.locator(`main a[href="/read/${book}"]`).count();
        t.expect(toBook > 0, `a link to the book (/read/${book}) on /verse/${id}`, "none", VERSE);
      }
    },
  },
  {
    id: "audit-verse-sheet-focus", rows: ["10.3"], title: "A9b-03 — the focus sheet takes the focus, keeps Tab inside, and gives the focus back to “Focus” on Esc",
    async run(t) {
      if (t.mobile) throw new SkipFlow("a keyboard flow");
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      t.step("Enter on the reading mode “Focus”");
      await page.locator("[data-reading-modes]").getByRole("radio", { name: /Focus/ }).focus();
      await page.keyboard.press("Enter");
      const sheet = page.getByRole("dialog", { name: /focus mode$/ });
      await sheet.waitFor();
      await until(async () => (await focusInfo(page)).label === "Leave this mode (Esc)", "the focus on “Leave this mode (Esc)”");
      t.step("Tab 12 times");
      let outside = 0;
      for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); if (!(await focusInfo(page)).inSheet) outside++; }
      t.expect(outside === 0, "every Tab stop inside the sheet", `${outside} of 12 outside`, VERSE);
      t.step("Esc");
      await page.keyboard.press("Escape");
      await sheet.waitFor({ state: "detached" });
      await until(async () => { const f = await focusInfo(page); return f.inModes && /Focus/.test(f.label); }, "the focus back on “Focus”");
    },
  },
  {
    id: "audit-verse-hub-tabs", rows: ["2.1"], title: "A1a-23, A1a-08 — → on a hub tab moves to the next tab (the verse stays), one Tab stop, the tab kept in the address",
    async run(t) {
      if (t.mobile) throw new SkipFlow("a keyboard flow");
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: "#verse-hub [role=tablist]", timeout: 30_000 });
      const enabled = await page.locator("#verse-hub [role=tab]:not([disabled])").count();
      if (enabled < 2) throw new SkipFlow(`${v.id}: the hub has one tab`);
      const sel = page.locator("#verse-hub [role=tab][aria-selected=true]");
      const before = (await sel.innerText()).trim();
      t.step("→ on the selected tab");
      await sel.focus();
      await page.keyboard.press("ArrowRight");
      await until(async () => (await sel.innerText()).trim() !== before, "another tab selected");
      t.expect(new URL(page.url()).pathname === `/verse/${v.id}`, `the page still on /verse/${v.id}`, here(page), HUB);
      t.expect(/[?&]in=/.test(page.url()), "the tab in the address (?in=…)", here(page), HUB);
      const stops = await page.locator("#verse-hub [role=tab][tabindex='0']").count();
      t.expect(stops === 1, "one Tab stop for the tab list", `${stops} tabs with tabindex 0`, HUB);
      const chosen = (await sel.innerText()).trim();
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("#verse-hub [role=tablist]").waitFor({ timeout: 30_000 });
      t.expect((await sel.innerText()).trim() === chosen, `“${chosen}” still chosen after a reload`, (await sel.innerText()).trim(), HUB);
    },
  },
  {
    id: "audit-verse-share-fit", rows: ["1.5"], title: "A1b-02, A9b-02 — the longest translation fits its share card in every shape; the dialog keeps the focus and gives it back",
    async run(t) {
      const { page } = t; const v = longestTranslation(t);
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]', timeout: 30_000 });
      t.step("Verse actions → Share card");
      await page.getByRole("button", { name: "Verse actions: copy, share card, embed" }).click();
      await page.getByRole("button", { name: "Share card", exact: true }).click();
      const dlg = page.getByRole("dialog", { name: "Share this verse as an image" });
      await dlg.waitFor();
      for (const shape of ["4:5", "1:1", "9:16"]) {
        t.step(`shape ${shape}`);
        await dlg.getByRole("radio", { name: shape }).click();
        await until(async () => page.evaluate(() => {
          const card = document.querySelector("[data-share-card]"), body = document.querySelector("[data-share-body]"), foot = document.querySelector("[data-share-foot]");
          if (!card || !body || !foot) return false;
          const c = card.getBoundingClientRect(), f = foot.getBoundingClientRect();
          return f.bottom <= c.bottom + 0.5 && f.top >= c.top && body.scrollHeight - body.clientHeight <= 1;
        }), `${v.id} (${v.len} characters of translation) inside its ${shape} card, the foot line on the card`, { timeout: 8_000 });
      }
      if (!t.mobile) {
        t.step("Tab 16 times");
        let outside = 0;
        for (let i = 0; i < 16; i++) { await page.keyboard.press("Tab"); if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))) outside++; }
        t.expect(outside === 0, "every Tab stop inside the dialog", `${outside} of 16 outside`, SHARE);
        t.step("Esc");
        await page.keyboard.press("Escape");
        await dlg.waitFor({ state: "detached" });
        await until(async () => (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Verse actions: copy, share card, embed", "the focus back on “Verse actions”");
      }
    },
  },
  {
    id: "audit-verse-source-notes", rows: ["1.1"], title: "A6b-08, A12-06 — a known fault of the source file is said quietly under the text; a purport's stray chapter heading is left out, and said",
    async run(t) {
      const { page } = t; const c = sourceCases(t);
      const notes = () => page.evaluate(() => [...document.querySelectorAll("main p")].map((p) => p.textContent.trim()).filter((s) => /^Source file:/.test(s)));
      t.step(`a verse with a note (${c.noted})`);
      await t.go(`/verse/${c.noted}`, { wait: 'main section[aria-label="Translation"]', timeout: 30_000 });
      await until(async () => (await notes()).some((s) => s.includes(c.note)), `the note “${c.note.slice(0, 60)}…” on /verse/${c.noted}`, { timeout: 15_000 });
      const inside = await page.evaluate(() => /^Source file:/m.test(document.querySelector('main section[aria-label="Translation"]')?.innerText ?? ""));
      t.expect(!inside, "the note stands outside the translation's own block", "inside", VERSE);
      t.step(`a verse without one (${c.plain})`);
      await t.go(`/verse/${c.plain}`, { wait: 'main section[aria-label="Translation"]', timeout: 30_000 });
      t.expect((await notes()).length === 0, `no note on /verse/${c.plain}`, (await notes()).join(" | "), VERSE);
      if (c.stray) {
        t.step(`a purport that ends with the next chapter's heading in the file (${c.stray.id})`);
        await t.go(`/verse/${c.stray.id}`, { wait: 'main section[aria-label="Purport"]', timeout: 30_000 });
        await until(async () => (await notes()).some((s) => s.includes(`“${c.stray.heading}”`)), `the note on the left-out heading “${c.stray.heading}”`, { timeout: 15_000 });
        const text = await page.locator('main section[aria-label="Purport"]').innerText();
        t.expect(!/#{1,6}\s*Chapter/.test(text), "no raw “## Chapter …” in the purport", text.slice(-80), "src/features/reader/VerseLayers.tsx");
        t.expect(await page.locator(`main section[aria-label="Purport"] [id="p${c.stray.n}"]`).count() === 0, `no paragraph ${c.stray.n} (the heading) in the purport`, "there", "src/features/reader/VerseLayers.tsx");
      }
    },
  },
  {
    id: "audit-compare-addresses", rows: ["2.2"], title: "A1a-18 — the compare page finds the verse as the verse page does: another spelling, a verse of a grouped text, a verse that does not exist",
    async run(t) {
      const { page } = t; const v = t.need("verse"); const g = groupedVerse(t);
      t.step("a lower-case address");
      await t.go(`/compare/${v.id.toLowerCase()}`, { wait: "main h1" });
      await page.waitForURL((u) => u.pathname === `/compare/${v.id}`, { timeout: 15_000 });
      t.step("a verse of a grouped text");
      await t.go(`/compare/${g.asked}`, { wait: "main h1" });
      await page.waitForURL((u) => u.pathname === `/compare/${g.file}`, { timeout: 15_000 });
      await until(async () => /^Talks on /.test(await page.locator("main h1").first().innerText()), "“Talks on …” for the grouped text", { timeout: 15_000 });
      t.step("a verse that does not exist");
      const book = v.id.split("_")[0];
      await t.go(`/compare/${book}_99_99`, { wait: "main h1" });
      await until(async () => /not found/i.test(await page.locator("main h1").first().innerText()), `“not found” for /compare/${book}_99_99`, { timeout: 15_000 });
      t.expect(!/No recorded talk/.test(await page.locator("main").innerText()), "no “No recorded talk cites this verse” for a verse that does not exist", "the sentence is there", COMPARE);
    },
  },
  {
    id: "audit-verse-recite-chapter", rows: ["1.1"], timeout: 120,
    title: "A1a-25 — “Recite this chapter” opens its first verse in Recitation; the verses can advance by themselves, and the run stops at the chapter's last verse",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const ch = t.index(`public/index/verses/ch/${v.chapter}.json`);
      if (!ch?.verses?.length || ch.verses.length < 2) throw new SkipFlow(`the chapter index of ${v.chapter} is missing or holds one verse`);
      const [first, second] = ch.verses, last = ch.verses[ch.verses.length - 1];
      const book = v.id.split("_")[0];
      await t.go(`/read/${book}/${v.chapter}`, { wait: "main h1" });
      t.step("“Recite this chapter”");
      await page.getByRole("link", { name: "Recite this chapter, verse after verse" }).click();
      const sheet = page.getByRole("dialog", { name: /recitation mode$/ });
      await sheet.waitFor({ timeout: 20_000 });
      await page.waitForURL((u) => u.pathname === `/verse/${first.id}` && !u.searchParams.has("mode"), { timeout: 15_000 });
      t.step("Next verse: after 20 s");
      await sheet.locator("select").selectOption("20");
      await page.waitForURL((u) => u.pathname === `/verse/${second.id}`, { timeout: 40_000 });
      t.expect(await sheet.isVisible(), "still in Recitation on the next verse", "the sheet closed", VERSE);
      t.expect((await sheet.locator("select").inputValue()) === "20", "the pace kept on the next verse", await sheet.locator("select").inputValue(), VERSE);
      t.step("the chapter's last verse, with a pace chosen");
      await t.go(`/verse/${last.id}?mode=recite`, { wait: '[data-reading-sheet] select' });
      await sheet.locator("select").selectOption("20");
      await until(async () => (await sheet.locator("select").inputValue()) === "0", "the pace back to “by hand” at the chapter's end (no run into the next chapter)", { timeout: 5_000 });
      t.step("Leave this mode");
      await page.getByRole("button", { name: "Leave this mode (Esc)" }).click();
      await sheet.waitFor({ state: "detached" });
    },
  },
  {
    id: "audit-verse-skip-script", rows: ["10.3"],
    title: "A9b-34 — “Screen readers: skip the … script” hides the verse in its script from screen readers only, and is remembered",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      await page.evaluate(() => localStorage.removeItem("vani-sr-skip-script"));
      await t.go(`/verse/${v.id}`, { wait: 'main [lang="sa"]' });
      const script = page.locator('main [lang="sa"]').first();
      t.expect((await script.getAttribute("aria-hidden")) == null, "the script read by default", await script.getAttribute("aria-hidden"), "src/features/reader/VerseLayers.tsx");
      await page.getByRole("button", { name: /^Layers shown/ }).click();
      const sw = page.getByRole("switch", { name: /^Screen readers: skip the/ });
      await sw.click();
      await until(async () => (await script.getAttribute("aria-hidden")) === "true", "the script hidden from screen readers");
      t.expect(await script.isVisible(), "the script still on the screen", "hidden", "src/features/reader/VerseLayers.tsx");
      await t.go(`/verse/${v.id}`, { wait: 'main [lang="sa"]' });
      await until(async () => (await page.locator('main [lang="sa"]').first().getAttribute("aria-hidden")) === "true", "the choice remembered after a reload");
      await page.evaluate(() => localStorage.removeItem("vani-sr-skip-script"));
    },
  },
];
