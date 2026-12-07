/* Audit build, packages talks-ui, reader-books and kg-catalogs (requests of kg-generator, A10b-36 and A10e-03): a statement of
 * the knowledge layer opens a talk and a prose chapter at the sentence it rests on (?mark= with the segment / passage, the
 * words painted, not inserted); a catalogue entry is picked by its stage 4 id and still by the hash older links carry; a
 * pick that names nothing says so; an entry shows the words of the source it rests on on request. Every id comes from the
 * files on disk (public/index, public/kg — only read), never written in here. */
import { SkipFlow, sleep, until } from "./lib.mjs";

const TALK = "src/features/lectures/LecturePage.tsx", FIND = "src/features/lectures/find.ts", PROSE = "src/features/reader/Prose.tsx";
const VIEW = "src/features/kg/panel/kgview.ts", LIB = "src/features/kg/catalogs/lib.ts", EXPLORER = "src/features/kg/catalogs/Explorer.tsx", PARTS = "src/features/kg/catalogs/parts.tsx";

/** The painted passage: its text, and where its top stands in the window. */
const painted = (page) => page.evaluate(() => {
  const h = globalThis.CSS?.highlights?.get("talk-find");
  const r = h ? [...h][0] : null;
  if (!r) { const s = window.getSelection(); return s && s.rangeCount && String(s) ? { text: String(s), top: s.getRangeAt(0).getBoundingClientRect().top, vh: innerHeight, inside: null } : null; }
  return { text: r.toString(), top: r.getBoundingClientRect().top, vh: innerHeight, inside: r.startContainer.parentElement?.closest("section[data-seg]")?.getAttribute("data-seg") ?? null };
});
const foldW = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** A talk whose knowledge file has a part after the first with a passage in Śrīla Prabhupāda's words (not a speaker's line). */
function talkUnit(t) {
  for (const l of (t.index("public/index/lectures.json") ?? []).slice(0, 600)) {
    if (!l?.id || l.dupOf) continue;
    const u = t.index(`public/kg/unit/l/${l.id}.json`);
    const part = u?.parts?.find((p) => p.seg >= 2 && Array.isArray(p.ps) && p.ps.some((x) => Array.isArray(x) && !x[2] && String(x[1]).length > 40 && !/…/.test(String(x[1]).slice(0, 40))));
    if (part) return { id: l.id, seg: part.seg };
  }
  throw new SkipFlow("no talk in the digest on disk with a passage after its first part");
}
/** A prose chapter whose knowledge file has a passage in a part after the first. */
function chapterUnit(t) {
  for (const b of t.index("public/index/books.json") ?? []) {
    for (const c of b?.chapters ?? []) {
      const u = t.index(`public/kg/unit/b/${c.id}.json`);
      const part = u?.parts?.find((p) => p.seg >= 2 && Array.isArray(p.ps) && p.ps.some((x) => Array.isArray(x) && String(x[1]).length > 40 && !/…/.test(String(x[1]).slice(0, 40))));
      if (part) return { code: b.code, id: c.id, seg: part.seg, words: part.ps.find((x) => String(x[1]).length > 40 && !/…/.test(String(x[1]).slice(0, 40)))[1] };
    }
  }
  throw new SkipFlow("no prose chapter in the digest on disk with a passage after its first part");
}

export default [
  {
    id: "audit-talk-mark", rows: ["14.6", "4.2"], title: "A10b-36 — a statement's place in a talk opens the talk at the sentence it rests on, painted inside its segment; words not there leave the page at the segment",
    async run(t) {
      const { page } = t; const u = talkUnit(t);
      const seg = `S${String(u.seg).padStart(2, "0")}`;
      await t.go(`/knowledge/unit/l/${u.id}`, { wait: "main li" });
      const btn = page.locator("main li").getByRole("button", { name: /In the text/ });
      let href = null;
      t.step(`“In the text” on a statement of part ${u.seg}`);
      for (let i = 0, n = await btn.count(); i < n && !href; i++) {
        const b = btn.nth(i);
        await b.scrollIntoViewIfNeeded();
        await b.click();
        const a = page.locator(`[id="${await b.getAttribute("aria-controls")}"] figcaption a`);
        await a.waitFor();
        const h = await a.getAttribute("href");
        if (h?.endsWith(`#${seg}`) && h.includes("?mark=")) { href = h; await a.click(); }
      }
      t.expect(!!href, `a place link of part ${u.seg} carrying ?mark= and #${seg}`, "none", VIEW);
      const words = foldW(decodeURIComponent(new URL(href, t.base).searchParams.get("mark") ?? "")).replace(/^[^:]{1,40}: /, "");
      await page.waitForURL((x) => new URL(x).pathname === `/lectures/${u.id}`);
      let p = null;
      await until(async () => !!(p = await painted(page)), "the passage painted", { timeout: 15_000 });
      await sleep(600);
      p = await painted(page);
      t.expect(p && foldW(p.text).startsWith(words.slice(0, 20)), `the passage's first words painted (“${words.slice(0, 40)}…”)`, p?.text?.slice(0, 60) ?? "nothing", FIND);
      t.expect(p.inside === null || p.inside === String(u.seg), `the words found inside segment ${u.seg}`, `segment ${p.inside}`, TALK);
      t.expect(p.top > 40 && p.top < p.vh * 0.6, "the painted words in view, below the header", `top ${Math.round(p.top)} of ${p.vh}`, TALK);
      t.step("words that are not in the talk");
      await t.go(`/lectures/${u.id}?mark=${encodeURIComponent("words that this talk does not contain anywhere")}#${seg}`, { wait: "main section[data-seg]", state: "attached" });
      await until(async () => { const top = await page.evaluate((s) => document.getElementById(s)?.getBoundingClientRect().top ?? 9999, seg); return top > 0 && top < 260; }, `segment ${u.u ?? u.seg} at the top, as without ?mark=`, { timeout: 15_000 });
      await sleep(500);
      t.expect(!(await painted(page)), "nothing painted", (await painted(page))?.text ?? "", FIND);
    },
  },
  {
    id: "audit-chapter-mark", rows: ["11.7", "14.6"], title: "A10b-36 — a chapter passage with ?mark= opens the prose chapter at those words, painted; words not there leave it at the passage",
    async run(t) {
      const { page } = t; const u = chapterUnit(t);
      const seg = `S${String(u.seg).padStart(2, "0")}`;
      let w = String(u.words).split("…")[0].replace(/\s+/g, " ").trim();
      if (w.length > 120) w = w.slice(0, 120).replace(/\s+\S*$/, "");
      await t.go(`/books/${u.code}/${u.id}?mark=${encodeURIComponent(w)}#${seg}`, { wait: "main article [data-p]", state: "attached" });
      let p = null;
      await until(async () => !!(p = await painted(page)), "the passage painted", { timeout: 15_000 });
      await sleep(600);
      p = await painted(page);
      t.expect(p && foldW(p.text).startsWith(foldW(w).slice(0, 20)), `the passage's first words painted (“${w.slice(0, 40)}…”)`, p?.text?.slice(0, 60) ?? "nothing", PROSE);
      t.expect(p.top > 40 && p.top < p.vh * 0.6, "the painted words in view, below the header", `top ${Math.round(p.top)} of ${p.vh}`, PROSE);
      t.step("words that are not in the chapter");
      await t.go(`/books/${u.code}/${u.id}?mark=${encodeURIComponent("words that this chapter does not contain anywhere")}#${seg}`, { wait: "main article [data-p]", state: "attached" });
      await sleep(1500);
      t.expect(!(await painted(page)), "nothing painted", (await painted(page))?.text ?? "", PROSE);
    },
  },
  {
    id: "audit-catalog-pick", rows: ["14.5"], title: "A10e-03 — a catalogue entry is picked by its stage 4 id and by the older hash; a pick that names nothing says so; the words it rests on open on request",
    async run(t) {
      const { page } = t;
      const index = t.index("public/kg/catalog/stories/index.json");
      const shard = (index?.shards ?? []).filter((s) => s?.key && s.n > 10).sort((a, b) => a.n - b.n)[0];
      if (!shard) throw new SkipFlow("no catalogue of stories on disk");
      const items = t.index(`public/kg/catalog/stories/${shard.key}.json`) ?? [];
      const it = items.find((x) => x?.id && Array.isArray(x.at) && x.title && Array.isArray(x.src));
      if (!it) throw new SkipFlow("the stories on disk carry no ids and passages yet (kg-generator)");
      t.step(`open the entry by its id ${it.id}`);
      await t.go(`/knowledge/stories/${shard.key}?pick=${encodeURIComponent(it.id)}`, { wait: "main section[aria-label^='Selected']" });
      const spot = page.locator("main section[aria-label^='Selected']");
      t.expect((await spot.innerText()).includes(it.title.slice(0, 30)), `the entry “${it.title.slice(0, 40)}” drawn`, (await spot.innerText()).slice(0, 80), EXPLORER);
      const fig = spot.locator("figure[data-source-words]");
      await fig.first().waitFor({ timeout: 5_000 });
      const words = (await fig.first().locator("blockquote").innerText()).trim();
      t.expect(foldW(words).includes(foldW(it.at[1]).slice(-30)), "the words of the source shown at once in the spotlight", words.slice(0, 60), PARTS);
      const save = spot.getByRole("button", { name: /^Save/ }).first();
      t.step("save it");
      await save.click();
      const saved = await page.evaluate(() => localStorage.getItem("vani-saved") ?? Object.keys(localStorage).map((k) => localStorage.getItem(k)).join("|"));
      t.expect(saved.includes(`stories:${it.id}`), `saved under the stage 4 id (stories:${it.id})`, saved.slice(0, 200), PARTS);
      await save.click();   // unsave again: the test leaves nothing behind
      // the older key: cyrb53 of source and title, as rowsOf computed it before
      const old = await page.evaluate(([s0, s1, s2, title]) => {
        const str = `${s0}|${s1}|${s2 ?? ""}|${title}`;
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
      }, [it.src[0], it.src[1], it.src[2], it.title]);
      t.step(`open the same entry by the older key ${old}`);
      await t.go(`/knowledge/stories/${shard.key}?pick=${old}`, { wait: "main section[aria-label^='Selected']" });
      t.expect((await spot.innerText()).includes(it.title.slice(0, 30)), "the same entry found by the older key", (await spot.innerText()).slice(0, 80), LIB);
      t.step("a pick that names no entry");
      await t.go(`/knowledge/stories/${shard.key}?pick=${encodeURIComponent(`${it.id}_GONE_999`)}`, { wait: "main h1" });
      const gone = page.locator("main section[aria-label='Entry not found']");
      await gone.waitFor({ timeout: 15_000 });
      t.expect(/no longer in the catalogue/.test(await gone.innerText()), "“This entry is no longer in the catalogue”", (await gone.innerText()).slice(0, 80), EXPLORER);
      t.step("the list: the words open on request");
      await t.go(`/knowledge/stories/${shard.key}`, { wait: "main article" });
      const toggle = page.locator("main article").getByRole("button", { name: /The words of the source it rests on/ }).first();
      await toggle.waitFor({ timeout: 10_000 });
      t.expect((await toggle.getAttribute("aria-expanded")) === "false", "closed in the list until asked for", await toggle.getAttribute("aria-expanded"), PARTS);
      await toggle.click();
      const f2 = page.locator(`[id="${await toggle.getAttribute("aria-controls")}"] figure[data-source-words]`);
      await f2.waitFor();
      const face = await f2.locator("blockquote").evaluate((q) => getComputedStyle(q).fontFamily);
      t.expect(/Serif/.test(face), "the words in the reading face", face, PARTS);
    },
  },
];
