/* Sections 3 and 4 of the feature tracker — time, place and people: the timeline, the time lens, a day, a person, the
 * questions people asked. Expected numbers are computed from the same index files the pages read. */
import { fold, heading, nf, num, settledTally, SkipFlow, storage, tally, until, sleep } from "./lib.mjs";

const LENS = "src/features/shell/TimeLens.tsx";
const yearOfTalk = (l) => (l.d ?? l.dp ?? "").slice(0, 4) || "undated";
const yearOfLetter = (l) => (l.d ?? l.dp ?? "").slice(0, 4) || "undated";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const mdLabel = (md) => `${+md.slice(3)} ${MONTHS[+md.slice(0, 2) - 1]}`;
/** The month-day after `md`, walking through a leap year (as the page does). */
const nextMd = (md) => { const d = new Date(Date.UTC(1972, +md.slice(0, 2) - 1, +md.slice(3)) + 86_400_000); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`; };

export default [
  {
    id: "3.1-timeline", rows: ["3.1"], title: "Timeline: a year button narrows the view, zoom changes it, “all years” restores it",
    async run(t) {
      const { page } = t; const ly = t.need("lensYear");
      await t.go("/timeline", { wait: 'main canvas[aria-label^="Timeline of"]' });      // role=application since A3a-16 (worked with keys)
      const inViewCount = async () => num(await page.locator('main section[aria-label="Items in the selected period"] h2').innerText());
      const stable = async (what) => { let last = -1, since = Date.now(); return until(async () => { const n = await inViewCount(); if (n !== last) { last = n; since = Date.now(); return false; } return Date.now() - since > 700 ? n : false; }, what, { timeout: 12_000, every: 150 }); };
      const all = await stable("the number of items in view");
      const year = Number(ly.year);
      t.step(`choose the year ${year}`);
      await page.locator(`main [role="group"][aria-label="Jump to a year"] button[data-year="${year}"]`).click();
      await until(async () => (await page.locator(`main button[data-year="${year}"]`).getAttribute("aria-pressed")) === "true", `the ${year} button pressed`);
      const inYear = await stable(`the items of ${year}`);
      t.expect(inYear > 0 && inYear < all, `fewer items in view than the ${nf(all)} of all years`, inYear, "src/features/timeplace/TimelinePage.tsx");
      const label = await page.locator('main canvas[aria-label^="Timeline of"]').getAttribute("aria-label");
      t.expect(label.includes(String(year)), `the chart labelled with ${year}`, label.slice(0, 120), "src/features/timeplace/TimelinePage.tsx");
      t.step("Zoom in");
      await page.getByRole("button", { name: "Zoom in" }).click();
      const zoomed = await stable("the items after zooming in");
      t.expect(zoomed <= inYear, `no more than ${nf(inYear)} items after zooming in`, zoomed, "src/features/timeplace/TimelinePage.tsx");
      t.step("Show all years");
      await page.getByRole("button", { name: "Show all years" }).click();
      const back = await stable("the items of all years again");
      t.expect(back === all, `${nf(all)} items in view again`, back, "src/features/timeplace/TimelinePage.tsx");
    },
  },
  {
    id: "3.2-lens", rows: ["3.2", "11.5", "11.6"], title: "Time lens: one year narrows the talks and letters lists, survives a reload, and clears",
    async run(t) {
      const { page } = t; const ly = t.need("lensYear");
      const talks = t.index("public/index/lectures.json") ?? [], letters = t.index("public/index/letters.json") ?? [];
      const wantTalks = talks.filter((l) => !l.dupOf && yearOfTalk(l) === ly.year).length;
      const allTalks = talks.filter((l) => !l.dupOf).length;
      const wantLetters = letters.filter((l) => yearOfLetter(l) === ly.year).length;
      await t.go("/lectures", { wait: "main h1" });
      const n0 = await settledTally(page, "talks?");
      t.expect(n0 === allTalks, `${nf(allTalks)} talks with no lens (each recording once, lectures.json)`, nf(n0), "src/features/lectures/LecturesPage.tsx");
      t.step(`open the time lens; choose ${ly.year}; Apply`);
      await page.getByRole("button", { name: /^Time lens: all years/ }).click();
      const pop = page.getByRole("dialog").filter({ has: page.getByRole("group", { name: "Single years" }) });
      await pop.waitFor();
      // the year buttons read ’74 and are labelled "1974", then "1974: 455 talks, 723 letters" once the counts are in
      const yb = pop.getByRole("group", { name: "Single years" }).locator(`button[aria-label^="${ly.year}"]`).first();
      const ybLabel = await until(async () => { const l = await yb.getAttribute("aria-label").catch(() => null); return l?.startsWith(`${ly.year}:`) ? l : null; }, "the year buttons to carry their counts", { timeout: 10_000 }).catch(() => null);
      const pressed = async () => (await yb.getAttribute("aria-pressed").catch(() => null)) === "true";
      const how = t.mobile ? "tap" : "click", short = `’${ly.year.slice(2)}`;
      const act = () => (t.mobile ? yb.tap({ timeout: 6000 }) : yb.click({ timeout: 6000 })).catch(() => {});
      await act();
      const chosen = await until(pressed, `${short} selected`, { timeout: 8000 }).catch(() => false);
      if (!chosen) {
        // the first tap must do it (a reader does not know that a second one is needed): a second one only says which fault it is
        await act();
        const second = await until(pressed, `${short} selected`, { timeout: 8000 }).catch(() => false);
        t.expect(false, `${ly.year} selected by the first ${how} on ${short}`, second ? `only a second ${how} selected it` : `nothing selected after two ${how}s (readout under the chart: “${((await pop.innerText().catch(() => "")).match(/\b(19\d\d)\b[^\n]*talks[^\n]*/) ?? ["?"])[0]}”)`, LENS);
      }
      await pop.getByRole("button", { name: "Apply" }).click();
      await pop.waitFor({ state: "detached" });
      const banner = page.locator("main").getByRole("status").filter({ hasText: /^\s*Showing/ });
      await banner.waitFor();
      t.expect((await banner.innerText()).includes(ly.year), `the banner “Showing ${ly.year} only”`, (await banner.innerText()).replace(/\s+/g, " "), LENS);
      const n1 = await settledTally(page, "talks?", { not: n0 });
      t.expect(n1 === wantTalks, `${nf(wantTalks)} talks of ${ly.year} (lectures.json, each recording once)`, nf(n1), "src/features/lectures/LecturesPage.tsx");
      const popTalks = ybLabel ? num((ybLabel.match(/([\d,]+) talks/) ?? [])[1]) : NaN;
      t.expect(!ybLabel || popTalks === n1, `the lens and the talks list to give one number of talks for ${ly.year}, ${nf(n1)} (each recording once)`, `the lens says “${ybLabel}”`, LENS);
      const lens = await storage(page, "vani-lens");
      t.expect(!!(lens?.state?.from || lens?.from), "the lens saved on the device (vani-lens)", JSON.stringify(lens), "src/lib/store.ts");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await banner.waitFor();
      const n2 = await settledTally(page, "talks?");
      t.expect(n2 === n1, `still ${nf(n1)} talks after a reload`, nf(n2), "src/lib/store.ts");
      t.step("open the letters");
      await t.go("/letters", { wait: "main h1" });
      await banner.waitFor();
      const l1 = await settledTally(page, "letters?");
      t.expect(l1 === wantLetters, `${nf(wantLetters)} letters of ${ly.year} (letters.json)`, nf(l1), "src/features/letters/LettersExplorer.tsx");
      t.step("Clear the time lens");
      await page.getByRole("button", { name: "Clear the time lens" }).click();
      await banner.waitFor({ state: "detached" });
      const l2 = await settledTally(page, "letters?", { not: l1 });
      t.expect(l2 === letters.length, `all ${nf(letters.length)} letters again`, nf(l2), "src/features/letters/LettersExplorer.tsx");
    },
  },
  {
    id: "3.4-place", rows: ["3.4", "11.5", "11.6"], title: "Places: filter the list, open a city; its numbers lead to talks and letters lists of the same size, also for one year",
    async run(t) {
      const { page } = t;
      const P = t.index("public/index/places.json") ?? [], L = t.index("public/index/lectures.json") ?? [], T = t.index("public/index/letters.json") ?? [];
      const talksAt = new Map(), lettersAt = new Map();
      for (const l of L) if (l.place && !l.dupOf) talksAt.set(l.place, (talksAt.get(l.place) ?? 0) + 1);
      for (const l of T) if (l.place) lettersAt.set(l.place, (lettersAt.get(l.place) ?? 0) + 1);
      const both = (x) => (talksAt.get(x.slug) ?? 0) + (lettersAt.get(x.slug) ?? 0);
      const p = P.filter((x) => talksAt.get(x.slug) && lettersAt.get(x.slug)).sort((a, b) => both(b) - both(a))[0];
      if (!p) throw new SkipFlow("no place with both talks and letters in the index");
      const [wantT, wantL] = [talksAt.get(p.slug), lettersAt.get(p.slug)];
      const PLACE = "src/features/timeplace/PlacePage.tsx";
      await t.go("/places", { wait: 'main [role="table"][aria-label="Places"]' });
      t.step(`filter the places by “${p.name}”`);
      await page.getByLabel("Filter places").fill(p.name);
      const link = page.locator(`main [role="table"][aria-label="Places"] a[href="/places/${p.slug}"]`);
      await link.waitFor({ timeout: 10_000 });
      const cells = await link.locator('xpath=ancestor::*[@role="row"][1]').locator('[role="cell"]').allInnerTexts();
      const [rowT, rowL] = [num(cells[1]), num(cells[2])];
      t.expect(rowT === wantT && rowL === wantL, `${nf(wantT)} talks and ${nf(wantL)} letters in the row of ${p.name} (index, each recording once)`, `${cells[1]} and ${cells[2]}`, "src/features/timeplace/PlacesPage.tsx");
      t.step(`open ${p.name}`);
      await link.click();
      await page.waitForURL(`**/places/${p.slug}`);
      await heading(page, (s) => s === p.name, `the page of ${p.name}`);
      const tabs = page.getByRole("tablist", { name: "Talks or letters" });
      await tabs.waitFor({ timeout: 15_000 });
      const tabN = async (name) => num(await tabs.getByRole("tab", { name: new RegExp(`^${name}`) }).locator("span").last().innerText());
      const [pT, pL] = [await tabN("Talks"), await tabN("Letters")];
      t.expect(pT === rowT && pL === rowL, `the same ${nf(rowT)} talks and ${nf(rowL)} letters on the place page`, `${nf(pT)} and ${nf(pL)}`, PLACE);
      t.step("Filter and search these talks");
      await page.getByRole("link", { name: /^Filter and search these talks/ }).click();
      await page.waitForURL(new RegExp(`/lectures\\?place=${p.slug}`));
      const lt = await settledTally(page, "talks?");
      t.expect(lt === pT, `${nf(pT)} talks in the talks list`, nf(lt), "src/features/lectures/LecturesPage.tsx");
      t.step("back; the Letters tab; Filter and search these letters");
      await page.goBack();
      await page.waitForURL(`**/places/${p.slug}`);
      await tabs.getByRole("tab", { name: /^Letters/ }).click();
      await page.getByRole("link", { name: /^Filter and search these letters/ }).click();
      await page.waitForURL(new RegExp(`/letters\\?place=${p.slug}`));
      const ll = await settledTally(page, "letters?");
      t.expect(ll === pL, `${nf(pL)} letters in the letters list`, nf(ll), "src/features/letters/LettersExplorer.tsx");
      t.step("back; the year-by-year table; the letters of the busiest year");
      await page.goBack();
      await page.waitForURL(new RegExp(`/places/${p.slug}(\\?|$)`));      // the address now keeps the tab (?tab=letters)
      const summary = page.locator("main summary").filter({ hasText: "Show these numbers as a table" });
      await summary.first().waitFor({ timeout: 10_000 }).catch(() => {});
      if (await summary.count()) await summary.first().click();
      const table = page.locator("main table").filter({ has: page.locator("caption", { hasText: /by year$/ }) }).first();
      await table.waitFor({ timeout: 10_000 });
      const rows = await table.locator("tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.textContent.trim())));
      const best = rows.reduce((a, r) => (num(r[2]) > num(a[2]) ? r : a), rows[0]);
      const [yy, yl] = [best[0], num(best[2])];
      await table.locator("tbody tr").filter({ has: page.locator("th", { hasText: new RegExp(`^${yy}$`) }) }).locator("td").nth(1).locator("a").click();
      await page.waitForURL(new RegExp(`/letters\\?place=${p.slug}&year=${yy}`));
      const yl2 = await settledTally(page, "letters?");
      t.expect(yl2 === yl, `${nf(yl)} letters from ${p.name} in ${yy}, the number in the table`, nf(yl2), "src/features/letters/LettersExplorer.tsx");
    },
  },
  {
    id: "3.5-day", rows: ["3.5"], title: "A day in the life: the day lists exactly its talks and letters; the next day is one click away",
    async run(t) {
      const { page } = t; const day = t.need("day");
      await t.go(`/day/${day.date}`, { wait: 'main section[aria-label="Talks"]' });
      const talks = page.locator('main section[aria-label="Talks"]'), letters = page.locator('main section[aria-label="Letters"]');
      const spoken = num(await talks.locator("h2 span").first().innerText()), written = num(await letters.locator("h2 span").first().innerText());
      const lectures = new Map((t.index("public/index/lectures.json") ?? []).map((l) => [l.id, l]));
      const talkIds = day.ids.filter((id) => !id.startsWith("LTR_"));
      const shownTalks = talkIds.filter((id) => !(lectures.get(id)?.dupOf && talkIds.includes(lectures.get(id).dupOf)));
      t.expect(spoken === day.talks || spoken === shownTalks.length, `“Spoken ${day.talks}” (days.json)`, spoken, "src/features/timeplace/DayPage.tsx");
      t.expect(written === day.letters, `“Written ${day.letters}” (days.json)`, written, "src/features/timeplace/DayPage.tsx");
      const hrefs = await page.locator("main section a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      const missing = day.ids.filter((id) => !hrefs.some((h) => h === `/lectures/${id}` || h === `/letters/${id}` || h.startsWith(`/lectures/${id}#`)));
      const missingShown = missing.filter((id) => id.startsWith("LTR_") || shownTalks.includes(id));
      t.expect(!missingShown.length, "a link to every talk and letter of the day", `missing ${missingShown.join(", ")}`, "src/features/timeplace/DayPage.tsx");
      const next = page.getByRole("link", { name: /^Next day with records:/ });
      t.step("Next day with records");
      await next.click();
      await page.waitForURL((u) => /\/day\/\d{4}-\d{2}-\d{2}$/.test(new URL(u).pathname) && new URL(u).pathname > `/day/${day.date}`);
      await page.locator("main h1").first().waitFor();
      const days = t.index("public/index/days.json") ?? {};
      const after = Object.keys(days).filter((d) => d > day.date).sort()[0];
      t.expect(page.url().endsWith(`/day/${after}`), `the next day with records, ${after}`, page.url(), "src/features/timeplace/DayPage.tsx");
    },
  },
  {
    id: "3.5-day-edges", rows: ["3.5"], title: "A day in the life at its edges: an impossible date says so; the day after 14 November 1977 is not shown as a day of his life",
    async run(t) {
      const { page } = t;
      const DAY = "src/features/timeplace/DayPage.tsx";
      t.step("open /day/1970-02-30");
      await t.go("/day/1970-02-30", { wait: "main" });
      const bad = await until(async () => { const s = (await page.locator("main").innerText()).replace(/\s+/g, " "); return /is not a date/.test(s) ? s : null; }, "““1970-02-30” is not a date”", { timeout: 15_000 });
      t.expect(await page.locator('main a[href="/today"]').count() > 0, "a way on from the impossible date (On this day)", bad.slice(0, 120), DAY);
      const days = t.index("public/index/days.json") ?? {};
      const after = "1977-11-15", rec = days[after];
      await t.go(`/day/${after}`, { wait: "main h1" });
      const lede = await until(async () => { const s = (await page.locator("main").innerText()).replace(/\s+/g, " "); return /disappearance/.test(s) ? s : null; }, `the page of ${after} to name the disappearance on 14 November 1977`, { timeout: 15_000 });
      t.expect(/14 November 1977/.test(lede), "the day of disappearance, 14 November 1977, named and linked", lede.slice(0, 200), DAY);
      t.expect(await page.locator('main a[href="/day/1977-11-14"]').count() > 0, "a link to /day/1977-11-14", "none", DAY);
      // what the source dates to that day is still listed, as files of the collection — never as his own day
      t.expect(rec ? /dated this day/.test(lede) : /No record of this collection is dated to it/.test(lede), rec ? `the records dated ${after} (days.json) said to be dated after the disappearance` : `no record dated ${after} (days.json)`, lede.slice(0, 200), DAY);
    },
  },
  {
    id: "3.6-today", rows: ["3.6", "11.8"], title: "On this day: the home block and /today count what the day index holds; next day and back; a year opens its day",
    async run(t) {
      const { page } = t;
      // a day's talks are counted as recordings: the second file of a recording that is listed the same day is folded
      // into the first (src/features/timeplace/shared.tsx foldRecordings); /today then splits them into talks with a
      // transcript and recordings without one — together they are the day's recordings, which is what is checked here
      const lec = new Map((t.index("public/index/lectures.json") ?? []).map((l) => [l.id, l]));
      const folded = (ids) => { const known = ids.filter((id) => lec.has(id)); return known.filter((id) => { const d = lec.get(id).dupOf; return !(d && known.includes(d)); }).length; };
      const byMd = new Map();
      for (const [date, e] of Object.entries(t.index("public/index/days.json") ?? {})) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
        const k = date.slice(5);
        if (!byMd.has(k)) byMd.set(k, []);
        byMd.get(k).push({ date, year: +date.slice(0, 4), nL: folded(e.L ?? []), nT: e.T?.length ?? 0 });
      }
      const sum = (k) => { const g = byMd.get(k) ?? []; return { g, years: g.length, L: g.reduce((a, x) => a + x.nL, 0), T: g.reduce((a, x) => a + x.nT, 0) }; };
      // the month-day with the most years on record (not 29 February), and the device's clock set to it
      const md = [...byMd.keys()].filter((k) => k !== "02-29").sort((a, b) => byMd.get(b).length - byMd.get(a).length || a.localeCompare(b))[0];
      if (!md) throw new SkipFlow("days.json holds no dated day");
      const want = sum(md);
      t.step(`set the device's date to ${mdLabel(md)} (the month-day with the most years in days.json: ${want.years})`);
      await page.clock.setFixedTime(new Date(`2028-${md}T12:00:00Z`));
      await t.go("/", { wait: "main h1" });
      const block = page.locator('main section[aria-label="On this day"]');
      await block.waitFor({ state: "attached", timeout: 15_000 });
      await block.scrollIntoViewIfNeeded().catch(() => {});
      const btxt = await until(async () => { const s = ((await block.innerText().catch(() => "")) ?? "").replace(/\s+/g, " "); return /\d\s+records?\b/i.test(s) ? s : null; }, "the On this day block with its numbers", { timeout: 15_000 });
      t.expect(btxt.includes(mdLabel(md)), `the home block titled “${mdLabel(md)}”`, btxt.slice(0, 80), "src/features/timeplace/OnThisDay.tsx");
      const [by, br] = [num((btxt.match(/(\d[\d,]*)\s+years?\b/i) ?? [])[1]), num((btxt.match(/(\d[\d,]*)\s+records?\b/i) ?? [])[1])];
      t.expect(by === want.years && br === want.L + want.T, `${want.years} years and ${want.L + want.T} records in the home block (days.json)`, `${by} years and ${br} records`, "src/features/timeplace/OnThisDay.tsx");
      // "13 years have records for this day — 20 talks and 31 letters. 2 more recordings have no transcript." → [13, 22, 31]
      const lede = () => until(async () => {
        const s = (await page.locator("main").innerText()).replace(/\s+/g, " ");
        const m = s.match(/(\d+) years? ha(?:ve|s) records for this day — ([\d,]+) talks? and ([\d,]+) letters?\.(?: (One|[\d,]+) (?:more )?recordings? ha(?:s|ve) no transcript\.)?/);
        return m ? [num(m[1]), num(m[2]) + (m[4] ? (m[4] === "One" ? 1 : num(m[4])) : 0), num(m[3])] : /Nothing dated survives for this day/.test(s) ? [0, 0, 0] : null;
      }, "the line that counts the years, talks and letters", { timeout: 15_000 });
      const TODAY = "src/features/timeplace/TodayPage.tsx";
      await t.go("/today", { wait: "main h1" });
      await heading(page, (s) => s === mdLabel(md), `“${mdLabel(md)}” as the heading of /today`);
      const [y0, l0, w0] = await lede();
      t.expect(y0 === want.years && l0 === want.L && w0 === want.T, `${want.years} years — ${nf(want.L)} recordings (talks and recordings without a transcript) and ${nf(want.T)} letters (days.json)`, `${y0} years — ${nf(l0)} recordings and ${nf(w0)} letters`, TODAY);
      const strip = want.g.filter((g) => g.year >= 1947 && g.year <= 1977);
      // on a phone a bar is 7 px wide: a picture with the same label, not a link (A3b-22); the year cards open the days there
      const bars = page.locator(`main [role="list"][aria-label="Records per year"] ${t.mobile ? '[role="img"]' : "a"}`);
      await bars.first().waitFor({ timeout: 10_000 });
      // "1970: 2 talks, 1 recording without a transcript, 3 letters" → the year's recordings (2 + 1) and letters (3)
      const read = (l) => { const n = (re) => num((l.match(re) ?? [])[1]) || 0; return `${l.split(":")[0]}: ${n(/([\d,]+) talks?\b/) + n(/([\d,]+) recordings? without/)} recordings, ${n(/([\d,]+) letters?\b/)} letters`; };
      const labels = (await bars.evaluateAll((as) => as.map((a) => a.getAttribute("aria-label")))).map(read).sort();
      const wantLabels = strip.map((g) => `${g.year}: ${g.nL} recordings, ${g.nT} letters`).sort();
      const off = wantLabels.filter((l) => !labels.includes(l)).concat(labels.filter((l) => !wantLabels.includes(l)));
      t.expect(!off.length, `one bar per year with its recordings and letters (${wantLabels.length} years, days.json)`, `different: ${off.slice(0, 4).join(" · ")}`, TODAY);
      const nmd = nextMd(md), wn = sum(nmd);
      t.step(`Next day (${mdLabel(nmd)})`);
      await page.getByRole("button", { name: "Next day" }).click();
      await page.waitForURL(new RegExp(`[?&]md=${nmd}(&|$)`));
      await heading(page, (s) => s === mdLabel(nmd), `“${mdLabel(nmd)}”`);
      const [y1, l1, w1] = await until(async () => { const v = await lede(); return v[0] === wn.years ? v : null; }, `${wn.years} years for ${mdLabel(nmd)}`, { timeout: 8000 }).catch(() => lede());
      t.expect(y1 === wn.years && l1 === wn.L && w1 === wn.T, `${wn.years} years — ${nf(wn.L)} recordings and ${nf(wn.T)} letters on ${mdLabel(nmd)} (days.json)`, `${y1} years — ${nf(l1)} recordings and ${nf(w1)} letters`, TODAY);
      t.step("Today");
      await page.locator("main").getByRole("button", { name: "Today", exact: true }).click();
      await page.waitForURL((u) => !new URL(u).searchParams.has("md"));
      await heading(page, (s) => s === mdLabel(md), `“${mdLabel(md)}” again`);
      const top = [...strip].sort((a, b) => b.nL + b.nT - a.nL - a.nT || a.year - b.year)[0];
      t.step(`open ${top.year} from the year ${t.mobile ? "card" : "strip"}`);
      if (t.mobile) await page.locator("main ol h2 a", { hasText: new RegExp(`^${top.year}$`) }).tap();
      else await page.locator(`main [role="list"][aria-label="Records per year"] a[aria-label^="${top.year}:"]`).click();
      await page.waitForURL(`**/day/${top.date}`);
      await heading(page, (s) => s.includes(String(top.year)), `the day page of ${top.date}`);
    },
  },
  {
    id: "4.1-person", rows: ["4.1"], title: "Person page: letters and talks counted, filtered by kind, the filter kept after a reload",
    async run(t) {
      const { page } = t; const p = t.need("person");
      await t.go(`/people/${p.slug}`, { wait: 'main [role="group"][aria-label="Show"]' });
      const show = page.locator('main [role="group"][aria-label="Show"]');
      const counts = async () => { const [a, l, k] = await show.locator("button").allInnerTexts(); return { all: num(a), letters: num(l), talks: num(k) }; };
      const c = await until(async () => { const x = await counts(); return x.letters === p.letters && x.talks === p.talks ? x : null; }, `Letters ${p.letters} and Talks ${p.talks} (people/${p.slug}.json, a recording once)`, { timeout: 12_000 }).catch(async (e) => { e.message += ` — the page shows ${JSON.stringify(await counts())}`; e.detail = { expected: `letters ${p.letters}, talks ${p.talks}`, actual: JSON.stringify(await counts()), file: "src/features/letters/PersonPage.tsx" }; throw e; });
      t.expect(c.all === c.letters + c.talks, "All = letters + talks", JSON.stringify(c), "src/features/letters/PersonPage.tsx");
      const feed = page.locator('main [role="list"][aria-label^="Letters and talks"]');
      const kinds = () => feed.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")).filter((h) => /^\/(letters|lectures)\//.test(h)));
      t.step("Show: Letters");
      await show.getByRole("button", { name: /^Letters/ }).click();
      await page.waitForURL(/[?&]type=letters/);
      await until(async () => { const h = await kinds(); return h.length > 0 && h.every((x) => x.startsWith("/letters/")); }, "only letters in the list");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await show.waitFor();
      t.expect((await show.getByRole("button", { name: /^Letters/ }).getAttribute("aria-pressed")) === "true", "Letters still chosen after a reload", "not pressed", "src/features/letters/PersonPage.tsx");
      await until(async () => { const h = await kinds(); return h.length > 0 && h.every((x) => x.startsWith("/letters/")); }, "only letters after the reload");
      t.step("Show: Talks");
      await show.getByRole("button", { name: /^Talks/ }).click();
      await until(async () => { const h = await kinds(); return h.length > 0 && h.every((x) => x.startsWith("/lectures/")); }, "only talks in the list");
    },
  },
  {
    id: "4.2-qa", rows: ["4.2"], title: "Questions & answers: a year bar narrows the list to that year's number; the choice is in the address",
    async run(t) {
      const { page } = t; const qa = t.need("qa");
      const QA = "src/features/lectures/QaPage.tsx";
      // all years are read one file at a time (qa/<year>.json): the count of all years is final only once every year is
      // read — a count taken before (5,009 of 14,549 on a busy machine) is no measure of anything
      const years = Object.keys(t.index("public/index/qa/index.json")?.years ?? {});
      const read = new Set();
      page.on("response", (r) => { const m = r.url().match(/\/index\/qa\/(\d{4})\.json/); if (m && r.ok()) read.add(m[1]); });
      await t.go("/qa", { wait: 'main [role="group"][aria-label="Questions per year. Choose a year"]' });
      await until(() => years.length && years.every((y) => read.has(y)), `every year of the questions read (${years.length} files qa/<year>.json)`, { timeout: 30_000 });
      const all = await settledTally(page, "questions?", { timeout: 25_000, settle: 1200 });
      {
        const note = ((await page.locator("main details summary").filter({ hasText: /^\s*The index lists/ }).first().innerText({ timeout: 1000 }).catch(() => "")) ?? "").replace(/\s+/g, " ");
        const m = note.match(/lists ([\d,]+) entries in all; ([\d,]+)/);
        const [listed, left] = m ? [num(m[1]), num(m[2])] : [qa.total, 0];
        t.expect(listed === qa.total && all === listed - left, `${nf(qa.total)} questions of all years (qa/index.json), less those the page names as not questions`, `${nf(all)}${note ? `; the page says “${note.slice(0, 140)}”` : ""}`, QA);
      }
      t.step(`choose the year ${qa.year}`);
      const bar = page.locator(`main [role="group"][aria-label="Questions per year. Choose a year"] button[aria-label^="${qa.year}:"]`);
      await bar.click();
      await page.waitForURL(new RegExp(`[?&]y=${qa.year}`));
      const n = await settledTally(page, "questions?", { not: all, timeout: 15_000 });
      const said = num((await bar.getAttribute("aria-label")).split(":")[1]);
      t.expect(n === said, `as many questions in the list as the ${qa.year} bar says (“${await bar.getAttribute("aria-label")}”)`, nf(n), QA);
      t.expect(n < all, `fewer than the ${nf(all)} of all years`, nf(n), QA);
      // …and both agree with the index (qa/index.json): every entry of the year is listed, except those the page names as
      // "not questions" under the filters — a count that is wrong in the shared data passes no longer
      const note = ((await page.locator("main details summary").filter({ hasText: /^\s*The index lists/ }).first().innerText().catch(() => "")) ?? "").replace(/\s+/g, " ");
      const [listed, left] = note ? [num(note.match(/lists ([\d,]+) entries/)?.[1]), num(note.match(/; ([\d,]+) (?:is|are) not/)?.[1])] : [qa.count, 0];
      t.expect(listed === qa.count && n === listed - left, `${nf(qa.count)} entries for ${qa.year} (qa/index.json), the list showing all but the ${nf(left)} the page names as not questions`, `${nf(n)} listed${note ? `; the page says “${note.slice(0, 140)}”` : ""}`, QA);
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      const n2 = await settledTally(page, "questions?", { timeout: 15_000 });
      t.expect(n2 === n, `still ${nf(n)} questions after a reload`, nf(n2), QA);
      // a word in the search box: fewer questions, each of them holding the word
      const box = page.locator('main input[type="search"]');
      t.step("search the year's questions for “soul”");
      await box.fill("soul");
      await page.waitForURL(/[?&]q=soul/);
      const ns = await settledTally(page, "questions?", { not: n, timeout: 15_000 });
      t.expect(ns > 0 && ns < n, `between 1 and ${nf(n)} questions with “soul”`, nf(ns), QA);
      const cards = await page.locator("main article").filter({ has: page.locator("h3") }).evaluateAll((as) => as.slice(0, 5).map((a) => a.innerText));
      t.expect(cards.length > 0 && cards.every((s) => fold(s).includes("soul")), "“soul” in each of the first questions or answers shown", cards.map((s) => s.slice(0, 60).replace(/\s+/g, " ")).join(" | "), QA);
      // the link back to the talk opens it at the question
      const ctx = page.locator("main article").filter({ has: page.locator("h3") }).first().getByRole("link", { name: /Read in context/ });
      const href = await ctx.getAttribute("href");
      t.expect(/^\/lectures\/[^#]+#S\d+$/.test(href ?? ""), "“Read in context” leading to a talk segment (/lectures/<id>#Snn)", href, QA);
      t.step(`Read in context (${href})`);
      await ctx.click();
      await page.waitForURL(`**${href}`);
      await page.locator(`section#${href.split("#")[1]}`).waitFor({ state: "attached", timeout: 15_000 });
      t.step("back: the year and the word still chosen");
      await page.goBack();
      await page.waitForURL(/\/qa\?/);
      const nb = await settledTally(page, "questions?", { timeout: 15_000 });
      t.expect(nb === ns && /[?&]q=soul/.test(page.url()) && new RegExp(`[?&]y=${qa.year}`).test(page.url()), `the same ${nf(ns)} questions after Back (${qa.year}, “soul”)`, `${nf(nb)} · ${new URL(page.url()).search}`, QA);
      await box.fill("");
      await settledTally(page, "questions?", { not: ns, timeout: 15_000 });
      t.step("All years");
      await page.locator("main").getByRole("button", { name: "All years", exact: true }).click();
      // the list fills in again year by year; on a busy machine a pause between two year files can outlast any
      // "settled" interval, so wait for the full figure itself (and report the last figure seen if it never comes)
      let n3 = null;
      await until(async () => { n3 = await tally(page, "questions?"); return n3 === all; }, `the ${nf(all)} questions of all years again`, { timeout: 30_000, every: 150 })
        .catch((e) => { if (e?.name !== "FlowError" && !/waited \d+ ms/.test(String(e?.message))) throw e; });
      t.expect(n3 === all, `the ${nf(all)} questions of all years again`, nf(n3), "src/features/lectures/QaPage.tsx");
    },
  },
];
