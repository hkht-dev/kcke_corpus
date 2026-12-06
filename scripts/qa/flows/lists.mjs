/* Rows 11.5 and 11.6 — the talks list and the letters list: filters, their counts, and the state in the address. */
import { SkipFlow, fold, heading, nf, num, settledTally, until, sleep } from "./lib.mjs";

const TALKS = "src/features/lectures/LecturesPage.tsx";
const facet = (page, row, re) => page.locator(`main [role="group"][aria-label="${row}"] button[aria-pressed]`).filter({ hasText: re });
const facetCount = async (b) => num((await b.innerText()).match(/([\d,]+)\s*$/)?.[1]);

export default [
  {
    id: "11.5-talks", rows: ["11.5"], title: "Talks list: year, occasion and text filters; counts agree; the address keeps them through reload and back/forward",
    async run(t) {
      const { page } = t; const ly = t.need("lensYear");
      await t.go("/lectures", { wait: 'main [role="group"][aria-label="Year"]' });
      const all = await settledTally(page, "talks?");
      t.step(`Year: ${ly.year}`);
      const yb = facet(page, "Year", new RegExp(`^\\s*${ly.year}`)).first();
      const yn = await facetCount(yb);
      await yb.click();
      await page.waitForURL(new RegExp(`[?&]y=${ly.year}`));
      const n1 = await settledTally(page, "talks?", { not: all });
      t.expect(n1 === yn, `${nf(yn)} talks, the number on the ${ly.year} chip`, nf(n1), TALKS);
      t.step("Occasion: the largest one");
      const occ = page.locator('main [role="group"][aria-label="Occasion"] button[aria-pressed="false"]:not([disabled])');
      const occs = await occ.evaluateAll((bs) => bs.map((b) => b.innerText));
      const best = occs.reduce((a, s, i) => (num(s.match(/([\d,]+)\s*$/)?.[1]) > num(occs[a].match(/([\d,]+)\s*$/)?.[1]) ? i : a), 0);
      const on = occ.nth(best); const on_n = await facetCount(on); const onName = (await on.innerText()).replace(/[\d,]+\s*$/, "").trim();
      await on.click();
      await page.waitForURL(/[?&]cat=/);
      const n2 = await settledTally(page, "talks?", { not: n1 });
      t.expect(n2 === on_n, `${nf(on_n)} talks, the number on the “${onName}” chip`, nf(n2), TALKS);
      t.step("type a place into the text filter");
      const firstRow = await page.locator('main [role="list"][aria-label="Talks"] a[href^="/lectures/"]').first().getAttribute("href");
      const talk = (t.index("public/index/lectures.json") ?? []).find((l) => `/lectures/${l.id}` === firstRow);
      const word = (talk?.loc ?? "").split(/[\s,]+/).find((w) => w.length >= 4) ?? "the";
      await page.getByPlaceholder(/^Filter by title, place or verse/).fill(word);
      await page.waitForURL(/[?&]q=/);
      const n3 = await settledTally(page, "talks?");
      t.expect(n3 > 0 && n3 <= n2, `between 1 and ${nf(n2)} talks for “${word}”`, nf(n3), TALKS);
      const url = new URL(page.url());
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      const n4 = await settledTally(page, "talks?");
      t.expect(n4 === n3, `${nf(n3)} talks after a reload of ${url.search}`, nf(n4), TALKS);
      t.expect((await page.getByPlaceholder(/^Filter by title, place or verse/).inputValue()) === word, `the text filter still “${word}”`, await page.getByPlaceholder(/^Filter by title, place or verse/).inputValue(), TALKS);
      t.expect((await yb.getAttribute("aria-pressed")) === "true", `the ${ly.year} chip still on`, await yb.getAttribute("aria-pressed"), TALKS);
      t.step("open the first talk, then Back, then Forward");
      const row = page.locator('main [role="list"][aria-label="Talks"] a[href^="/lectures/"]').first();
      const href = await row.getAttribute("href");
      await row.click();
      await page.waitForURL(`**${href}`);
      await page.locator("main h1").first().waitFor();
      await page.goBack();
      await page.waitForURL((u) => new URL(u).pathname === "/lectures");
      const n5 = await settledTally(page, "talks?");
      t.expect(new URL(page.url()).search === url.search && n5 === n3, `the filtered list again (${url.search}, ${nf(n3)} talks)`, `${new URL(page.url()).search}, ${nf(n5)} talks`, TALKS);
      await page.goForward();
      await page.waitForURL(`**${href}`);
    },
  },
  {
    id: "11.6-letters", rows: ["11.6"], title: "Letters: a year of the calendar filters the list to that year's letters; kept after a reload; clears",
    async run(t) {
      const { page } = t; const y = t.need("letterYear");
      const letters = t.index("public/index/letters.json") ?? [];
      const want = letters.filter((l) => (l.d ?? l.dp ?? "").startsWith(y.year)).length;
      await t.go("/letters", { wait: 'main section[aria-label="Calendar of letters"]' });
      const all = await settledTally(page, "letters?");
      t.expect(all === letters.length, `all ${nf(letters.length)} letters listed`, nf(all), "src/features/letters/LettersExplorer.tsx");
      // On a phone the years of the calendar are plain text (rows too low to tap, A2b-10): the calendar's table says the
      // number there, and the Year picker beside the search box filters and clears.
      const cal = 'main section[aria-label="Calendar of letters"]';
      const cell = page.locator(`${cal} [role="button"][aria-label^="${y.year}:"]`);
      const said = t.mobile
        ? num(await page.locator(`${cal} table tbody tr`).filter({ has: page.locator("th", { hasText: y.year }) }).locator("td").last().textContent())
        : num((await cell.getAttribute("aria-label")).split(":")[1]);
      t.expect(said === want, `the calendar to say ${nf(want)} letters in ${y.year} (letters.json)`, said, "src/features/letters/CalendarHeatmap.tsx");
      if (t.mobile) {
        t.expect((await cell.count()) === 0, "no year of the calendar to be a button on a phone (R12)", `${y.year} is a button`, "src/features/letters/CalendarHeatmap.tsx");
        t.step(`choose ${y.year} in the Year picker`);
        await page.locator('main button[aria-haspopup="listbox"]', { hasText: "Year" }).click();
        await page.locator('main [role="listbox"][aria-label="Year"] [role="option"]').filter({ has: page.locator("span", { hasText: new RegExp(`^${y.year}$`) }) }).click();
      } else {
        t.step(`click the year ${y.year} in the calendar`);
        await cell.click();
      }
      await page.waitForURL(new RegExp(`[?&]year=${y.year}`));
      const n = await settledTally(page, "letters?", { not: all });
      t.expect(n === want, `${nf(want)} letters of ${y.year}`, nf(n), "src/features/letters/LettersExplorer.tsx");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      const n2 = await settledTally(page, "letters?");
      t.expect(n2 === want, `${nf(want)} letters after a reload`, nf(n2), "src/features/letters/LettersExplorer.tsx");
      t.step(t.mobile ? "clear the year in the Year picker" : "click the year again to clear it");
      await (t.mobile ? page.locator('main button[aria-label="Clear year filter"]') : cell).click();
      const n3 = await settledTally(page, "letters?", { not: want });
      t.expect(n3 === all && !/[?&]year=/.test(page.url()), `all ${nf(all)} letters and no year in the address`, `${nf(n3)} · ${page.url()}`, "src/features/letters/LettersExplorer.tsx");
    },
  },
  {
    id: "11.7-library", rows: ["11.7"], title: "Library: a scripture's contents open a whole chapter; a prose book lists its chapters, one opens, Next goes on",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      await t.go("/read", { wait: "main h1" });
      const lib = (await page.locator("main h1").first().innerText()).trim();
      t.step(`open ${ch.book}`);
      await page.locator(`main a[href="/read/${ch.book}"]`).first().click();
      await page.waitForURL(`**/read/${ch.book}`);
      await heading(page, (s) => s !== lib, `the contents of ${ch.book}`);
      const chLink = page.locator(`main a[href="/read/${ch.book}/${ch.key}"], main a[href^="/read/${ch.book}/${ch.key}#"]`).first();
      await chLink.waitFor({ timeout: 10_000 });
      t.step(`open ${ch.key}`);
      await chLink.click();
      await page.waitForURL(new RegExp(`/read/${ch.book}/${ch.key}(#|$)`));
      await page.locator("main article[data-vid]").first().waitFor({ timeout: 15_000 });
      const n = await until(async () => { const k = await page.locator("main article[data-vid]").count(); return k >= ch.verses.length ? k : null; }, `the ${ch.verses.length} verses of ${ch.key} on one page`, { timeout: 10_000 })
        .catch(async () => page.locator("main article[data-vid]").count());
      t.expect(n === ch.verses.length, `${ch.verses.length} verses (verses/ch/${ch.key}.json)`, n, "src/features/reader/Chapter.tsx");
      const books = t.index("public/index/books.json") ?? [];
      const b = books.find((x) => x.chapters.filter((c) => c.n != null).length >= 3);
      if (!b) throw new SkipFlow("no prose book with three numbered chapters in books.json (the scripture part passed)");
      await t.go("/books", { wait: "main h1" });
      await page.locator('main a[href^="/books/"]').first().waitFor({ timeout: 10_000 });
      const codes = await page.locator('main a[href^="/books/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href").split("/")[2]))]);
      const noLink = books.filter((x) => !codes.includes(x.code)).map((x) => x.code);
      t.expect(!noLink.length, `a link to each of the ${books.length} prose books (books.json)`, `missing ${noLink.join(", ")}`, "src/features/reader/Prose.tsx");
      t.step(`open ${b.title}`);
      await page.locator(`main a[href="/books/${b.code}"]`).first().click();
      await page.waitForURL(`**/books/${b.code}`);
      await heading(page, (s) => fold(s) === fold(b.title), `the contents of ${b.title}`);
      const hrefs = await page.locator(`main a[href^="/books/${b.code}/"]`).evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href").split("#")[0]))]);
      const numbered = b.chapters.filter((c) => c.n != null);
      const miss = numbered.filter((c) => !hrefs.includes(`/books/${b.code}/${c.id}`)).map((c) => c.id);
      t.expect(!miss.length, `a link to each of its ${numbered.length} numbered chapters (books.json)`, `missing ${miss.slice(0, 4).join(", ")}`, "src/features/reader/Prose.tsx");
      const first = numbered[0], i = b.chapters.indexOf(first);
      t.step(`open chapter ${first.n}, “${first.title}”`);
      await page.locator(`main a[href="/books/${b.code}/${first.id}"]`).first().click();
      await page.waitForURL(`**/books/${b.code}/${first.id}`);
      const h1 = await heading(page, (s) => fold(s) !== fold(b.title), `the chapter “${first.title}”`);
      t.expect(fold(h1).includes(fold(first.title)), `the chapter headed with its title in books.json, “${first.title}”`, `“${h1}”`, "src/features/reader/Prose.tsx");
      const next = page.locator('main a[rel="next"]').first();
      await next.waitFor({ timeout: 10_000 });
      const href = await next.getAttribute("href");
      const ok = [b.chapters[i + 1], b.chapters.slice(i + 1).find((c) => c.n != null)].filter(Boolean).map((c) => `/books/${b.code}/${c.id}`);
      t.expect(ok.includes(href), `Next to lead to the following chapter (${ok[0]})`, href, "src/features/reader/Prose.tsx");
      t.step("Next");
      await next.click();
      await page.waitForURL(`**${href}`);
      await heading(page, (s) => s !== h1, "the heading of the next chapter");
    },
  },
];
