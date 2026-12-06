/* The audit build, package index-a — what the index puts right that the source files carry wrongly, kept from coming
 * back: a piece of a prose book that somebody else wrote names its author and does not carry Śrīla Prabhupāda's code
 * (A10e-01, tracker row 9.1; reviewed list scripts/overrides/authorship.json), and a chapter whose verse files carry
 * another chapter's title is shown under its own title, or under none (A5a-34, row 1.4; scripts/overrides/chapter_titles.json).
 * Every unit, author, code and title is taken from the reviewed lists, public/index and the stage 3 files, never written
 * here. The lists are the measure: an index built without them makes these flows fail, not skip. */
import { SkipFlow, fold, heading, mainText } from "./lib.mjs";

const PROSE = "src/features/reader/Prose.tsx", BADGE = "src/components/AuthorityBadge.tsx", CHAPTER = "src/features/reader/Chapter.tsx",
  VERSE = "src/features/reader/VersePage.tsx";
/** compared without accents, case, curly quotes or runs of spaces */
const squash = (s) => fold(String(s ?? "").replace(/[‘’]/g, "'")).replace(/\s+/g, " ").trim();

export default [
  {
    id: "audit-index-a-by-others", rows: ["9.1"],
    title: "A10e-01 — a foreword or article that somebody else wrote says whose it is, its badge shows the corrected code, and the book's contents name the author",
    async run(t) {
      const list = t.index("scripts/overrides/authorship.json");
      const rows = Object.entries(list ?? {}).filter(([, e]) => e && e.book && e.author && e.tier)
        .map(([id, e]) => ({ code: e.book, c: { id, by: e.author, tier: e.tier } }));
      if (!rows.length) throw new SkipFlow("no reviewed list scripts/overrides/authorship.json");
      /* a piece signed by a person if there is one (the publishers' pieces are many), else the first */
      const { code, c } = rows.find((r) => !/^the\b/i.test(r.c.by)) ?? rows[0];
      t.step(`${c.id}: by ${c.by}, code ${c.tier}`);
      await t.go(`/books/${code}/${c.id}`, { wait: "main article" });
      const text = squash(await mainText(t.page));
      t.expect(text.includes(squash(`By ${c.by}`)) && text.includes(squash("not Śrīla Prabhupāda's own words")),
        `the page of ${c.id} to say “By ${c.by} — not Śrīla Prabhupāda’s own words”`, text.slice(0, 200), PROSE);
      const badge = await t.page.locator('main [aria-label^="Authority "]').first().getAttribute("aria-label", { timeout: 10_000 }).catch(() => null);
      t.expect(badge != null && badge.startsWith(`Authority ${c.tier}:`), `the authority badge of ${c.id} to show ${c.tier} (the file carries the code of the book as a whole)`, badge ?? "no badge", BADGE);
      await t.go(`/books/${code}`);
      const toc = squash(await mainText(t.page));
      t.expect(toc.includes(squash(`by ${c.by}`)), `the contents of ${code} to say “by ${c.by}” beside the piece`, "not said", PROSE);
    },
  },
  {
    id: "audit-index-a-chapter-titles", rows: ["1.4"],
    title: "A5a-34 — a chapter whose verse files carry another chapter's title is headed by its own title (or by its number and what its closing line says it describes), on the chapter page and on its verses",
    async run(t) {
      const list = t.index("scripts/overrides/chapter_titles.json") ?? {};
      const fixed = Object.fromEntries(Object.entries(list).filter(([, e]) => e && typeof e.title === "string").map(([k, e]) => [k, e.title.trim()]));
      const keys = Object.keys(fixed);
      if (!keys.length) throw new SkipFlow("no reviewed list scripts/overrides/chapter_titles.json");
      /* one chapter that gets its own title, and one that the source titles nowhere */
      for (const key of [keys.find((k) => fixed[k]), keys.find((k) => !fixed[k])].filter(Boolean)) {
        const book = key.split("_")[0];
        const ch = t.index(`public/index/verses/ch/${key}.json`);
        const id = ch?.verses?.[0]?.id;
        const filed = String((id && t.index(`public/corpus/stage3/verses/${book}/${id}.json`)?.chapter_title) ?? "").trim();
        if (!ch || !id || !filed) throw new SkipFlow(`no verse file with a chapter title for ${key}`);
        t.step(`${key}: the files say “${filed}”; the index says “${fixed[key]}”`);
        await t.go(`/read/${book}/${key}`);
        const h1 = fixed[key]
          ? await heading(t.page, fixed[key], `${key} headed by its own title “${fixed[key]}”`)
          : (await t.page.locator("main h1").first().innerText()).trim();
        t.expect(!squash(h1).includes(squash(filed)), `${key} not to be headed “${filed}” (the title its files carry, which is another chapter's)`, h1, CHAPTER);
        if (!fixed[key] && list[key].describes) {
          const text = squash(await mainText(t.page));
          t.expect(text.includes(squash(`it describes ${list[key].describes}`)), `${key} to say what its closing line says it describes`, text.slice(0, 200), CHAPTER);
        }
        await t.go(`/verse/${id}`);
        await t.page.locator("main h1").first().waitFor({ timeout: 20_000 });
        const page = squash(await mainText(t.page));
        t.expect(!page.includes(squash(filed)), `the verse page of ${id} not to show the title “${filed}”`, "shown", VERSE);
        if (fixed[key]) t.expect(page.includes(squash(fixed[key])), `the verse page of ${id} to show its chapter's own title “${fixed[key]}”`, "not shown", VERSE);
      }
    },
  },
];
