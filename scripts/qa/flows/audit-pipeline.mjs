/* The audit of 6 December 2026, package pipeline — the coverage pages (/pipeline/**) and the knowledge-file pages
 * (/stage4/:kind/:id) with their raw-file viewer.
 * - The raw-file viewer never shows, copies or downloads an e-mail address (A8b-02); Download saves the text the viewer
 *   holds, so it needs no second request (A15-13); a file with nothing withheld downloads exactly as the mirror holds it.
 * - A knowledge-file page names its text as the reading page does (A6b-12), and its tab carries the date of a talk or a
 *   letter (A10a-10); "Study notes" only where the notes hold something (A6a-21); a song with no file planned says so
 *   everywhere (A6a-29).
 * - The list of a collection is a table for assistive technology (A9b-15), "Nothing matches" a search in another script
 *   (A6a-17), finds a date as the rows show it (A6a-18); /stage4 and /stage4/<kind> lead to the coverage pages (A6a-28);
 *   the technical details say files and texts apart (A6a-20).
 * Ids come from the generated indexes and the stage 4 mirror on disk, never written here. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SkipFlow, nf, until } from "./lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const RAW = "src/features/pipeline/RawJson.tsx", ITEM = "src/features/pipeline/Stage4ItemPage.tsx", LIST = "src/features/pipeline/ItemsTable.tsx";
const MAINT = "src/features/pipeline/Maintainers.tsx", ROUTES = "src/features/pipeline/routes.tsx";
/** the broad detector of scripts/check_stage4_privacy.mjs: anything shaped like an e-mail address */
const EMAIL = /[^\s"@＠﹫][@＠﹫][^\s"@＠﹫]*?\.\p{L}/u;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dateWords = (d) => { const [y, m, day] = d.slice(0, 10).split("-").map(Number); return !m ? String(y) : day ? `${day} ${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`; };
const NOTES_KEYS = ["chunks", "concepts", "claims", "cites", "questions", "analogies", "refuted", "instructions", "stories", "chains"];

/** The first letter file of the mirror that names its supplier by an e-mail address (none: skip). */
function letterWithAddress() {
  const dir = path.join(ROOT, "data/stage4/kg_extracted_v10_letters");
  if (!fs.existsSync(dir)) return null;
  const re = /"input_file_supplied_by"\s*:\s*"[^"]*@/;
  for (const name of fs.readdirSync(dir).sort()) {
    const text = fs.readFileSync(path.join(dir, name), "utf8");
    if (text.includes("supplied_by") && re.test(text)) return { id: name.replace(/_kg_v\d+_claude\.json$/, ""), name };
  }
  return null;
}

/** Every item of one kind's detail shards: [id, item, partCols]. */
function* detailItems(t, kind) {
  const dir = path.join(ROOT, "public/index/stage4/detail", kind);
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).sort()) {
    const sh = t.index(`public/index/stage4/detail/${kind}/${f}`);
    for (const [id, it] of Object.entries(sh?.items ?? {})) yield [id, it, sh.partCols];
  }
}

/** Open the raw viewer of the first file on the page, three levels deep; returns the text of <main>. */
async function openRaw(t) {
  const { page } = t;
  t.step("View raw JSON");
  await page.locator("main").getByRole("button", { name: "View raw JSON" }).first().click();
  await page.locator("main").getByRole("button", { name: /Copy JSON/ }).first().waitFor({ timeout: 20_000 });
  await page.locator("main").getByLabel("Expand").first().selectOption("3");
  await page.waitForTimeout(300);
  return page.locator("main").innerText();
}

async function download(t) {
  const { page } = t;
  t.step("Download");
  const btn = page.locator("main").getByRole("button", { name: "Download" }).first();
  const [dl] = await Promise.all([page.waitForEvent("download"), btn.click()]);
  return { name: dl.suggestedFilename(), text: fs.readFileSync(await dl.path(), "utf8") };
}

export default [
  {
    id: "15.4-raw-withheld", rows: ["15.4"], permissions: ["clipboard-read", "clipboard-write"],
    title: "Raw-file viewer: an e-mail address is withheld on screen, in Copy and in Download; a file with none downloads as mirrored",
    async run(t) {
      const { page } = t;
      const f = letterWithAddress();
      if (!f) throw new SkipFlow("no stage 4 letter file with a supplier's address in data/stage4");
      await t.go(`/stage4/t/${f.id}`);
      const shown = await openRaw(t);
      t.expect(!EMAIL.test(shown), "no e-mail address on the page", "one is shown", RAW);
      t.expect(shown.includes('"[withheld]"'), 'the withheld value shown as "[withheld]"', shown.slice(0, 200), RAW);
      const note = await page.locator('main p[role="note"]').allInnerTexts();
      t.expect(note.some((n) => /withheld here, in Copy and in Download/.test(n)), "a note that an address is withheld", JSON.stringify(note), RAW);
      t.step("Copy JSON");
      await page.locator("main").getByRole("button", { name: /Copy JSON/ }).first().click();
      const clip = await until(async () => { const s = await page.evaluate(() => navigator.clipboard.readText()); return s.length > 100 ? s : null; }, "the copied file");
      t.expect(!EMAIL.test(clip), "no e-mail address in the copied text", "one is copied", RAW);
      const dl = await download(t);
      t.expect(dl.name === f.name, `the download named ${f.name}`, dl.name, RAW);
      t.expect(!EMAIL.test(dl.text), "no e-mail address in the downloaded file", "one is saved", RAW);
      let parsed = null; try { parsed = JSON.parse(dl.text); } catch { /* reported below */ }
      t.expect(parsed?.source_record?.input_file_trace?.input_file_supplied_by === "[withheld]", "the download still JSON, the supplier withheld", String(parsed?.source_record?.input_file_trace?.input_file_supplied_by), RAW);
      t.expect(dl.text === clip, "Copy and Download give the same text", `${clip.length} / ${dl.text.length} characters`, RAW);

      /* a verse file without any at sign: downloaded byte for byte as the mirror holds it */
      const v = t.need("verse");
      const file = path.join(ROOT, "data/stage4/kg_extracted_v8", `${v.id}_kg_v8_claude.json`);
      if (!fs.existsSync(file)) return t.warn(`no stage 4 file for ${v.id}: control skipped`);
      const disk = fs.readFileSync(file, "utf8");
      if (/[@＠﹫]/.test(disk)) return t.warn(`${v.id} holds an at sign: control skipped`);
      await t.go(`/stage4/v/${v.id}`);
      await openRaw(t);
      t.expect((await page.locator('main p[role="note"]').allInnerTexts()).every((n) => !/withheld/.test(n)), "no withheld note for a file without an address", "a note", RAW);
      const dv = await download(t);
      t.expect(dv.text === disk, "the download identical to the mirrored file", `${dv.text.length} of ${disk.length} characters`, RAW);
    },
  },
  {
    id: "15.4-names", rows: ["15.4"], title: "Knowledge-file pages: the reading page's name, the date in the tab, one full stop after an id",
    async run(t) {
      const { page } = t;
      const rows = t.index("public/index/stage4/lectures.json"); t.need("coverage");
      /* two talks with the same title on different days: two different tabs, each with its date */
      const seen = new Map(); let pair = null;
      rows.cols.id.forEach((id, i) => {
        const title = rows.label?.[i], d = rows.date?.[i];
        if (pair || !title || !d || !/^\d{4}-\d{2}-\d{2}$/.test(d) || d.endsWith("-00")) return;
        const o = seen.get(title);
        if (o && o.d !== d) pair = [o, { id, d, title }]; else if (!o) seen.set(title, { id, d, title });
      });
      if (pair) {
        const tabs = [];
        for (const x of pair) {
          await t.go(`/stage4/l/${x.id}`);
          const want = `${x.title} · ${dateWords(x.d)} · Extraction coverage`;
          tabs.push(await until(async () => { const s = await page.title(); return s.startsWith(want) ? s : null; }, `the tab “${want} — …”`));
        }
        t.expect(tabs[0] !== tabs[1], "two talks of one title, two tabs", tabs.join(" | "), ITEM);
      } else t.warn("no two dated talks share a title");
      /* a file that holds two verses carries both in its name */
      let ranged = null;
      for (const [id, it] of detailItems(t, "v")) if (it.e) { ranged = { id, e: it.e }; break; }
      if (ranged) {
        await t.go(`/stage4/v/${ranged.id}`);
        const h1 = (await page.locator("main h1").first().innerText()).trim();
        t.expect(h1.endsWith(`–${ranged.e}`), `the heading of ${ranged.id} to end in “–${ranged.e}”`, h1, ITEM);
      } else t.warn("no verse file holds a range");
      /* a chapter whose title carries a number, and a front-matter piece named by its section */
      const prose = t.index("public/index/stage4/prose.json");
      const numbered = prose.cols.id.map((id, i) => [id, prose.label?.[i] ?? ""]).find(([, l]) => /^\d+\.\s+\S/.test(l));
      if (numbered) {
        await t.go(`/stage4/b/${numbered[0]}`);
        const h1 = (await page.locator("main h1").first().innerText()).trim();
        t.expect(h1 === numbered[1].replace(/^\d+\.\s*/, "").trim(), `“${numbered[1]}” without its number`, h1, ITEM);
      }
      const front = prose.cols.id.map((id, i) => [id, prose.label?.[i] ?? ""]).find(([id, l]) => /_(FOREWORD|PREFACE|INTRO)/.test(id) && l && !/^\d/.test(l));
      if (front) {
        await t.go(`/stage4/b/${front[0]}`);
        const h1 = (await page.locator("main h1").first().innerText()).trim();
        t.expect(h1 === front[1] && h1 !== front[0], `the heading “${front[1]}”, not the id`, h1, ITEM);
      }
      /* an id that ends in a full stop is not followed by a second one */
      const dotted = rows.cols.id.find((id) => id.endsWith("."));
      if (dotted) {
        await t.go(`/stage4/l/${dotted}`);
        // the line under the heading: "Talk · 2 July 1976 · <id>. All 8 segments …" (the source path below ends "..json" by right)
        const lede = await page.locator("main").getByText(/^Talk · /).first().innerText();
        t.expect(lede.includes(dotted) && !lede.includes(`${dotted}.`), `“${dotted}” followed by one full stop`, lede.slice(0, 200), ITEM);
      }
    },
  },
  {
    id: "15.4-notes", rows: ["15.4"], title: "Knowledge-file pages: no “Study notes” for a file that holds nothing; a song with no file planned says so",
    async run(t) {
      const { page } = t; t.need("coverage");
      let empty = null;
      for (const kind of ["t", "b", "l"]) {
        for (const [id, it, cols] of detailItems(t, kind)) {
          const present = it.p.filter((p) => p[1] !== 0);
          if (it.same || !present.length) continue;
          if (present.every((p) => NOTES_KEYS.every((k) => !p[cols.indexOf(k)]))) { empty = { kind, id }; break; }
        }
        if (empty) break;
      }
      if (empty) {
        await t.go(`/stage4/${empty.kind}/${empty.id}`);
        await page.locator("main").getByText(/^No study notes: its knowledge files? holds? no concepts/).first().waitFor({ timeout: 15_000 });
        t.expect(await page.locator("main").getByRole("link", { name: "Study notes" }).count() === 0, `no “Study notes” link on ${empty.id}`, "a link", ITEM);
      } else t.warn("no text whose files hold nothing for the study notes");
      const song = t.index("public/index/stage4/missing.json")?.collections?.songs?.excluded?.[0];
      if (!song) return t.warn("no song without a planned file");
      await t.go(`/stage4/s/${song}`);
      const text = await page.locator("main").innerText();
      t.expect(text.includes("none: no knowledge file is planned for this song") && text.includes("No study notes: none are planned for this song."),
        "the card to say that no file is planned", text.slice(0, 300), ITEM);
      t.expect(!/none yet|have not been extracted yet/.test(text), "no “none yet” on a song with no file planned", "found", ITEM);
    },
  },
  {
    id: "15.3-list", rows: ["15.3"], title: "Coverage list: a table for assistive technology; another script matches nothing; a date found as shown",
    async run(t) {
      const { page } = t; t.need("coverage");
      const rows = t.index("public/index/stage4/letters.json");
      await t.go("/pipeline/letters", { wait: 'main [role="table"] [role="row"] [role="cell"]' });
      /* what a screen reader is given: the table owns rows (through row groups and plain wrappers) and nothing else */
      const wrong = await page.locator('main [role="table"]').first().evaluate((table) => {
        const bad = [];
        const owned = (el) => {
          for (const c of el.children) {
            const role = c.getAttribute("role");
            const focusable = c.tabIndex >= 0 && !role;
            if (!role && !focusable && ![...c.attributes].some((a) => a.name.startsWith("aria-"))) owned(c);
            else if (role === "rowgroup") owned(c);
            else if (role !== "row") bad.push(`${c.tagName.toLowerCase()}[role=${role}]${focusable ? "[tabindex]" : ""}`);
          }
        };
        owned(table);
        return bad;
      });
      t.expect(wrong.length === 0, "only rows and row groups inside the table", wrong.slice(0, 3).join(", "), LIST);
      const search = page.locator("main").getByRole("searchbox").first();
      t.step("search “कृष्ण”");
      await search.fill("कृष्ण");
      await page.locator("main").getByText("Nothing matches").first().waitFor({ timeout: 10_000 });
      const i = rows.cols.id.findIndex((id, k) => /^\d{4}-\d{2}-\d{2}$/.test(rows.date?.[k] ?? "") && !rows.date[k].endsWith("-00"));
      if (i < 0) return t.warn("no fully dated letter");
      const words = dateWords(rows.date[i]);
      t.step(`search “${words}”`);
      await search.fill(words);
      await page.locator(`main [role="row"] a[href$="/${encodeURIComponent(rows.cols.id[i])}"], main [role="row"] a[href$="/${rows.cols.id[i]}"]`).first().waitFor({ timeout: 10_000 });
    },
  },
  {
    id: "15.3-addresses", rows: ["15.3"], title: "Short addresses lead to the coverage pages; technical details name files and texts apart",
    async run(t) {
      const { page } = t; t.need("coverage");
      await t.go("/stage4");
      await until(() => new URL(page.url()).pathname === "/pipeline", "/stage4 to open /pipeline");
      await t.go("/stage4/l");
      await until(() => new URL(page.url()).pathname === "/pipeline/lectures", "/stage4/l to open /pipeline/lectures");
      const s = t.index("public/index/stage4/summary.json");
      const c = s.collections.lectures;
      if (!c.flagged?.empty || !c.empty) return t.warn("no empty files in the talks, or an index without `flagged`");
      await t.go("/pipeline#maintainers", { wait: "main #maintainers-title" });
      const want = `${nf(c.empty)} ${c.empty === 1 ? "file" : "files"} in ${nf(c.flagged.empty)} ${c.flagged.empty === 1 ? "talk" : "talks"}`;
      const links = await until(async () => {
        const l = await page.locator('main a[href*="/pipeline/lectures?fl=empty"]').evaluateAll((as) => as.map((a) => a.textContent.trim()));
        return l.length ? l : null;
      }, "the link to the empty talks", { timeout: 15_000 });
      t.expect(links.includes(want), `the link “${want}”`, links.join(" | "), MAINT);
      await t.go("/pipeline/lectures?fl=empty#list", { wait: 'main [role="status"]' });
      const status = await until(async () => { const s_ = await page.locator('main [role="status"]').first().innerText(); return /^\d/.test(s_) ? s_ : null; }, "the count of the list");
      t.expect(status.startsWith(`${nf(c.flagged.empty)} of`), `the list to hold ${nf(c.flagged.empty)} talks`, status, ROUTES);
    },
  },
];
