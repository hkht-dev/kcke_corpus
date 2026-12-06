/* The audit of 6 December 2026, package provenance — About (/about), What's new (/whats-new), the source browser
 * (/source/**) and Data files (/open-data).
 * The rule of these pages (finding A10c-02): every figure comes from the data, never typed in. Each figure is drawn
 * with data-fig="<what it counts>" data-value="<exact value>" (src/features/provenance/figures.tsx, <Fig>), each date,
 * time or commit with data-fig-text + data-value, and ids and names carry data-id. The figure flows compare every
 * marked figure with the generated indexes on disk, by a rule written here for each key (a key without a rule fails:
 * a new figure needs its rule), and fail on a number a reader sees that is not marked.
 * Also: the source browser refuses addresses outside the mirror (A6a-19), offers only what works for a missing file
 * (A6a-15), leads from a song file to its page (A6a-04), keeps the folder filter on Back (A6a-30), has real tabs
 * (A6a-13), whole-row targets on phones (A6a-23, A6a-36); Data files names every family of files on disk (A6a-07,
 * A6a-32) and its code blocks take the keyboard focus; every region that scrolls on /open-data, /embed and
 * /knowledge/review can be scrolled with the keyboard (A9b-17, flow audit-prov-scroll-keys).
 * Ids come from the generated indexes (t.need, t.index), never written here. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nf, until } from "./lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ABOUT = "src/features/provenance/About.tsx", NEWS = "src/features/provenance/WhatsNew.tsx";
const SRC = "src/features/provenance/SourceBrowser.tsx", OPEN = "src/features/provenance/OpenData.tsx";
const compact = (n) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
/** The UTC day of an ISO time: the pages date everything in UTC (a commit of 02:00 +05:30 belongs to the day before). */
const utcDay = (iso) => (iso ? new Date(Date.parse(iso)).toISOString().slice(0, 10) : null);
/** Names that hold a digit and are not figures: "stage 4", "stage-3", "SHA-256", the tier codes. */
const NAMES = [/\bstage[ -]?[34]\b/gi, /\bSHA-?256\b/gi, /\b(?:P0[A-D]|D1|A1|S5)\b/g];

/** Every marked figure and fact under `scope`, and every number a reader sees there that is not marked. */
async function collect(page, scope = "main") {
  return page.locator(scope).first().evaluate((root) => {
    const figs = [...root.querySelectorAll("[data-fig]")].map((el) => ({
      k: el.getAttribute("data-fig"), v: el.hasAttribute("data-value") ? Number(el.getAttribute("data-value")) : null,
      text: el.textContent.trim(), pending: el.hasAttribute("data-pending"), entry: el.closest("[data-entry]")?.getAttribute("data-entry") ?? null,
    }));
    const facts = [...root.querySelectorAll("[data-fig-text]")].map((el) => ({
      k: el.getAttribute("data-fig-text"), v: el.getAttribute("data-value"), text: el.textContent.trim(), entry: el.closest("[data-entry]")?.getAttribute("data-entry") ?? null,
    }));
    // the box of the pipeline package on a source file page (src/features/pipeline/embeds.tsx Stage4Pair) is its own
    const skip = (el) => el.closest("[data-fig],[data-fig-text],[data-id],code,pre,kbd,svg,nav,input,textarea,[aria-hidden='true'],.sr-only,section[aria-label^='This source file and the knowledge file']");
    const loose = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || skip(el) || (el.checkVisibility && !el.checkVisibility())) continue;
      const s = n.textContent;
      for (const m of s.matchAll(/\d+(?:[.,]\d+)*/g)) loose.push({ num: m[0], before: s.slice(Math.max(0, m.index - 12), m.index), after: s.slice(m.index + m[0].length, m.index + m[0].length + 12) });
    }
    return { figs, facts, loose };
  });
}

/** A number that is part of a name is not a figure: inside a file name or id (LTR_19470712_…, BG_2_13.json,
 *  kg_extracted_v10_…: a letter, "_" or "/" touches it) or one of the NAMES. */
function isName({ num, before, after }) {
  if (/[A-Za-z_/]$/.test(before) || /^[A-Za-z_/]/.test(after)) return true;
  const s = before + num + after, a = before.length, b = a + num.length;
  return NAMES.some((re) => [...s.matchAll(re)].some((m) => m.index <= a && m.index + m[0].length >= b));
}

/** The shown text of a fact: a commit by its first 7 characters, a time as HH:MM UTC, a date with its day and year. */
function factText(k, v, text) {
  if (/commit$/i.test(k)) return text === String(v).slice(0, 7);
  if (/^\d+$/.test(String(v))) return text.includes(nf(Number(v))) || text.includes(compact(Number(v)));
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(v))) return text.includes(String(v));
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return text.includes(String(v));
  if (/\.time$/.test(k)) return text === `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
  return text.includes(String(d.getUTCFullYear())) && new RegExp(`\\b0?${d.getUTCDate()}\\b`).test(text);
}

/** Compare everything collected with the rules: E (figures: key → value, a list of allowed values, or a function of the
 *  entry the figure sits in) and T (facts, the same). */
function check(t, got, E, T, file) {
  const pending = got.figs.filter((f) => f.pending).map((f) => f.k);
  t.expect(!pending.length, "every figure drawn with its value", `still “—”: ${pending.join(", ")}`, file);
  for (const f of got.figs) {
    const rule = typeof E[f.k] === "function" ? E[f.k](f.entry) : E[f.k];
    t.expect(rule != null, `a rule in scripts/qa/flows/audit-provenance.mjs for the figure “${f.k}” (each figure is checked against the data)`, `no rule; the page shows ${f.v}`, file);
    t.expect([].concat(rule).includes(f.v), `${f.k} = ${[].concat(rule).join(" or ")} (from the data)`, f.v, file);
    if (/^years?\.|\.year$/.test(f.k)) t.expect(f.text === String(f.v), `the year ${f.k} written as ${f.v}`, f.text, file);
    else t.expect(f.text === nf(f.v) || f.text === compact(f.v), `${f.k} written as ${nf(f.v)} or ${compact(f.v)}`, f.text, file);
  }
  for (const x of got.facts) {
    const rule = typeof T[x.k] === "function" ? T[x.k](x.entry) : T[x.k];
    t.expect(rule != null, `a rule in scripts/qa/flows/audit-provenance.mjs for the fact “${x.k}”`, `no rule; the page shows ${x.v}`, file);
    t.expect([].concat(rule).map(String).includes(String(x.v)), `${x.k} = ${rule} (from the data)`, x.v, file);
    t.expect(factText(x.k, x.v, x.text), `${x.k} shown as its value says (${x.v})`, x.text, file);
  }
  const typed = got.loose.filter((l) => !isName(l)).map((l) => `“…${l.before}${l.num}${l.after}…”`);
  t.expect(!typed.length, "no number on the page that is not drawn from the data (marked data-fig / data-fig-text / data-id)", typed.slice(0, 4).join(" · "), file);
}

/** What a generator writes while it runs (sem.tmp/, x.json.tmp, .hidden) is not a family of files. */
const TEMP = /\.tmp$|^\./;
const readJSON = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); } catch { return null; } };

/** Rules for /about, from the same files the page reads. */
function aboutRules(t) {
  const m = t.index("public/index/manifest.json"), st = t.index("public/index/stats.json");
  const people = t.index("public/index/people.json") ?? [], places = t.index("public/index/places.json") ?? [];
  const cov = t.index("public/index/stage4/summary.json"), figs = t.index("public/index/figures.json");
  const fig = (k) => figs?.figures?.[k]?.value;
  const c = m.counts;
  const dated = Object.values(st.byYear).reduce((s, y) => s + (y.letters ?? 0), 0);
  const noDate = c.letters - dated;
  const E = {
    "counts.verses": c.verses, "counts.lectures": c.lectures, "counts.letters": c.letters, "counts.bookChapters": c.bookChapters,
    "counts.files": c.files, "counts.words": c.words, "counts.qa": c.qa,
    "years.first": m.years[0], "years.last": m.years[1], verseBooks: m.verseBooks.length, proseBooks: m.proseBooks.length,
    "songs.files": c.songs ?? fig("songs") ?? cov?.collections?.songs?.stage3Files,
    "songs.words": c.songWords ?? fig("wordsSongs") ?? st.songs?.words,
    "songs.stanzas": st.songs?.stanzas, "songs.authors": st.songs?.authors, "songs.songbooks": st.songs?.songbooks,
    "words.lectures": st.wordsByCollection?.lectures, "words.letters": st.wordsByCollection?.letters,
    // as the letters page counts them (A10c-02): people who received a letter, places a letter was written from
    "letters.recipients": people.filter((p) => p.letters > 0).length, "letters.places": places.filter((p) => p.letters > 0).length,
    "letters.noDate": noDate, "letters.yearOnly": st.quality.undatedLetters - noDate, "letters.unresolvedReplies": st.quality.unresolvedReplies,
    "kg.files": cov?.totals.stage4Files, "kg.covered": cov?.totals.complete, "kg.sources": cov?.totals.stage3Files, "kg.waiting": cov?.totals.none,
    "kg.songsWaiting": cov?.collections?.songs?.none,
    "tier.S5": st.songs?.authority?.S5,
    // files, and beside them what a reader counts: recordings (A10c-13), chapters of the prose books (A10c-03)
    "talks.recordings": fig("talks"), "prose.chapters": m.prose?.chapters, "prose.books": m.prose?.books,
  };
  for (const b of m.verseBooks) Object.assign(E, { [`verseBook.${b.book}.verses`]: b.verses, [`verseBook.${b.book}.divisions`]: b.divisions, [`verseBook.${b.book}.words`]: b.words });
  for (const b of m.proseBooks) Object.assign(E, { [`proseBook.${b.code}.chapters`]: b.chapters, [`proseBook.${b.code}.numbered`]: b.numbered });
  for (const [k, n] of Object.entries(st.authority ?? {})) E[`tier.${k}`] = n;
  for (const [k, n] of Object.entries(st.verification ?? {})) E[`verification.${k}`] = n;
  for (const [k, n] of Object.entries(st.songs?.verification ?? {})) E[`songs.verification.${k}`] = n;
  const T = {
    "source.commit": m.source.commit, "source.commitDate": utcDay(m.source.commitDate), "index.generatedAt": utcDay(m.generatedAt),
    "kg.commit": cov?.source?.commit,
  };
  return { E, T, m, people };
}

/** Rules for /whats-new: both change logs and the source each generated layer records of itself. */
function newsRules(t) {
  const m = t.index("public/index/manifest.json");
  const L3 = t.index("public/index/changelog.json") ?? [], L4 = t.index("public/index/changelog_stage4.json") ?? [];
  const state = t.index("public/index/build_state.json") ?? {};
  const cov = t.index("public/index/stage4/summary.json");
  const byKey = new Map([...L3.map((e) => [`texts:${e.syncedAt}`, e]), ...L4.map((e) => [`knowledge:${e.syncedAt}`, e])]);
  const of = (fn) => (entry) => { const e = byKey.get(entry); return e ? fn(e) : null; };
  const E = {
    syncs: L3.length + L4.length, "texts.total": L3[0]?.total ?? m.counts.files, "knowledge.total": L4[0]?.total, "counts.files": m.counts.files,
    "entry.total": of((e) => e.total), "entry.added": of((e) => e.added), "entry.changed": of((e) => e.changed), "entry.removed": of((e) => e.removed),
    "entry.added.listed": of((e) => e.samples.added.length), "entry.changed.listed": of((e) => e.samples.changed.length), "entry.removed.listed": of((e) => e.samples.removed.length),
    "samples.listed": of((e) => [e.samples.added.length, e.samples.changed.length, e.samples.removed.length]),
  };
  for (const e of [...L3, ...L4]) for (const [folder, n] of Object.entries(e.byFolder ?? {})) for (const kind of ["added", "changed", "removed"]) {
    const k = `entry.${kind}.${folder}`; const prev = E[k];
    E[k] = (entry) => (byKey.get(entry) === e ? (n?.[kind] ?? 0) : typeof prev === "function" ? prev(entry) : null);
  }
  const T = {
    "texts.syncedAt": L3[0]?.syncedAt ?? m.generatedAt, "texts.syncedAt.time": L3[0]?.syncedAt, "texts.commit": L3[0]?.commit || m.source.commit,
    "knowledge.syncedAt": L4[0]?.syncedAt, "knowledge.syncedAt.time": L4[0]?.syncedAt, "knowledge.commit": L4[0]?.commit,
    "entry.syncedAt": of((e) => e.syncedAt), "entry.syncedAt.time": of((e) => e.syncedAt), "entry.commit": of((e) => e.commit),
    "entry.commitDate": of((e) => utcDay(e.commitDate)), "index.generatedAt": utcDay(m.generatedAt),
  };
  for (const e of [...L3, ...L4]) for (const u of e.unexpected ?? []) {
    const k = `unexpected.${u.kind}`; const prev = T[k];
    T[k] = (entry) => (byKey.get(entry) === e ? u.say : typeof prev === "function" ? prev(entry) : null);
  }
  // each generated layer by the record of its own source: the layer's own files where it keeps one, else
  // build_state.json `from` (scripts/build_all.py); what each reads mirrors the `inputs` of build_all.py
  const kgm = readJSON("public/kg/manifest.json"), sem = t.index("public/index/sem/manifest.json");
  const READS = { index: { texts: "*" }, songs: { texts: ["songs"] }, graph: { texts: "*" }, coverage: { texts: "*", knowledge: "*" },
    kg: { texts: "*", knowledge: "*" }, search: { texts: "*" }, sem: { texts: "*" } };
  const own = { index: { at: m.generatedAt, c: { texts: m.source.commit } }, coverage: cov && { at: cov.generatedAt, c: cov.source?.commit ? { knowledge: cov.source.commit } : {} },
    kg: kgm && { at: kgm.generatedAt, c: kgm.source?.commit ? { knowledge: kgm.source.commit } : {} }, sem: sem?.built && { at: sem.built, c: {} } };
  const logs = { texts: [...L3].sort((a, b) => Date.parse(b.syncedAt) - Date.parse(a.syncedAt)), knowledge: [...L4].sort((a, b) => Date.parse(b.syncedAt) - Date.parse(a.syncedAt)) };
  const touches = (e, reads) => (reads === "*" ? e.added + e.changed + e.removed > 0 : !e.byFolder ? null : reads.some((f) => { const c = e.byFolder[f]; return !!c && (c.added ?? 0) + (c.changed ?? 0) + (c.removed ?? 0) > 0; }));
  const judge = (mir, commit, reads) => {
    const log = logs[mir];
    if (!log.length) return "none";
    if (commit === log[0].commit) return "current";
    const i = log.findIndex((e) => e.commit === commit);
    if (i < 0) return "none";
    const later = log.slice(0, i).map((e) => touches(e, reads));
    return later.includes(true) ? "older" : later.includes(null) ? "none" : "current";
  };
  const status = {}, layers = [];
  for (const [k, reads] of Object.entries(READS)) {
    const rec = state[k], o = own[k];
    if (!o && !rec) continue;
    const c = { ...(rec?.from ?? {}), ...(o?.c ?? {}) };
    const have = Object.keys(reads).filter((x) => c[x]);
    if (o?.at) T[`layer.${k}.at`] = o.at;
    for (const x of have) T[`layer.${k}.${x}.commit`] = c[x];
    if (have.length) {
      const res = have.map((x) => judge(x, c[x], reads[x]));
      status[k] = res.includes("older") ? "older" : res.includes("none") ? "none" : "current";
    } else if (o?.at && Object.keys(reads).length === 1 && reads.texts) {
      status[k] = !logs.texts.length ? "none" : Date.parse(o.at) >= Date.parse(logs.texts[0].syncedAt) ? "current" : "older";
    } else continue;
    layers.push(k);
  }
  return { E, T, L3, L4, state, status, layers };
}

/** Wait until the figures under `scope` are drawn: at least `min`, none pending, and every key of `need` present. */
const settled = (t, need, min = 1) => until(async () => {
  const got = await collect(t.page);
  const keys = new Set([...got.figs.map((f) => f.k), ...got.facts.map((f) => f.k)]);
  return got.figs.length >= min && got.figs.every((f) => !f.pending) && need.every((k) => keys.has(k)) ? got : null;
}, `the figures (${need.join(", ")}) drawn`, { timeout: 25_000 });

export default [
  {
    id: "audit-prov-about-figures", rows: ["11.8"], title: "About: every figure is the data's — 1,803 recipients and 87 places as the letters page counts them, the five collections, the knowledge layer (A10c-02)",
    async run(t) {
      const { E, T, m, people } = aboutRules(t);
      await t.go("/about", { wait: "main h1" });
      const got = await settled(t, ["counts.verses", "letters.recipients", "letters.places", "letters.noDate", "songs.files", "kg.files", "tier.P0A", "source.commit"], 40);
      check(t, got, E, T, ABOUT);
      const rec = got.figs.find((f) => f.k === "letters.recipients");
      t.expect(rec.v !== m.counts.people || people.every((p) => p.letters > 0), "the recipients of letters, not every person of the library", rec.v, ABOUT);
      const tiles = ["counts.verses", "counts.lectures", "counts.letters", "counts.bookChapters", "songs.files"].map((k) => got.figs.find((f) => f.k === k)?.v ?? 0);
      const sum = tiles.reduce((s, n) => s + n, 0);
      const said = /add up to the files of the mirror/.test(await t.page.locator("main").innerText());
      t.expect(said === (sum === m.counts.files), `“add up” said only when ${tiles.join(" + ")} = ${m.counts.files}`, `said: ${said}, sum ${sum}`, ABOUT);
    },
  },
  {
    id: "audit-prov-whatsnew-figures", rows: ["9.2"], title: "What's new: both change logs in one list, every count and date the record's, each layer of generated data with its build time (A6a-03, A10c-26)",
    async run(t) {
      const { E, T, L3, L4, status, layers } = newsRules(t);
      await t.go("/whats-new", { wait: "main h1" });
      const want = L3.length + L4.length;
      const need = ["syncs", "texts.total", ...(L4.length ? ["knowledge.total", "knowledge.syncedAt"] : []),
        ...layers.flatMap((k) => Object.keys(T).filter((x) => x.startsWith(`layer.${k}.`)))];
      const got = await settled(t, need, 3);
      check(t, got, E, T, NEWS);
      const rows = await t.page.locator("main [data-layer]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-layer"), e.getAttribute("data-status"), e.textContent.replace(/\s+/g, " ")]));
      for (const [k, st, text] of rows) t.expect(st === status[k], `the layer “${k}” ${status[k]} (its own source record against the last sync)`, `${st}: ${text.slice(0, 120)}`, NEWS);
      t.expect(rows.map((r) => r[0]).join() === layers.join(), `the layers with a record of their own: ${layers.join(", ")}`, rows.map((r) => r[0]).join(", "), NEWS);
      const entries = await t.page.locator("main [data-entry]").evaluateAll((els) => els.map((e) => e.getAttribute("data-entry")));
      t.expect(entries.length === want, `${want} syncs listed (${L3.length} of the texts, ${L4.length} of the knowledge files)`, entries.length, NEWS);
      const times = entries.map((e) => Date.parse(e.split(":").slice(1).join(":")));
      t.expect(times.every((x, i) => i === 0 || times[i - 1] >= x), "newest first, both mirrors in one list", entries.slice(0, 4).join(" · "), NEWS);
      if (L4.length) {
        const kg = t.page.locator(`main [data-entry="knowledge:${L4[0].syncedAt}"]`);
        t.expect((await kg.count()) === 1, `the knowledge sync of ${L4[0].syncedAt}`, "not listed", NEWS);
        t.expect(/AI-extracted, pending review/.test(await kg.innerText()), "the knowledge entry carries “AI-extracted, pending review”", (await kg.innerText()).slice(0, 120), NEWS);
      }
    },
  },
  {
    id: "audit-prov-source-figures", rows: ["9.1"], title: "Source browser: folder counts, the mirror's commit and a file's size and keys are the data's; the filter survives Back (A6a-05, A6a-30)",
    async run(t) {
      const { page } = t;
      const m = t.index("public/index/manifest.json"), tree = t.index("public/index/files.json");
      const letter = t.need("letter");
      const listing = t.index("public/index/files/letters.json");
      const rel = `letters/${letter.id}.json`;
      const raw = fs.readFileSync(path.join(ROOT, "public/corpus/stage3", rel), "utf8"), json = JSON.parse(raw);
      const totals = Object.fromEntries(tree.dirs.map((d) => [`tree.${d.path || "_root"}.files`, d.totalFiles]));
      const q = letter.id.split("_").slice(2, -1).join(" ").toLowerCase();
      const f = q.trim().toLowerCase().replace(/[\s-]+/g, "_");
      const names = listing.files.map((x) => (Array.isArray(x) ? x[0] : x.name ?? x));
      const E = { ...totals, "dir.files": names.length, "dir.shown": [names.length, names.filter((n) => n.toLowerCase().includes(f)).length] };
      const T = {
        "source.commit": m.source.commit, "source.commitDate": utcDay(m.source.commitDate),
        "file.bytes": Buffer.byteLength(raw), "file.keys": Array.isArray(json) ? json.length : Object.keys(json).length,
        "file.remainingChars": () => null,
      };
      await t.go("/source", { wait: "main h1" });
      check(t, await settled(t, ["tree._root.files", "source.commit"]), E, T, SRC);
      t.step(`filter the letters by “${q}”`);
      await t.go(`/source/letters?q=${encodeURIComponent(q)}`, { wait: 'main [role="list"][aria-label="Files"]' });
      const shown = names.filter((n) => n.toLowerCase().includes(f)).length;
      const got = await until(async () => { const g = await collect(page); return g.figs.find((x) => x.k === "dir.shown")?.v === shown ? g : null; }, `${shown} letters shown for “${q}”`, { timeout: 15_000 });
      check(t, got, E, T, SRC);
      t.step(`open ${letter.id}.json`);
      await page.locator(`main [role="listitem"] a[href$="/source/${rel}"]`).first().click();
      await page.waitForURL(`**/source/${rel}`);
      const file = await settled(t, ["file.bytes", "file.keys"], 0);
      check(t, { ...file, figs: file.figs }, E, { ...T, "file.remainingChars": file.facts.find((x) => x.k === "file.remainingChars")?.v ?? null }, SRC);
      t.step("Back");
      await page.goBack();
      await page.waitForURL(/\/source\/letters\?q=/);
      const box = page.getByRole("searchbox", { name: "Filter this folder" }).or(page.locator('main input[aria-label="Filter this folder"]')).first();
      await until(async () => (await box.inputValue()) === q, `the filter “${q}” still in its box`, { timeout: 8000 });
      await until(async () => (await collect(page)).figs.find((x) => x.k === "dir.shown")?.v === shown, `${shown} letters still shown`, { timeout: 8000 });
      if (t.mobile) {
        t.step("a file row is one 44 px target on a phone (A6a-23, A6a-36)");
        const row = page.locator('main [role="listitem"]').first();
        const b = await row.boundingBox();
        t.expect(b && b.height >= 44, "a row at least 44 px high", b?.height, SRC);
        const hit = await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el?.closest("a")?.getAttribute("href") ?? el?.tagName; }, [b.x + b.width / 2, b.y + b.height - 6]);
        t.expect(/\/source\/letters\//.test(String(hit)), "the lower part of the row opens the file", hit, SRC);
      }
    },
  },
  {
    id: "audit-prov-source-refuses", rows: ["9.1"], title: "Source browser: “..” and encoded slashes in the address are refused before any fetch; a missing file offers only “Browse” (A6a-19, A6a-15)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const s4 = t.index("public/index/stage4/summary.json")?.report?.stage4?.folders ?? {};
      const [folder, info] = Object.entries(s4).find(([, x]) => x.collection === "verses") ?? ["kg_extracted_v8", { suffix: "_kg_v8_claude.json" }];
      const asked = [];
      page.on("request", (r) => asked.push(new URL(r.url()).pathname));
      const crafted = [
        `/source/..%2Fstage4%2F${folder}%2F${v.id}${info.suffix}`,
        "/source/..%2F..%2Fkg%2Fmanifest.json",
        "/source/verses/..%2F..%2F..%2Findex%2Fstats.json",
      ];
      for (const url of crafted) {
        asked.length = 0;
        await t.go(url, { wait: "main h1" });
        const h1 = (await page.locator("main h1").first().innerText()).trim();
        t.expect(h1 === "No such file in the mirror", `“No such file in the mirror” for ${url}`, h1, SRC);
        t.expect(!/shown unaltered/i.test(await page.locator("main").innerText()), "nothing presented as a source file", "“Source file · shown unaltered”", SRC);
        const out = asked.filter((p) => !p.startsWith("/source/") && (/^\/corpus\/stage4\//.test(p) || /\.\.|%2e%2e/i.test(p)));
        t.expect(!out.length, "no request outside the mirror", out.join(", "), SRC);
      }
      const book = v.id.split("_")[0];
      const missing = `verses/${book}/${v.id}_0.json`;
      t.allow(new RegExp(`${v.id}_0\\.json`));
      await t.go(`/source/${missing}`, { wait: "main h1" });
      await until(async () => (await page.locator("main h1").first().innerText()).trim() === "No such file in the mirror", `“No such file in the mirror” for ${missing}`, { timeout: 15_000 });
      for (const name of [/Open rendered page/, /Download original/, /Raw URL/]) {
        t.expect((await page.locator("main").getByRole("link", { name }).count()) === 0, `no “${name.source}” for a file that is not there`, "offered", SRC);
      }
      t.expect((await page.locator("main").getByRole("link", { name: `Browse verses/${book}` }).count()) === 1, `“Browse verses/${book}”`, "missing", SRC);
    },
  },
  {
    id: "audit-prov-source-songs", rows: ["9.1", "13.1"], title: "Source browser: the songs folder is described, and a song file leads to its reading page (A6a-04)",
    async run(t) {
      const { page } = t; const s = t.need("song");
      await t.go("/source", { wait: 'main a[href$="/source/songs"]' });
      const row = page.locator('main a[href$="/source/songs"]').first();
      t.expect(/Songs of the ācāryas/.test(await row.innerText()), "the songs folder with its description", (await row.innerText()).replace(/\s+/g, " "), SRC);
      await t.go(`/source/songs?q=${encodeURIComponent(s.id)}`, { wait: 'main [role="list"][aria-label="Files"]' });
      const read = page.locator(`main a[aria-label="Read ${s.id}"]`);
      await read.first().waitFor();
      t.expect((await read.first().getAttribute("href"))?.endsWith(`/songs/${s.id}`), `“Read” leads to /songs/${s.id}`, await read.first().getAttribute("href"), SRC);
      await t.go(`/source/songs/${s.id}.json`, { wait: "main h1" });
      const open = page.locator("main").getByRole("link", { name: /Open rendered page/ }).first();
      await open.waitFor();
      t.expect((await open.getAttribute("href"))?.endsWith(`/songs/${s.id}`), `“Open rendered page” leads to /songs/${s.id}`, await open.getAttribute("href"), SRC);
    },
  },
  {
    id: "audit-prov-source-tabs", rows: ["9.1"], desktop: true, title: "Source file: Tree / Raw text are tabs with panels, moved between with the arrow keys (A6a-13); Download original saves the exact bytes",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const rel = `verses/${v.id.split("_")[0]}/${v.id}.json`;
      await t.go(`/source/${rel}`, { wait: 'main [role="tab"]' });
      const tabs = page.locator('main [role="tablist"] [role="tab"]');
      t.expect((await tabs.count()) === 2, "two tabs", await tabs.count(), SRC);
      const first = tabs.nth(0), second = tabs.nth(1);
      const panelOf = async (tab) => page.locator(`#${await tab.getAttribute("aria-controls")}`);
      t.expect((await (await panelOf(first)).getAttribute("role")) === "tabpanel", "the selected tab controls a tab panel", await first.getAttribute("aria-controls"), SRC);
      await first.focus();
      t.step("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await until(async () => (await second.getAttribute("aria-selected")) === "true", "“Raw text” selected by the arrow key");
      t.expect(await second.evaluate((el) => el === document.activeElement), "the focus on “Raw text”", "elsewhere", SRC);
      const panel = await panelOf(second);
      await until(async () => (await panel.isVisible()) && (await panel.innerText()).includes(v.id), "the raw text panel with the file's text");
      const pre = panel.locator("pre").first();
      t.expect((await pre.getAttribute("tabindex")) === "0", "the raw text can be scrolled with the keyboard (tabindex 0)", await pre.getAttribute("tabindex"), SRC);
      t.step("Download original");
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15_000 }), page.getByRole("link", { name: "Download original" }).first().click()]);
      const saved = await dl.path();
      const want = fs.readFileSync(path.join(ROOT, "public/corpus/stage3", rel));
      t.expect(dl.suggestedFilename() === `${v.id}.json` && Buffer.compare(fs.readFileSync(saved), want) === 0, `${v.id}.json saved byte for byte (the bytes the page received, no second request: A15-13)`, `${dl.suggestedFilename()}, ${fs.statSync(saved).size} bytes`, SRC);
    },
  },
  {
    id: "audit-prov-open-data", rows: ["9.4"], title: "Data files: every family of files on disk has its card, optional files only when present, a card fetches for real, code blocks take the focus (A6a-07, A6a-32, A9b-17)",
    async run(t) {
      const { page } = t;
      await t.go("/open-data", { wait: "main [data-path]" });
      const figs = await settled(t, ["counts.files"]);
      check(t, { figs: figs.figs.filter((f) => f.k === "counts.files"), facts: [], loose: [] }, { "counts.files": t.index("public/index/manifest.json").counts.files }, {}, OPEN);
      // the optional files: shown when the data says they are there (the manifest of the generator that writes them, the
      // review file that names the critical list) — the page never asks for a file that may answer 404
      const m = t.index("public/index/manifest.json"), review = readJSON("public/kg/review.json");
      const optional = [["public/index/figures.json", "/index/figures.json", m.counts.songs !== undefined], ["public/index/unresolved.json", "/index/unresolved.json", m.counts.songs !== undefined],
        ["public/index/source_notes.json", "/index/source_notes.json", m.counts.songs !== undefined],
        ["public/kg/review_critical.json", "/kg/review_critical.json", !!review?.critical?.file]];
      // the full record of a sync (index/changes/…): shown when a change-log entry names one (its detail), with the newest as the example
      const detail = [...(readJSON("public/index/changelog.json") ?? []), ...(readJSON("public/index/changelog_stage4.json") ?? [])]
        .filter((e) => e?.detail).sort((a, b) => String(b.syncedAt).localeCompare(String(a.syncedAt)))[0]?.detail;
      optional.push([`public/index/${detail}`, "/index/changes/{mirror}-{time}.json", !!detail]);
      const there = optional.filter(([, , on]) => on).map(([, p]) => p);
      await until(async () => { const p = await page.locator("main [data-path]").evaluateAll((els) => els.map((e) => e.getAttribute("data-path"))); return p.includes("/kg/manifest.json") && there.every((x) => p.includes(x)); }, `the cards${there.length ? ` of ${there.join(", ")}` : ""}`, { timeout: 10_000 });
      const paths = await page.locator("main [data-path]").evaluateAll((els) => els.map((e) => e.getAttribute("data-path")));
      for (const [f, p, on] of optional) {
        t.expect(paths.includes(p) === on, `a card for ${p} exactly when the data says it is there (${on})`, paths.includes(p) ? "shown" : "not shown", OPEN);
        if (on) t.expect(fs.existsSync(path.join(ROOT, f)), `${f} on disk, as the data says`, "missing", OPEN);
      }
      const res = paths.map((p) => new RegExp(`^${p.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\\?\{[^}]+\\?\}/g, "[^/]+")}$`));
      const covered = (p) => res.some((re) => re.test(p));
      const under = (p) => paths.some((x) => x.startsWith(p));
      const left = [];
      for (const [disk, web] of [["public/index", "/index"], ["public/kg", "/kg"]]) {
        for (const d of fs.readdirSync(path.join(ROOT, disk), { withFileTypes: true })) {
          if (TEMP.test(d.name)) continue;
          const p = `${web}/${d.name}`;
          if (d.isDirectory() ? !under(`${p}/`) : !covered(p)) left.push(p);
        }
      }
      // the folders whose files the page names one by one
      for (const [disk, web] of [["public/index/songs", "/index/songs"], ["public/index/network", "/index/network"], ["public/index/stage4", "/index/stage4"], ["public/index/dict", "/index/dict"], ["public/kg/concepts", "/kg/concepts"]]) {
        if (!fs.existsSync(path.join(ROOT, disk))) continue;
        for (const d of fs.readdirSync(path.join(ROOT, disk), { withFileTypes: true })) {
          if (TEMP.test(d.name)) continue;
          const p = `${web}/${d.name}`;
          if (d.isDirectory() ? !under(`${p}/`) : !covered(p)) left.push(p);
        }
      }
      t.expect(!left.length, "a card for every family of data files on disk", `none for ${left.slice(0, 6).join(", ")}`, OPEN);
      t.step("Try it — manifest.json");
      const card = page.locator('main li:has([data-path="/index/manifest.json"])').first();
      await card.getByRole("button", { name: "Try it" }).click();
      await until(async () => /\b200\b/.test(await card.innerText()), "the answer 200 under the card", { timeout: 15_000 });
      const pres = await page.locator("main pre").evaluateAll((els) => els.map((e) => e.getAttribute("tabindex")));
      t.expect(pres.length > 0 && pres.every((x) => x === "0"), "every code block can be scrolled with the keyboard (tabindex 0)", pres.join(","), OPEN);
      const region = card.locator('[role="region"]');
      t.expect((await region.count()) >= 1 && (await region.first().getAttribute("tabindex")) === "0", "the answer can be scrolled with the keyboard", await region.count(), OPEN);
    },
  },
  {
    // A9b-17 (axe rule scrollable-region-focusable, WCAG 2.1.1) on the three pages it named; runs on desktop and phone
    id: "audit-prov-scroll-keys", rows: ["10.3"], title: "Every region that scrolls on /open-data, /embed and /knowledge/review takes the keyboard focus or holds a control (A9b-17)",
    async run(t) {
      const { page } = t;
      const FILES = { "/open-data": OPEN, "/embed": "src/features/embed/EmbedPage.tsx, Configurator.tsx", "/knowledge/review": "src/features/kg/atlas/ReviewPage.tsx" };
      for (const [route, file] of Object.entries(FILES)) {
        await t.go(route, { wait: "main h1" });
        // drawn: no skeleton or spinner left in the page (the review page reads its report after the heading)
        await until(async () => (await page.locator("main .skeleton, main .animate-spin, main [aria-busy='true']").count()) === 0, `${route} drawn`, { timeout: 20_000 });
        // the closed lists that scroll once opened: open them, so they are judged too
        await page.locator("main details:not([open]) > summary").evaluateAll((els) => els.forEach((s) => s.parentElement.setAttribute("open", "")));
        const bad = await page.evaluate(() => {
          const FOC = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,iframe,summary,[contenteditable="true"],[tabindex]:not([tabindex="-1"])';
          const out = [];
          for (const el of document.querySelectorAll("main *")) {
            const s = getComputedStyle(el);
            const sx = /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
            const sy = /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
            if (!(sx || sy)) continue;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) continue;
            if (el.tabIndex >= 0 && el.hasAttribute("tabindex") || el.querySelector(FOC)) continue;
            out.push(`<${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}">`);
          }
          return out;
        });
        t.expect(!bad.length, `${route}: every region that scrolls can be scrolled with the keyboard`, bad.join(" "), file);
      }
    },
  },
];
