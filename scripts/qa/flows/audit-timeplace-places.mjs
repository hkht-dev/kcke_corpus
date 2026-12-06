/* The audit build, package timeplace-places — globe, places, place pages and the small map (tracker rows 3.3, 3.4).
 * Each flow keeps one finding of the review of 6 December 2026 from coming back; the finding is named in its title.
 * Every place, number and date is taken from public/index, never written here. */
import { FlowError, SkipFlow, fold, heading, here, mainText, nf, num, sleep, storage, until } from "./lib.mjs";

const PLACES = "src/features/timeplace/PlacesPage.tsx", PLACE = "src/features/timeplace/PlacePage.tsx", GLOBE = "src/features/timeplace/GlobePage.tsx",
  GLOBE3D = "src/features/timeplace/Globe3D.tsx", MAP = "src/features/timeplace/MiniMap.tsx";
/** The day the stays end on (src/features/timeplace/shared.tsx, LAST_DAY). */
const LAST_DAY = "1977-11-14";
/** The journey page (home-journeys-network's file): ?at=<day> opens it at the stop of that day (A3b-30). */
const JOURNEY = "src/features/journeys/JourneyPage.tsx";

/** The places of the index with what the pages count for them: recordings (a second file of a recording is not counted), letters, stays. */
function world(t) {
  const P = t.index("public/index/places.json"), L = t.index("public/index/lectures.json"), T = t.index("public/index/letters.json"), J = t.index("public/index/journey.json");
  if (!P || !L || !T || !J) throw new SkipFlow("the place, talk, letter or journey index is missing");
  const talks = new Map(), files = new Map(), letters = new Map(), stays = new Map();
  for (const l of L) { if (!l.place) continue; files.set(l.place, (files.get(l.place) ?? 0) + 1); if (!l.dupOf) talks.set(l.place, (talks.get(l.place) ?? 0) + 1); }
  for (const l of T) if (l.place) letters.set(l.place, (letters.get(l.place) ?? 0) + 1);
  for (const s of J) if (s.from <= LAST_DAY) stays.set(s.place, (stays.get(s.place) ?? 0) + 1);
  const rows = P.map((p) => ({ ...p, talks: talks.get(p.slug) ?? 0, files: files.get(p.slug) ?? 0, mail: letters.get(p.slug) ?? 0, stays: stays.get(p.slug) ?? 0 }))
    .map((p) => ({ ...p, both: p.talks + p.mail })).sort((a, b) => b.both - a.both || a.slug.localeCompare(b.slug));
  return { rows, journey: J.filter((s) => s.from <= LAST_DAY) };
}
/** Angle in degrees between two points of the globe. */
const apart = (a, b) => { const r = Math.PI / 180; return Math.acos(Math.max(-1, Math.min(1, Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((a.lng - b.lng) * r)))) / r; };
/** The Talks or Letters tile of a place page: [number, the line under it]. */
async function tile(page, label) {
  const el = page.locator("main .card").filter({ has: page.locator(".label", { hasText: new RegExp(`^${label}$`, "i") }) }).first();
  await el.waitFor({ timeout: 20_000 });
  const lines = (await el.innerText()).split("\n").map((s) => s.trim()).filter(Boolean);
  return [num(lines[1]), lines.slice(2).join(" ")];
}
const stage3d = 'main [role="img"][aria-label^="Interactive globe"]';
/** Is the 3D globe drawn in this browser? (Without WebGL the page shows its flat map and no switch.) */
async function has3d(page) {
  if (!(await page.getByRole("group", { name: "Map style" }).count())) return false;
  try { await page.locator(`${stage3d} canvas`).first().waitFor({ timeout: 12_000 }); return true; } catch { return false; }
}
/** Tab from the page heading until the focus is on a circle of a map; returns the number of presses, or -1. */
async function tabIntoMap(page, max = 30) {
  await page.evaluate(() => { const h = document.querySelector("main h1"); h.setAttribute("tabindex", "-1"); h.focus(); });
  for (let i = 1; i <= max; i++) { await page.keyboard.press("Tab"); if (await page.evaluate(() => !!document.activeElement?.closest("main svg") && document.activeElement.hasAttribute("data-k"))) return i; }
  return -1;
}
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? { name: a.getAttribute("aria-label") ?? (a.textContent ?? "").trim().slice(0, 60), inMap: !!a.closest("main svg") && a.hasAttribute("data-k"), role: a.getAttribute("role"), pressed: a.getAttribute("aria-pressed") } : null; });

export default [
  {
    id: "audit-globe-place", rows: ["3.3"], title: "A10b-32 — “On the globe” on a place page: the globe opens on that place, not on the far side",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      // the largest place that the globe's first view (India) does not show
      const p = rows.find((x) => x.lat != null && x.lng != null && apart(x, { lat: 22, lng: 58 }) > 100);
      if (!p) throw new SkipFlow("no place on the far side of the globe's first view");
      await t.go(`/places/${p.slug}`, { wait: 'main a[href^="/globe?place="]' });
      t.step("On the globe");
      await page.locator(`main a[href="/globe?place=${p.slug}"]`).click();
      await page.waitForURL(new RegExp(`/globe\\?(.*&)?place=${p.slug}`));
      await heading(page, "Globe", "the globe page");
      const panel = page.locator("main aside h2").first();
      await until(async () => (await panel.innerText().catch(() => "")).trim() === p.name, `the panel of ${p.name} beside the globe`, { timeout: 20_000 });
      if (!(await has3d(page))) {
        // the flat map shows the whole world: the place is selected, there is nothing to turn
        const circle = page.locator(`main svg [role="button"][aria-pressed="true"]`);
        await circle.first().waitFor({ timeout: 15_000 });
        t.expect(((await circle.first().getAttribute("aria-label")) ?? "").startsWith(`${p.name}:`), `the circle of ${p.name} selected on the flat map`, await circle.first().getAttribute("aria-label"), GLOBE);
        t.warn("this browser has no WebGL: the flat map was checked, the turn of the 3D globe was not");
        return;
      }
      // the name of the selected place stands on the visible side, near the middle of the stage
      const where = () => page.evaluate(({ sel, name }) => {
        const stage = document.querySelector(sel); if (!stage) return null;
        const r = stage.getBoundingClientRect();
        for (const el of stage.querySelectorAll("span")) {
          if (el.textContent !== name) continue;
          const b = el.getBoundingClientRect(); if (!b.width) continue;
          return { dx: Math.round(b.left - (r.left + r.width / 2)), dy: Math.round(b.top + b.height / 2 - (r.top + r.height / 2)) };
        }
        return null;
      }, { sel: stage3d, name: p.name });
      const at = await until(async () => { const w = await where(); return w && Math.abs(w.dx) < 90 && Math.abs(w.dy) < 70 ? w : null; }, `the name “${p.name}” in the middle of the globe`, { timeout: 20_000, every: 250 })
        .catch(async (e) => { throw new FlowError(e.message, { expected: `the globe turned to ${p.name}: its name within 90 px of the middle of the stage`, actual: JSON.stringify(await where()) ?? "the name is not on the visible side", file: `${GLOBE} / ${GLOBE3D}` }); });
      t.metric("label off centre (px)", `${at.dx}, ${at.dy}`);
    },
  },
  {
    id: "audit-globe-counts", rows: ["3.3"], title: "A3b-10 — the globe: “places on the journey” and “more with records, no stay” add up to “All N places”",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const withStay = rows.filter((p) => p.stays > 0).length, without = rows.filter((p) => !p.stays && p.both > 0 && p.lat != null).length;
      await t.go("/globe", { wait: "main aside ol li" });
      const dl = page.locator("main dl").first();
      const read = async () => (await dl.innerText()).replace(/\s+/g, " ");
      const text = await until(async () => { const s = await read(); return /places? on the journey/.test(s) ? s : null; }, "the counter “N places on the journey”");
      const on = num(text.match(/([\d,]+) places? on the journey/)?.[1]), off = num(text.match(/([\d,]+) more with records, no stay/)?.[1] ?? "0");
      t.expect(on === withStay, `${nf(withStay)} places on the journey (places with a stay, journey.json)`, text, GLOBE);
      t.expect(off === without, `“${nf(without)} more with records, no stay” beside it`, text, GLOBE);
      const all = num(await page.locator('main aside a[href="/places"]').innerText());
      if (rows.every((p) => p.lat != null && p.both > 0)) t.expect(on + off === all, `the two numbers to add up to “All ${nf(all)} places”`, `${on} + ${off}`, GLOBE);
      if (without) t.expect(/faint/.test(await mainText(page)), "a note that says why some places are faint", "no such note", GLOBE);
    },
  },
  {
    id: "audit-place-map-count", rows: ["3.4"], title: "A3b-13 — a place page: the number on the map is the sum of the Talks and Letters tiles",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      // the place where files and recordings differ most: there the old label was furthest off
      const p = [...rows].filter((x) => x.lat != null).sort((a, b) => (b.files - b.talks) - (a.files - a.talks) || b.both - a.both)[0];
      if (!p) throw new SkipFlow("no place on the map");
      await t.go(`/places/${p.slug}`, { wait: 'main [role="tablist"]' });
      const [nT] = await tile(page, "Talks"), [nL] = await tile(page, "Letters");
      t.expect(nT === p.talks && nL === p.mail, `${nf(p.talks)} talks (recordings) and ${nf(p.mail)} letters in the tiles of ${p.name}`, `${nT} and ${nL}`, PLACE);
      const own = page.locator(`main svg[aria-label^="Globe view centred on"] [aria-label^="${p.name}:"]`).first();
      await own.waitFor({ state: "attached", timeout: 20_000 });
      const label = await own.getAttribute("aria-label");
      t.expect(num(label.slice(p.name.length + 1)) === nT + nL, `the circle of ${p.name} to say ${nf(nT + nL)} (${nf(nT)} + ${nf(nL)})`, label, PLACE);
    },
  },
  {
    id: "audit-places-address", rows: ["3.4"], title: "A3b-14 — /places: filter, sort and grouping are in the address and survive Back and a reload",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const byCountry = new Map(); for (const p of rows) if (p.country) byCountry.set(p.country, (byCountry.get(p.country) ?? 0) + 1);
      const [country] = [...byCountry].filter(([, n]) => n >= 3).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0] ?? [];
      if (!country) throw new SkipFlow("no country with three places");
      const table = page.locator('main [role="table"][aria-label="Places"]');
      const names = () => table.locator('[role="row"] a[href^="/places/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      await t.go("/places", { wait: 'main [role="table"][aria-label="Places"]' });
      const all = (await names()).length;
      t.step(`filter by “${country}”`);
      await page.getByLabel("Filter places").fill(country);
      await until(async () => (await names()).length < all, "the list to narrow");
      t.step("sort by Letters");
      await table.locator('[role="columnheader"] button', { hasText: "Letters" }).click();
      await until(() => /[?&]sort=letters/.test(page.url()) && new URL(page.url()).searchParams.get("q") === country, "the filter and the sort in the address", { timeout: 5000 });
      const before = await names(); const url = here(page);
      t.expect(before.length >= 3, `the places of ${country} listed`, before.length, PLACES);
      const first = rows.find((p) => `/places/${p.slug}` === before[0]);
      t.step("open the first place, then Back");
      await table.locator(`a[href="${before[0]}"]`).click();
      await heading(page, (s) => s === first.name, `the page of ${first.name}`);
      await page.goBack();
      await heading(page, (s) => s === "Places", "the places page again");
      await table.waitFor({ timeout: 15_000 });
      await until(async () => JSON.stringify(await names()) === JSON.stringify(before), "the same places in the same order after Back", { timeout: 8000 })
        .catch(async (e) => { throw new FlowError(e.message, { expected: `after Back: ${url} with the field “${country}” and the same ${before.length} rows`, actual: `${here(page)}, field “${await page.getByLabel("Filter places").inputValue()}”, ${(await names()).length} rows`, file: PLACES }); });
      t.expect((await page.getByLabel("Filter places").inputValue()) === country, `the field still holding “${country}”`, await page.getByLabel("Filter places").inputValue(), PLACES);
      t.step("By country, then reload");
      await page.getByRole("button", { name: /By country/ }).click();
      await until(() => /[?&]by=country/.test(page.url()), "?by=country in the address", { timeout: 5000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      await table.waitFor({ timeout: 20_000 });
      await until(async () => (await table.locator("[data-country]").count()) >= 1 && (await names()).length === before.length, "the grouped, filtered list after the reload", { timeout: 10_000 });
      t.expect((await page.getByRole("button", { name: /By country/ }).getAttribute("aria-pressed")) === "true", "“By country” still on after the reload", "off", PLACES);
    },
  },
  {
    id: "audit-place-address", rows: ["3.4"], title: "A3b-14 / A3b-30 — a place page: the Letters tab and the stay that is told are in the address; a stay tells its records",
    async run(t) {
      const { page } = t; const { rows, journey } = world(t);
      const p = rows.find((x) => x.talks > 0 && x.mail > 0 && x.stays >= 3);
      if (!p) throw new SkipFlow("no place with talks, letters and three stays");
      await t.go(`/places/${p.slug}`, { wait: 'main [role="tablist"]' });
      const tabs = page.getByRole("tablist", { name: "Talks or letters" });
      t.step("the Letters tab");
      await tabs.getByRole("tab", { name: /^Letters/ }).click();
      await until(() => new URL(page.url()).searchParams.get("tab") === "letters", "?tab=letters in the address", { timeout: 5000 });
      t.step("the second stay");
      const cards = page.locator('section[aria-labelledby="place-stays"] ul > li > button[aria-expanded]');
      const card = cards.nth(1); const cardText = (await card.innerText()).replace(/\s+/g, " ");
      await card.click();
      const mine = journey.filter((s) => s.place === p.slug);
      await until(() => new URL(page.url()).searchParams.get("stay") === mine[1].from, `?stay=${mine[1].from} in the address`, { timeout: 5000 });
      const panel = page.locator("#place-stay");
      await panel.waitFor({ timeout: 10_000 });
      t.expect((await card.getAttribute("aria-expanded")) === "true", "the stay's button marked as open", await card.getAttribute("aria-expanded"), PLACE);
      const title = (await page.locator("#place-stay-title").innerText()).trim();
      t.expect(cardText.startsWith(title), `the panel to tell the stay of its button (“${cardText}”)`, title, PLACE);
      const said = (await panel.innerText()).replace(/\s+/g, " ");
      for (const part of cardText.match(/[\d,]+ (?:talks?|letters?)/g) ?? []) t.expect(said.includes(part), `“${part}” in the panel, as on the button`, said.slice(0, 200), PLACE);
      t.expect(/came from/i.test(said) && /went on to/i.test(said), "“Came from” and “Went on to” in the panel", said.slice(0, 200), PLACE);
      const records = await panel.locator('a[href^="/lectures/"], a[href^="/letters/"]').count();
      t.expect(records > 0, "the talks and letters of the stay listed in the panel", records, PLACE);
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await tabs.waitFor({ timeout: 20_000 });
      await until(async () => /^Letters/.test((await tabs.locator('[role="tab"][aria-selected="true"]').innerText()).trim()), "the Letters tab still selected after the reload");
      await panel.waitFor({ timeout: 10_000 });
      t.expect((await page.locator("#place-stay-title").innerText()).trim() === title, `the stay “${title}” still open after the reload`, await page.locator("#place-stay-title").innerText(), PLACE);
      const globe = await panel.locator('a[href^="/globe?"]').first().getAttribute("href");
      if (p.lat != null) t.expect(globe === `/globe?stay=${mine[1].from}`, `“This stay on the globe” opening the globe on this stay (A3b-27 / A3b-30)`, globe, PLACE);
      t.step("went on to: the next stay, on the page of its place");
      const next = panel.locator('dl a[href^="/places/"]').nth(1);
      if (await next.count()) {
        const href = await next.getAttribute("href");
        await next.click();
        await until(() => here(page) === href, `the address ${href}`, { timeout: 8000 });
        await page.locator("#place-stay").waitFor({ timeout: 15_000 });
        await until(async () => page.evaluate(() => { const r = document.querySelector("#place-stay").getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight - 100; }), "the stay in view on the page it opens", { timeout: 8000 });
      }
    },
  },
  {
    id: "audit-map-keyboard", rows: ["3.4"], desktop: true, title: "A3b-15 — the map is one tab stop: arrow keys walk the circles, Enter opens the place",
    async run(t) {
      const { page } = t;
      for (const route of ["/places", "/globe"]) {
        await t.go(route, { wait: route === "/places" ? 'main [role="table"][aria-label="Places"]' : "main aside ol li" });
        if (route === "/globe") {
          const flat = page.getByRole("button", { name: "Flat map" });
          if (await flat.count()) { t.step("Flat map"); await flat.click(); }
          await page.locator('main svg[aria-label^="Map of the places"]').waitFor({ timeout: 15_000 });
        }
        await page.locator("main svg [data-k]").first().waitFor({ state: "attached", timeout: 15_000 });
        const stops = await page.locator('main svg [tabindex="0"]').count();
        t.expect(stops === 1, `one tab stop in the map of ${route}`, `${stops} elements with tabindex 0`, MAP);
        t.step("Tab into the map");
        const presses = await tabIntoMap(page);
        t.expect(presses > 0 && presses <= 12, `the map of ${route} reached from the heading within a dozen Tab presses`, presses, MAP);
        const a = await focused(page);
        t.step("→, →, ←");
        await page.keyboard.press("ArrowRight"); const b = await focused(page);
        await page.keyboard.press("ArrowRight"); const c = await focused(page);
        await page.keyboard.press("ArrowLeft"); const d = await focused(page);
        t.expect(b?.inMap && c?.inMap && b.name !== a.name && c.name !== b.name && d.name === b.name, "the arrow keys to move from circle to circle and back", JSON.stringify([a?.name, b?.name, c?.name, d?.name]), MAP);
        t.step("Tab: out of the map");
        await page.keyboard.press("Tab");
        t.expect(!(await focused(page))?.inMap, "the next Tab to leave the map", JSON.stringify(await focused(page)), MAP);
        t.step("Shift+Tab, Enter");
        await page.keyboard.press("Shift+Tab");
        const back = await focused(page);
        t.expect(back?.inMap && back.name === d.name, "Shift+Tab to return to the circle that had the focus", JSON.stringify(back), MAP);
        await page.keyboard.press("Enter");
        const name = back.name.split(":")[0];
        if (route === "/places") await heading(page, (s) => s === name, `the page of ${name} after Enter`);
        else {
          await until(async () => ((await page.locator("main aside h2").first().innerText().catch(() => "")).trim() === name), `${name} selected beside the globe after Enter`);
          const now = await focused(page);
          t.expect(now?.inMap && now.pressed === "true", "the focus still on the circle, now marked as selected", JSON.stringify(now), MAP);
        }
      }
    },
  },
  {
    id: "audit-place-small", rows: ["3.4"], title: "A3b-16 / A3b-10 — a place with one talk or no stay: no “0 talks”, “recording” in the singular, and the reason for no stay",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const one = rows.find((p) => p.talks === 1), noStay = rows.find((p) => p.stays === 0 && p.both > 0), noTalk = rows.find((p) => p.talks === 0 && p.mail > 0 && p.mail <= 30);
      if (!one && !noStay) throw new SkipFlow("no place with one talk or without a stay");
      // the sentences and tiles of the page; the two tabs keep their counts ("Talks 0" on a tab that is switched off)
      const noNought = async (p) => {
        const text = await page.evaluate(() => { const m = document.querySelector("main").cloneNode(true); for (const el of m.querySelectorAll('[role="tablist"]')) el.remove(); document.body.appendChild(m); const s = m.innerText.replace(/\s+/g, " "); m.remove(); return s; });
        const m = text.match(/\b0 (talks?|letters?|days?|stays?)\b/i);
        t.expect(!m, `no “0 …” on the page of ${p.name}`, m && text.slice(Math.max(0, m.index - 40), m.index + 40), PLACE);
      };
      if (one) {
        await t.go(`/places/${one.slug}`, { wait: "#place-items" });
        const [n, sub] = await tile(page, "Talks");
        t.expect(n === 1 && /^recording from here$/.test(sub), `the Talks tile of ${one.name}: “1 · recording from here”`, `${n} · ${sub}`, PLACE);
        await noNought(one);
      }
      if (noTalk) {
        await t.go(`/places/${noTalk.slug}`, { wait: "#place-items" });
        const [n, sub] = await tile(page, "Talks");
        t.expect(n === 0 && !/recordings? from here/.test(sub), `the Talks tile of ${noTalk.name} not to speak of recordings from here`, `${n} · ${sub}`, PLACE);
        await noNought(noTalk);
      }
      if (noStay) {
        await t.go(`/places/${noStay.slug}`, { wait: "#place-items" });
        const sec = page.locator('section[aria-labelledby="place-stays"]');
        await sec.waitFor({ timeout: 10_000 });
        const said = (await sec.innerText()).replace(/\s+/g, " ");
        t.expect(/No stay is counted/.test(said) && /(lies inside a stay at|full date)/.test(said), `the page of ${noStay.name} to say why it has no stay`, said.slice(0, 200), PLACE);
      }
    },
  },
  {
    id: "audit-place-journey", rows: ["3.4", "6.3"], title: "A3b-17 — a place page offers the guided journey of its place, and only where there is one",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const top = rows[0], small = [...rows].reverse().find((p) => p.both > 0);
      await t.go(`/places/${top.slug}`, { wait: "#place-items" });
      const link = page.locator('main header a[href^="/journeys/"]');
      await link.waitFor({ timeout: 15_000 }).catch(() => { throw new FlowError(`no link to a guided journey in the header of ${top.name}`, { expected: `“Guided journey” on the page of ${top.name}, the place with the most talks and letters`, actual: "no link to /journeys/…", file: PLACE }); });
      t.step("Guided journey");
      await link.click();
      await page.waitForURL(/\/journeys\/[^/?#]+$/);
      const h = await heading(page, (s) => fold(s).includes(fold(top.name)), `a journey page that names ${top.name}`);
      t.expect(!/not found/i.test(h), "a journey that exists", h, "src/features/journeys/definitions.ts");
      if (small && small.slug !== top.slug) {
        await t.go(`/places/${small.slug}`, { wait: "#place-items" });
        await sleep(300);
        t.expect((await page.locator('main a[href^="/journeys/"]').count()) === 0, `no journey offered on the page of ${small.name} (it has none)`, await page.locator('main a[href^="/journeys/"]').first().getAttribute("href").catch(() => null), PLACE);
      }
    },
  },
  {
    id: "audit-places-phone", rows: ["3.4"], title: "A3b-33 — /places on a phone: the filter field is wide enough to read what is typed",
    async run(t) {
      const { page } = t;
      if (!t.mobile) throw new SkipFlow("a phone layout: run with --mobile");
      const { rows } = world(t);
      const longest = [...rows].sort((a, b) => b.name.length - a.name.length)[0].name.slice(0, 14);
      await t.go("/places", { wait: 'main [role="table"][aria-label="Places"]' });
      const f = page.getByLabel("Filter places");
      await f.scrollIntoViewIfNeeded();
      const box = await f.boundingBox();
      t.expect(box && box.width >= 200 && box.height >= 44, "a filter field at least 200 px wide and 44 px high", box && `${Math.round(box.width)} × ${Math.round(box.height)} px`, PLACES);
      const room = await f.evaluate((el) => { const c = document.createElement("canvas").getContext("2d"); const s = getComputedStyle(el); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return { ph: c.measureText(el.placeholder).width, free: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) }; });
      t.expect(room.ph <= room.free, "the placeholder to fit in the field", `${Math.round(room.ph)} px of text in ${Math.round(room.free)} px`, PLACES);
      t.step(`type “${longest}”`);
      await f.fill(longest);
      const typed = await f.evaluate((el) => ({ w: el.clientWidth, sw: el.scrollWidth }));
      t.expect(typed.sw <= typed.w + 1, "the typed text to fit in the field", `${typed.sw} px of text in ${typed.w} px`, PLACES);
      t.expect((await page.evaluate(() => document.documentElement.scrollWidth)) <= 376, "no sideways scroll", await page.evaluate(() => document.documentElement.scrollWidth), PLACES);
    },
  },
  {
    id: "audit-globe-hover", rows: ["3.3"], desktop: true, title: "A3b-24 — the 3D globe: the label of the place under the pointer lies above the names of its neighbours",
    async run(t) {
      const { page } = t;
      await t.go("/globe", { wait: "main aside ol li" });
      if (!(await has3d(page))) { t.warn("this browser has no WebGL: there is no 3D globe to hover"); throw new SkipFlow("no WebGL"); }
      await until(async () => (await page.locator(`${stage3d} span`).count()) >= 6, "the names of the places on the globe", { timeout: 20_000 });
      await sleep(1500);      // the first view settles
      const pins = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} span`)].filter((s) => s.getBoundingClientRect().width > 0)
        .map((s) => { const b = s.parentElement.getBoundingClientRect(); return { name: s.textContent, x: b.left, y: b.top }; }), stage3d);
      /* the label shown on hover, and every place name its box meets: which of the two is painted on top there? Both take
         no pointer events, so each is made hittable for the moment of the test (elementFromPoint skips them otherwise). */
      const tip = () => page.evaluate((sel) => {
        const t = [...document.querySelectorAll(".float-tooltip-kap")].find((e) => getComputedStyle(e).display !== "none" && e.textContent.trim());
        if (!t) return null;
        const b = t.getBoundingClientRect(); const pe = t.style.pointerEvents; t.style.pointerEvents = "auto";
        const met = [...document.querySelectorAll(`${sel} span`)].filter((s) => !t.contains(s)).map((s) => {
          const r = s.getBoundingClientRect(); const x0 = Math.max(r.left, b.left), x1 = Math.min(r.right, b.right), y0 = Math.max(r.top, b.top), y1 = Math.min(r.bottom, b.bottom);
          if (x1 - x0 < 2 || y1 - y0 < 2) return null;
          const spe = s.style.pointerEvents; s.style.pointerEvents = "auto";
          const hit = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
          s.style.pointerEvents = spe;
          return { name: s.textContent, tipOnTop: !!hit && (t === hit || t.contains(hit)) };
        }).filter(Boolean);
        t.style.pointerEvents = pe;
        return { text: t.textContent.trim(), met };
      }, stage3d);
      let seen = null, tried = 0;
      // hover the named places one by one (a little around each pin: the column stands on it) until a label meets a name
      for (const p of pins) {
        if (tried++ >= 10) break;
        let got = null;
        for (let r = 0; r <= 6 && !got; r += 2) for (let a = 0; a < 360 && !got; a += r ? 90 : 360) {
          await page.mouse.move(p.x + r * Math.cos((a * Math.PI) / 180), p.y + r * Math.sin((a * Math.PI) / 180), { steps: 2 }); await sleep(160);
          const g = await tip(); if (g && fold(g.text).startsWith(fold(p.name))) got = g;
        }
        if (!got) continue;
        seen = seen ?? { place: p.name, ...got };
        if (got.met.length) { seen = { place: p.name, ...got }; break; }
      }
      if (!seen) throw new FlowError("no hover label appeared over any of the named places", { expected: "a label “<place> N talks & letters” when the pointer rests on a place", actual: `tried ${tried} places`, file: GLOBE3D });
      t.metric("names met by the hover label", seen.met.length ? seen.met.map((m) => m.name).join(", ") : "none");
      const under = seen.met.filter((m) => !m.tipOnTop);
      t.expect(under.length === 0, `the hover label of ${seen.place} painted above the place names it meets`, under.length ? `covered by ${under.map((m) => m.name).join(", ")}` : "above", GLOBE3D);
      if (!seen.met.length) t.warn("the hover label met no place name in this view: only that it appears was checked");
    },
  },
  {
    id: "audit-globe-script", rows: ["3.3"], title: "A9c-07 — the 3D globe's script holds no WebGPU renderer and no hexagon library",
    async run(t) {
      const { page } = t;
      await t.go("/globe", { wait: "main aside ol li" });
      if (!(await has3d(page))) { t.warn("this browser has no WebGL: the 3D globe's script was not loaded"); throw new SkipFlow("no WebGL"); }
      const got = await page.evaluate(async () => {
        const urls = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => /\/Globe3D-[^/]*\.js$/.test(new URL(u).pathname));
        const out = [];
        for (const u of urls) { const s = await (await fetch(u)).text(); out.push({ url: new URL(u).pathname, kb: Math.round(s.length / 1024), webgpu: s.includes("isWebGPUBackend"), h3: s.includes("getHexagonEdgeLengthAvg") }); }
        return out;
      });
      if (!got.length) throw new FlowError("the script of the 3D globe was not found among the loaded files", { expected: "a file Globe3D-*.js", actual: "none", file: GLOBE3D });
      for (const g of got) {
        t.metric("globe script (KiB, unpacked)", g.kb);
        t.expect(!g.webgpu, "no three.js WebGPU renderer in the globe's script (src/features/timeplace/vendor/globe-gl.js leaves it out)", `${g.url}: WebGPU renderer inside`, GLOBE3D);
        t.expect(!g.h3, "no h3 hexagon library in the globe's script", `${g.url}: h3 inside`, GLOBE3D);
      }
    },
  },
  {
    id: "audit-globe-stay", rows: ["3.3"], title: "A3b-27 — the globe, step “Stay”: a day in the address opens its stay, Next goes to the next stay of the record",
    async run(t) {
      const { page } = t; const { rows, journey } = world(t);
      const P = new Map(rows.map((p) => [p.slug, p])), iso = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
      const route = journey.filter((s) => iso(s.from) && iso(s.to) && P.get(s.place)?.lat != null);
      // two stays at two places, one after the other in the same month, the first longer than a day
      const i = route.findIndex((s, k) => route[k + 1] && s.from < s.to && s.place !== route[k + 1].place && s.from.slice(0, 7) === route[k + 1].from.slice(0, 7));
      if (i < 0) throw new SkipFlow("no two stays at two places in one month");
      const a = route[i], b = route[i + 1], A = P.get(a.place).name, B = P.get(b.place).name;
      const stayInUrl = () => new URL(page.url()).searchParams.get("stay");
      await t.go(`/globe?stay=${a.to}`, { wait: 'main [role="group"][aria-label="Step of the journey"]' });
      await until(() => stayInUrl() === a.from, `?stay=${a.from} in the address: the stay at ${A} holds ${a.to}`, { timeout: 20_000 });
      const pressed = await page.getByRole("group", { name: "Step of the journey" }).locator('[aria-pressed="true"]').innerText();
      t.expect(pressed.trim() === "Stay", "step “Stay” on", pressed, GLOBE);
      const marked = page.locator('main aside ol [aria-current="step"]');
      await marked.waitFor({ timeout: 15_000 });
      t.expect((await marked.innerText()).includes(A), `the stay at ${A} marked in the month's numbered stays`, await marked.innerText(), GLOBE);
      // the step buttons are pressed with the keyboard: a click waits for the 3D globe's frames to settle, which on a
      // busy machine running two globes at once can take longer than the limit
      const press = async (loc) => { await loc.focus(); await page.keyboard.press("Enter"); };
      t.step("Next stay");
      await press(page.getByRole("button", { name: "Next stay" }));
      await until(() => stayInUrl() === b.from, `?stay=${b.from}: the next stay of the record, at ${B}`, { timeout: 10_000 });
      t.expect((await marked.innerText()).includes(B), `the stay at ${B} marked`, await marked.innerText(), GLOBE);
      const legend = (await page.locator('main ul[aria-label^="In "]').innerText()).replace(/\s+/g, " ");
      t.expect(legend.includes(`${A} → ${B}`), `the journey ${A} → ${B} in the legend over the globe`, legend, GLOBE);
      t.step("Month");
      await press(page.getByRole("group", { name: "Step of the journey" }).getByRole("button", { name: "Month" }));
      await until(() => stayInUrl() == null, "no ?stay= once the steps are months", { timeout: 10_000 });
    },
  },
  {
    id: "audit-places-country", rows: ["3.4"], title: "A3b-30 — /places by country: a country's heading narrows the list to the places of that country",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const byCountry = new Map(); for (const p of rows) if (p.country) byCountry.set(p.country, (byCountry.get(p.country) ?? 0) + 1);
      if (byCountry.size < 2) throw new SkipFlow("fewer than two countries");
      const [country, n] = [...byCountry].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      await t.go("/places?by=country", { wait: 'main [role="table"] [data-country]' });
      await page.locator(`main [data-country="${country}"] [role="rowheader"] button`).click();
      await until(() => new URL(page.url()).searchParams.get("q") === country, `q=${country} in the address`, { timeout: 8000 });
      const groups = await page.locator('main [role="table"] [data-country]').evaluateAll((els) => els.map((e) => e.getAttribute("data-country")));
      t.expect(groups.length === 1 && groups[0] === country, `only ${country} left in the list`, groups.join(", "), PLACES);
      const listed = await page.locator(`main [data-country="${country}"] [role="row"] a[href^="/places/"]`).count();
      t.expect(listed === n, `the ${nf(n)} places of ${country}`, listed, PLACES);
    },
  },
  {
    id: "audit-places-key", rows: ["3.4"], title: "A9d-25 — /places: the map has a title and a key to its circle sizes, on the map's own scale",
    async run(t) {
      const { page } = t; const { rows } = world(t);
      const top = rows.find((p) => p.lat != null && p.both > 0);
      if (!top) throw new SkipFlow("no place on the map");
      await t.go("/places", { wait: 'main svg [data-k]' });
      // the map has taken the width of its card (it is first drawn small, before its size is known)
      await until(() => page.evaluate(() => { const s = document.querySelector("main svg[aria-describedby], main svg[role]"); return !!s && Math.abs(s.getBoundingClientRect().width - s.parentElement.getBoundingClientRect().width) < 2 && s.parentElement.getBoundingClientRect().width > 300; }), "the map drawn at the width of its card", { timeout: 15_000 });
      const title = (await page.locator("main h2").first().innerText()).replace(/\s+/g, " ");
      t.expect(/spoke and wrote/.test(title) && /circle size/.test(title), "a title over the map that names it and its circle size", title, PLACES);
      const got = await page.evaluate((name) => {
        const key = [...document.querySelectorAll("main div")].find((d) => d.firstElementChild?.textContent === "Circle sizes:");
        const g = [...document.querySelectorAll("main svg [data-k][aria-label]")].find((e) => e.getAttribute("aria-label").startsWith(`${name}:`));
        const core = g ? [...g.querySelectorAll("circle")].pop() : null;
        // radii as drawn (the r attributes: the map is not zoomed on arrival, so its units are pixels)
        return { text: key ? key.textContent.replace(/\s+/g, " ") : null, key: key ? [...key.querySelectorAll("svg")].map((s) => [+s.parentElement.textContent.replace(/\D/g, ""), +s.querySelector("circle").getAttribute("r")]) : [], top: core ? +core.getAttribute("r") : null };
      }, top.name);
      if (!got.text) throw new FlowError("no key to the circle sizes on the map", { expected: "“Circle sizes: 10 100 1,000 talks & letters” in a corner of the map", actual: "none", file: MAP });
      t.metric("size key", got.text);
      // the map's scale: radius 2.4 px for nothing, R px for the largest place, the square root between (MiniMap.tsx)
      const R = got.top, max = top.both;
      for (const [v, r] of got.key) {
        const want = 2.4 + (R - 2.4) * Math.sqrt(v / max);
        t.expect(Math.abs(r - want) < 0.75, `the key's circle for ${nf(v)} as large as a place with ${nf(v)} on the map (${want.toFixed(1)} px, from ${top.name}'s ${R.toFixed(1)} px for ${nf(max)})`, `${r.toFixed(1)} px`, MAP);
      }
    },
  },
  {
    id: "audit-journey-at", rows: ["3.4", "6.3"], title: "A3b-30 — “Read this stay in the guided journey”: the place's journey opens at the stay's first day, that stop marked and in view; progress untouched; Back keeps the reader's place",
    timeout: 120,
    async run(t) {
      const { page } = t; const { rows, journey } = world(t);
      const L = t.index("public/index/lectures.json"), T = t.index("public/index/letters.json");
      // the place with the most talks and letters has a guided journey (audit-place-journey); a stay in the middle of its record
      const top = rows[0], slug = `in-${top.slug}`;
      const stays = journey.filter((s) => s.place === top.slug && /^\d{4}-\d{2}-\d{2}$/.test(s.from));
      if (stays.length < 3) throw new SkipFlow(`fewer than three stays at ${top.name}`);
      const s = stays[Math.floor(stays.length / 2)];
      // the dated stops of the journey: the place's talks (a second file left out when its first file is there too) and letters
      const files = L.filter((l) => l.place === top.slug), ids = new Set(files.map((l) => l.id));
      const dateOf = new Map([...files.filter((l) => !(l.dupOf && ids.has(l.dupOf))), ...T.filter((l) => l.place === top.slug)].filter((x) => x.d).map((x) => [x.id, x.d]));
      const want = [...dateOf.values()].filter((d) => d >= s.from).sort()[0];
      if (!want) throw new SkipFlow(`no dated record at ${top.name} from ${s.from} on`);
      await t.go(`/places/${top.slug}?stay=${s.from}`, { wait: "#place-stay", timeout: 30_000 });
      t.step("Read this stay in the guided journey");
      await page.locator("#place-stay").getByRole("link", { name: /^Read this stay in the guided journey/ }).click();
      await page.waitForURL((u) => u.pathname === `/journeys/${slug}` && u.searchParams.get("at") === s.from, { timeout: 30_000 });
      const cur = page.locator('main article h4 a[aria-current="step"]');
      await cur.waitFor({ timeout: 30_000 }).catch(() => { throw new FlowError("no stop marked as the current step", { expected: `the stop of ${s.from}, or the first one after it, marked (aria-current="step")`, actual: "none", file: JOURNEY }); });
      const href = await cur.getAttribute("href");
      const id = decodeURIComponent(href.split(/[?#]/)[0].split("/").pop());
      t.metric("marked stop", `${new URL(href, t.base).searchParams.get("stop")}: ${id}`);
      t.expect(dateOf.get(id) === want, `the marked stop to be a record of ${want}, the first day from ${s.from} on with a record at ${top.name}`, `${id} (${dateOf.get(id) ?? "not a dated record of the place"})`, JOURNEY);
      const card = () => cur.evaluate((a) => { const r = a.closest("article").getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: window.innerHeight, y: Math.round(window.scrollY), text: a.closest("article").innerText.replace(/\s+/g, " ") }; });
      await until(async () => { const c = await card(); return c.top >= 0 && c.bottom <= c.h && c.top < c.h * 0.6; }, "the marked stop in view", { timeout: 10_000 })
        .catch(async () => { throw new FlowError("the marked stop is not in view", { expected: "the stop of the day brought into view on arrival", actual: JSON.stringify(await card()), file: JOURNEY }); });
      t.expect(/\bFrom \d{1,2} \w+ \d{4}\b/.test((await card()).text), "the marked stop to say why it is marked (“From <day>”)", (await card()).text.slice(0, 160), JOURNEY);
      t.expect(!(await storage(page, "vani-journeys"))?.state?.p?.[slug], "no stop marked as visited by opening the journey at a day (progress.ts)", JSON.stringify((await storage(page, "vani-journeys"))?.state?.p?.[slug]), JOURNEY);
      const start = await page.getByRole("link", { name: "Start the journey" }).getAttribute("href").catch(() => null);
      t.expect(!!start && /[?&]stop=1(?:&|#|$)/.test(start), "“Start the journey” still leading to the first stop", start, JOURNEY);

      t.step("scroll on, open a later stop, then Back");
      await page.evaluate(() => window.scrollBy({ top: Math.round(window.innerHeight * 0.6), behavior: "instant" }));
      await sleep(500);
      const left = await page.evaluate(() => {
        const a = [...document.querySelectorAll("main article h4 a")].find((x) => { const r = x.getBoundingClientRect(); return r.top > 140 && r.bottom < window.innerHeight - 140 && !x.hasAttribute("aria-current"); });
        return a ? { href: a.getAttribute("href"), top: Math.round(a.getBoundingClientRect().top) } : null;
      });
      if (!left) { t.warn("no other stop on screen: Back was not tried"); return; }
      await page.locator(`main article h4 a[href="${left.href}"]`).click();
      await page.waitForURL(/[?&]journey=/);
      await page.locator("main h1").first().waitFor({ timeout: 15_000 });
      await page.goBack();
      await page.waitForURL((u) => u.pathname === `/journeys/${slug}` && u.searchParams.get("at") === s.from);
      const topOf = () => page.evaluate((h) => { const a = [...document.querySelectorAll("main article h4 a")].find((x) => x.getAttribute("href") === h); return a ? Math.round(a.getBoundingClientRect().top) : null; }, left.href);
      await until(async () => (await topOf()) != null, "the stop the reader left from, in the itinerary again", { timeout: 15_000 });
      await sleep(800);
      const back = await topOf();
      t.metric("Back to the itinerary", `the stop left from at ${left.top} px from the top; after Back ${back} px`);
      t.expect(back != null && Math.abs(back - left.top) <= 8, `Back to return to the reader's own place (that stop ${left.top} px from the top), not to the marked stop`, `${back} px`, JOURNEY);
      t.step("Back to the place page");
      await page.goBack();
      await page.waitForURL((u) => u.pathname === `/places/${top.slug}` && u.searchParams.get("stay") === s.from);
      await page.locator("#place-stay").waitFor({ timeout: 15_000 });
    },
  },
  {
    id: "audit-journey-at-start", rows: ["6.3"], title: "A3b-30 — a journey page with a malformed or unknown day in ?at= opens at its start with nothing marked; a real day opens at its stop",
    timeout: 150,
    async run(t) {
      const { page } = t; const { rows, journey } = world(t);
      const top = rows[0], slug = `in-${top.slug}`;
      for (const bad of ["1975-02-30", "June 1975", "2100-01-01"]) {
        await t.go(`/journeys/${slug}?at=${encodeURIComponent(bad)}`, { wait: "main article h4 a", timeout: 30_000 });
        await sleep(700);
        const got = await page.evaluate(() => ({ y: Math.round(window.scrollY), marked: document.querySelectorAll('main [aria-current="step"]').length, first: document.querySelector("main article h4 a")?.getAttribute("href") ?? "" }));
        t.expect(got.y < 40 && got.marked === 0, `the journey opened at its start with no stop marked (?at=${bad})`, `scrolled to ${got.y} px, ${got.marked} marked`, JOURNEY);
        t.expect(/[?&]stop=1(?:&|#|$)/.test(got.first), "the first stop of the itinerary drawn first", got.first, JOURNEY);
      }
      // the same address with a real day: opened from outside the site (a shared link), it is brought into view too
      const s = journey.filter((x) => x.place === top.slug).at(-1);
      if (!s) return;
      await t.go(`/journeys/${slug}?at=${s.from}`, { wait: 'main article h4 a[aria-current="step"]', timeout: 30_000 });
      await until(() => page.evaluate(() => { const r = document.querySelector('main article h4 a[aria-current="step"]').closest("article").getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), `the stop of ${s.from} in view`, { timeout: 10_000 });
    },
  },
];
