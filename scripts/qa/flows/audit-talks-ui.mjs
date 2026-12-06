/* Audit build, package talks-ui — what a reader of the talks would notice if a fault of the audit came back: the questions
 * of a talk on its page, on /qa and in the Question atlas (A2a-22, A10b-08, A10b-38), /qa for one talk, one place and one person (A10b-07,
 * A3b-18), "More about this talk" from anywhere in a long talk (A13-09, A13-23), the sticky bar under the header with
 * every button inside it (A13-11, A9b-23), an unknown talk asked for once (A2a-06), the occasion journey and the scoped
 * search from the talks list (A3b-17, A4a-36), and the print-outs of a talk and a letter (A12-13). Every id comes from
 * t.need(...) or from the index files on disk (public/index/*.json, only read), never written in here. */
import { SkipFlow, here, inView, nf, settledTally, sleep, tally, until } from "./lib.mjs";

const TALK = "src/features/lectures/LecturePage.tsx", QUESTIONS = "src/features/lectures/TalkQuestions.tsx";
const MORE = "src/features/lectures/TalkMore.tsx", QA = "src/features/lectures/QaPage.tsx", LIST = "src/features/lectures/LecturesPage.tsx";
const ASKED = "src/features/kg/asked/AskedPage.tsx", SWITCH = "src/features/lectures/QuestionSwitch.tsx";

const stubsOf = (t) => t.index("public/index/lectures.json") ?? [];
/** The rows of the Q&A index of one year, every year when `year` is null. */
function qaRows(t, year) {
  const years = year ? [year] : Object.keys(t.index("public/index/qa/index.json")?.years ?? {});
  return years.flatMap((y) => t.index(`public/index/qa/${y}.json`) ?? []);
}
/** A talk with several questions in the year the test data names for /qa (not a second file of a recording). */
function talkWithQuestions(t) {
  const { year } = t.need("qa");
  const stubs = new Map(stubsOf(t).map((l) => [l.id, l]));
  const n = new Map();
  for (const r of qaRows(t, year)) n.set(r.lec, (n.get(r.lec) ?? 0) + 1);
  // not a recording the archive files twice: the page counts the questions of both files together
  const twinned = new Set(stubsOf(t).flatMap((l) => (l.dupOf ? [l.id, l.dupOf] : [])));
  const pick = [...n].filter(([id, k]) => k >= 8 && k <= 40 && stubs.get(id) && !twinned.has(id)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  if (!pick) throw new SkipFlow(`no talk of ${year} with 8 to 40 questions`);
  return { id: pick[0], rows: pick[1], stub: stubs.get(pick[0]) };
}

/** The count of /qa once it has reached `want` (the list fills in year file by year file, the last ones after some
 *  seconds on a busy machine), or the count it stopped at after a minute. */
async function countOf(page, want) {
  let last = null;
  try { await until(async () => { last = await tally(page, "question"); return last != null && last >= want - 2 && last <= want; }, `${nf(want)} questions`, { timeout: 60_000, every: 300 }); } catch { /* reported by the caller */ }
  return last;
}

export default [
  {
    id: "audit-talk-questions", rows: ["11.5", "4.2"], title: "A talk lists its own questions, each a step to its segment, and opens /qa with only them",
    async run(t) {
      const { page } = t; const q = talkWithQuestions(t);
      await t.go(`/lectures/${q.id}`, { wait: "main section[data-seg]", state: "attached" });
      const card = page.locator("#talk-questions");
      t.step("scroll to “Questions asked in this talk”");
      await card.waitFor({ state: "attached", timeout: 15_000 });
      await card.scrollIntoViewIfNeeded();
      await card.getByText("Questions asked in this talk").first().waitFor({ timeout: 15_000 });
      const links = card.locator("ol li a");
      await links.first().waitFor({ timeout: 15_000 });
      const shown = Number(((await card.textContent()) ?? "").match(/Questions asked in this talk\s*([\d,]+)/)?.[1]?.replace(/,/g, "") ?? NaN);
      t.expect(shown >= q.rows - 2 && shown <= q.rows, `the card to count the talk's ${nf(q.rows)} rows of the Q&A index (the few that are not questions left out)`, shown, QUESTIONS);
      const href = await links.nth(Math.min(1, (await links.count()) - 1)).getAttribute("href");
      t.step(`choose the question that leads to ${href}`);
      await links.nth(Math.min(1, (await links.count()) - 1)).click();
      await until(() => inView(page, `section${href}`, { minTop: 40, maxFrac: 0.4 }), `segment ${href} under the bar`);
      t.step("Read them with his answers");
      await card.locator("a[href^='/qa?']").click();
      await page.waitForURL((u) => new URL(u).pathname === "/qa" && new URL(u).searchParams.get("talk") === q.id);
      const n = await settledTally(page, "question");
      t.expect(n === shown, `/qa?talk= to list the same ${nf(shown)} questions`, n, QA);
      t.expect(await page.locator("main").getByRole("button", { name: /\(remove\)/ }).count() > 0, "a chip naming the talk, to remove", "no chip", QA);
    },
  },
  {
    id: "audit-talk-atlas", rows: ["11.5", "4.2"], title: "A talk's questions in the Question atlas: the link with its AI notice, the atlas narrowed to the talk, the talk carried back to /qa",
    async run(t) {
      const { page } = t; const q = talkWithQuestions(t);
      const atlas = (t.index("public/kg/asked/all.json")?.rows ?? []).filter((r) => r[3] === q.id).length;
      await t.go(`/lectures/${q.id}`, { wait: "main section[data-seg]", state: "attached" });
      const card = page.locator("#talk-questions");
      await card.waitFor({ state: "attached", timeout: 15_000 });
      await card.scrollIntoViewIfNeeded();
      const link = card.getByRole("link", { name: "In the Question atlas" });
      await link.waitFor({ timeout: 15_000 });
      const note = (await card.locator('[role="note"]').first().textContent()) ?? "";
      t.expect(/AI-extracted, pending review/.test(note), "the AI notice beside the atlas link", note || "none", QUESTIONS);
      t.step("In the Question atlas");
      await link.click();
      await page.waitForURL((u) => new URL(u).pathname === "/knowledge/asked" && new URL(u).searchParams.get("talk") === q.id);
      if (atlas > 0) {
        const n = await settledTally(page, "question", { timeout: 60_000 });
        t.expect(n === atlas, `the atlas to list the talk's ${nf(atlas)} questions (public/kg/asked/all.json)`, n, ASKED);
      } else {
        await page.getByText("The knowledge layer lists no question of this talk").waitFor({ timeout: 60_000 });
      }
      const back = page.getByRole("navigation", { name: "The three lists of questions" }).getByRole("link", { name: /Questions people asked/ });
      const href = new URL((await back.getAttribute("href")) ?? "/", t.base);
      t.expect(href.searchParams.get("talk") === q.id && !href.searchParams.has("y"), "the switch to carry the talk, and no year, back to /qa", href.pathname + href.search, SWITCH);
    },
  },
  {
    id: "audit-qa-place-person", rows: ["4.2"], title: "/qa for one place (the place page's “Questions asked here”) and for one person's slug: the counts of the index",
    async run(t) {
      const { page } = t;
      const stubs = stubsOf(t), place = new Map(stubs.map((l) => [l.id, l.place]));
      const rows = qaRows(t, null);
      const byPlace = new Map(), bySlug = new Map();
      for (const r of rows) { const p = place.get(r.lec); if (p) byPlace.set(p, (byPlace.get(p) ?? 0) + 1); if (r.whoSlug) bySlug.set(r.whoSlug, (bySlug.get(r.whoSlug) ?? 0) + 1); }
      const [slug, want] = [...byPlace].sort((a, b) => b[1] - a[1])[2] ?? [];
      if (!slug) throw new SkipFlow("no place with questions");
      await t.go(`/places/${slug}`, { wait: "main h1" });
      t.step("Questions asked here");
      await page.locator("main a", { hasText: "Questions asked here" }).first().click();
      await page.waitForURL((u) => new URL(u).searchParams.get("place") === slug);
      const n = await countOf(page, want);
      t.expect(n >= want - 2 && n <= want, `${nf(want)} questions of the talks at ${slug} (Q&A index × talk index)`, n, QA);
      const [who, asked] = [...bySlug].sort((a, b) => b[1] - a[1])[1] ?? [];
      if (!who) return;
      await t.go(`/qa?who=${who}`, { wait: "main h1" });
      const m = await countOf(page, asked);
      t.expect(m >= asked - 2 && m <= asked, `${nf(asked)} questions asked by ${who} (every row with that slug)`, m, QA);
    },
  },
  {
    id: "audit-talk-more", rows: ["11.5"], title: "“More about this talk”: from part 4 of a long talk, Save, when and where, and one step to the knowledge layer",
    async run(t) {
      const { page } = t; const talk = t.need("talk");
      await t.go(`/lectures/${talk.id}#S04`, { wait: "main section#S04", state: "attached" });
      t.step("More about this talk");
      await page.locator('button[aria-label^="More about this talk"]:visible').first().click();
      const dlg = page.getByRole("dialog", { name: /^About this talk/ });
      await dlg.waitFor();
      t.expect(await dlg.getByRole("button", { name: /Save|Saved|Bookmark/ }).count() > 0, "Save in the sheet", "none", MORE);
      t.expect(await dlg.getByRole("button", { name: /Find in this talk/ }).count() === 1, "Find in this talk in the sheet", "none", MORE);
      const steps = dlg.locator("section:last-of-type button");
      t.expect(await steps.count() >= 3, "at least three blocks of the page to step to", await steps.count(), MORE);
      const knowledge = steps.filter({ hasText: "Knowledge layer" });
      const go = (await knowledge.count()) ? knowledge.first() : steps.first();
      const label = (await go.innerText()).replace(/\s+/g, " ");
      if (/Knowledge layer/.test(label)) t.expect(/AI-extracted, pending review/.test(label), "the knowledge layer's step to carry its notice", label, MORE);
      t.step(`step to “${label}”`);
      await go.click();
      await dlg.waitFor({ state: "detached" });
      const at = await until(() => page.evaluate(() => { const a = document.activeElement; if (!a?.id?.startsWith("talk-")) return null; return { id: a.id, top: Math.round(a.getBoundingClientRect().top) }; }), "the focus on the block stepped to");
      t.expect(at.top >= 0 && at.top <= 260, `${at.id} at the top of the screen, under the bar`, `${at.top} px`, MORE);
    },
  },
  {
    id: "audit-talk-bar", rows: ["11.5"], title: "Phone: the sticky part bar stands right under the header and holds all its buttons, also with the longest part name",
    async run(t) {
      const { page } = t; const talk = t.need("talk");
      await page.setViewportSize({ width: 375, height: 760 });
      await t.go(`/lectures/${talk.id}#S04`, { wait: "#seg-jump", state: "attached" });
      await page.mouse.wheel(0, 900); await page.mouse.wheel(0, -200);
      const m = await until(() => page.evaluate(() => {
        const sel = document.getElementById("seg-jump"); if (!sel) return null;
        let best = sel.options[0]; for (const o of sel.options) if (o.text.length > best.text.length) best = o; sel.value = best.value;
        const pill = sel.parentElement, band = pill.parentElement, header = document.querySelector('header[data-shell="header"]');
        const hb = Math.max(0, Math.round(header.getBoundingClientRect().bottom)), bt = Math.round(band.getBoundingClientRect().top), pr = pill.getBoundingClientRect();
        if (bt > 200) return null;
        const out = Array.from(pill.querySelectorAll("button, select")).filter((k) => { const r = k.getBoundingClientRect(); return r.width > 0 && (r.right > pr.right + 0.5 || r.left < pr.left - 0.5); }).length;
        return { gap: bt - hb, out };
      }), "the sticky bar in view");
      t.expect(m.gap <= 0, "no strip of the transcript between the header and the bar", `${m.gap} px`, TALK);
      t.expect(m.out === 0, "every control of the bar inside it", `${m.out} outside`, TALK);
    },
  },
  {
    id: "audit-talk-unknown", rows: ["11.5"], title: "An unknown talk: “Talk not found”, the file asked for once",
    async run(t) {
      const { page } = t; const id = `${t.need("talk").id}_NOT_A_TALK`;
      t.allow(new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      const asked = [];
      page.on("request", (r) => { let u = r.url(); try { u = decodeURIComponent(u); } catch { /* as it is */ } if (u.includes(`${id}.json`)) asked.push(u); });
      await t.go(`/lectures/${id}`, { wait: null });
      await page.getByRole("heading", { name: "Talk not found" }).waitFor({ timeout: 15_000 });
      await page.waitForTimeout(1500);
      t.expect(asked.length === 1, "the transcript file asked for once", `${asked.length} times`, "src/lib/data.ts");
    },
  },
  {
    id: "audit-talks-list-ways", rows: ["11.5"], title: "Talks list narrowed to one occasion: its guided journey, and the full-text search narrowed the same way",
    async run(t) {
      const { page } = t;
      const n = new Map(); for (const l of stubsOf(t)) n.set(l.cat, (n.get(l.cat) ?? 0) + 1);
      const cats = [...n].filter(([, k]) => k >= 20 && k <= 250).sort((a, b) => b[1] - a[1]).map(([c]) => c);
      let found = null;
      for (const cat of cats.slice(0, 4)) {
        await t.go(`/lectures?cat=${cat}`, { wait: "main h1" });
        const line = page.locator("main p", { hasText: "To read them in date order" }).locator("a");
        if (await line.count()) { found = { cat, href: await line.first().getAttribute("href") }; break; }
      }
      t.expect(!!found, `a guided journey offered for one of ${cats.slice(0, 4).join(", ")}`, "none", LIST);
      const search = page.locator("main a", { hasText: "Search the words of these talks" });
      const sh = await search.first().getAttribute("href");
      t.expect(new URL(sh, t.base).searchParams.get("category") === found.cat && new URL(sh, t.base).searchParams.get("kind") === "Talk", `the search link narrowed to talks of ${found.cat}`, sh, LIST);
      t.step(`follow ${found.href}`);
      await page.locator("main p", { hasText: "To read them in date order" }).locator("a").first().click();
      await page.waitForURL((u) => new URL(u).pathname.startsWith("/journeys"));
      await page.locator("main h1").first().waitFor();
      t.expect(here(page).startsWith(found.href.split("#")[0]), "the journey page", here(page), LIST);
    },
  },
  {
    id: "audit-print-talk-letter", rows: ["11.5"], title: "Print: a talk and a letter carry their text, not the page's tools",
    async run(t) {
      const { page } = t; const talk = t.need("talk"), letter = t.need("letter");
      const tools = () => page.evaluate(() => Array.from(document.querySelectorAll("main button, main select, main input, main [role=switch]"))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !/copy link to segment/i.test(el.getAttribute("aria-label") ?? ""); })
        .map((el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40)));
      await t.go(`/lectures/${talk.id}`, { wait: "main section[data-seg]", state: "attached" });
      await page.waitForTimeout(1500);
      await page.emulateMedia({ media: "print" });
      const onTalk = await tools();
      t.expect(onTalk.length === 0, "no button or menu of the talk page on paper", onTalk.slice(0, 5).join(" · "), TALK);
      await page.emulateMedia({ media: "screen" });
      await t.go(`/letters/${letter.id}`, { wait: "main [data-letter-text]" });
      await page.waitForTimeout(1500);
      await page.emulateMedia({ media: "print" });
      const onLetter = await tools();
      await page.emulateMedia({ media: "screen" });
      t.expect(onLetter.length === 0, "no button of the letter page on paper", onLetter.slice(0, 5).join(" · "), "src/features/letters/LetterPage.tsx");
    },
  },
  {
    id: "audit-talk-shift", rows: ["11.5"], title: "A talk page does not move while its indexes come in late: the side column's cards (Same day, Earlier / later, Other talks) come in together, a same-day letter keeps its place for its summary, the song line waits for its table",
    async run(t) {
      const { page } = t;
      if (t.browser && t.browser !== "chromium") throw new SkipFlow("layout-shift entries are measured in Chromium only");
      const stubs = stubsOf(t), days = t.index("public/index/days.json") ?? {};
      const byId = new Map(stubs.map((l) => [l.id, l]));
      // a dated talk (first file of its recording) whose day has another talk and at least two letters
      const talk = stubs.filter((l) => !l.dupOf && l.d && (days[l.d]?.T?.length ?? 0) >= 2 && (days[l.d]?.L ?? []).some((x) => x !== l.id && byId.get(x) && !byId.get(x).dupOf))
        .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
      if (!talk) throw new SkipFlow("no talk with another talk and two letters on its day");
      const purports = t.index("public/index/songs/purports.json");
      const song = Object.keys(purports?.talks ?? {}).filter((id) => byId.get(id) && !byId.get(id).dupOf).sort()[0];
      await page.addInitScript(() => {
        window.__shift = 0;
        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shift += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* not Chromium */ }
      });
      // the index of talks within the page's wait for it, the days and the letters after it (each a while after the other)
      const late = (re, ms) => page.route(re, async (r) => { await sleep(ms); await r.continue(); });
      await late(/\/index\/lectures\.json/, 1500);
      await late(/\/index\/days\.json/, 2500);
      await late(/\/index\/letters\.json/, 4000);
      await late(/\/index\/songs\/purports\.json/, 2000);
      for (const id of [talk.id, song].filter(Boolean)) {
        t.step(`open /lectures/${id} with its indexes held back`);
        await t.go(`/lectures/${id}`, { wait: "main section[data-seg]", state: "attached" });   // a new document: the sum starts at 0
        if (id === talk.id) await page.locator("aside section", { hasText: "Same day" }).first().waitFor({ state: "attached", timeout: 15_000 });
        await sleep(4500);
        const v = await page.evaluate(() => window.__shift);
        t.metric(id, Math.round(v * 10000) / 10000);
        t.expect(v < 0.01, `a layout shift under 0.01 on /lectures/${id} while its indexes come in late`, v.toFixed(4), TALK);
      }
    },
  },
];
