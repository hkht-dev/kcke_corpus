/* Audit build, package home-journeys-network — the faults the review of 6 December 2026 found on the guided journeys,
 * as a reader would meet them again. Numbers and ids come from the index files (t.index, t.need), never from this file. */
import { SkipFlow, heading, here, nf, num, storage, until } from "./lib.mjs";

const DEFS = "src/features/journeys/definitions.ts";
const BAR = "src/features/journeys/JourneyBar.tsx";
const PAGE = "src/features/journeys/JourneyPage.tsx";
const NET = "src/features/network/NetworkPage.tsx";
const HOME = "src/features/home/Home.tsx";
const DOOR = "src/features/home/FrontDoor.tsx";

/** The cards of the gallery: slug → { title, text, stops, talks[], letters[] } (every number the card shows for a kind). */
async function galleryCards(t) {
  const { page } = t;
  await t.go("/journeys", { wait: 'main section a.card[href^="/journeys/"]', timeout: 30_000 });
  const raw = await page.locator('main section a.card[href^="/journeys/"]').evaluateAll((as) => as.map((a) => ({
    // the card's words without its bar strip (whose caption says "highest 46" beside the key "talks")
    slug: decodeURIComponent(a.getAttribute("href").split("/")[2] ?? ""), title: a.querySelector("h3")?.innerText.trim() ?? "",
    text: (a.querySelector("figure") ? a.innerText.replace(a.querySelector("figure").innerText, " ") : a.innerText).replace(/\s+/g, " "),
  })));
  const all = (text, re) => [...text.matchAll(re)].map((m) => num(m[1]));
  return new Map(raw.map((c) => [c.slug, {
    ...c, stops: all(c.text, /([\d,]+) stops?\b/g).at(-1) ?? NaN, talks: all(c.text, /([\d,]+) talks?\b/g), letters: all(c.text, /([\d,]+) letters?\b/g),
  }]));
}
/** A path holds a recording once: the second file of a recording is left out when its first file is on the path too. */
const oncePerRecording = (files) => { const ids = new Set(files.map((l) => l.id)); return files.filter((l) => !(l.dupOf && ids.has(l.dupOf))); };
const yearOf = (x) => (x.d ?? x.dp ?? "").slice(0, 4);
const barOf = (page) => page.getByRole("navigation", { name: /^Guided journey:/ });
const barText = async (bar) => ((await bar.textContent().catch(() => "")) ?? "").replace(/\s+/g, " ");
/** The network index (public/index/network/people.json), or a skip. */
function peopleNet(t) {
  const net = t.index("public/index/network/people.json");
  if (!net?.nodes?.length || !net?.links?.length) throw new SkipFlow("no people network in this index");
  return net;
}
/** The name in the head of the network's panel, once it is `want`. */
const panelHead = (page, want, what) => until(async () => ((await page.locator("main aside h2").first().innerText().catch(() => "")).trim() === want), what ?? `the panel of ${want}`, { timeout: 20_000 });
const periodShown = (page) => page.evaluate(() => [...document.querySelectorAll("main .label")].find((el) => el.textContent?.trim() === "Period")?.nextElementSibling?.textContent?.trim() ?? "");

export default [
  {
    id: "6.3-journey-once", rows: ["6.3"], title: "Guided journeys count a recording once: year and place journeys agree with the index, and the itinerary of “Initiations” meets no recording twice",
    async run(t) {
      const { page } = t;
      const lectures = t.index("public/index/lectures.json") ?? [], letters = t.index("public/index/letters.json") ?? [];
      if (!lectures.some((l) => l.dupOf)) throw new SkipFlow("no recording is kept in two files in this index");
      const recordings = lectures.filter((l) => !l.dupOf);
      const cards = await galleryCards(t);
      let checked = 0;
      for (const [slug, c] of cards) {
        const year = slug.match(/^year-(\d{4})$/)?.[1]; const place = slug.startsWith("in-") ? slug.slice(3) : null;
        if (!year && !place) continue;
        const talks = recordings.filter((l) => (year ? yearOf(l) === year : l.place === place)).length;
        const mail = letters.filter((l) => (year ? yearOf(l) === year : l.place === place)).length;
        const what = year ? `dated ${year}` : `from the place “${place}”`;
        t.expect(c.talks.length > 0 && c.talks.every((n) => n === talks), `${nf(talks)} talks on the card of “${c.title}” — the recordings ${what} in lectures.json, each counted once`, c.talks.join(" and ") || "no number", DEFS);
        t.expect(c.letters.every((n) => n === mail), `${nf(mail)} letters on the card of “${c.title}” (letters.json)`, c.letters.join(" and "), DEFS);
        t.expect(c.stops === talks + mail, `${nf(talks + mail)} stops on the card of “${c.title}”`, c.stops, DEFS);
        checked++;
      }
      t.expect(checked >= 6, "at least six year and place journeys in the gallery to compare with the index", checked, DEFS);

      const filed = lectures.filter((l) => l.cat === "initiation");
      if (!cards.has("initiations") || !filed.length) { t.warn("no single journey “Initiations” in this data: the itinerary was not walked"); return; }
      const want = oncePerRecording(filed).length;
      t.expect(cards.get("initiations").stops === want, `${nf(want)} stops on the card of “Initiations” (${nf(filed.length)} files of ${nf(want)} recordings)`, cards.get("initiations").stops, DEFS);
      t.step("open the journey “Initiations”");
      await page.locator('main section a.card[href="/journeys/initiations"]').click();
      await page.waitForURL("**/journeys/initiations");
      await heading(page, "Initiations", "the journey “Initiations”");
      const tile = await until(async () => ((await page.locator('section[aria-label="Progress"] dl').innerText().catch(() => "")).replace(/\s+/g, " ").match(/stops\s*([\d,]+)/i) ?? [])[1], "the Stops tile");
      t.expect(num(tile) === want, `${nf(want)} on the Stops tile`, tile, PAGE);
      t.step("read the whole itinerary");
      // the itinerary draws only the rows near the screen: read them once the row under the middle of the screen is drawn, then move on by less than a screen
      const seen = new Set();
      const drawn = () => page.evaluate(() => {
        const mid = window.innerHeight / 2; const rows = [...document.querySelectorAll("main [data-index]")];
        const box = rows[0]?.parentElement?.getBoundingClientRect();
        const under = !!box && box.top < mid && box.bottom > mid;
        if (under && !rows.some((el) => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; })) return null;
        return [...document.querySelectorAll("main article h4 a")].map((a) => a.getAttribute("href") ?? "");
      });
      for (let i = 0; i < 600; i++) {
        for (const h of await until(drawn, "the rows of the itinerary at this place of the page", { timeout: 8000, every: 40 })) {
          const m = h.match(/^\/lectures\/([^?#]+)/); if (!m) continue;
          let id = m[1]; try { id = decodeURIComponent(id); } catch { /* as written */ }
          seen.add(id);
        }
        const end = await page.evaluate(() => { const y = window.scrollY; window.scrollTo({ top: y + Math.round(window.innerHeight * 0.6), behavior: "instant" }); return window.scrollY === y; });
        if (end) break;
      }
      const twin = new Map(lectures.filter((l) => l.dupOf).map((l) => [l.id, l.dupOf]));
      const twice = [...seen].filter((id) => twin.has(id) && seen.has(twin.get(id)));
      t.expect(twice.length === 0, "no stop that is the second file of a recording already on the path", `${twice.length}: ${twice.slice(0, 3).join(", ")}`, DEFS);
      t.expect(seen.size === want, `${nf(want)} different talks in the itinerary`, seen.size, PAGE);
    },
  },
  {
    id: "6.3-journey-names", rows: ["6.3"], title: "Journey titles: always “Śrīla Prabhupāda”; “The final year” is not the last calendar year again; a book with one or two chapters is not a journey",
    async run(t) {
      const { page } = t;
      const cards = await galleryCards(t);
      const bare = [...cards.values()].filter((c) => /(?<!Śrīla )Prabhupāda/.test(c.text)).map((c) => c.title);
      t.expect(bare.length === 0, "“Śrīla Prabhupāda” wherever a journey card names him", `${bare.length} cards without “Śrīla”: ${bare.slice(0, 3).join(" · ")}`, DEFS);
      const places = [...cards.values()].filter((c) => c.slug.startsWith("in-"));
      if (!places.length) throw new SkipFlow("no place journey in this data");
      t.expect(places.every((c) => c.title.startsWith("Śrīla Prabhupāda in ")), "every place journey titled “Śrīla Prabhupāda in <place>”", places.find((c) => !c.title.startsWith("Śrīla Prabhupāda in "))?.title, DEFS);

      const small = [...cards.values()].filter((c) => c.slug.startsWith("book-") && !(c.stops >= 3));
      t.expect(small.length === 0, "every book reading plan with at least 3 chapters", small.map((c) => `${c.title} (${c.stops})`).join(" · "), DEFS);
      const dated = [...(t.index("public/index/lectures.json") ?? []), ...(t.index("public/index/letters.json") ?? [])].map((x) => x.d).filter(Boolean).sort();
      const lastYear = dated.at(-1)?.slice(0, 4);
      const fin = cards.get("final-year"), cal = lastYear ? cards.get(`year-${lastYear}`) : null;
      if (fin && cal) t.expect(fin.stops !== cal.stops || fin.text.replace(fin.title, "") !== cal.text.replace(cal.title, ""), `“${fin.title}” and “${cal.title}” to be two different paths`, `both ${nf(fin.stops)} stops with the same card`, DEFS);
      else t.step("(no pair of “final year” and last calendar year in this data)");

      t.step(`open “${places[0].title}”`);
      await page.locator(`main section a.card[href="/journeys/${places[0].slug}"]`).click();
      await page.waitForURL(`**/journeys/${places[0].slug}`);
      const h1 = await heading(page, "Śrīla Prabhupāda in ", "a heading “Śrīla Prabhupāda in <place>”");
      await until(async () => (await page.title()).startsWith(h1), `the tab title to begin with “${h1}”`, { timeout: 6000 });
    },
  },
  {
    id: "6.3-journey-top", rows: ["6.3"], title: "A journey opened from far down the gallery starts at its top; Back from a stop returns to the same place of the itinerary",
    async run(t) {
      const { page } = t;
      await t.go("/journeys", { wait: 'main section a.card[href^="/journeys/"]', timeout: 30_000 });
      const card = page.locator('main section a.card[href^="/journeys/"]').last();
      const slug = (await card.getAttribute("href")).split("/")[2];
      t.step(`scroll down to the last card and open the journey ${slug}`);
      await card.scrollIntoViewIfNeeded();
      const from = await page.evaluate(() => Math.round(window.scrollY));
      if (from < 600) throw new SkipFlow("the gallery is too short to tell the top of a page from its middle");
      await card.click();
      await page.waitForURL(`**/journeys/${slug}`);
      await page.locator("main article").first().waitFor({ timeout: 15_000 });
      await page.waitForTimeout(700);                                      // the list settles its row heights
      const y = await page.evaluate(() => Math.round(window.scrollY));
      t.expect(y < 40, "the journey to open at the top of its page", `scrolled to ${y} px (the gallery stood at ${from} px)`, PAGE);

      t.step("scroll down the itinerary, open a stop, press Back");
      for (let i = 0; i < 6; i++) { await page.evaluate(() => window.scrollTo({ top: window.scrollY + Math.round(window.innerHeight * 0.8), behavior: "instant" })); await page.waitForTimeout(150); }
      await page.waitForTimeout(400);
      const at = await page.evaluate(() => {
        const rows = [...document.querySelectorAll("main article")];
        const k = rows.findIndex((a) => a.getBoundingClientRect().top > 140 && a.getBoundingClientRect().bottom < window.innerHeight - 140);
        const a = k < 0 ? null : rows[k].querySelector("h4 a");
        return a ? { k, href: a.getAttribute("href"), top: Math.round(a.getBoundingClientRect().top), y: Math.round(window.scrollY) } : null;
      });
      if (!at || at.y < 400) { t.warn(`the journey ${slug} is too short to test the way back`); return; }
      await page.locator("main article").nth(at.k).locator("h4 a").click();
      await page.waitForURL(/[?&]journey=/);
      await page.locator("main h1").first().waitFor({ timeout: 15_000 });
      await page.goBack();
      await page.waitForURL(`**/journeys/${slug}`);
      const back = await until(() => page.evaluate((href) => {
        const a = [...document.querySelectorAll("main article h4 a")].find((x) => x.getAttribute("href") === href);
        return a ? { top: Math.round(a.getBoundingClientRect().top), y: Math.round(window.scrollY) } : null;
      }, at.href), "the stop the reader left from, in the itinerary again", { timeout: 15_000 });
      await page.waitForTimeout(500);
      const top = await page.evaluate((href) => Math.round([...document.querySelectorAll("main article h4 a")].find((x) => x.getAttribute("href") === href)?.getBoundingClientRect().top ?? -9999), at.href);
      t.expect(Math.abs(top - at.top) <= 6, `that stop where it was on the screen (${at.top} px from the top)`, `${top} px (first seen at ${back.top} px)`, PAGE);
    },
  },
  {
    id: "6.3-journey-bar", rows: ["6.3"], title: "Journey bar: “Next” marks nothing; a page that is not the stop gets “Back to stop N”; a stop opened without its number gets it; Reset can be undone",
    async run(t) {
      const { page } = t;
      const slug = `year-${t.need("lensYear").year}`; const verse = t.need("verse");
      const bar = barOf(page);
      const visitedOnBar = () => bar.getByRole("progressbar").getAttribute("aria-valuenow");
      await t.go(`/journeys/${slug}`, { wait: "main h1", timeout: 30_000 });
      t.step("Start the journey");
      await page.getByRole("link", { name: "Start the journey" }).click();
      await page.waitForURL(new RegExp(`[?&]journey=${slug}&stop=1\\b`));
      await bar.waitFor({ timeout: 15_000 });
      t.step("Next");
      await bar.getByRole("link", { name: /^Next/ }).click();
      await page.waitForURL(/[?&]stop=2\b/);
      await until(async () => /Stop 2 of/i.test(await barText(bar)), "the bar at stop 2");
      t.expect((await visitedOnBar()) === "0", "no stop marked as read after “Next”", await visitedOnBar(), BAR);
      const stop2 = new URL(page.url()).pathname;

      t.step("open a verse page with the journey and stop 2 in its address");
      await t.go(`/verse/${verse.id}?journey=${slug}&stop=2`, { wait: "main h1" });
      await bar.waitFor({ timeout: 15_000 });
      const off = await barText(bar);
      t.expect(/not a stop/i.test(off) && !/Stop 2 of/i.test(off), "the bar to say that this page is not a stop of the journey", off.slice(0, 120), BAR);
      t.expect((await bar.getByRole("progressbar").count()) === 0 && (await bar.getByRole("button", { name: /^Mark as read/ }).count()) === 0, "nothing on that bar that marks a stop as read", "a progress line or a mark button", BAR);
      t.step("Back to stop 2");
      await bar.getByRole("link", { name: /^Back to stop 2$/ }).click();
      await page.waitForURL((u) => new URL(u).pathname === stop2 && /[?&]stop=2\b/.test(new URL(u).search));
      await until(async () => /Stop 2 of/i.test(await barText(bar)), "the bar at stop 2 again");

      for (const q of ["", "&stop=abc", "&stop=1"]) {
        t.step(`open stop 2 with ?journey=${slug}${q}`);
        await t.go(`${stop2}?journey=${slug}${q}`, { wait: "main h1" });
        await until(async () => /Stop 2 of/i.test(await barText(bar)), `the bar of stop 2 on its own page (address …${q || " without a stop"})`, { timeout: 15_000 });
        await until(() => /[?&]stop=2\b/.test(page.url()), "stop=2 in the address", { timeout: 5000 });
      }

      t.step("Mark as read and continue");
      await bar.getByRole("button", { name: "Mark as read and continue to the next stop" }).click();
      await page.waitForURL(/[?&]stop=3\b/);
      await until(async () => (await visitedOnBar()) === "1", "one stop visited on the bar");

      t.step("the itinerary: Reset, then Undo");
      let asked = false; page.on("dialog", (d) => { asked = true; d.dismiss().catch(() => {}); });
      await t.go(`/journeys/${slug}`, { wait: "main h1", timeout: 30_000 });
      const progress = page.locator('section[aria-label="Progress"]');
      const reset = progress.getByRole("button", { name: "Reset" });
      await reset.waitFor({ timeout: 15_000 });
      await reset.click();
      const undo = progress.getByRole("button", { name: "Undo" });
      await undo.waitFor({ timeout: 5000 }).catch(() => t.expect(false, "“Undo” after Reset, without a question box of the browser", asked ? "the browser asked with its own box" : "no Undo", PAGE));
      t.expect(!asked, "no question box of the browser", "window.confirm", PAGE);
      t.expect(!(await storage(page, "vani-journeys"))?.state?.p?.[slug], "the progress of the journey cleared", JSON.stringify((await storage(page, "vani-journeys"))?.state?.p?.[slug]), PAGE);
      await undo.click();
      await until(async () => ((await storage(page, "vani-journeys"))?.state?.p?.[slug]?.v ?? []).length === 1, "the one visited stop back after Undo");
      await page.getByRole("link", { name: /^Continue at stop / }).waitFor({ timeout: 5000 });
      t.expect(here(page) === `/journeys/${slug}`, "still on the itinerary", here(page), PAGE);
    },
  },
  {
    id: "6.3-journey-focus", rows: ["6.3", "10.3"], desktop: true, title: "Journey chart: a bar reached with the keyboard shows the site's focus ring",
    async run(t) {
      const { page } = t;
      await t.go(`/journeys/year-${t.need("lensYear").year}`, { wait: 'section[aria-label="Shape of the journey"] figure button', timeout: 30_000 });
      const first = page.locator('section[aria-label="Shape of the journey"] figure button').first();
      await first.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      const ring = await first.evaluate((el) => { const s = getComputedStyle(el); return { on: el.matches(":focus-visible"), style: s.outlineStyle, width: parseFloat(s.outlineWidth) }; });
      t.expect(ring.on && ring.style !== "none" && ring.width >= 2, "an outline of at least 2 px on the focused bar", JSON.stringify(ring), "src/features/journeys/parts.tsx");
    },
  },
  {
    id: "4.3-network-address", rows: ["4.3"], title: "Network: the chosen person, the period, the threshold and the order of the table live in the address — a reload, a shared link and Back from a person's page show the same view",
    async run(t) {
      const { page } = t;
      const net = peopleNet(t);
      const years = [...new Set(net.links.flatMap((l) => Object.keys(l.years ?? {})))].map(Number).sort((a, b) => a - b);
      if (years.length < 4) throw new SkipFlow("fewer than four years in the network");
      const from = years.at(-3), to = years.at(-1), period = `${from}–${String(to).slice(2)}`;
      const who = [...net.nodes].sort((a, b) => b.talks - a.talks)[0];
      const url = `/people/network?p=${encodeURIComponent(who.id)}&w=10&from=${from}&to=${to}&sort=first`;
      await t.go(url, { wait: "main aside h2", timeout: 30_000 });
      await panelHead(page, who.name);
      const check = async (w, when) => {
        t.expect((await page.locator("#net-w").inputValue()) === w, `the threshold “${w}+ talks” ${when}`, await page.locator("#net-w").inputValue(), NET);
        t.expect((await periodShown(page)) === period, `the period ${period} ${when}`, await periodShown(page), NET);
        t.expect((await page.getByRole("button", { name: "First letter" }).getAttribute("aria-pressed")) === "true", `the recipients in the order of the first letter ${when}`, "another order", NET);
      };
      await check("10", "from the address");
      t.step("choose the threshold 6+ talks");
      const steps = await page.evaluate(() => history.length);
      await page.locator("#net-w").selectOption("6");
      await until(() => /[?&]w=6(&|$)/.test(page.url()), "w=6 in the address");
      t.expect((await page.evaluate(() => history.length)) === steps, "the address replaced, not a new step of the browser's history", `${await page.evaluate(() => history.length)} steps (were ${steps})`, NET);
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await panelHead(page, who.name, `${who.name} still chosen after a reload`);
      await check("6", "after a reload");
      t.step("open the person's page from the panel, then Back");
      const before = here(page);
      await page.locator("main aside").getByRole("link", { name: /^Open page/ }).click();
      await page.waitForURL((u) => new URL(u).pathname === `/people/${who.id}`);
      await page.goBack();
      await panelHead(page, who.name, `${who.name} still chosen after Back`);
      t.expect(here(page) === before, `the same address after Back (${before})`, here(page), NET);
      await check("6", "after Back");
    },
  },
  {
    id: "4.3-network-list", rows: ["4.3", "10.3"], desktop: true, title: "Network without a pointer: every person of the graph in a list that sorts and chooses; the keyboard follows the panel; the search field and the threshold show the focus ring",
    async run(t) {
      const { page } = t;
      peopleNet(t);
      await t.go("/people/network", { wait: "main details summary", timeout: 30_000 });
      const summary = page.locator("main details summary");
      const n = num(((await summary.innerText()).match(/All ([\d,]+) people/) ?? [])[1]);
      t.expect(n > 12, "a list “All N people” under the graph", (await summary.innerText()).slice(0, 80), NET);
      const graph = (await page.locator("main canvas[role=img]").first().getAttribute("aria-label")) ?? "";
      t.expect(graph.startsWith(`Network of ${n} people`), `the graph's description counts the same ${nf(n)} people`, graph.slice(0, 60), NET);
      t.step("open the list with the keyboard");
      await summary.focus(); await page.keyboard.press("Enter");
      const rows = page.locator("main details table tbody tr");
      await rows.first().waitFor();
      t.expect((await rows.count()) === n, `${nf(n)} rows in the list`, await rows.count(), NET);
      t.step("sort by Talks");
      await page.locator("main details thead").getByRole("button", { name: "Talks" }).click();
      const col = await rows.evaluateAll((trs) => trs.map((tr) => Number(tr.cells[2].innerText.replace(/\D/g, ""))));
      t.expect(col.every((v, i) => i === 0 || col[i - 1] >= v), "the list in the order of talks, most first", col.slice(0, 5).join(", "), NET);
      t.step("choose the third name with the keyboard");
      const third = rows.nth(2).locator("th button"); const name = (await third.innerText()).trim();
      await third.focus(); await page.keyboard.press("Enter");
      await panelHead(page, name);
      t.expect(/[?&]p=/.test(page.url()), "the chosen person in the address", here(page), NET);
      t.expect(await page.evaluate(() => !!document.activeElement?.closest("main aside")), "the keyboard in the person's panel", await page.evaluate(() => document.activeElement?.tagName), NET);
      t.step("the number beside the first partner, with the keyboard");
      await page.locator("main aside li button[aria-label^='List the']").first().focus(); await page.keyboard.press("Enter");
      await until(async () => (await page.locator("main aside h2").first().innerText()).includes(" and "), "the talks the two share");
      t.expect(await page.evaluate(() => !!document.activeElement?.closest("main aside")), "the keyboard still in the panel (the pressed button is gone)", await page.evaluate(() => document.activeElement?.tagName), NET);
      for (const [sel, what] of [["#net-q", "the search field"], ["#net-w", "the threshold"]]) {
        t.step(`move the keyboard to ${what}`);
        await page.locator(sel).focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab");
        // the ring grows in with a short transition: read it until it is drawn (or 2 s have passed)
        const ringOf = () => page.evaluate((sel) => { const el = document.querySelector(sel); return getComputedStyle(sel === "#net-q" ? el.parentElement : el).boxShadow; }, sel);
        let ring = await ringOf();
        await until(async () => / 3px(,|$)/.test(ring = await ringOf()), `the ring on ${what}`, { timeout: 2_000 }).catch(() => {});
        t.expect(/ 3px(,|$)/.test(ring), `the 3 px focus ring of every text field on ${what}`, ring.slice(0, 120), NET);
      }
    },
  },
  {
    id: "4.3-network-tie", rows: ["4.3"], title: "Person page and network joined: “See in the network” chooses the person; the number beside a partner lists the talks the two share, each recording once",
    async run(t) {
      const { page } = t;
      const net = peopleNet(t);
      const lectures = t.index("public/index/lectures.json") ?? [];
      if (!lectures.length) throw new SkipFlow("no lectures.json");
      const who = [...net.nodes].sort((a, b) => b.talks - a.talks)[0];
      await t.go(`/people/${encodeURIComponent(who.id)}`, { wait: "main h1", timeout: 30_000 });
      t.step("See in the network");
      await page.locator("main").getByRole("link", { name: /in the network$/i }).first().click({ timeout: 20_000 });
      await page.waitForURL((u) => new URL(u).pathname === "/people/network" && new URL(u).searchParams.get("p") === who.id);
      await panelHead(page, who.name, `${who.name} chosen in the network`);
      t.step("the number beside the first partner");
      const count = page.locator("main aside li button[aria-label^='List the']").first();
      const label = (await count.getAttribute("aria-label")) ?? "";
      const m = label.match(/^List the ([\d,]+) talks? with (.+)$/);
      t.expect(!!m, "a button “List the N talks with …” beside a partner", label, NET);
      const n = num(m[1]), other = m[2];
      await count.click();
      await until(async () => (await page.locator("main aside h2").first().innerText()).includes(" and "), "the talks the two share");
      const withId = new URL(page.url()).searchParams.get("with");
      t.expect(!!withId, "the second person in the address", here(page), NET);
      const ids = await page.locator("main aside ul a[href^='/lectures/']").evaluateAll((as) => as.map((a) => decodeURIComponent((a.getAttribute("href") ?? "").split("/")[2]?.split(/[?#]/)[0] ?? "")));
      t.expect(ids.length === n, `${nf(n)} talks listed, as the number said`, ids.length, NET);
      t.expect(new Set(ids).size === ids.length, "no talk listed twice", `${ids.length - new Set(ids).size} repeated`, NET);
      // each listed talk is a first file, and one of the files of that recording names both people
      const speakers = new Map();
      for (const l of lectures) { const k = l.dupOf ?? l.id; const s = speakers.get(k) ?? new Set(); for (const x of l.sp ?? []) s.add(x); speakers.set(k, s); }
      const second = new Set(lectures.filter((l) => l.dupOf).map((l) => l.id));
      const bad = ids.filter((id) => second.has(id) || !(speakers.get(id)?.has(who.id) && speakers.get(id)?.has(withId)));
      t.expect(bad.length === 0, `every talk a recording (its first file) in which both ${who.id} and ${withId} speak`, bad.slice(0, 3).join(", "), "src/features/network/lib.ts");
      t.step(`See ${other} in the network`);
      await page.locator("main aside").getByRole("button", { name: `See ${other} in the network` }).click();
      await panelHead(page, other);
      t.expect(!new URL(page.url()).searchParams.has("with"), "no second person in the address any more", here(page), NET);
    },
  },
  {
    id: "4.3-network-letters", rows: ["4.3"], title: "Network, second kind of tie: “were written to together” draws ties from letters addressed to two people, and the number beside a partner lists exactly those letters",
    async run(t) {
      const { page } = t;
      const net = peopleNet(t);
      const letters = t.index("public/index/letters.json") ?? [];
      if (!letters.length) throw new SkipFlow("no letters.json");
      // the heaviest pair from the index: people with three letters or more (always in the network), counted per letter
      const ok = new Set(net.nodes.filter((n) => n.letters >= 3).map((n) => n.id));
      const pairs = new Map();
      for (const l of letters) {
        const to = [...new Set(l.toSlugs?.length ? l.toSlugs : [l.toSlug])].filter((s) => ok.has(s)).sort();
        for (let i = 0; i < to.length; i++) for (let j = i + 1; j < to.length; j++) { const k = `${to[i]}|${to[j]}`; pairs.set(k, (pairs.get(k) ?? 0) + 1); }
      }
      const top = [...pairs.entries()].sort((x, y) => y[1] - x[1])[0];
      if (!top || top[1] < 2) throw new SkipFlow("no two people written to together twice");
      const [a, b] = top[0].split("|");
      const nameOf = new Map(net.nodes.map((n) => [n.id, n.name]));
      await t.go(`/people/network?p=${encodeURIComponent(a)}`, { wait: "#net-by", timeout: 30_000 });
      await panelHead(page, nameOf.get(a));
      t.step("choose “were written to together”");
      await page.selectOption("#net-by", "letters");
      await page.waitForURL((u) => new URL(u).searchParams.get("by") === "letters");
      const opts = () => page.locator("#net-w option").evaluateAll((os) => os.map((o) => o.textContent ?? ""));
      await until(async () => (await opts()).every((o) => /letters$/.test(o)), "the threshold counts letters").catch(async () => t.expect(false, "the threshold counts letters", (await opts()).join(" / "), NET));
      t.step(`the number beside ${b}`);
      const count = page.locator("main aside li button[aria-label^='List the'][aria-label$='letters addressed to both']").first();
      await count.waitFor({ timeout: 30_000 });
      const label = (await count.getAttribute("aria-label")) ?? "";
      const n = num(label.match(/^List the ([\d,]+) letters?/)?.[1]);
      t.expect(n === top[1], `the first partner's number is the ${nf(top[1])} letters addressed to ${a} and ${b}`, label, "src/features/network/lib.ts");
      await count.click();
      await until(async () => (await page.locator("main aside h2").first().innerText()).includes(" and "), "the letters the two share");
      // the first partner is b, or one with as many letters
      const w = new URL(page.url()).searchParams.get("with") ?? "";
      t.expect(pairs.get([a, w].sort().join("|")) === n, "the second person in the address, written to together with the first as often as the number said", here(page), NET);
      const ids = await page.locator("main aside ul a[href^='/letters/']").evaluateAll((as) => as.map((a) => decodeURIComponent((a.getAttribute("href") ?? "").split("/")[2]?.split(/[?#]/)[0] ?? "")));
      t.expect(ids.length === n, `${nf(n)} letters listed, as the number said`, ids.length, NET);
      const byId = new Map(letters.map((l) => [l.id, l]));
      const bad = ids.filter((id) => { const l = byId.get(id); const to = l ? (l.toSlugs?.length ? l.toSlugs : [l.toSlug]) : []; return !(to.includes(a) && to.includes(w)); });
      t.expect(bad.length === 0 && new Set(ids).size === ids.length, "every letter listed once and addressed to both", bad.slice(0, 3).join(", "), "src/features/network/lib.ts");
      t.step("back to “spoke together”");
      await page.selectOption("#net-by", "talks");
      await page.waitForURL((u) => !new URL(u).searchParams.has("by") && !new URL(u).searchParams.has("with"));
    },
  },
  {
    id: "4.3-network-names", rows: ["4.3"], title: "One name, “Network”, for the page (heading, tab, breadcrumb, constellation button); no name in the table of recipients is cut",
    async run(t) {
      const { page } = t;
      peopleNet(t);
      await t.go("/people/network", { wait: "#corr-h", timeout: 30_000 });
      await heading(page, (s) => s === "Network", "the heading “Network”");
      t.expect(/^Network\b/.test(await page.title()), "a tab title that begins with “Network”", await page.title(), NET);
      const crumbs = (await page.locator('nav[aria-label="Breadcrumb"]').first().innerText().catch(() => "")).replace(/\s+/g, " ");
      t.expect(/Letters.*People.*Network/.test(crumbs), "the breadcrumb Letters › People › Network", crumbs, NET);
      const cut = await page.evaluate(() => [...(document.querySelector("#corr-h")?.closest("section")?.querySelectorAll("tbody th a > span") ?? [])]
        .filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent));
      // a long name wraps (WCAG 1.4.12: nothing is lost with wider text spacing either)
      t.expect(cut.length === 0, "every recipient's name shown whole (a long one wraps)", cut.slice(0, 4).join(", "), NET);
      await t.go("/constellation", { wait: "main h1", timeout: 30_000 });
      const netLink = page.locator("main").getByRole("link", { name: /^Network$/ });
      await netLink.first().waitFor({ timeout: 15_000 }).catch(() => {});      // the header's buttons come with the page's data
      t.expect((await netLink.count()) === 1, "the constellation's button to the network called “Network”", await page.locator("main header a, main a.btn").allInnerTexts().then((a) => a.join(" | ")), "src/features/network/ConstellationPage.tsx");
    },
  },
  {
    id: "11.8-home-index-fails", rows: ["11.8-home"], title: "Home page with its index files failing: one line says so and offers “Try again”, the verse of the day says it could not be chosen; “Try again” brings the figures",
    async run(t) {
      const { page } = t;
      const m = t.index("public/index/manifest.json");
      if (!m?.counts) throw new SkipFlow("no manifest in this index");
      t.allow(/\/index\/(manifest|stats|citecounts)\.json/);
      let block = true;
      await page.route(/\/index\/(manifest|stats|citecounts)\.json/, (r) => (block ? r.abort("failed") : r.continue()));
      t.step("open the home page with manifest.json, stats.json and citecounts.json failing");
      await t.go("/", { wait: "main h1" });
      const alert = page.locator("main [role=alert]").filter({ hasText: "could not be loaded" }).first();
      await alert.waitFor({ timeout: 20_000 }).catch(() => {});
      t.expect(await alert.isVisible().catch(() => false), "a line “The library’s index could not be loaded just now” under the hero", "no such line", HOME);
      const votd = page.locator("main article").first();
      await until(async () => /could not be chosen/i.test(await votd.innerText().catch(() => "")), "the verse of the day to say it could not be chosen", { timeout: 20_000 }).catch(() => {});
      t.expect(/could not be chosen/i.test(await votd.innerText()), "the verse of the day to say that today’s verse could not be chosen", (await votd.innerText()).replace(/\s+/g, " ").slice(0, 100), HOME);
      t.expect((await votd.locator("[aria-busy=true]").count()) === 0, "no grey placeholder left busy in the verse of the day", "a busy placeholder", HOME);
      t.step("let the files through again and press “Try again” under the hero");
      block = false;
      await alert.getByRole("button", { name: "Try again" }).click();
      const want = nf(m.counts.verses);
      await until(async () => (await page.locator("main dl dd").first().innerText().catch(() => "")).trim() === want, `the first figure to read ${want}`, { timeout: 20_000 }).catch(() => {});
      t.expect((await page.locator("main dl dd").first().innerText()).trim() === want, `${want} verses in the hero (manifest.json)`, await page.locator("main dl dd").first().innerText(), HOME);
      t.expect((await page.locator("main [role=alert]").filter({ hasText: "could not be loaded" }).count()) === 0, "the line gone once the index has come", "the line still there", HOME);
    },
  },
  {
    id: "6.2-home-surprise", rows: ["6.2"], title: "“Open the corpus anywhere”: five kinds — a verse, a talk, a letter, a book chapter, a song — each button opens a text of its kind; “Surprise me” opens one of them",
    async run(t) {
      const { page } = t;
      const kinds = [["A verse", /^\/verse\//], ["A talk", /^\/lectures\//], ["A letter", /^\/letters\//], ["A chapter", /^\/books\/[^/]+\/[^/]+/], ["A song", /^\/songs\/[^/]+/]];
      const dup = new Set((t.index("public/index/lectures.json") ?? []).filter((l) => l.dupOf).map((l) => l.id));
      const press = async (name) => {
        await t.go("/", { wait: "main h1" });
        t.step(`press “${name}”`);
        await page.getByRole("button", { name, exact: true }).first().click();
        await page.waitForURL((u) => u.pathname !== "/", { timeout: 20_000 });
        await until(async () => { const h = (await page.locator("main h1").first().innerText().catch(() => "")).trim(); return !!h && h !== "Vāṇī Atlas"; }, "the opened page's own heading", { timeout: 20_000 });
        return { path: decodeURIComponent(new URL(page.url()).pathname), h1: (await page.locator("main h1").first().innerText()).trim() };
      };
      const text = (await (async () => { await t.go("/", { wait: "main h1" }); return page.locator("main").innerText(); })()).replace(/\s+/g, " ");
      t.expect(/a book chapter or a song/i.test(text), "the card to name the five kinds it draws from", text.match(/Open the corpus anywhere.{0,160}/)?.[0], HOME);
      for (const [name, re] of kinds) {
        const r = await press(name);
        t.expect(re.test(r.path), `“${name}” to open a page of its kind`, r.path, HOME);
        t.expect(!/not found|could not/i.test(r.h1), "a page that exists", `${r.path}: ${r.h1}`, HOME);
        if (name === "A talk") t.expect(!dup.has(r.path.split("/")[2]), "a talk that is not the second file of a recording", r.path, HOME);
      }
      for (let i = 0; i < 3; i++) {
        const r = await press("Surprise me");
        t.expect(kinds.some(([, re]) => re.test(r.path)), "“Surprise me” to open a verse, talk, letter, book chapter or song", r.path, HOME);
        t.expect(!/not found|could not/i.test(r.h1), "a page that exists", `${r.path}: ${r.h1}`, HOME);
      }
    },
  },
  {
    id: "6.2-home-verse-of-the-day", rows: ["6.2", "11.3"], title: "Verse of the day: one of the verses cited elsewhere (citecounts.json), the one today’s date picks, and the card says how it is chosen; one primary button on the page",
    async run(t) {
      const { page } = t;
      const cites = t.index("public/index/citecounts.json");
      if (!cites) throw new SkipFlow("no citecounts.json in this index");
      const pool = Object.entries(cites).filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      await t.go("/", { wait: "main article h2 a" });
      // the reader's own calendar date, as the page reads it
      const day = await page.evaluate(() => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); });
      const gcd = (a, b) => (b ? gcd(b, a % b) : a);
      const step = [7919, 6007, 4999, 3001, 1009, 101, 1].find((p) => gcd(p, pool.length) === 1) ?? 1;
      const [want, n] = pool[((day % pool.length) * step) % pool.length];
      const href = decodeURIComponent((await page.locator("main article h2 a").first().getAttribute("href")) ?? "");
      t.expect(href === `/verse/${want}`, `today’s verse ${want} (day ${day}, the cited verses in a fixed scattered order)`, href, HOME);
      const card = (await page.locator("main article").first().innerText()).replace(/\s+/g, " ");
      t.expect(card.includes(`Cited ${nf(n)} ${n === 1 ? "time" : "times"}`), `“Cited ${nf(n)} times” (citecounts.json)`, card.match(/Cited [\d,]+ \w+/)?.[0], HOME);
      t.expect(card.includes(`from the ${nf(pool.length)} verses`), `the card to say it draws from the ${nf(pool.length)} cited verses`, card.slice(-160), HOME);
      const books = new Set(pool.map(([id]) => id.split("_")[0]));
      t.expect(books.size >= 5, "cited verses of all five books in the pool", [...books].join(", "), HOME);
      const primary = await page.locator("main .btn-primary").evaluateAll((bs) => bs.filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== "hidden").map((b) => b.textContent.trim()));
      t.expect(primary.length === 1 && /Surprise me/.test(primary[0]), "one primary button on the home page: “Surprise me”", primary.join(" | "), HOME);
    },
  },
  {
    id: "11.8-home-ways-in", rows: ["11.8-home"], title: "Home page: tiles for Songs and Journeys among the ways in, and links to Places, Network, Search and My Atlas; songs among the hero’s figures",
    async run(t) {
      const { page } = t;
      const m = t.index("public/index/manifest.json");
      await t.go("/", { wait: 'section[aria-label="Areas of the atlas"] h3' });
      const tiles = await page.locator('section[aria-label="Areas of the atlas"] h3').allInnerTexts();
      for (const want of ["Songs", "Journeys", "Scriptures", "Talks", "Letters"]) t.expect(tiles.includes(want), `a tile “${want}”`, tiles.join(", "), HOME);
      const hrefs = new Set(await page.locator("main a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href"))));
      for (const want of ["/journeys", "/songs", "/places", "/people/network", "/search", "/me"]) t.expect(hrefs.has(want), `a link to ${want} on the page`, [...hrefs].filter((h) => h.split("/").length <= 3).slice(0, 30).join(" "), HOME);
      const songs = m?.counts ? (m.counts.songs ?? m.counts.files - m.counts.verses - m.counts.lectures - m.counts.letters - m.counts.bookChapters) : null;
      if (songs != null) {
        const figs = (await page.locator("main dl").first().innerText()).replace(/\s+/g, " ");
        t.expect(figs.includes(`${nf(songs)} Songs`) || new RegExp(`${nf(songs)}\\s*•?\\s*songs`, "i").test(figs), `${nf(songs)} songs among the hero’s figures`, figs, HOME);
      }
    },
  },
  {
    id: "10.3-home-rest", rows: ["10.3"], title: "The constellation behind the home hero comes to rest by itself (WCAG 2.2.2): no change in 1.5 s, 8 s after the page opens, with motion allowed",
    async run(t) {
      const { page } = t;
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await t.go("/", { wait: "main section canvas" });
      const grab = () => page.evaluate(() => { const c = document.querySelector("main section canvas"); if (!c?.width) return null; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; const out = []; for (let i = 0; i < d.length; i += 4) { h = (d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7 + d[i + 3]) | 0; out.push(h); } return out; });
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return (100 * n) / a.length; };
      await page.waitForTimeout(1200);
      const a0 = await grab(); await page.waitForTimeout(600); const b0 = await grab();
      t.step("wait 8 s without touching the page");
      await page.waitForTimeout(8000);
      const a = await grab(); await page.waitForTimeout(1500); const b = await grab();
      if (!a || !b) throw new SkipFlow("no canvas drawn behind the hero (no 2D context)");
      t.metric("movingAtStartPct", a0 && b0 ? +diff(a0, b0).toFixed(2) : null);
      t.expect(diff(a, b) === 0, "a still picture 8 s after the page opens", `${diff(a, b).toFixed(2)} % of the pixels changed in 1.5 s`, "src/features/home/Constellation.tsx");
    },
  },
  {
    id: "11.8-home-front-door", rows: ["11.8-home", "6.3"], title: "Home page: a first visit shows three guided journeys to begin with (each opens); a reader in the middle of a journey is offered its next stop",
    async run(t) {
      const { page } = t;
      await t.go("/", { wait: "main h1" });
      await page.evaluate(() => { localStorage.removeItem("vani-last"); localStorage.removeItem("vani-journeys"); });
      await t.go("/", { wait: "section[aria-labelledby=start-here] ol a" });
      const paths = await page.locator("section[aria-labelledby=start-here] ol a").evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), title: a.querySelector("span span")?.textContent?.trim() ?? "" })));
      t.expect(paths.length === 3, "three journeys under “Start here”", paths.length, DOOR);
      for (const x of paths) {
        await t.go(x.href, { wait: "main h1", timeout: 30_000 });
        const h1 = (await page.locator("main h1").first().innerText()).trim();
        t.expect(h1.startsWith(x.title), `“${x.title}” to open its journey`, h1, DOOR);
      }
      const lectures = t.index("public/index/lectures.json") ?? [];
      const years = lectures.map((l) => l.d?.slice(0, 4)).filter(Boolean).sort();
      const year = years[Math.floor(years.length / 2)];
      if (!year) throw new SkipFlow("no dated talk in this index");
      const slug = `year-${year}`;
      t.step(`open the journey ${slug}, start it and mark the first stop as read`);
      await t.go(`/journeys/${slug}`, { wait: "main h1", timeout: 30_000 });
      const first = await page.locator("main").getByRole("link", { name: /^Start the journey/ }).first().getAttribute("href");
      await t.go(first, { wait: "main h1", timeout: 30_000 });
      const mark = page.getByRole("button", { name: /^Mark as read/ }).first();
      await mark.click();
      await until(async () => !!(await storage(page, "vani-journeys"))?.state?.p?.[slug]?.v?.length, "the first stop marked", { timeout: 10_000 });
      await t.go("/", { wait: "main h1" });
      const card = page.locator("main a").filter({ hasText: "Your journey" }).first();
      await card.waitFor({ timeout: 30_000 });
      const href = (await card.getAttribute("href")) ?? "";
      t.expect(href.includes(`journey=${slug}`) && /[?&]stop=2\b/.test(href), `a card “Your journey” that opens stop 2 of ${slug}`, href, DOOR);
      t.expect((await page.locator("section[aria-labelledby=start-here]").count()) === 0, "no “Start here” for a reader who has begun", "the strip still there", DOOR);
    },
  },
  {
    id: "4.3-person-partners", rows: ["4.3"], title: "A person’s page names the people most often in the same talks (each recording once); a number opens the network on the two of them, with as many talks",
    async run(t) {
      const { page } = t;
      const net = peopleNet(t);
      const lectures = t.index("public/index/lectures.json") ?? [];
      const known = new Set(net.nodes.map((n) => n.id));
      const recs = new Map();
      for (const l of lectures) { const k = l.dupOf ?? l.id; const s = recs.get(k) ?? new Set(); for (const x of l.sp ?? []) if (known.has(x)) s.add(x); recs.set(k, s); }
      const who = net.nodes.slice().sort((a, b) => b.talks - a.talks)[0];
      const with_ = new Map();
      for (const s of recs.values()) if (s.has(who.id)) for (const o of s) if (o !== who.id) with_.set(o, (with_.get(o) ?? 0) + 1);
      const top = [...with_].sort((a, b) => b[1] - a[1])[0];
      if (!top || top[1] < 2) throw new SkipFlow("no one shares two talks with the busiest speaker");
      await t.go(`/people/${who.id}`, { wait: 'section[aria-label="Most often in the same talks"] ol a', timeout: 30_000 });
      const card = page.locator('section[aria-label="Most often in the same talks"]');
      const first = await card.locator("ol li").first().locator("a").evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), text: a.textContent.trim() })));
      t.expect(first[0]?.href === `/people/${top[0]}`, `${top[0]} first (${top[1]} recordings shared with ${who.id})`, first[0]?.href, "src/features/network/Partners.tsx");
      t.expect(num(first[1]?.text) === top[1], `${top[1]} talks beside that name`, first[1]?.text, "src/features/network/Partners.tsx");
      t.step(`press “${first[1]?.text}”`);
      await card.locator("ol li").first().locator("a").nth(1).click();
      await until(async () => /: [\d,]+ talks? in which both speak/.test(await page.locator("main p.sr-only[aria-live]").first().textContent().catch(() => "")), "the network to show the tie", { timeout: 20_000 });
      const line = (await page.locator("main p.sr-only[aria-live]").first().textContent()) ?? "";
      t.expect(num(line.match(/: ([\d,]+) talks?/)?.[1]) === top[1], `the network’s tie of the two: ${top[1]} talks`, line, NET);
    },
  },
  {
    id: "6.3-journey-subject", rows: ["6.3"], title: "A journey page links back to its subject: a year to the timeline of that year, a place to its page, a verse to the verse",
    async run(t) {
      const { page } = t;
      const cards = await galleryCards(t);
      const pick = (re) => [...cards.keys()].find((s) => re.test(s));
      const cases = [[pick(/^year-\d{4}$/), (s) => `/timeline?year=${s.slice(5)}`], [pick(/^in-/), (s) => `/places/${s.slice(3)}`], [pick(/^verse-/), (s) => `/verse/${s.slice(6)}`]].filter(([s]) => s);
      t.expect(cases.length === 3, "a year, a place and a verse journey in the gallery", cases.map(([s]) => s).join(", "), DEFS);
      for (const [slug, want] of cases) {
        await t.go(`/journeys/${slug}`, { wait: "main h1", timeout: 30_000 });
        const links = await page.locator("main a.btn").evaluateAll((as) => as.map((a) => decodeURIComponent(a.getAttribute("href") ?? "")));
        t.expect(links.includes(want(slug)), `a link back to ${want(slug)}`, links.join(" | "), PAGE);
      }
    },
  },
  {
    id: "11.8-home-returning-row", rows: ["11.8-home"], title: "Home page for a returning reader: after reading a talk and then a letter, “Continue reading” offers the letter, “Also continue” the talk, and a card shows today’s reading against the daily goal",
    async run(t) {
      const { page } = t;
      const talk = t.need("talk"), letter = t.need("letter");
      // read as a reader does: the tracker counts time while the page is visible and the reader active
      const read = async (path) => {
        await t.go(path, { wait: "main h1", timeout: 30_000 });
        for (let i = 0; i < 14; i++) { await page.mouse.move(120 + i * 9, 320 + (i % 3) * 25); await page.mouse.wheel(0, 40); await page.waitForTimeout(1000); }
      };
      t.step("read a talk, then a letter");
      await read(`/lectures/${encodeURIComponent(talk.id)}`);
      await read(`/letters/${encodeURIComponent(letter.id)}`);
      await t.go("/", { wait: "main h1" });
      const row = page.getByRole("navigation", { name: "Continue each kind of reading" });
      await row.waitFor({ timeout: 20_000 });
      const hrefs = (await row.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""))).map((h) => decodeURIComponent(h.split(/[?#]/)[0]));
      t.expect(hrefs.includes(`/lectures/${talk.id}`), "the talk under “Also continue”", hrefs.join(" | "), DOOR);
      t.expect(!hrefs.includes(`/letters/${letter.id}`), "not the letter, which “Continue reading” already offers", hrefs.join(" | "), DOOR);
      const cont = (await page.locator("main a").filter({ hasText: "Continue reading" }).first().getAttribute("href")) ?? "";
      t.expect(decodeURIComponent(cont.split(/[?#]/)[0]) === `/letters/${letter.id}`, "“Continue reading” opens the letter", cont, DOOR);
      const today = (await page.locator("main a[href='/me']").filter({ hasText: "Today’s reading" }).first().getAttribute("aria-label")) ?? "";
      t.expect(/^Today: [\d,]+ of [\d,]+ minutes read/.test(today), "a card “Today’s reading” with the minutes read and the goal", today, DOOR);
    },
  },
  {
    id: "11.8-home-new-since", rows: ["11.8-home"],
    title: "A9a-33 — a returning reader is told what is new since the last look at What’s new (the syncs after it, summed); after What’s new the line goes; a first visit has none",
    async run(t) {
      const { page } = t;
      const log = t.index("public/index/changelog.json");
      if (!Array.isArray(log) || !log.length) throw new SkipFlow("no sync recorded in index/changelog.json");
      const newest = log.map((e) => e.syncedAt).sort().pop();
      const mark = new Date(Date.parse(newest) - 1000).toISOString();
      const added = log.filter((e) => Date.parse(e.syncedAt) > Date.parse(mark)).reduce((n, e) => n + (e.added || 0), 0);
      await t.go("/", { wait: "main h1" });
      await page.evaluate((m) => { localStorage.setItem("vani-last", JSON.stringify({ title: "A text", href: "/library", at: Date.now() })); localStorage.setItem("vani-whats-new-seen", m); }, mark);
      await t.go("/", { wait: "main h1" });
      const line = page.locator("main p").filter({ hasText: "New since" }).first();
      await line.waitFor({ timeout: 20_000 });
      const said = (await line.innerText()).replace(/\s+/g, " ");
      if (added > 0) t.expect(said.includes(`Texts: ${nf(added)} added`), `“Texts: ${nf(added)} added” (the syncs after ${mark})`, said, DOOR);
      t.step("What’s new");
      await line.getByRole("link", { name: /What’s new/ }).click();
      await page.waitForURL((u) => u.pathname === "/whats-new", { timeout: 15_000 });
      await until(async () => (await page.evaluate(() => localStorage.getItem("vani-whats-new-seen"))) !== mark, "What’s new moving the mark", { timeout: 15_000 });
      await t.go("/", { wait: "main h1" });
      await page.locator("main a").filter({ hasText: "Continue reading" }).first().waitFor({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      t.expect((await page.locator("main p").filter({ hasText: "New since" }).count()) === 0, "no “New since” line after What’s new", "still there", DOOR);
      t.step("a first visit");
      await page.evaluate(() => { localStorage.removeItem("vani-last"); localStorage.removeItem("vani-journeys"); localStorage.removeItem("vani-whats-new-seen"); });
      await t.go("/", { wait: "section[aria-labelledby=start-here]" });
      t.expect((await page.locator("main p").filter({ hasText: "New since" }).count()) === 0, "no “New since” line on a first visit", "there", DOOR);
    },
  },
];
