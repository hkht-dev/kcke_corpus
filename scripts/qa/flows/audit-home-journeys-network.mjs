/* Audit build, package home-journeys-network — the faults the review of 6 December 2026 found on the guided journeys,
 * as a reader would meet them again. Numbers and ids come from the index files (t.index, t.need), never from this file. */
import { SkipFlow, heading, here, nf, num, storage, until } from "./lib.mjs";

const DEFS = "src/features/journeys/definitions.ts";
const BAR = "src/features/journeys/JourneyBar.tsx";
const PAGE = "src/features/journeys/JourneyPage.tsx";
const NET = "src/features/network/NetworkPage.tsx";

/** The cards of the gallery: slug → { title, text, stops, talks[], letters[] } (every number the card shows for a kind). */
async function galleryCards(t) {
  const { page } = t;
  await t.go("/journeys", { wait: 'main section a.card[href^="/journeys/"]', timeout: 30_000 });
  const raw = await page.locator('main section a.card[href^="/journeys/"]').evaluateAll((as) => as.map((a) => ({
    slug: decodeURIComponent(a.getAttribute("href").split("/")[2] ?? ""), title: a.querySelector("h3")?.innerText.trim() ?? "", text: a.innerText.replace(/\s+/g, " "),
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
        const ring = await page.evaluate((sel) => { const el = document.querySelector(sel); return getComputedStyle(sel === "#net-q" ? el.parentElement : el).boxShadow; }, sel);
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
    id: "4.3-network-names", rows: ["4.3"], title: "One name, “Network”, for the page (heading, tab, breadcrumb, constellation button); names cut in the table of recipients end in an ellipsis",
    async run(t) {
      const { page } = t;
      peopleNet(t);
      await t.go("/people/network", { wait: "#corr-h", timeout: 30_000 });
      await heading(page, (s) => s === "Network", "the heading “Network”");
      t.expect(/^Network\b/.test(await page.title()), "a tab title that begins with “Network”", await page.title(), NET);
      const crumbs = (await page.locator('nav[aria-label="Breadcrumb"]').first().innerText().catch(() => "")).replace(/\s+/g, " ");
      t.expect(/Letters.*People.*Network/.test(crumbs), "the breadcrumb Letters › People › Network", crumbs, NET);
      const cut = await page.evaluate(() => [...(document.querySelector("#corr-h")?.closest("section")?.querySelectorAll("tbody th a > span") ?? [])]
        .filter((s) => s.scrollWidth > s.clientWidth + 1 && getComputedStyle(s).textOverflow !== "ellipsis").map((s) => s.textContent));
      t.expect(cut.length === 0, "every recipient's name that does not fit ends in an ellipsis", cut.slice(0, 4).join(", "), NET);
      await t.go("/constellation", { wait: "main h1", timeout: 30_000 });
      t.expect((await page.locator("main").getByRole("link", { name: /^Network$/ }).count()) === 1, "the constellation's button to the network called “Network”", await page.locator("main header a, main a.btn").allInnerTexts().then((a) => a.join(" | ")), "src/features/network/ConstellationPage.tsx");
    },
  },
];
