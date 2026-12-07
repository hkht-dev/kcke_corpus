/* The audit build, package timeplace-days — the day page, /today and the timeline (tracker rows 3.1, 3.5, 3.6).
 * Each flow keeps one finding of the review of 6 December 2026 from coming back; the finding is named in its title.
 * Every day, place, year and number is taken from public/index (and the talk files of the stage 3 mirror, read only),
 * never written here. */
import { SkipFlow, heading, here, inView, mainText, nf, until } from "./lib.mjs";

const DAY = "src/features/timeplace/DayPage.tsx", TODAY = "src/features/timeplace/TodayPage.tsx", TIMELINE = "src/features/timeplace/TimelinePage.tsx",
  SHARED = "src/features/timeplace/shared.tsx", PERIOD = "src/features/timeplace/PeriodPage.tsx";
/** The day the stays and the pages' sentences end on (src/features/timeplace/shared.tsx, LAST_DAY: a key date of the
 *  standard biography, not a value of the data). */
const LAST_DAY = "1977-11-14";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (d) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const DAY_MS = 86_400_000, ms = (d) => Date.parse(`${d}T00:00:00Z`);

/** The note of the source when a talk file holds no transcript, as shared.tsx reads it: the whole text, once a speaker's
 *  name at the start of a line is set aside, is notes in brackets. null when the file holds a transcript. */
const BRACKETED = /\[[^[\]]*\]|\([^()]*\)/g;
function transcriptNote(raw) {
  const text = (raw?.segments ?? []).map((s) => s.text ?? "").join("\n\n").replace(/\*/g, "");
  const body = text.replace(/^[ \t]*[^\n:[\]()]{1,40}:[ \t]*/gm, "");
  if (/\p{L}/u.test(body.replace(BRACKETED, ""))) return null;
  return (body.match(BRACKETED) ?? []).map((n) => n.trim()).join(" ");
}
function data(t) {
  const L = t.index("public/index/lectures.json"), T = t.index("public/index/letters.json"), D = t.index("public/index/days.json");
  if (!L || !T || !D) throw new SkipFlow("the talk, letter or day index is missing");
  return { L, T, D };
}
/** The talk files that hold only a note of the source (only the short ones can: the page opens those of up to 40 words). */
function noteFiles(t, L) {
  const ids = new Set();
  for (const l of L) if (l.wc <= 40 && transcriptNote(t.index(`public/corpus/stage3/lectures/${l.col}_v2/${l.id}.json`)) != null) ids.add(l.id);
  return ids;
}
/** The stays of journey.json as the pages use them: none runs past LAST_DAY. */
function stays(t) {
  const J = t.index("public/index/journey.json");
  if (!J) throw new SkipFlow("the journey index is missing");
  return J.filter((s) => s.from <= LAST_DAY).map((s) => (s.to > LAST_DAY ? { ...s, to: LAST_DAY } : s));
}
/** Wait until the sentence under the day's heading is written (it waits for the lists and for the short talk files). */
const lede = (page, what) => until(async () => { const s = await mainText(page); return /dated this day|He spoke|He wrote|was in|No dated talk|Nothing is dated/.test(s) ? s : null; }, what, { timeout: 20_000 });

export default [
  {
    id: "audit-day-recording", rows: ["3.5"], timeout: 90,
    title: "A3b-01 — a recording without a transcript is never “He spoke”: on every kind of such day, and on 14 November 1977",
    async run(t) {
      const { page } = t; const { L, D } = data(t);
      const notes = noteFiles(t, L);
      if (!notes.size) throw new SkipFlow("no talk file of the index holds only a note of the source");
      // days whose talks are all recordings without a transcript: the last such day up to LAST_DAY, the first one, and one with letters too
      const silent = Object.keys(D).filter((d) => d <= LAST_DAY && (D[d].L ?? []).length && D[d].L.every((id) => notes.has(id))).sort();
      if (!silent.length) throw new SkipFlow("no day up to the day of disappearance holds only recordings without a transcript");
      const withLetters = silent.find((d) => (D[d].T ?? []).length);
      const pick = [...new Set([silent[silent.length - 1], silent[0], withLetters].filter(Boolean))];
      for (const d of pick) {
        await t.go(`/day/${d}`, { wait: "main h1" });
        const s = await lede(page, `the sentence of ${d}`);
        await until(async () => /no transcript/.test(await mainText(page)), `${d}: the recording named as having no transcript`, { timeout: 15_000 }).catch(() => {});
        const now = await mainText(page);
        t.expect(!/\bHe spoke\b/.test(now), `${d} (talks: ${D[d].L.join(", ")} — files with a note of the source only): no “He spoke”`, now.slice(0, 260), DAY);
        t.expect(/no transcript/.test(now), `${d}: “… no transcript …” said of its recording`, now.slice(0, 260), DAY);
        if ((D[d].T ?? []).length) t.expect(/\bHe wrote\b/.test(s), `${d}: the letters of the day said (“He wrote …”)`, s.slice(0, 260), DAY);
        // (the label "Key date" is set in capitals by CSS, so innerText reads it in capitals)
        if (d === LAST_DAY) t.expect(/key date/i.test(now) && /from the standard biography/.test(now), `${d}: the key date of the biography named, with where it comes from`, now.slice(0, 260), SHARED);
      }
      t.metric("days", pick.join(" "));
    },
  },
  {
    id: "audit-day-stay", rows: ["3.5"],
    title: "A3b-12 — the stay that holds a day decides where he was; a record headed elsewhere is said to be headed so; the stay opens on the place page",
    async run(t) {
      const { page } = t; const { D } = data(t); const S = stays(t);
      const P = t.index("public/index/places.json"); if (!P) throw new SkipFlow("the place index is missing");
      const name = new Map(P.map((p) => [p.slug, p.name]));
      const stayOn = (d) => S.find((s) => s.from <= d && s.to >= d) ?? null;
      // the days whose records name another place than the stay that holds them (the 11 days of the finding)
      const odd = Object.keys(D).filter((d) => d <= LAST_DAY && D[d].place && stayOn(d) && stayOn(d).place !== D[d].place && name.has(stayOn(d).place)).sort();
      if (!odd.length) throw new SkipFlow("no day's records name another place than the stay that holds the day");
      const d = odd[0], s = stayOn(d), where = name.get(s.place), headed = name.get(D[d].place) ?? D[d].place;
      const len = Math.round((ms(s.to) - ms(s.from)) / DAY_MS) + 1, nth = Math.round((ms(d) - ms(s.from)) / DAY_MS) + 1;
      await t.go(`/day/${d}`, { wait: "main h1" });
      const text = await lede(page, `the sentence of ${d}`);
      t.expect(text.includes(`was in ${where}`), `${d}: “Śrīla Prabhupāda was in ${where}” (the stay ${s.from} – ${s.to}), not in ${headed}`, text.slice(0, 260), DAY);
      if (len > 1) {
        const a = /^(8|11|18|8\d|8\d\d)$/.test(String(len)) ? "an" : "a";
        t.expect(text.includes(`(day ${nf(nth)} of ${a} ${nf(len)}-day stay)`), `${d}: “(day ${nth} of ${a} ${len}-day stay)”`, text.slice(0, 260), DAY);
      }
      if (headed !== where) t.expect(text.includes(headed), `${d}: the record headed ${headed} said to be so`, text.slice(0, 300), DAY);
      t.step("open the stay from the side card");
      const link = page.locator(`main aside a[href="/places/${s.place}?stay=${s.from}"]`);
      await link.first().waitFor({ timeout: 10_000 });
      await link.first().click();
      await page.waitForURL((u) => u.pathname === `/places/${s.place}`, { timeout: 15_000 });
      await heading(page, where, `the place page of ${where}`);
    },
  },
  {
    id: "audit-day-people", rows: ["3.5"],
    title: "A3b-28 — a day names the people of its records: the letters' recipients and the talks' other voices, each a link to their page",
    async run(t) {
      const { page } = t; const { L, T, D } = data(t);
      const P = t.index("public/index/people.json"); if (!P) throw new SkipFlow("the people index is missing");
      const known = new Set(P.map((p) => p.slug)), lec = new Map(L.map((l) => [l.id, l])), let_ = new Map(T.map((l) => [l.id, l]));
      const of = (d) => {
        const wrote = [...new Set((D[d].T ?? []).map((i) => let_.get(i)).filter(Boolean).flatMap((l) => l.toSlugs ?? (l.toSlug ? [l.toSlug] : [])))].filter((s) => known.has(s));
        const voices = [...new Set((D[d].L ?? []).map((i) => lec.get(i)).filter((l) => l && !l.dupOf).flatMap((l) => l.sp ?? []))].filter((s) => known.has(s));
        return { wrote, voices };
      };
      // a day with both, and few enough that the card shows them all at once (up to 14)
      const d = Object.keys(D).sort().find((k) => { const o = of(k); return o.wrote.length && o.voices.length && o.wrote.length + o.voices.length <= 14; });
      if (!d) throw new SkipFlow("no day has both a letter to a known person and a talk with another voice");
      const { wrote, voices } = of(d);
      await t.go(`/day/${d}`, { wait: "main h1" });
      const card = page.locator("main section", { has: page.locator("#day-people") });
      await card.first().waitFor({ timeout: 20_000 });
      const hrefs = await card.first().locator("li a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      const want = [...wrote, ...voices].map((s) => `/people/${s}`);
      t.expect(JSON.stringify(hrefs) === JSON.stringify(want), `${d}: chips for ${wrote.join(", ")} (letters to) and ${voices.join(", ")} (other voices), in that order`, hrefs.join(" "), DAY);
      t.step(`open ${want[0]}`);
      await card.first().locator("li a").first().click();
      await page.waitForURL((u) => u.pathname === want[0], { timeout: 15_000 });
    },
  },
  {
    id: "audit-day-dates", rows: ["3.5"],
    title: "A3b-02 — a date that does not exist (29 February of a common year, a 13th month, 31 April) is “not a date”, not another, empty day",
    async run(t) {
      const { page } = t; const { D } = data(t);
      const keys = Object.keys(D).sort();
      const y0 = +keys[0].slice(0, 4), y1 = +keys[keys.length - 1].slice(0, 4), mid = keys[Math.floor(keys.length / 2)].slice(0, 4);
      let common = null, leap = null;
      for (let y = y0; y <= y1; y++) { const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; if (!isLeap && common == null) common = y; if (isLeap && leap == null && D[`${y}-02-29`]) leap = y; }
      for (const d of [common != null && `${common}-02-29`, `${mid}-13-01`, `${mid}-04-31`].filter(Boolean)) {
        await t.go(`/day/${d}`, { wait: "main h1" });
        const s = await until(async () => { const x = await mainText(page); return /is not a date/.test(x) ? x : null; }, `“${d}” is not a date`, { timeout: 15_000 });
        t.expect(s.includes(`“${d}” is not a date`), `the address ${d} named as not a date`, s.slice(0, 200), SHARED);
        t.expect(!/No dated talk or letter survives/.test(s) && !(await page.locator('main a[aria-label^="Next day with records"]').count()), `${d} not shown as an empty day with days around it`, s.slice(0, 200), DAY);
      }
      if (leap != null) {      // and 29 February of a leap year is a day like any other
        const d = `${leap}-02-29`;
        await t.go(`/day/${d}`, { wait: "main h1" });
        await heading(page, longDate(d), `the day ${longDate(d)}`);
        const s = await lede(page, `the sentence of ${d}`);
        t.expect(!/is not a date/.test(s), `${d} (in days.json) shown as a day`, s.slice(0, 200), SHARED);
      }
    },
  },
  {
    id: "audit-timeline-partial", rows: ["3.1", "7.3"],
    title: "A4b-18 — a year on the timeline names the records dated to a month or a year only, and leads to them; a whole year offers its guided journey",
    async run(t) {
      const { page } = t; const { L, T } = data(t);
      const talks = L.filter((l) => !l.dupOf);      // a second file of a recording is counted with its recording
      const partial = (l) => (!l.d && l.dp && /^\d{4}(-\d{2})?$/.test(l.dp) ? l.dp : null);
      const firstTalkYear = talks.reduce((m, l) => (l.d && l.d.slice(0, 4) < m ? l.d.slice(0, 4) : m), "9999");
      const per = new Map();
      for (const l of [...talks, ...T]) { const p = partial(l); if (p) per.set(p.slice(0, 4), (per.get(p.slice(0, 4)) ?? 0) + 1); }
      // the year with most such records, from the first year of a recorded talk on (so that it also has a journey)
      const ranked = [...per].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const [year, loose] = ranked.find(([y]) => y >= firstTalkYear) ?? ranked[0] ?? [];
      if (!year) throw new SkipFlow("no talk or letter is dated to a month or a year only");
      const full = [...talks, ...T].filter((l) => l.d && l.d.startsWith(year)).length;
      await t.go(`/timeline?year=${year}`, { wait: 'main canvas[aria-label^="Timeline of"]' });
      const more = page.locator('main a[href="#not-on-the-axis"]');
      const line = await until(async () => {
        if (!(await more.count())) return null;
        const s = (await more.first().locator("xpath=..").innerText()).replace(/\s+/g, " ");
        return s.includes(`${nf(full)} records`) && s.includes(`${nf(loose)} more dated to a month or a year only`) ? s : null;
      }, `the line of ${year}: “${nf(full)} records · … · ${nf(loose)} more dated to a month or a year only” (${nf(full + loose)} records of ${year} in all)`, { timeout: 20_000 });
      t.metric("line", line.slice(0, 160));
      t.step(`${nf(loose)} more dated to a month or a year only`);
      await more.first().click();
      await until(async () => new URL(page.url()).hash === "#not-on-the-axis" && (await inView(page, "#not-on-the-axis", { minTop: -10, maxFrac: 0.7 })), "the list “Not on the axis” on screen", { timeout: 8000 });
      const head = (await page.locator("#not-on-the-axis h2").innerText()).replace(/\s+/g, " ");
      t.expect(head.includes(`${nf(loose)} dated to a month or a year only`), `the list headed “Not on the axis ${nf(loose)} dated to a month or a year only”`, head, TIMELINE);
      const rows = await page.locator("#not-on-the-axis ul > li").count();
      t.expect(rows === loose, `${nf(loose)} records in the list`, rows, TIMELINE);
      // a whole year in view also offers the search narrowed to it (request of the search package, A4a-36)
      t.expect(await page.locator(`main a[href="/search?year=${year}"]`, { hasText: "Search this year" }).count() > 0, `a link “Search this year” → /search?year=${year}`, "none", TIMELINE);
      if (year >= firstTalkYear) {
        t.step(`The year ${year}, a guided journey`);
        const j = page.locator(`main a[href="/journeys/year-${year}"]`);
        t.expect(await j.count() > 0, `a link “The year ${year}, a guided journey” in the line of a whole year`, "none", TIMELINE);
        await j.first().click();
        await heading(page, `The year ${year}`, `the journey “The year ${year}”`);
      }
    },
  },
  {
    id: "audit-timeline-types", rows: ["3.1"],
    title: "A3a-17 — ?types= that names no kind shows every kind (and the address drops it); ?types=none keeps every kind off",
    async run(t) {
      const { page } = t;
      const pressed = () => page.locator('main [role="group"][aria-label="Kinds of record shown"] button[aria-pressed]').evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-pressed")));
      await t.go("/timeline?types=bogus", { wait: 'main canvas[aria-label^="Timeline of"]' });
      const all = await until(async () => { const p = await pressed(); return p.length >= 5 && p.every((v) => v === "true") ? p : null; }, "every kind shown for ?types=bogus", { timeout: 15_000 });
      await until(async () => !/[?&]types=/.test(here(page)), "?types=bogus dropped from the address", { timeout: 8000 });
      t.metric("kinds", all.length);
      await t.go("/timeline?types=none", { wait: 'main canvas[aria-label^="Timeline of"]' });
      await until(async () => { const p = await pressed(); return p.length >= 5 && p.every((v) => v === "false"); }, "every kind off for ?types=none", { timeout: 15_000 });
      await page.waitForTimeout(800);
      t.expect(/[?&]types=none/.test(here(page)), "?types=none kept in the address (a state the page shows)", here(page), TIMELINE);
    },
  },
  {
    id: "audit-period", rows: ["3.1"], timeout: 90,
    title: "A3a-24 — a period has a page of its own: its figures are the index's, the timeline leads to it, and an address that names no period says so",
    async run(t) {
      const { page } = t;
      const { L, T, D } = data(t);
      const notes = noteFiles(t, L);
      const lm = new Map(L.map((l) => [l.id, l])), letterIds = new Set(T.map((l) => l.id));
      const loose = (l) => !l.d && /^\d{4}(-\d{2})?$/.test(l.dp ?? "");
      // a year that holds a recording without a transcript and a record dated to a month only, else the fullest year
      const years = new Map();
      for (const [d, e] of Object.entries(D)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) years.set(d.slice(0, 4), (years.get(d.slice(0, 4)) ?? 0) + (e.L?.length ?? 0) + (e.T?.length ?? 0));
      const telling = [...years.keys()].sort().find((y) => [...notes].some((id) => lm.get(id)?.d?.startsWith(y)) && [...L, ...T].some((l) => loose(l) && l.dp.length === 7 && l.dp.startsWith(y)));
      const year = telling ?? [...years].sort((a, b) => b[1] - a[1])[0][0];
      // what the page must count: talks as recordings (a second file listed the same day is not counted again), the
      // recordings without a transcript apart, letters, days with records, and the records dated to a month or a year only
      const talks = []; let letters = 0, days = 0;
      for (const [d, e] of Object.entries(D)) {
        if (!d.startsWith(`${year}-`) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
        const ids = (e.L ?? []).filter((id) => lm.has(id)), set = new Set(ids);
        const ts = ids.filter((id) => !(lm.get(id).dupOf && set.has(lm.get(id).dupOf)));
        const ls = (e.T ?? []).filter((id) => letterIds.has(id)).length;
        if (ts.length + ls) days++;
        talks.push(...ts); letters += ls;
      }
      const silent = talks.filter((id) => notes.has(id)).length, spoken = talks.length - silent;
      const looseN = [...L.filter((l) => !l.dupOf), ...T].filter((l) => loose(l) && l.dp.startsWith(year)).length;
      t.metric("year", +year); t.metric("records", talks.length + letters);

      t.step(`/period/${year}: the figures`);
      await t.go(`/period/${year}`, { wait: 'main section[aria-label="This period in figures"]', timeout: 40_000 });
      await heading(page, year, `the heading “${year}”`);
      const figs = (await page.locator('main section[aria-label="This period in figures"]').innerText()).replace(/\s+/g, " ");
      const fig = (label) => +(figs.match(new RegExp(`${label}\\s*([\\d,]+)`, "i"))?.[1] ?? "-1").replace(/,/g, "");
      t.expect(fig("Talks") === spoken, `Talks ${nf(spoken)} (recordings with a transcript, each once)`, figs, PERIOD);
      t.expect(fig("Letters") === letters, `Letters ${nf(letters)}`, figs, PERIOD);
      t.expect(fig("Days with records") === days, `Days with records ${nf(days)}`, figs, PERIOD);
      if (silent) t.expect(figs.includes(`${nf(silent)} recording${silent === 1 ? "" : "s"} without a transcript`), `“${nf(silent)} recordings without a transcript” beside the talks`, figs, PERIOD);
      const text = await mainText(page);
      t.expect(text.includes(`on ${nf(days)} of its`), `the lede counts ${nf(days)} days with records`, text.slice(0, 400), PERIOD);
      const all = (await page.locator("#period-all").innerText()).replace(/\s+/g, " ");
      t.expect(all.endsWith(nf(talks.length + letters)), `“Every record in date order ${nf(talks.length + letters)}”`, all, PERIOD);
      if (looseN) {
        const lo = (await page.locator("#period-loose").innerText()).replace(/\s+/g, " ");
        t.expect(lo.endsWith(nf(looseN)), `“Dated to a month or a year only ${nf(looseN)}”`, lo, PERIOD);
      }

      t.step("The timeline leads to the period it shows");
      await t.go(`/timeline?from=${year}-01-01&to=${year}-12-31`, { wait: 'main canvas[aria-label^="Timeline of"]' });
      const about = page.locator(`main a[href="/period/${year}"]`, { hasText: "About this period" });
      await about.first().waitFor({ timeout: 15_000 });
      await about.first().click();
      await heading(page, year, `the period page of ${year}`);
      t.expect(here(page).split(/[?#]/)[0] === `/period/${year}`, `/period/${year}`, here(page), TIMELINE);

      t.step("An address that names no period");
      for (const bad of [`${+year + 1}..${year}`, `${year}-13`]) {
        await t.go(`/period/${bad}`, { wait: "main h1" });
        await heading(page, "Period not found", `“Period not found” for /period/${bad}`);
        const s = await mainText(page);
        t.expect(s.includes(`“${bad}” is not a period`), `“${bad}” is not a period.`, s.slice(0, 300), PERIOD);
      }
    },
  },
  {
    id: "audit-today-md", rows: ["3.6"],
    title: "A3b-22 — /today?md= that names no day of the year is corrected to today, and the page says so",
    async run(t) {
      const { page } = t;
      for (const md of ["02-30", "13-01"]) {
        await t.go(`/today?md=${md}`, { wait: "main h1" });
        const msg = page.locator('main [role="status"]', { hasText: "is not a day of the year" });
        await msg.first().waitFor({ timeout: 15_000 });
        const s = (await msg.first().innerText()).replace(/\s+/g, " ");
        t.expect(s.includes(`“${md}” is not a day of the year`), `“${md}” is not a day of the year. This is today, …`, s, TODAY);
        await until(async () => !/[?&]md=/.test(here(page)), `?md=${md} dropped from the address`, { timeout: 8000 });
      }
    },
  },
  {
    id: "audit-row-questions", rows: ["3.4", "3.5"],
    title: "A3b-18, A3b-28 — a talk row with indexed questions links them (/qa?talk=), a second link of its own; the rest of the row still opens the talk",
    async run(t) {
      const { page } = t; const { L } = data(t);
      // the place with the most dated talks that have questions; its first such talk in the list is not needed — any row will do
      const by = new Map();
      for (const l of L) if (l.qa && l.place && l.d && !l.dupOf) by.set(l.place, (by.get(l.place) ?? 0) + 1);
      const place = [...by.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!place) throw new SkipFlow("no dated talk with questions has a place");
      const withQa = new Set(L.filter((l) => l.qa).map((l) => l.id));
      await t.go(`/places/${place}`, { wait: "main h1" });
      const q = page.locator('main a[href^="/qa?talk="]').first();
      await q.waitFor({ timeout: 20_000 });
      const href = (await q.getAttribute("href")) ?? "";
      const id = decodeURIComponent(href.split("talk=")[1] ?? "");
      t.expect(withQa.has(id), "a “Questions” link only on a talk the questions index lists (qa)", id, SHARED);
      const row = q.locator('xpath=ancestor::div[contains(@class,"group")][1]');
      const title = (await row.locator('a[href^="/lectures/"]').first().getAttribute("href")) ?? "";
      t.expect(title === `/lectures/${id}`, `the row's title opening /lectures/${id}`, title, SHARED);
      t.step("“Questions” in the row");
      await q.click();
      await page.waitForURL((u) => u.pathname === "/qa" && u.searchParams.get("talk") === id, { timeout: 15_000 });
      await page.goBack();
      const again = page.locator(`main a[href="${href}"]`).first();
      await again.waitFor({ timeout: 20_000 });
      t.step("the row itself, away from its links");
      const box = await again.locator('xpath=ancestor::div[contains(@class,"group")][1]').boundingBox();
      await page.mouse.click(box.x + box.width - 12, box.y + box.height / 2);
      await page.waitForURL((u) => u.pathname === `/lectures/${id}`, { timeout: 15_000 });
    },
  },
  {
    id: "audit-map-place-list", rows: ["3.3", "3.4"],
    title: "A9b-29 — the globe and a place page list the places of their map beside it (the circles are small targets on a phone): a row selects or opens its place",
    async run(t) {
      const { page } = t;
      const P = t.index("public/index/places.json");
      const place = (Array.isArray(P) ? P : []).find((p) => p.lat != null && p.lng != null && p.slug);
      if (!place) throw new SkipFlow("no place with coordinates in places.json");
      for (const [route, select] of [["/globe", true], [`/places/${place.slug}`, false]]) {
        await t.go(route, { wait: "main h1" });
        const sum = page.locator("main details summary").filter({ hasText: "as a list" }).first();
        await sum.waitFor({ timeout: 20_000 });
        await sum.click();
        const first = page.locator("main details[open] li").first().locator("a, button");
        await first.waitFor();
        const h = (await first.boundingBox())?.height ?? 0;
        if (t.mobile) t.expect(h >= 43.5, "list rows 44 px high on a phone", Math.round(h), "src/features/timeplace/MiniMap.tsx");
        const name = ((await first.innerText()).split("\n")[0] ?? "").trim();
        t.step(`the first row (${name})`);
        await first.click();
        if (select) await until(async () => (await first.getAttribute("aria-pressed")) === "true" && /[?&]place=/.test(here(page)), "the place selected on the globe (aria-pressed, ?place= in the address)");
        else await page.waitForURL((u) => u.pathname.startsWith("/places/"), { timeout: 15_000 });
      }
    },
  },
];
