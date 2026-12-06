/* Audit build, package reader-books — the prose chapters (their text exactly as the file has it, the reader's place),
 * the chapters of the verse books (address, place, keys, contrast of the verse grid), the figures of the prose books,
 * the texts before the Gītā's chapters and the phone targets of the contents pages. Every id is taken from the indexes
 * and the files on disk (books.json, verses/toc, verses/ch, other_texts), never written in here. */
import { FlowError, SkipFlow, fold, heading, here, inView, nf, sleep, storage, until } from "./lib.mjs";

const PROSE = "src/features/reader/Prose.tsx", TEXT = "src/features/reader/proseText.ts", CHAPTER = "src/features/reader/Chapter.tsx";
const TOC = "src/features/reader/BookToc.tsx", LIB = "src/features/reader/Library.tsx";

/* the rules of src/features/reader/proseText.ts, restated for the checks (the page's code is TypeScript) */
const clean = (t) => String(t ?? "").replace(/[\u0000-\u001f]/g, "").trim();
const bare = (t) => clean(t).replace(/^(?:\d+|[IVXL]+)\s*[.:)]\s*/, "");
const norm = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
const words = (t) => String(t).split(/\s+/).filter(Boolean).length;
const headingOnly = (c) => c.wc <= Math.max(1, words(bare(c.title)));
const paragraphs = (raw) => raw.split(/(?:\r?\n){2,}/).filter((x) => /[^ \t\r\n]/.test(x));
const squash = (s) => fold(String(s).replace(/\*/g, "")).replace(/\s+/g, " ").trim();
const fileOf = (t, code, id) => t.index(`public/corpus/stage3/other_texts/${code}/${id}.json`);

/** Every prose chapter file with its book (read once per run; the runner caches the files). */
function proseFiles(t) {
  const books = t.index("public/index/books.json") ?? [];
  if (!books.length) throw new SkipFlow("public/index/books.json is missing");
  return books.flatMap((b) => b.chapters.map((c, i) => ({ code: b.code, c, i, book: b })));
}
/** The block of the page that holds paragraph `p` of the file: the last block whose paragraph number is not after it. */
const blockOf = (page, p) => page.evaluate((p) => {
  let hit = null;
  for (const el of document.querySelectorAll("main article [data-p]")) { if (Number(el.dataset.p) <= p) hit = el.id; else break; }
  return hit;
}, p);
/** The contrast of text against its own background, both resolved through a canvas (any CSS colour, color-mix too) and
 *  laid over the page's --bg — as axe measures it. Answers the lowest ratio over the elements `sel`. */
const lowestContrast = (page, sel) => page.evaluate((sel) => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const g = cv.getContext("2d", { willReadFrequently: true });
  const rgba = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const page = rgba(getComputedStyle(document.body).backgroundColor);
  let low = Infinity, at = null;
  for (const el of document.querySelectorAll(sel)) {
    const cs = getComputedStyle(el);
    const bg = over(rgba(cs.backgroundColor), page), fg = over(rgba(cs.color), bg);
    const L1 = lum(fg), L2 = lum(bg), r = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (r < low) { low = r; at = el.getAttribute("data-cell") ?? el.textContent; }
  }
  return { low: Math.round(low * 100) / 100, at };
}, sel);

export default [
  {
    id: "audit-prose-text", rows: ["11.7"], title: "A12-11 — a prose chapter shows its text as the file has it: a verse named after its first line keeps that line; a reference label is not re-written; another chapter's heading at the end is left out and said (A12-06); a known fault of the source file is said at the head (A1a-15)",
    async run(t) {
      const { page } = t;
      const all = proseFiles(t);
      /* a file whose first paragraph opens with a line that reads like its title and runs on into the next line */
      let verse = null, label = null;
      for (const f of all) {
        const raw = fileOf(t, f.code, f.c.id)?.full_chapter_text ?? "";
        if (!verse) {
          const ls = (paragraphs(raw)[0] ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          if (ls.length >= 2 && norm(ls[0].replace(/\*/g, "")) === norm(bare(f.c.title))) verse = { ...f, first: ls[0], second: ls[1] };
        }
        if (!label) {
          const m = /\[\[cc\/[^\]|\n]*\|(\((?![^)]*\bCc\b)[^\][\n]*\))\]\]/.exec(raw);
          if (m) label = { ...f, label: m[1] };
        }
        if (verse && label) break;
      }
      if (!verse && !label) throw new SkipFlow("no file of either kind in other_texts");
      if (verse) {
        await t.go(`/books/${verse.code}/${verse.c.id}`, { wait: "main article [data-p]" });
        const col = await page.locator("main article > div").first().innerText();
        t.expect(squash(col).startsWith(squash(`${verse.first} ${verse.second}`)), `the text of ${verse.c.id} to begin with its first two lines “${verse.first} / ${verse.second}”`, squash(col).slice(0, 80), TEXT);
      }
      if (label) {
        await t.go(`/books/${label.code}/${label.c.id}`, { wait: "main article [data-p]" });
        const col = await page.locator("main article > div").first().innerText();
        const rewritten = `(Cc. ${label.label.slice(1)}`;
        t.expect(col.includes(label.label) && !col.includes(rewritten), `the label “${label.label}” as the file writes it (not “${rewritten}”)`, col.includes(rewritten) ? rewritten : "label missing", TEXT);
      }
      /* A12-06: a file whose last paragraph is only the heading of another chapter ("Chapter Two" at the end of chapter 1):
         the heading is left out of the text and a note under it says so */
      const tail = all.map((f) => {
        const ps = paragraphs(fileOf(t, f.code, f.c.id)?.full_chapter_text ?? "");
        const m = ps.length > 1 ? /^\s*(?:#{1,6}\s*)?(Chapter\s+(?:One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|\d+))\s*$/.exec(ps[ps.length - 1]) : null;
        return m && f.c.n != null && !new RegExp(`^Chapter\\s+${f.c.n}$`).test(m[1]) ? { ...f, heading: m[1], before: ps[ps.length - 2] } : null;
      }).find(Boolean);
      if (tail) {
        t.step(`${tail.c.id}: the next chapter's heading at the end of the file`);
        await t.go(`/books/${tail.code}/${tail.c.id}`, { wait: "main article [data-p]" });
        const col = squash(await page.locator("main article > div").first().innerText());
        const ends = squash(tail.before.replace(/\[\[[^\]|]*\|/g, "").replace(/\]\]/g, "")).slice(-40);
        t.expect(col.endsWith(ends), `the text of ${tail.c.id} to end with its last paragraph, not with “${tail.heading}”`, col.slice(-60), TEXT);
        const note = await page.locator("main article").first().innerText();
        t.expect(note.includes(`ends this chapter with the heading “${tail.heading}” of the next chapter`), `a note under the text naming “${tail.heading}”`, "absent", PROSE);
      }
      /* A1a-15: a known fault of a chapter's source file (index/source_notes.json, written with counts.songs) is said once,
         at the head of the text, in small print and outside it; a chapter without an entry has no such note */
      const notes = t.index("public/index/source_notes.json");
      const known = notes && t.index("public/index/manifest.json")?.counts?.songs !== undefined ? all.find((f) => typeof notes[f.c.id] === "string") : null;
      if (known) {
        t.step(`${known.c.id}: the note on its source file`);
        const headNote = async () => page.evaluate(() => {
          const first = document.querySelector("main article")?.firstElementChild;
          return first && first.tagName === "P" && !first.closest("[data-p]") && /^Source file:/.test(first.textContent ?? "") ? { text: first.textContent, size: getComputedStyle(first).fontSize } : null;
        });
        await t.go(`/books/${known.code}/${known.c.id}`, { wait: "main article [data-p]" });
        // the text does not wait for the list of notes (it comes after the manifest): wait for the note a moment
        const got = await until(headNote, `a note at the head of ${known.c.id}`, { timeout: 6000 }).catch(() => null);
        t.expect(got?.text === `Source file: ${notes[known.c.id]}`, `the sentence of source_notes.json at the head of ${known.c.id}`, got?.text ?? "absent", PROSE);
        if (got) t.expect(parseFloat(got.size) <= 13, "the note in small print, not in the type of the text", got.size, PROSE);
        const other = all.find((f) => !(f.c.id in notes) && !headingOnly(f.c) && f.c.wc > 200);
        if (other) {
          await t.go(`/books/${other.code}/${other.c.id}`, { wait: "main article [data-p]" });
          await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
          await sleep(500);      // the list of notes has come by then: a note that is not there now does not come
          t.expect((await headNote()) === null, `no note at the head of ${other.c.id} (no entry)`, "a note", PROSE);
        }
      }
    },
  },
  {
    id: "audit-prose-place", rows: ["11.7", "1.4"], title: "A1a-29 — a prose chapter: #p12 opens at the paragraph, the address follows the reading, a reload and Back return to it, → turns the chapter; #S03 opens at the passage",
    desktop: true,
    async run(t) {
      const { page } = t;
      /* a long chapter with passages (chunks) and a chapter after it; a paragraph in the middle that is running text */
      let pick = null;
      for (const f of proseFiles(t)) {
        const next = f.book.chapters.slice(f.i + 1).find((c) => !headingOnly(c));
        const d = fileOf(t, f.code, f.c.id);
        const raw = d?.full_chapter_text ?? "";
        const ps = paragraphs(raw);
        if (!next || ps.length < 40 || (d?.chunks?.length ?? 0) < 3) continue;
        const k = ps.findIndex((x, i) => i >= ps.length / 2 && x.length > 300 && ps[i - 1].length > 300);
        if (k > 0) { pick = { ...f, next, d, raw, p: k + 1 }; break; }
      }
      if (!pick) throw new SkipFlow("no long prose chapter with passages");
      const route = `/books/${pick.code}/${pick.c.id}`;
      await t.go(`${route}#p${pick.p}`, { wait: `main article [id="p${pick.p}"]`, state: "attached" });
      await until(() => inView(page, `[id="p${pick.p}"]`, { minTop: -10, maxFrac: 0.4 }), `paragraph ${pick.p} at the top of the screen`, { timeout: 8000 });
      t.step("read on");
      await page.mouse.move(640, 420);
      for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 600); await sleep(120); }
      const moved = await until(async () => { const h = new URL(page.url()).hash; return /^#p\d+$/.test(h) && h !== `#p${pick.p}` ? h : null; }, "the address to follow the reading (#p…)", { timeout: 6000 });
      const kept = await until(async () => (await storage(page, "vani-reader-pos"))?.[`b:${pick.code}/${pick.c.id}`] ?? null, "the place remembered (vani-reader-pos)");
      t.expect(`#${kept.id}` === moved, `the remembered place ${moved}`, kept.id, PROSE);
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await until(() => inView(page, `[id="${moved.slice(1)}"]`, { minTop: -40, maxFrac: 0.5 }), `${moved} in view after the reload`, { timeout: 8000 });
      t.step("→");
      await page.keyboard.press("ArrowRight");
      await page.waitForURL((u) => u.pathname === `/books/${pick.code}/${pick.next.id}`, { timeout: 10_000 });
      t.step("Back");
      await page.goBack();
      await page.waitForURL((u) => u.pathname === route && u.hash === moved, { timeout: 10_000 });
      await until(() => inView(page, `[id="${moved.slice(1)}"]`, { minTop: -40, maxFrac: 0.5 }), `${moved} in view after Back`, { timeout: 8000 });
      /* #S03: the third passage of the file, as the knowledge layer links a statement to its source */
      const c3 = pick.d.chunks.find((c) => c.chunk_index === 2);
      const at = c3 ? pick.raw.indexOf(String(c3.text).trim().slice(0, 60)) : -1;
      if (at > 0) {
        const p = pick.raw.slice(0, at).split(/(?:\r?\n){2,}/).filter((x) => /[^ \t\r\n]/.test(x)).length + (/(?:\r?\n){2,}$/.test(pick.raw.slice(0, at)) || at === 0 ? 1 : 0);
        await t.go(`${route}#S03`, { wait: "main article [data-p]", state: "attached" });
        const want = await blockOf(page, p);
        if (!want) throw new FlowError("no block for the passage", { expected: `a block holding paragraph ${p}`, actual: "none", file: PROSE });
        await until(() => inView(page, `[id="${want}"]`, { minTop: -40, maxFrac: 0.5 }), `passage 3 (${want}) at the top of the screen`, { timeout: 8000 });
      }
    },
  },
  {
    id: "audit-continue-reading", rows: ["1.4", "11.7"], title: "A1a-29 — a remembered place in a prose chapter is offered on /books and in the book's contents, never as a broken chip on /read",
    async run(t) {
      const { page } = t;
      const f = proseFiles(t).find((x) => x.c.n != null && !headingOnly(x.c) && paragraphs(fileOf(t, x.code, x.c.id)?.full_chapter_text ?? "").length > 20);
      if (!f) throw new SkipFlow("no numbered prose chapter of more than 20 paragraphs");
      const key = `b:${f.code}/${f.c.id}`, place = { id: "p15", label: `Chapter ${f.c.n}`, title: `${bare(f.c.title)} — ${f.book.title}`, t: Date.now() };
      await t.go("/books", { wait: "main h1" });
      await page.evaluate(([k, v]) => { const all = JSON.parse(localStorage.getItem("vani-reader-pos") ?? "{}"); all[k] = v; localStorage.setItem("vani-reader-pos", JSON.stringify(all)); }, [key, place]);
      await t.go("/books", { wait: "main h1" });
      const href = `/books/${f.code}/${f.c.id}#p15`;
      await page.locator(`main a[href="${href}"]`).first().waitFor({ timeout: 8000 }).catch(() => { throw new FlowError("no Continue reading chip on /books", { expected: href, actual: "none", file: PROSE }); });
      await t.go(`/books/${f.code}`, { wait: "main ol a" });
      t.expect(await page.locator(`main ol a[href="${href}"]`).count() === 1, "the contents row of the chapter leading to the remembered paragraph", "absent", PROSE);
      await t.go("/read", { wait: "main h1" });
      const bad = await page.locator('main a[href*="b:"], main a[href*="#v-p"]').count();
      t.expect(bad === 0, "no chip for a prose place on /read (the verse books' page)", `${bad} broken chip(s)`, LIB);
      t.step("open it without the address: the place is offered");
      await t.go(`/books/${f.code}/${f.c.id}`, { wait: "main article [data-p]" });
      const offer = page.getByRole("status").filter({ hasText: "You stopped reading at paragraph" });
      await offer.waitFor({ timeout: 8000 });
      await offer.getByRole("button", { name: "Continue from there" }).click();
      await until(async () => { const id = await blockOf(page, 15); return id && inView(page, `[id="${id}"]`, { minTop: -40, maxFrac: 0.5 }); }, "paragraph 15 at the top of the screen", { timeout: 8000 });
    },
  },
  {
    id: "audit-chapter-address", rows: ["11.7"], title: "A1a-07 — a chapter under another book's code or in small letters is sent on to its own address; an unknown chapter or book says so",
    async run(t) {
      const { page } = t;
      const ch = t.need("chapter");
      const other = ["SB", "CC", "BG"].filter((b) => b !== ch.book).map((b) => t.index(`public/index/verses/toc/${b}.json`)?.groups?.[0]?.divisions?.[0]).find(Boolean);
      if (!other) throw new SkipFlow("no second verse book in the index");
      const otherBook = other.key.split("_")[0];
      t.step(`open ${other.key} under the code ${ch.book}`);
      await t.go(`/read/${ch.book}/${other.key}`, { wait: null });
      await page.waitForURL(`**/read/${otherBook}/${other.key}`, { timeout: 10_000 });
      const crumbs = await page.locator("main nav").first().innerText().catch(() => "");
      t.expect(!fold(crumbs).includes(fold(ch.book === "BG" ? "Bhagavad" : ch.book)), `the breadcrumb of ${otherBook}`, crumbs.replace(/\s+/g, " "), CHAPTER);
      await t.go(`/read/${ch.book}/${ch.key.toLowerCase()}`, { wait: null });
      await page.waitForURL(`**/read/${ch.book}/${ch.key}`, { timeout: 10_000 });
      await t.go(`/read/${ch.book.toLowerCase()}`, { wait: null });
      await page.waitForURL(new RegExp(`/read/${ch.book}$`), { timeout: 10_000 });
      t.allow(/verses\/ch\/[A-Z]+_999\.json/);
      await t.go(`/read/${ch.book}/${ch.book}_999`, { wait: null });
      await heading(page, "Chapter not found", "“Chapter not found”");
      await t.go("/read/QQ", { wait: null });
      await heading(page, "Book not found", "“Book not found”");
    },
  },
  {
    id: "audit-chapter-hash", rows: ["1.4"], desktop: true, title: "A1a-17 — a verse chapter goes to an address changed while it is open, a minimap jump reaches the address, a verse inside a grouped text opens that text",
    async run(t) {
      const { page } = t;
      const ch = t.need("chapter");
      if (ch.verses.length < 24) throw new SkipFlow("a chapter of 24 texts or more is needed");
      const route = `/read/${ch.book}/${ch.key}`;
      await t.go(`${route}#v-${ch.verses[12]}`, { wait: `#v-${ch.verses[12]}`, state: "attached" });
      await until(() => inView(page, `#v-${ch.verses[12]}`, { minTop: -60, maxFrac: 0.5 }), `${ch.verses[12]} at the top`, { timeout: 8000 });
      t.step(`change the address to #v-${ch.verses[4]}`);
      await page.evaluate((h) => { location.hash = h; }, `#v-${ch.verses[4]}`);
      await until(() => inView(page, `#v-${ch.verses[4]}`, { minTop: -60, maxFrac: 0.5 }), `${ch.verses[4]} at the top after the address changed`, { timeout: 8000 });
      t.step(`minimap: ${ch.verses[20]}`);
      await page.locator(`aside [data-cell="${ch.verses[20]}"]`).click();
      await until(() => new URL(page.url()).hash === `#v-${ch.verses[20]}`, `the address #v-${ch.verses[20]} after the minimap jump`, { timeout: 6000 });
      /* a text that holds several verses, and a verse inside it */
      const toc = t.index(`public/index/verses/toc/${ch.book}.json`);
      let grouped = null;
      for (const d of (toc?.groups ?? []).flatMap((g) => g.divisions)) {
        const vs = t.index(`public/index/verses/ch/${d.key}.json`)?.verses ?? [];
        const s = vs.find((v) => /[–-](\d+)$/.test(v.label));
        if (s) { const end = Number(/[–-](\d+)$/.exec(s.label)[1]), start = Number(s.id.split("_").pop()); if (end > start) { grouped = { key: d.key, id: s.id, inside: `${s.id.split("_").slice(0, -1).join("_")}_${start + 1}` }; break; } }
      }
      if (grouped) {
        await t.go(`/read/${ch.book}/${grouped.key}#v-${grouped.inside}`, { wait: `#v-${grouped.id}`, state: "attached" });
        await until(() => inView(page, `#v-${grouped.id}`, { minTop: -60, maxFrac: 0.5 }), `the text ${grouped.id} for #v-${grouped.inside}`, { timeout: 8000 });
      }
    },
  },
  {
    id: "audit-front-matter", rows: ["11.7"], title: "A1a-30 — the texts before the Gītā's chapters: listed on its contents, chapter 1 leads back to them, the last leads on to chapter 1",
    async run(t) {
      const { page } = t;
      const books = t.index("public/index/books.json") ?? [];
      const fm = books.find((b) => /_FRONT_MATTER$/.test(b.code));
      if (!fm) throw new SkipFlow("no front matter of a verse book in books.json");
      const book = fm.code.replace(/_FRONT_MATTER$/, "");
      const first = t.index(`public/index/verses/toc/${book}.json`)?.groups?.[0]?.divisions?.[0];
      if (!first) throw new SkipFlow(`no contents for ${book}`);
      const texts = fm.chapters.filter((c) => !headingOnly(c));
      await t.go(`/read/${book}`, { wait: "main h1" });
      const listed = await page.locator("section[aria-labelledby='before-chapters'] a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(JSON.stringify(listed) === JSON.stringify(texts.map((c) => `/books/${fm.code}/${c.id}`)), `the ${texts.length} texts before the chapters listed in order`, listed.join(" "), TOC);
      /* the book's reading plan offered under its title (request of timeplace-places, A3b-17): the Gītā a chapter a day */
      if (book === "BG") {
        const n = (t.index("public/index/verses/toc/BG.json")?.groups ?? []).flatMap((g) => g.divisions).length;
        const plan = await page.locator('main header a[href^="/journeys/"]').first().getAttribute("href").catch(() => null);
        t.expect(plan === `/journeys/bhagavad-gita-in-${n}-days`, `the reading plan /journeys/bhagavad-gita-in-${n}-days offered on /read/BG`, plan, TOC);
      }
      const last = texts[texts.length - 1];
      await t.go(`/read/${book}/${first.key}`, { wait: "main article[data-vid]" });
      const prev = await page.locator('main a[rel="prev"]').first().getAttribute("href");
      t.expect(prev === `/books/${fm.code}/${last.id}`, `“Previous” on ${first.key}: ${last.title}`, prev, CHAPTER);
      await t.go(`/books/${fm.code}/${last.id}`, { wait: "main article [data-p]" });
      const next = await page.locator('main a[rel="next"]').first().getAttribute("href");
      t.expect(next === `/read/${book}/${first.key}`, `“Next” on ${last.title}: ${first.key}`, next, PROSE);
    },
  },
  {
    id: "audit-verse-grid-contrast", rows: ["10.3"], desktop: true, title: "A9b-09 — the numbers of the chapter's verse grid keep 4.5:1 on their tint in all three themes",
    async run(t) {
      const { page } = t;
      /* the chapter of the Bhāgavatam (else the Gītā) whose most cited text is cited most: the strongest tints */
      let best = null;
      for (const b of ["SB", "BG"]) {
        for (const d of (t.index(`public/index/verses/toc/${b}.json`)?.groups ?? []).flatMap((g) => g.divisions).slice(0, 40)) {
          const top = Math.max(0, ...(t.index(`public/index/verses/ch/${d.key}.json`)?.verses ?? []).map((v) => v.cites));
          if (!best || top > best.top) best = { key: d.key, book: b, top };
        }
        if (best) break;
      }
      if (!best) throw new SkipFlow("no chapter index");
      for (const theme of ["dark", "light", "sepia"]) {
        await t.go(`/read/${best.book}/${best.key}`, { wait: "aside [data-cell]" });
        await page.evaluate((th) => { const k = "vani-prefs"; const cur = JSON.parse(localStorage.getItem(k) || "{}"); cur.state = { ...(cur.state || {}), theme: th }; localStorage.setItem(k, JSON.stringify(cur)); }, theme);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("aside [data-cell]").first().waitFor();
        await until(() => page.evaluate((th) => document.documentElement.classList.contains(th), theme), `the ${theme} theme`);
        await sleep(400);      // the cells' colour transition
        const r = await lowestContrast(page, "aside [data-cell]:not([aria-current])");
        t.expect(r.low >= 4.5, `every verse number of ${best.key} at 4.5:1 or more (${theme})`, `${r.low}:1 at ${r.at}`, CHAPTER);
      }
    },
  },
  {
    id: "audit-prose-figures", rows: ["11.7"], title: "A10c-03 — /books and the prose card of /read give the same number of chapters, counted as books.json counts them",
    async run(t) {
      const { page } = t;
      const books = t.index("public/index/books.json") ?? [];
      if (!books.length) throw new SkipFlow("public/index/books.json is missing");
      const chapters = books.reduce((s, b) => s + new Set(b.chapters.filter((c) => !headingOnly(c) && c.n != null).map((c) => c.n)).size, 0);
      const files = books.reduce((s, b) => s + b.chapters.length, 0);
      const m = t.index("public/index/manifest.json");
      const want = m?.prose?.chapters ?? chapters;
      await t.go("/books", { wait: "main h1" });
      /* the figures come with books.json, a moment after the heading */
      await until(async () => (await page.locator("main header").first().innerText()).replace(/\s+/g, " ").includes(`${nf(want)} chapters`), `“${nf(want)} chapters” on /books`, { timeout: 8000 });
      const note = (await page.locator("main").innerText()).replace(/\s+/g, " ");
      t.expect(note.includes(`${nf(files)} files`), `the ${nf(files)} files of the source named on /books`, "absent", PROSE);
      await t.go("/read", { wait: "main h1" });
      const card = page.locator('main a[href="/books"]').first();
      await until(async () => (await card.innerText()).includes(`${nf(want)} chapters`), `“${nf(want)} chapters” on the prose card of /read`, { timeout: 8000 });
    },
  },
  {
    id: "audit-phone-targets", rows: ["1.1"], title: "A1a-22 — on a phone the heat map of a book is a picture (no 16 px links) and a chapter's verse labels are 44 px targets",
    async run(t) {
      const { page } = t;
      const ch = t.need("chapter");
      await page.setViewportSize({ width: 375, height: 760 });
      const many = ["SB", "CC", "BG"].find((b) => ((t.index(`public/index/verses/toc/${b}.json`)?.groups ?? []).flatMap((g) => g.divisions).length > 6));
      if (many) {
        await t.go(`/read/${many}`, { wait: "main h1" });
        const links = await page.locator("section[aria-label='Citation heat map'] a").evaluateAll((as) => as.filter((a) => a.getBoundingClientRect().width > 0).length);
        t.expect(links === 0, "no link in the heat map at 375 px", `${links} links`, TOC);
      }
      await t.go(`/read/${ch.book}/${ch.key}`, { wait: "main article[data-vid]" });
      const small = await page.locator("main article[data-vid] header a").evaluateAll((as) => as.slice(0, 8).map((a) => Math.round(a.getBoundingClientRect().height)).filter((h) => h > 0 && h < 44));
      t.expect(small.length === 0, "the verse labels and links of the chapter 44 px high at 375 px", small.join(", "), CHAPTER);
      t.metric("chapter", here(page));
    },
  },
  {
    id: "audit-library-shift", rows: ["11.7"], title: "A1a-03 — /read and a book's title page do not move when their figures come in late: the figure tiles of a card are laid out by the card's width, never by the figures; a title page waits for the index that names its next chapter",
    async run(t) {
      const { page } = t;
      if (t.browser && t.browser !== "chromium") throw new SkipFlow("layout-shift entries are measured in Chromium only");
      /* layout shifts without input, summed from the first paint (the finding's measure) */
      await page.addInitScript(() => {
        window.__shift = 0;
        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shift += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* not Chromium */ }
      });
      const late = (re) => page.route(re, async (r) => { await sleep(700); await r.continue(); });
      const shift = async () => { await sleep(2500); return page.evaluate(() => window.__shift); };
      /* /read with the manifest held back: the cards are drawn with a dash per figure, then the figures come in */
      await late(/\/index\/manifest\.json/);
      await t.go("/read", { wait: "main h1" });
      await until(async () => !(await page.locator("main [aria-busy]").count()), "the figures of /read", { timeout: 10000 });
      const a = await shift();
      t.metric("read", Math.round(a * 10000) / 10000);
      t.expect(a < 0.02, "a layout shift under 0.02 on /read when the figures come in late", a.toFixed(4), LIB);
      await page.unroute(/\/index\/manifest\.json/);
      /* a title page of a prose book (a file that holds only a heading) with books.json held back */
      const f = proseFiles(t).find((x) => headingOnly(x.c) && x.c.id.startsWith(`${x.code}_`) && x.book.chapters.some((c) => !headingOnly(c)));
      if (!f) return;
      await late(/\/index\/books\.json/);
      await t.go(`/books/${f.code}/${f.c.id}`, { wait: "main h1" });   // a new document: the sum starts again at 0
      const b = await shift();
      t.metric("title page", `${f.code}/${f.c.id} ${Math.round(b * 10000) / 10000}`);
      t.expect(b < 0.02, `a layout shift under 0.02 on /books/${f.code}/${f.c.id} when the index comes in late`, b.toFixed(4), PROSE);
    },
  },
];
