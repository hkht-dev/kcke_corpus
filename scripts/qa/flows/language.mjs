/* Section 5 of the feature tracker — language: the Sanskrit dictionary, the śloka index, forgiving search. */
import { fold, heading, nf, num, until } from "./lib.mjs";

// the list of results: section#search-results (a tab panel named by the chosen kind tab; "Results" when none is)
const RESULTS = 'main :is(#search-results, section[aria-label="Results"]) a[data-hit]';
/** The "N results" figure of the search page, once the search has answered. */
async function results(page) {
  return until(async () => {
    const s = await page.locator("main [aria-live]").filter({ hasText: /\d[\d,]*\s+results?\b/ }).first().innerText().catch(() => "");
    const m = s.match(/([\d,]+)\s+results?/);
    return m ? Number(m[1].replace(/,/g, "")) + 0.5 : null;      // + 0.5 so that 0 results still ends the wait
  }, "the search to answer with a number of results", { timeout: 20_000 }).then((n) => Math.floor(n));
}

export default [
  {
    id: "5.1-dictionary", rows: ["5.1"], title: "Dictionary: search “dharma”, open the word, its verse list matches the index, a verse opens",
    async run(t) {
      const { page } = t; const w = t.need("word");
      const entry = (t.index(`public/index/dict/${fold(w.word)[0]}.json`) ?? {})[w.word];
      await t.go("/dictionary", { wait: "main h1" });
      t.step(`type “${w.word}”`);
      await page.getByPlaceholder(/^krsna, dharma, atma/).fill(w.word);
      const link = page.locator(`main a[href="/dictionary/${encodeURIComponent(w.word)}"]`).first();
      await link.waitFor({ timeout: 10_000 });
      t.step(`open “${w.word}”`);
      await link.click();
      await page.waitForURL(`**/dictionary/${encodeURIComponent(w.word)}`);
      await heading(page, (s) => fold(s) === fold(w.word), `the page of “${w.word}”`);
      const opens = page.locator('main section[aria-labelledby="verses"] a[aria-label^="Open "]');
      await opens.first().waitFor();
      t.expect((await opens.count()) === entry.v.length, `${entry.v.length} verses listed (dictionary index)`, await opens.count(), "src/features/language/WordPage.tsx");
      const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
      t.expect(text.includes(nf(entry.n)), `the number of verses that give the word, ${nf(entry.n)}, shown`, text.slice(0, 200), "src/features/language/WordPage.tsx");
      const top = entry.m?.[0]?.[0]?.replace(/\*/g, "");      // the page draws the source's *emphasis* in italics, without the markers
      if (top) t.expect(text.includes(top), `the most frequent meaning “${top}”`, "not shown", "src/features/language/WordPage.tsx");
      t.step("open the first verse listed");
      const href = await opens.first().getAttribute("href");
      await opens.first().click();
      await page.waitForURL(`**${href}`);
      await heading(page, (s) => fold(s) !== fold(w.word), "the verse page");
      const words = await until(async () => { const ws = await page.locator('main section[aria-label="Word-for-word"] button').allInnerTexts(); return ws.length ? ws : null; }, "the word-for-word of that verse");
      t.expect(words.some((x) => fold(x).includes(fold(w.word))), `“${w.word}” in that verse's word-for-word`, words.slice(0, 10).join(", "), "public/index/dict");
    },
  },
  {
    id: "5.2-sloka", rows: ["5.2"], title: "Śloka index: a first line typed without diacritics finds its verse",
    async run(t) {
      const { page } = t; const s = t.need("sloka");
      await t.go("/slokas", { wait: "main h1" });
      t.step(`type “${s.typed}”`);
      await page.getByLabel("Find a verse by its first line").fill(s.typed);
      const first = page.locator('main [role="list"][aria-label="Verses by first line"] a[href^="/verse/"]').first();
      await until(async () => (await first.getAttribute("href").catch(() => null)) === `/verse/${s.id}`, `the first match to be ${s.id} (“${s.line}”)`, { timeout: 10_000 })
        .catch(async (e) => { e.detail = { expected: `/verse/${s.id}`, actual: await first.getAttribute("href").catch(() => "no match"), file: "src/features/language/Slokas.tsx" }; throw e; });
      t.step("open it");
      await first.click();
      await page.waitForURL(`**/verse/${s.id}`);
      const iast = await until(async () => { const x = await page.locator('main [lang="sa-Latn"]').first().innerText().catch(() => ""); return fold(x).replace(/[^a-z ]/g, "").includes(s.typed.replace(/[^a-z ]/g, "")) ? x : null; }, `the verse beginning “${s.line}”`).catch(async () => page.locator('main [lang="sa-Latn"]').first().innerText().catch(() => "no verse text"));
      t.expect(fold(iast).replace(/[^a-z ]/g, "").includes(s.typed.replace(/[^a-z ]/g, "")), `the verse beginning “${s.line}”`, iast.slice(0, 80), "public/index/slokas");
    },
  },
  {
    id: "5.3-forgiving", rows: ["5.3", "6.1"], title: "Forgiving search: krsna = kṛṣṇa, Devanagari is read as IAST, /dictionary/krsna finds kṛṣṇa",
    async run(t) {
      const { page } = t;
      await t.go("/search?q=krsna", { wait: 'main input[aria-label="Search the corpus"]' });
      const plain = await results(page);
      await t.go(`/search?q=${encodeURIComponent("kṛṣṇa")}`, { wait: 'main input[aria-label="Search the corpus"]' });
      const marked = await results(page);
      t.expect(plain > 0 && plain === marked, `the same number of results for krsna and kṛṣṇa`, `${nf(plain)} and ${nf(marked)}`, "src/features/search/SearchPage.tsx");
      const deva = "धर्मक्षेत्रे";
      await t.go(`/search?q=${encodeURIComponent(deva)}`, { wait: 'main input[aria-label="Search the corpus"]' });
      const note = page.locator("main [data-translit]");
      await note.waitFor({ timeout: 10_000 });
      const said = (await note.innerText()).replace(/\s+/g, " ");
      t.expect(/Searched as dharmak/.test(said), "“Searched as dharmakṣetre — transliterated from Devanagari”", said, "src/features/search/deva.ts");
      const n = await results(page);
      t.expect(n > 0, "results for the Devanagari query", n, "src/features/search/SearchPage.tsx");
      await t.go("/dictionary/krsna", { wait: "main h1" });
      const h1 = await page.locator("main h1").first().innerText();
      t.expect(fold(h1) === "krsna" && h1 !== "krsna", "the word page of kṛṣṇa (with its diacritics)", h1, "src/features/language/WordPage.tsx");
    },
  },
];
