/* Audit build, package language — the faults the review of 6 December 2026 found in the Sanskrit dictionary, on the
 * word page and in the śloka index, as a reader would meet them again. Numbers, words and verse ids come from the
 * index files (t.index, t.need), never from this file; only what is typed into a box (a word in Devanagari, with the
 * way it is read) is written here, as the input of the test. */
import { SkipFlow, fold, here, mainText, nf, until } from "./lib.mjs";

const DICT = "src/features/language/Dictionary.tsx", SLOKAS = "src/features/language/Slokas.tsx", WORD = "src/features/language/WordPage.tsx", SHARED = "src/features/language/shared.tsx";
const AZ = "abcdefghijklmnopqrstuvwxyz".split("");
/** The site's search key (shared.tsx `squash`): diacritics folded, letters and digits only. */
const squash = (s) => fold(s).replace(/[^a-z0-9]+/g, "");
/** The letter file of a word or of a first line (shared.tsx `shardOf`; the same rule as the index builder). */
const shardOf = (s) => { const c = fold(String(s).trim())[0]; return c && c >= "a" && c <= "z" ? c : "_"; };
/** A letter as the reader sees it: A … Z, and # for every other first sign. */
const letterName = (l) => (l === "_" ? "#" : l.toUpperCase());
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const DICT_BOX = "Search the dictionary", SLOKA_BOX = "Find a verse by its first line";
const DICT_LIST = 'main [role="list"][aria-label="Dictionary words"]', SLOKA_LIST = 'main [role="list"][aria-label="Verses by first line"]';

/** The line above the list ("501 of 5,952 words under K"). */
async function statusLine(page) {
  return (await page.locator("main [aria-live=polite]").allInnerTexts().catch(() => [])).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).join(" | ");
}
/** Wait until the line above the list contains `want`; a failure shows what it said instead. */
async function waitLine(page, want, file, { timeout = 20_000 } = {}) {
  try { await until(async () => (await statusLine(page)).includes(want), `the line “${want}”`, { timeout }); }
  catch (e) { e.detail = { expected: want, actual: (await statusLine(page)) || "no line above the list", file }; throw e; }
}
/** A tile of figures by its label, as text: "BOOKS 3 or more BG · SB · CC — counted in the 60 verses listed". */
async function tile(page, label) {
  const el = page.locator("main .card").filter({ has: page.locator(".label", { hasText: new RegExp(`^\\s*${label}\\s*$`, "i") }) }).first();
  return ((await el.innerText().catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
}
/** Requests of a page for letter files of the index, and those that failed — to see that none is made in vain. */
function watchIndex(page) {
  const w = { asked: [], failed: [] };
  page.on("request", (r) => { const p = new URL(r.url()).pathname; if (/\/index\/(dict|slokas)\//.test(p)) w.asked.push(p); });
  page.on("response", (r) => { if (r.status() >= 400 && /\/index\//.test(r.url())) w.failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return w;
}

export default [
  {
    id: "5.3-deva-lists", rows: ["5.3"], title: "Devanagari typed into the dictionary, the śloka index or a word's address is read as IAST and said so; a script that cannot be read gives a message, not the whole list",
    async run(t) {
      const { page } = t;
      // what is typed, and how it is read; the first whose reading is a word of this index is used
      const typed = [["धर्म", "dharma"], ["कृष्ण", "kṛṣṇa"], ["आत्मा", "ātmā"]].find(([, iast]) => own(t.index(`public/index/dict/${shardOf(iast)}.json`), iast));
      if (!typed) throw new SkipFlow("none of the words typed by this test (dharma, kṛṣṇa, ātmā) is in the dictionary index");
      const [deva, iast] = typed; const L = shardOf(iast);
      const keys = Object.keys(t.index(`public/index/dict/${L}.json`));
      const want = keys.filter((k) => squash(k).includes(squash(iast))).length;

      await t.go("/dictionary", { wait: "main h1" });
      t.step(`type “${deva}” into the dictionary`);
      await page.getByLabel(DICT_BOX).fill(deva);
      await waitLine(page, `${nf(want)} of ${nf(keys.length)} words under ${letterName(L)}`, DICT);
      const first = decodeURIComponent((await page.locator(`${DICT_LIST} a`).first().getAttribute("href")) ?? "");
      t.expect(first === `/dictionary/${iast}`, `the word ${iast} itself first in the list`, first || "no list", DICT);
      const note = ((await page.locator("main [data-translit]").first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
      t.expect(note.includes(`Searched as ${iast}`) && /transliterated from Devanagari/.test(note), `the note “Searched as ${iast} — transliterated from Devanagari”`, note || "no note", SHARED);

      t.step("type a word in Bengali script");
      await page.getByLabel(DICT_BOX).fill("কৃষ্ণ");
      await until(async () => /can be looked up here/.test(await mainText(page)), "a sentence saying that this cannot be looked up here", { timeout: 8000 });
      t.expect((await page.locator(DICT_LIST).count()) === 0, "no list of words under a query of which nothing can be read", "the whole list of the letter is still shown", DICT);

      // the śloka index: the opening of Bhagavad-gītā 2.47 in Devanagari, as one word; its verse comes from the index
      const line = "कर्मण्येवाधिकारस्ते", read = "karmaṇyevādhikāraste", key = squash(read);
      const sl = t.index(`public/index/slokas/${shardOf(read)}.json`) ?? [];
      const hits = [...sl.filter(([l]) => squash(l).startsWith(key)), ...sl.filter(([l]) => !squash(l).startsWith(key) && squash(l).includes(key))];
      if (!hits.length) t.warn(`no first line of this index begins with or contains “${read}” — the śloka part was not run`);
      else {
        await t.go("/slokas", { wait: "main h1" });
        t.step(`type “${line}” into the śloka index`);
        await page.getByLabel(SLOKA_BOX).fill(line);
        await waitLine(page, `${nf(hits.length)} of ${nf(sl.length)} first lines under ${letterName(shardOf(read))}`, SLOKAS);
        const got = (await page.locator(`${SLOKA_LIST} a[href^="/verse/"]`).first().getAttribute("href")) ?? "";
        t.expect(got === `/verse/${hits[0][1]}`, `${hits[0][1]} (“${hits[0][0]}”) first`, got || "no match", SLOKAS);
        const said = ((await page.locator("main [data-translit]").first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
        t.expect(said.includes(`Searched as ${read}`), `the note “Searched as ${read} — transliterated from Devanagari”`, said || "no note", SHARED);
        t.step("type a word in Cyrillic");
        await page.getByLabel(SLOKA_BOX).fill("Кришна");
        await until(async () => /can be looked up here/.test(await mainText(page)), "a sentence saying that this cannot be looked up here", { timeout: 8000 });
        t.expect((await page.locator(SLOKA_LIST).count()) === 0, "no list of first lines under a query of which nothing can be read", "the whole list of the letter is still shown", SLOKAS);
      }

      // a word's own address in Devanagari
      await t.go(`/dictionary/${encodeURIComponent(deva)}`, { wait: "main h1" });
      await until(async () => decodeURIComponent(here(page)) === `/dictionary/${iast}`, `the address of the word to become /dictionary/${iast}`, { timeout: 15_000 })
        .catch((e) => { e.detail = { expected: `/dictionary/${iast}`, actual: decodeURIComponent(here(page)), file: WORD }; throw e; });
      const h1 = (await page.locator("main h1").first().innerText()).trim();
      t.expect(h1 === iast, `the page of ${iast}`, h1, WORD);
      const read2 = ((await page.locator("main [data-translit]").first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
      t.expect(read2.includes(deva) && read2.includes(`read as ${iast}`), `a line saying that ${deva} was read as ${iast}`, read2 || "no line", WORD);
    },
  },
  {
    id: "5.1-letter-keys", rows: ["5.1", "5.2", "10.3"], desktop: true,
    title: "Letter rows of the dictionary and the śloka index: one Tab stop; ← → Home End move along the letters that have entries and the list follows; the filter box shows the focus ring",
    async run(t) {
      const { page } = t;
      const dict = t.index("public/index/dict/index.json")?.letters ?? {};
      const lines = (l) => t.index(`public/index/slokas/${l}.json`)?.length ?? 0;
      const places = [
        { route: "/dictionary", noun: "words", box: DICT_BOX, file: DICT, n: (l) => dict[l] ?? 0 },
        { route: "/slokas", noun: "first lines", box: SLOKA_BOX, file: SLOKAS, n: lines },
      ];
      for (const p of places) {
        const row = [...AZ, "_"];
        const letters = row.filter((l) => p.n(l) > 0);                       // what a reader can open, in the order of the row
        if (letters.length < 3 || letters[0] !== "a") { t.warn(`${p.route}: fewer than three letters with entries, or none under A — not run`); continue; }
        const chosen = () => page.locator('main [role="tab"][aria-selected="true"]').getAttribute("data-letter").catch(() => null);
        const focused = () => page.evaluate(() => document.activeElement?.getAttribute("data-letter") ?? null);
        const lineOf = (l) => `${nf(p.n(l))} ${p.noun} under ${letterName(l)}`;
        await t.go(p.route, { wait: 'main [role="tab"][aria-selected="true"]' });
        await waitLine(page, lineOf("a"), p.file);
        const stops = await page.locator('main [role="tab"]').evaluateAll((b) => b.filter((x) => x.tabIndex === 0).map((x) => x.dataset.letter));
        t.expect(stops.length === 1 && stops[0] === "a", "one letter in the Tab order: the chosen one", stops.join(" ") || "none", SHARED);

        t.step(`${p.route}: focus the chosen letter, press →`);
        await page.locator('main [role="tab"][aria-selected="true"]').focus();
        await page.keyboard.press("ArrowRight");
        await until(async () => (await chosen()) === letters[1] && (await focused()) === letters[1], `→ to move to ${letterName(letters[1])} and choose it`, { timeout: 5000 })
          .catch(async (e) => { e.detail = { expected: `${letterName(letters[1])} focused and chosen`, actual: `focus on ${await focused()}, chosen ${await chosen()}`, file: SHARED }; throw e; });
        await waitLine(page, lineOf(letters[1]), p.file);

        t.step("End");
        await page.keyboard.press("End");
        const last = letters.at(-1);
        await until(async () => (await chosen()) === last && (await focused()) === last, `End to choose the last letter with entries, ${letterName(last)}`, { timeout: 5000 })
          .catch(async (e) => { e.detail = { expected: letterName(last), actual: `focus on ${await focused()}, chosen ${await chosen()}`, file: SHARED }; throw e; });
        await waitLine(page, lineOf(last), p.file);
        t.step("→ again (round to the first letter)");
        await page.keyboard.press("ArrowRight");
        await until(async () => (await chosen()) === "a" && (await focused()) === "a", "→ from the last letter to come round to A", { timeout: 5000 });
        t.step("←  then Home");
        await page.keyboard.press("ArrowLeft");
        await until(async () => (await focused()) === last, `← from A to go round to ${letterName(last)}`, { timeout: 5000 });
        await page.keyboard.press("Home");
        await until(async () => (await chosen()) === "a" && (await focused()) === "a", "Home to return to A", { timeout: 5000 });

        const gap = AZ.find((l) => !(p.n(l) > 0));
        if (gap) t.expect(await page.locator(`main [role="tab"][data-letter="${gap}"]`).isDisabled(), `the letter ${letterName(gap)}, which has no ${p.noun}, cannot be chosen`, "it can be pressed", SHARED);
        const panel = await page.evaluate(() => {
          const tab = document.querySelector('main [role="tab"][aria-selected="true"]'); const el = tab && document.getElementById(tab.getAttribute("aria-controls") ?? "");
          return el ? { role: el.getAttribute("role"), by: el.getAttribute("aria-labelledby"), tab: tab.id } : null;
        });
        t.expect(!!panel && panel.role === "tabpanel" && panel.by === panel.tab, "the list to be the tab panel that the chosen letter names", JSON.stringify(panel), p.file);

        t.step("Tab (leaves the row), then Shift+Tab back to the filter box");
        await page.keyboard.press("Tab");
        t.expect((await page.evaluate(() => document.activeElement?.getAttribute("role"))) !== "tab", "Tab to leave the letter row — it is one stop", "the focus is on another letter", SHARED);
        const inBox = () => page.evaluate(() => document.activeElement?.tagName === "INPUT" && !!document.activeElement.closest("main"));
        for (let i = 0; i < 6 && !(await inBox()); i++) await page.keyboard.press("Shift+Tab");
        t.expect(await inBox(), "the filter box reached with Shift+Tab", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? "nothing"), p.file);
        const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) || 0 }; });
        t.expect(ring.style === "solid" && ring.width >= 2, "a focus ring on the filter box (an outline of 2 px or more)", `outline ${ring.style} ${ring.width}px`, SHARED);
      }
    },
  },
  {
    id: "5.2-letters-empty", rows: ["5.2", "5.1"], title: "A letter without entries cannot be opened and no file is asked for in vain: /slokas?l=, /dictionary?l=, a word typed or addressed under such a letter",
    async run(t) {
      const { page } = t; const w = watchIndex(page);
      const dict = t.index("public/index/dict/index.json")?.letters ?? {};
      const lines = (l) => t.index(`public/index/slokas/${l}.json`)?.length ?? 0;
      const sGap = AZ.find((l) => !lines(l)), sFirst = AZ.find((l) => lines(l));
      const dGap = AZ.find((l) => !(dict[l] > 0)), dFirst = [...AZ, "_"].find((l) => dict[l] > 0);
      if ((!sGap || !sFirst) && (!dGap || !dFirst)) throw new SkipFlow("every letter has first lines and words in this index");
      const vain = (path) => [...w.failed, ...w.asked.filter((p) => p.endsWith(path))];

      if (sGap && sFirst) {
        await t.go(`/slokas?l=${sGap}`, { wait: "main h1" });
        await waitLine(page, `${nf(lines(sFirst))} first lines under ${letterName(sFirst)}`, SLOKAS);
        t.expect(await page.locator(`main [role="tab"][data-letter="${sGap}"]`).isDisabled(), `the letter ${letterName(sGap)} of the śloka index cannot be chosen`, "it can be pressed", SHARED);
        if (!lines("_")) t.expect((await page.locator('main [role="tab"][data-letter="_"]').count()) === 0, "no “#” while no first line begins with another sign", "“#” is offered", SHARED);
        t.expect(vain(`/slokas/${sGap}.json`).length === 0, `no request for slokas/${sGap}.json, and none that failed`, vain(`/slokas/${sGap}.json`).join(", "), SLOKAS);
        t.expect(!new URL(page.url()).searchParams.has("l"), `the address without l=${sGap} (the first letter is open)`, here(page), SLOKAS);
      }
      if (dGap && dFirst) {
        await t.go(`/dictionary?l=${dGap}`, { wait: "main h1" });
        await waitLine(page, `${nf(dict[dFirst])} words under ${letterName(dFirst)}`, DICT);
        t.expect(await page.locator(`main [role="tab"][data-letter="${dGap}"]`).isDisabled(), `the letter ${letterName(dGap)} of the dictionary cannot be chosen`, "it can be pressed", SHARED);
        t.step(`type a word that would stand under ${letterName(dGap)}`);
        await page.getByLabel(DICT_BOX).fill(`${dGap}a${dGap}a`);
        await until(async () => (await mainText(page)).includes(`No Sanskrit word in the dictionary begins with “${letterName(dGap)}”`), `the sentence “No Sanskrit word in the dictionary begins with “${letterName(dGap)}””`, { timeout: 8000 });
        // a word that is not English (it has a long vowel) addressed under that letter: the card, without asking for the letter's file
        const word = `${dGap}ā${dGap}ā`;
        await t.go(`/dictionary/${encodeURIComponent(word)}`, { wait: "main h1" });
        await until(async () => /Not a word of the dictionary/.test(await mainText(page)), "the card “Not a word of the dictionary”", { timeout: 15_000 });
        t.expect(vain(`/dict/${dGap}.json`).length === 0, `no request for dict/${dGap}.json, and none that failed`, vain(`/dict/${dGap}.json`).join(", "), `${DICT} · ${WORD}`);
      }
    },
  },
  {
    id: "5.1-word-figures", rows: ["5.1"], title: "Word page: the figures say what they count — verses, a meaning's share of all uses (verses) of the word, the meanings that are not listed, and what the books are counted from",
    async run(t) {
      const { page } = t; const w0 = t.need("word");
      const shard = t.index(`public/index/dict/${shardOf(w0.word)}.json`) ?? {};
      const sum = (e) => e.m.reduce((s, m) => s + m[1], 0);
      // what the meanings are counted in: uses where a verse gives the word more than once (u, newer builds), else verses
      const usesOf = (e) => e.u ?? e.n;
      // the word of the suite when its listed meanings do not cover all its uses; else the most frequent word of that letter of which this is true
      const pick = own(shard, w0.word) && sum(shard[w0.word]) < usesOf(shard[w0.word]) ? w0.word
        : Object.keys(shard).filter((k) => shard[k].m.length && sum(shard[k]) < usesOf(shard[k])).sort((a, b) => shard[b].n - shard[a].n)[0] ?? (own(shard, w0.word) ? w0.word : null);
      if (!pick || !shard[pick].m.length) throw new SkipFlow("the dictionary index has no suitable word");
      const e = shard[pick]; const uses = usesOf(e); const rest = uses - sum(e); const [m0, n0] = e.m[0];
      const pct = (part) => { const x = (part / Math.max(1, uses)) * 100; return x > 0 && x < 0.5 ? "<1%" : `${Math.round(x)}%`; };
      const vs = e.n === 1 ? "verse" : "verses";
      const of = (n) => (e.u ? `${nf(n)} of ${nf(uses)} uses` : `${nf(n)} of ${nf(e.n)} ${vs}`);

      await t.go(`/dictionary/${encodeURIComponent(pick)}`, { wait: 'main section[aria-labelledby="meanings"] ol > li' });
      const verses = await tile(page, "Verses");
      t.expect(new RegExp(`^VERSES ${nf(e.n)}\\b`, "i").test(verses), `a tile “Verses ${nf(e.n)}” (the index counts verses)`, verses || "no such tile", WORD);
      const text = await mainText(page);
      t.expect(!/occurrences/i.test(text), "the word “occurrences” nowhere on the page (the figure counts verses)", (text.match(/.{0,40}occurrences.{0,40}/i) ?? [""])[0], WORD);

      const firstRow = page.locator('main section[aria-labelledby="meanings"] ol > li').first();
      const rowText = (await firstRow.innerText()).replace(/\s+/g, " ");
      t.expect(rowText.includes(m0.replace(/\*/g, "")) && rowText.includes(nf(n0)) && rowText.includes(pct(n0)), `“${m0.replace(/\*/g, "")}” ${nf(n0)} — ${pct(n0)} of the ${e.u ? `${nf(uses)} uses` : `${nf(e.n)} ${vs}`}`, rowText, WORD);
      const bar = firstRow.locator('[role="img"]');
      t.expect((await bar.getAttribute("aria-label")) === of(n0), `the bar named “${of(n0)}”`, await bar.getAttribute("aria-label"), WORD);
      const share = await bar.evaluate((el) => (el.firstElementChild?.getBoundingClientRect().width ?? 0) / Math.max(1, el.getBoundingClientRect().width));
      t.expect(Math.abs(share - n0 / uses) < 0.02, `the bar as long as its share (${Math.round((n0 / uses) * 100)}% of the track)`, `${Math.round(share * 100)}%`, WORD);
      const restRow = page.locator('main section[aria-labelledby="meanings"] ol > li[data-rest]');
      if (rest > 0) {
        const r = ((await restRow.innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
        const others = e.mn ? `Other meanings (${nf(e.mn - e.m.length)})` : "";
        t.expect(r.includes(nf(rest)) && r.includes(pct(rest)) && r.includes(others), `a last row ${others ? `“${others}, not listed here” ` : ""}for the ${nf(rest)} ${e.u ? "uses" : rest === 1 ? "verse" : "verses"} (${pct(rest)}) whose meaning is not listed`, r || "no such row", WORD);
      } else t.expect((await restRow.count()) === 0, "no row of other meanings when the listed ones cover every verse", "there is one", WORD);
      const meanings = await tile(page, "Meanings");
      t.expect(new RegExp(`^MEANINGS ${nf(e.mn ?? e.m.length)}\\b`, "i").test(meanings), `a tile “Meanings ${nf(e.mn ?? e.m.length)}”${e.mn ? " (all there are, not only those listed)" : ""}`, meanings || "no such tile", WORD);

      // the books: from the index when it states them per word (b), else counted in the verses listed — and then said so
      const seen = e.b ? Object.values(e.b).filter((n) => n > 0).length : new Set(e.v.map((id) => id.split("_")[0])).size;
      const books = await tile(page, "Books");
      if (e.b || e.v.length >= e.n) t.expect(new RegExp(`^BOOKS ${seen}\\b`, "i").test(books) && !/or more/i.test(books), `a tile “Books ${seen}”`, books || "no such tile", WORD);
      else {
        t.expect(new RegExp(`^BOOKS ${seen} or more\\b`, "i").test(books) && books.includes(`counted in the ${nf(e.v.length)} verses listed`), `a tile “Books ${seen} or more … counted in the ${nf(e.v.length)} verses listed” (only ${nf(e.v.length)} of ${nf(e.n)} verses are listed)`, books || "no such tile", WORD);
        const where = ((await page.locator('main section[aria-labelledby="dist"]').innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
        t.expect(where.includes(`Counted in the ${nf(e.v.length)} verses listed below only`), "the chart of books to say that it is counted in the verses listed only", where.slice(0, 160), WORD);
      }
      const listed = await tile(page, "Verses listed");
      const how = e.b ? `of ${nf(e.n)}, chosen across the books` : `of ${nf(e.n)}: the first in the order of the books`;
      t.expect(new RegExp(`^VERSES LISTED ${nf(e.v.length)}\\b`, "i").test(listed) && (e.v.length >= e.n ? /all of them/.test(listed) : listed.includes(how)), `a tile “Verses listed ${nf(e.v.length)}” ${e.v.length >= e.n ? "— all of them" : how}`, listed || "no such tile", WORD);
    },
  },
  {
    id: "5.1-word-all", rows: ["5.1"], title: "Word page: a word with more verses than are listed opens all of them on request (index/dict/w/…), book by book, a book with many in parts; the keyboard focus stays where the button was",
    async run(t) {
      const { page } = t; const w0 = t.need("word");
      const shard = t.index(`public/index/dict/${shardOf(w0.word)}.json`) ?? {};
      const withFile = Object.keys(shard).filter((k) => shard[k].f);
      if (!withFile.length) throw new SkipFlow("no word of this letter has a file with all its verses (index/dict/w/…, written by builds of the index that write `f`)");
      const PAGE = 120;                                                    // verses of one book shown at first (WordPage.tsx BOOK_PAGE)
      const big = (k) => Math.max(0, ...Object.values(shard[k].b ?? {}));
      // the word of the suite if it has a file; and the smallest word with a book of more than PAGE verses, for the second part
      const words = [own(shard, w0.word) && shard[w0.word].f ? w0.word : withFile.sort((a, b) => shard[a].n - shard[b].n)[0]];
      const second = withFile.filter((k) => big(k) > PAGE).sort((a, b) => shard[a].n - shard[b].n)[0];
      if (second && second !== words[0]) words.push(second);
      const chips = () => page.locator('main section[aria-labelledby="verses"] a[aria-label^="Open "]').count();
      for (const word of words) {
        const e = shard[word]; const file = t.index(`public/index/dict/w/${e.f}.json`);
        if (!file) { t.warn(`index/dict/w/${e.f}.json (${word}) is not in public/index — not run`); continue; }
        const per = {}; for (const id of file.v) { const b = id.split("_")[0]; per[b] = (per[b] ?? 0) + 1; }
        await t.go(`/dictionary/${encodeURIComponent(word)}`, { wait: 'main section[aria-labelledby="verses"] a[aria-label^="Open "]' });
        t.expect((await chips()) === e.v.length, `${word}: ${nf(e.v.length)} verses listed before the button is pressed`, await chips(), WORD);
        const button = page.getByRole("button", { name: `Show all ${nf(e.n)} verses` });
        t.expect((await button.count()) === 1, `${word}: a button “Show all ${nf(e.n)} verses”`, "no such button", WORD);
        t.step(`${word}: ${t.mobile ? "tap" : "Enter on"} “Show all ${nf(e.n)} verses”`);
        if (t.mobile) await button.tap(); else { await button.focus(); await page.keyboard.press("Enter"); }
        await page.locator('main section[aria-labelledby="verses"] h3').first().waitFor({ timeout: 15_000 });
        const caption = ((await page.locator('main section[aria-labelledby="verses"] > p').first().innerText()) ?? "").replace(/\s+/g, " ");
        t.expect(caption.startsWith(`All ${nf(file.v.length)} verses, book by book.`), `${word}: the line “All ${nf(file.v.length)} verses, book by book.”`, caption, WORD);
        if (!t.mobile) {
          const focus = await page.evaluate(() => document.activeElement?.textContent?.replace(/\s+/g, " ").trim().slice(0, 60) ?? "");
          t.expect(focus.startsWith("All "), `${word}: the keyboard focus on that line (the button is gone)`, focus || "nothing", WORD);
        }
        const heads = (await page.locator('main section[aria-labelledby="verses"] h3').allInnerTexts()).map((h) => h.replace(/\s+/g, " "));
        t.expect(heads.length === Object.keys(per).length && Object.values(per).every((n) => heads.some((h) => h.includes(`· ${nf(n)} verse`))), `${word}: one heading per book with its count (${Object.entries(per).map(([b, n]) => `${b} ${nf(n)}`).join(", ")})`, heads.join(" | "), WORD);
        const first = Object.values(per).reduce((s, n) => s + Math.min(n, PAGE), 0);
        t.expect((await chips()) === first, `${word}: ${nf(first)} verses shown (at most ${PAGE} of a book)`, await chips(), WORD);
        const listed = await tile(page, "Verses listed");
        t.expect(new RegExp(`^VERSES LISTED ${nf(file.v.length)} all of them`, "i").test(listed), `${word}: the tile “Verses listed ${nf(file.v.length)} — all of them”`, listed, WORD);
        const [bk, n] = Object.entries(per).find(([, x]) => x > PAGE) ?? [];
        if (!bk) continue;
        const more = page.getByRole("button", { name: new RegExp(`^Show the other ${nf(n - PAGE)} verses? of `) });
        t.step(`${word}: show the other ${nf(n - PAGE)} verses of ${bk}`);
        if (t.mobile) await more.tap(); else { await more.focus(); await page.keyboard.press("Enter"); }
        await until(async () => (await chips()) === first + n - PAGE, `all ${nf(n)} verses of ${bk} to be shown`, { timeout: 8000 })
          .catch(async (err) => { err.detail = { expected: first + n - PAGE, actual: await chips(), file: WORD }; throw err; });
        if (!t.mobile) {
          const want = file.v.filter((id) => id.startsWith(`${bk}_`))[PAGE];
          const got = await page.evaluate(() => { const a = document.activeElement; return a?.getAttribute("role") === "button" ? a.nextElementSibling?.getAttribute("href") ?? "" : ""; });
          t.expect(got === `/verse/${want}`, `${word}: the keyboard focus on the first verse added (${want})`, got || "elsewhere", WORD);
        }
      }
    },
  },
  {
    id: "5.1-english-word", rows: ["5.1"], title: "An English word looked up in the dictionary — from the selection toolbar of a verse or by its address — lands on the lookup by meaning; a part of Sanskrit words gets a card that leads to them",
    async run(t) {
      const { page } = t; const v = t.need("verse"); const w = watchIndex(page);
      const letters = Object.keys(t.index("public/index/dict/index.json")?.letters ?? {});
      const shards = Object.fromEntries(letters.map((l) => [l, t.index(`public/index/dict/${l}.json`) ?? {}]));
      const keysOf = (l) => Object.keys(shards[l] ?? {}).map(squash);
      // every meaning of the dictionary, as the lookup by meaning searches it
      const folded = letters.flatMap((l) => Object.values(shards[l]).map((e) => e.m.map((m) => fold(m[0].replace(/\*/g, "")))));
      const wordsWith = (x) => folded.filter((ms) => ms.some((m) => m.includes(x))).length;
      // an English word of the verse's translation that is no Sanskrit headword, is part of none, and is in the meanings
      const tr = (t.index(`public/index/verses/ch/${v.chapter}.json`)?.verses ?? []).find((x) => x.id === v.id)?.tr ?? "";
      const cands = [...new Set(tr.replace(/\*/g, "").split(/[^A-Za-z]+/).filter((x) => /^[a-z]{4,}$/.test(x)))]
        .filter((x) => !keysOf(shardOf(x)).some((k) => k.includes(x)) && wordsWith(x) > 0);
      if (!cands.length) throw new SkipFlow(`the translation of ${v.id} has no English word that is in the meanings and in no Sanskrit headword`);
      let word = cands[0];
      const landed = async (x, how) => {
        const want = `/dictionary?q=${x}&in=meaning`;
        await until(async () => here(page) === want, `${how} to land on ${want}`, { timeout: 15_000 }).catch((e) => { e.detail = { expected: want, actual: here(page), file: WORD }; throw e; });
        await waitLine(page, `${nf(wordsWith(x))} words with “${x}” in their meanings`, DICT, { timeout: 40_000 });
        await until(async () => !/still loading/.test(await statusLine(page)), "every letter of the dictionary loaded", { timeout: 40_000 });
        await waitLine(page, `${nf(wordsWith(x))} words with “${x}” in their meanings`, DICT);
      };

      if (!t.mobile) {
        await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
        // the first of those words that stands in the translation on the page: where it is on the screen
        let at = null;
        for (const x of cands) {
          at = await page.evaluate((x) => {
            const root = document.querySelector('main section[aria-label="Translation"]'); if (!root) return null;
            const re = new RegExp(`(^|[^A-Za-z])${x}([^A-Za-z]|$)`);
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              const m = re.exec(n.textContent ?? ""); if (!m) continue;
              const i = m.index + m[1].length; const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + x.length);
              n.parentElement?.scrollIntoView({ block: "center", behavior: "instant" });
              const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
            }
            return null;
          }, x);
          if (at) { word = x; break; }
        }
        if (!at) throw new SkipFlow(`none of the words ${cands.slice(0, 5).join(", ")} stands in the translation of ${v.id} as the page shows it`);
        t.step(`select the word “${word}” of the translation (double click)`);
        await page.mouse.dblclick(at.x, at.y);
        const button = page.getByRole("toolbar", { name: "Selected text" }).getByRole("button", { name: `Look up “${word}” in the dictionary` });
        await button.waitFor({ timeout: 8000 });
        t.step(`press “Look up “${word}” in the dictionary”`);
        await button.click();
        await landed(word, "the dictionary button");
        t.step("Back");
        await page.goBack();
        await until(async () => here(page) === `/verse/${v.id}`, "Back to return to the verse (the lookup took the place of the word's address)", { timeout: 10_000 })
          .catch((e) => { e.detail = { expected: `/verse/${v.id}`, actual: here(page), file: WORD }; throw e; });
      }
      await t.go(`/dictionary/${word}`, { wait: "main h1" });
      await landed(word, `/dictionary/${word}`);
      t.expect(w.failed.length === 0, "no failed request for an index file", w.failed.join(", "), WORD);

      // a run of letters that is no word but stands in Sanskrit words: the card, with the number the dictionary then lists
      const w0 = t.need("word"); const L = shardOf(w0.word); const keys = keysOf(L);
      const part = squash(w0.word).slice(0, -1);
      const near = keys.filter((k) => k.includes(part)).length;
      if (part.length < 3 || !/^[a-z]+$/.test(part) || keys.includes(part) || near === 0) { t.warn(`“${part}” is not a suitable part of a word in this index — the card was not checked`); return; }
      await t.go(`/dictionary/${part}`, { wait: "main h1" });
      await until(async () => /Not a word of the dictionary/.test(await mainText(page)), "the card “Not a word of the dictionary”", { timeout: 15_000 });
      const links = await page.locator("main .card a").evaluateAll((as) => as.map((a) => [a.textContent.replace(/\s+/g, " ").trim(), decodeURIComponent(a.getAttribute("href") ?? "")]));
      const toWords = links.find(([, h]) => h === `/dictionary?q=${part}`);
      t.expect(!!toWords && toWords[0].startsWith(`${nf(near)} Sanskrit word`), `a link “${nf(near)} Sanskrit words with “${part}””`, links.map((l) => l[0]).join(" · "), WORD);
      t.expect(links.some(([, h]) => h === `/dictionary?q=${part}&in=meaning`), "a link to the meanings (in=meaning)", links.map((l) => l[1]).join(" · "), WORD);
      t.step("follow the link to the Sanskrit words");
      await page.locator(`main .card a[href="/dictionary?q=${part}"]`).click();
      await waitLine(page, `${nf(near)} of ${nf(keys.length)} words under ${letterName(L)}`, DICT);
    },
  },
  {
    id: "5.1-word-exact", rows: ["5.1", "5.3"], title: "A word typed with its diacritics comes first among the words that fold to the same letters; a word's address in capitals (a name selected in a translation) opens that word, not its most frequent look-alike",
    async run(t) {
      const { page } = t; const w0 = t.need("word"); const L = shardOf(w0.word);
      const shard = t.index(`public/index/dict/${L}.json`) ?? {};
      const words = Object.keys(shard);
      const byKey = {}; for (const k of words) (byKey[squash(k)] ??= []).push(k);
      // the list's own order (A–Z): by the search key, then by the word
      const az = (a, b) => (squash(a) < squash(b) ? -1 : squash(a) > squash(b) ? 1 : a.localeCompare(b));
      // a word that shares its key with another word that the list puts before it: typed exactly, it must come first
      const twins = Object.values(byKey).filter((ks) => ks.length > 1).map((ks) => [...ks].sort(az)).filter((ks) => /^[\p{L}' -]+$/u.test(ks[1]));
      if (!twins.length) throw new SkipFlow(`no two words under ${letterName(L)} share their search key`);
      const [before, typed] = twins.sort((a, b) => shard[b[0]].n - shard[a[0]].n)[0];
      await t.go("/dictionary", { wait: "main h1" });
      t.step(`type “${typed}” (“${before}” has the same letters without its diacritics or signs)`);
      await page.getByLabel(DICT_BOX).fill(typed);
      await waitLine(page, `words under ${letterName(L)}`, DICT);
      await until(async () => decodeURIComponent((await page.locator(`${DICT_LIST} a`).first().getAttribute("href").catch(() => "")) ?? "") === `/dictionary/${typed}`, `“${typed}” first in the list`, { timeout: 8000 })
        .catch(async (e) => { e.detail = { expected: `/dictionary/${typed}`, actual: decodeURIComponent((await page.locator(`${DICT_LIST} a`).first().getAttribute("href").catch(() => "")) ?? ""), file: DICT }; throw e; });

      // a word whose capitalised form is no word of its own, and whose most frequent look-alike (same letters once
      // diacritics are folded) is another word: its address in capitals opens the word itself
      const fold1 = (s) => fold(s);
      const cap = words.filter((k) => /^\p{Ll}/u.test(k) && !own(shard, k[0].toUpperCase() + k.slice(1)))
        .find((k) => { const f = fold1(k); let best = null; for (const x of words) if (fold1(x) === f && (!best || shard[x].n > shard[best].n)) best = x; return best !== k; });
      if (!cap) { t.warn(`no word under ${letterName(L)} whose capitalised form would have opened another word — that part was not run`); return; }
      const asked = cap[0].toUpperCase() + cap.slice(1);
      await t.go(`/dictionary/${encodeURIComponent(asked)}`, { wait: "main h1" });
      await until(async () => decodeURIComponent(here(page)) === `/dictionary/${cap}`, `/dictionary/${asked} to open /dictionary/${cap}`, { timeout: 15_000 })
        .catch((e) => { e.detail = { expected: `/dictionary/${cap}`, actual: decodeURIComponent(here(page)), file: WORD }; throw e; });
      const h1 = (await page.locator("main h1").first().innerText()).trim();
      t.expect(h1 === cap, `the page of ${cap}`, h1, WORD);
    },
  },
  {
    id: "5.3-everyday", rows: ["5.3", "5.1"], title: "An everyday spelling (Krishna, Brindavan, shri) typed into the dictionary or the śloka index finds the word or the line as the texts spell it, and says so; the address /dictionary/Krishna opens kṛṣṇa",
    async run(t) {
      const { page } = t; const watch = watchIndex(page);
      // spellings of search's list (src/features/search/deva.ts) and the word the texts write; only those in this index
      const pairs = [["Krishna", "kṛṣṇa"], ["Brindavan", "vṛndāvana"], ["Chaitanya", "caitanya"]].filter(([, w]) => own(t.index(`public/index/dict/${shardOf(w)}.json`), w));
      if (!pairs.length) throw new SkipFlow("none of kṛṣṇa, vṛndāvana, caitanya is in the dictionary index");
      await t.go("/dictionary", { wait: "main h1" });
      for (const [typed, w] of pairs) {
        t.step(`type “${typed}” into the dictionary`);
        await page.getByLabel(DICT_BOX).fill(typed);
        await waitLine(page, `words under ${letterName(shardOf(w))}`, DICT);
        await until(async () => decodeURIComponent((await page.locator(`${DICT_LIST} a`).first().getAttribute("href").catch(() => "")) ?? "") === `/dictionary/${w}`, `${w} first in the list`, { timeout: 8000 })
          .catch(async (e) => { e.detail = { expected: `/dictionary/${w}`, actual: decodeURIComponent((await page.locator(`${DICT_LIST} a`).first().getAttribute("href").catch(() => "")) ?? "") || "no list", file: DICT }; throw e; });
        const note = ((await page.locator("main [data-loose]").first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
        t.expect(note.includes(`“${typed}”`) && /spelling of the texts/.test(note), `a line saying that “${typed}” was read as the texts spell it`, note || "no line", SHARED);
      }
      t.step("type a word as the texts spell it: no such line");
      await page.getByLabel(DICT_BOX).fill(pairs[0][1]);
      await waitLine(page, `words under ${letterName(shardOf(pairs[0][1]))}`, DICT);
      t.expect((await page.locator("main [data-loose]").count()) === 0, "no line about everyday spellings when the word is found as typed", "the line is shown", DICT);

      // the śloka index: a first line of the index that begins "vande śrī-kṛṣṇa", typed in everyday spelling
      const sl = t.index("public/index/slokas/v.json") ?? [];
      const line = sl.find(([l]) => squash(l).startsWith("vandesrikrsna"));
      if (!line) t.warn("no first line of this index begins with “vande śrī-kṛṣṇa” — the śloka part was not run");
      else {
        await t.go("/slokas", { wait: "main h1" });
        t.step("type “vande shri krishna” into the śloka index");
        await page.getByLabel(SLOKA_BOX).fill("vande shri krishna");
        await waitLine(page, "first lines under V", SLOKAS);
        const first = ((await page.locator(`${SLOKA_LIST} a[href^="/verse/"]`).first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ").trim();
        t.expect(squash(first).startsWith("vandesrikrsna"), `a first line “vande śrī-kṛṣṇa…” first (as ${line[1]})`, first || "no list", SLOKAS);
        t.expect((await page.locator("main [data-loose]").count()) === 1, "the line saying that the text was read as the texts spell it", "no line", SLOKAS);
      }

      // the address: what the selection toolbar sends for a name chosen in a letter
      const [typed, w] = pairs[0];
      await t.go(`/dictionary/${typed}`, { wait: "main h1" });
      await until(async () => decodeURIComponent(here(page)) === `/dictionary/${w}`, `/dictionary/${typed} to open /dictionary/${w}`, { timeout: 15_000 })
        .catch((e) => { e.detail = { expected: `/dictionary/${w}`, actual: decodeURIComponent(here(page)), file: WORD }; throw e; });
      const h1 = (await page.locator("main h1").first().innerText()).trim();
      t.expect(h1 === w, `the page of ${w}`, h1, WORD);
      const said = ((await page.locator("main [data-also]").first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
      t.expect(said.includes(`“${typed}”`) && said.includes(w), `a line saying that “${typed}” is written ${w} in the texts`, said || "no line", WORD);
      t.expect(!watch.failed.length, "no failed request for a file of the index", watch.failed.join(", "), DICT);
    },
  },
];
