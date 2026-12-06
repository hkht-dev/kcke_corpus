/* The audit of 6 December 2026, package palette — the jump palette (⌘K, src/components/CommandPalette.tsx). One flow
 * per fault a reader would notice coming back:
 *   A4a-14 / A10a-12 menu sections and the five Explore views not reachable · A4a-15 no command for random, zen,
 *   reading size, time lens · A4a-26 a holy place typed and Enter opens a person · A4a-27 (with --mobile) no close
 *   control on a phone, a cut-off hint, Back leaving the page · A1b-28 a song's author shown as the file spells it ·
 *   and the palette's own: "See all N results" promising another number than the search page (with a time lens too),
 *   references the parser left out (a canto or līlā as a whole, "SB 1/2/6", "19.4.1975").
 * Ids and figures are taken from the generated index (t.index, t.need), never written here. */
import { SkipFlow, fold, num, until } from "./lib.mjs";

const PAL = "src/components/CommandPalette.tsx";
const input = (page) => page.locator("[cmdk-input]");
const selectedValue = (page) => page.locator('[cmdk-item][aria-selected="true"]').first().getAttribute("data-value").catch(() => null);

/** Open the palette as the reader would: the search button on a phone (Ctrl+K where zen mode hides it), Ctrl+K on a desktop. */
async function openPalette(t) {
  const { page } = t;
  if (await input(page).count()) return;
  const button = page.getByRole("button", { name: /Search or jump/i }).first();
  if (t.mobile && (await button.isVisible().catch(() => false))) { t.step("tap the search button"); await button.tap(); }
  else { t.step("press Ctrl+K"); await page.keyboard.press("Control+k"); }
  await input(page).waitFor({ timeout: 10_000 });
}
/** Type into the palette and wait until the row the reader wants is the selected one (Enter takes it). */
async function typeUntilSelected(t, text, ok, what) {
  t.step(`type “${text}”`);
  await input(t.page).fill(text);
  let last = null;
  await until(async () => { last = await selectedValue(t.page); return !!last && ok(last); }, `${what} to be the selected row (it was “${last}”)`, { timeout: 25_000 });
}
/** Take the selected row: Enter on a desktop, a tap on a phone. */
async function takeSelected(t) {
  const { page } = t;
  if (t.mobile) { t.step("tap the selected row"); await page.locator('[cmdk-item][aria-selected="true"]').first().tap(); }
  else { t.step("Enter"); await page.keyboard.press("Enter"); }
}
const readingScale = (page) => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("vani-prefs") ?? "{}")?.state?.readingScale ?? 1; } catch { return 1; } });
const zenOn = (page) => page.evaluate(() => document.documentElement.classList.contains("zen"));
const placeName = (s) => fold(s).replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
const phoneOnly = (t) => { if (!t.mobile) throw new SkipFlow("a phone layout: run with --mobile"); };

export default [
  {
    id: "1.3-palette-menu", rows: ["1.3"], timeout: 240,
    title: "Palette: the menu sections and the five Explore views are destinations (A4a-14, A10a-12)",
    async run(t) {
      const { page } = t;
      // the names the menu gives them (src/components/shell/nav.ts) and the everyday words of the finding
      const WANT = [
        ["search by meaning", "/meaning"], ["question atlas", "/knowledge/asked"], ["themes over time", "/knowledge/time"],
        ["trends", "/explore/trends"], ["heat", "/explore/heat"], ["flows", "/explore/flows"], ["corpus atlas", "/explore/atlas"], ["words", "/explore/words"],
      ];
      await t.go("/about", { wait: "main h1" });
      for (const [typed, path] of WANT) {
        await openPalette(t);
        await typeUntilSelected(t, typed, (v) => v.startsWith(`nav:${path}:`), `the page ${path}`);
        await takeSelected(t);
        await page.waitForURL((u) => new URL(u).pathname === path, { timeout: 20_000 });
        await page.locator("main h1").first().waitFor({ timeout: 30_000 });
      }
    },
  },
  {
    id: "1.3-palette-commands", rows: ["1.3", "1.6"], timeout: 180,
    title: "Palette commands: zen mode on and off, reading size, the time lens, surprise me (A4a-15)",
    async run(t) {
      const { page } = t;
      await t.go("/about", { wait: "main h1" });
      t.expect(!(await zenOn(page)), "zen mode off at the start", "on", PAL);
      await openPalette(t);
      await typeUntilSelected(t, "zen mode", (v) => v === "do:zen", "the command “Zen mode”");
      await takeSelected(t);
      await until(() => zenOn(page), "zen mode on (html.zen)");
      await openPalette(t);
      await typeUntilSelected(t, "zen", (v) => v === "do:zen", "the command “Leave zen mode”");
      await takeSelected(t);
      await until(async () => !(await zenOn(page)), "zen mode off again");

      const s0 = await readingScale(page);
      await openPalette(t);
      await typeUntilSelected(t, "larger reading text", (v) => v === "size:bigger", "the command “Larger reading text”");
      await takeSelected(t);
      await until(async () => (await readingScale(page)) > s0, `the reading size above ${s0}`);
      await openPalette(t);
      await typeUntilSelected(t, "normal size", (v) => v === "size:reset", "the command “Reading text at its normal size”");
      await takeSelected(t);
      await until(async () => Math.abs((await readingScale(page)) - 1) < 0.001, "the reading size back to 1");

      await openPalette(t);
      await typeUntilSelected(t, "time lens", (v) => v === "lens:open", "the command “Time lens”");
      await takeSelected(t);
      const apply = page.getByRole("dialog").getByRole("button", { name: "Apply", exact: true });
      await apply.waitFor({ timeout: 10_000 });
      t.step("Esc");
      await page.keyboard.press("Escape");
      await apply.waitFor({ state: "detached", timeout: 10_000 });

      await openPalette(t);
      await typeUntilSelected(t, "surprise me", (v) => v === "do:random", "the command “Surprise me”");
      await takeSelected(t);
      await page.waitForURL((u) => /^\/(verse|lectures|letters|read|books|songs)\//.test(new URL(u).pathname), { timeout: 30_000 });
      await page.locator("main h1").first().waitFor({ timeout: 30_000 });
    },
  },
  {
    id: "1.3-palette-place-first", rows: ["1.3"],
    title: "Palette: a holy place typed as a name some person's name begins with opens the place, not the person (A4a-26)",
    async run(t) {
      const { page } = t;
      const places = t.index("public/index/places.json") ?? [], people = t.index("public/index/people.json") ?? [];
      const key = (s) => fold(s).replace(/[^a-z]/g, "");
      // places whose name begins a longer person's name ("Mayapur" · "Mayapurusasa"), the most talked-of first
      const pairs = places.filter((p) => p.lat != null && key(p.name).length >= 4)
        .map((p) => ({ p, who: people.find((x) => key(x.name).startsWith(key(p.name)) && key(x.name) !== key(p.name)) }))
        .filter((x) => x.who).sort((a, b) => (b.p.lectures + b.p.letters) - (a.p.lectures + a.p.letters));
      if (!pairs.length) throw new SkipFlow("no place whose name begins a person's name in the index");
      const { p, who } = pairs[0];
      await t.go("/about", { wait: "main h1" });
      await openPalette(t);
      await typeUntilSelected(t, placeName(p.name), (v) => v === `place:${p.slug}`, `the place “${p.name}” (not “${who.name}”)`);
      await takeSelected(t);
      await page.waitForURL(`**/places/${p.slug}`, { timeout: 20_000 });
      await page.locator("main h1").first().waitFor({ timeout: 30_000 });
    },
  },
  {
    id: "1.3-palette-phone", rows: ["1.3"],
    title: "Palette on a phone: a 44 px Close button that closes it, a hint that fits, no keyboard foot; Back closes it (A4a-27)",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      await t.go("/letters", { wait: "main h1" });
      await openPalette(t);
      const root = page.locator("[cmdk-root]");
      const close = root.getByRole("button", { name: "Close", exact: true });
      const box = await close.boundingBox();
      t.expect(!!box && box.width >= 44 && box.height >= 44, "a Close button of at least 44 × 44 px", box ? `${Math.round(box.width)} × ${Math.round(box.height)}` : "none", PAL);
      const fits = await input(page).evaluate((el) => {
        const c = document.createElement("canvas").getContext("2d"); const st = getComputedStyle(el);
        c.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        return { w: Math.round(c.measureText(el.placeholder).width), room: el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) };
      });
      t.expect(fits.w <= fits.room, "the placeholder to fit the field", `${fits.w} px in ${fits.room} px`, PAL);
      const kbd = await root.locator("kbd").evaluateAll((ks) => ks.filter((k) => k.getClientRects().length && getComputedStyle(k).visibility !== "hidden").length);
      t.expect(kbd === 0, "no keyboard key shown on a phone", `${kbd} shown`, PAL);
      t.step("tap Close");
      await close.tap();
      await input(page).waitFor({ state: "detached", timeout: 10_000 });
      await openPalette(t);
      t.step("Back");
      await page.goBack();
      await input(page).waitFor({ state: "detached", timeout: 10_000 });
      t.expect(new URL(page.url()).pathname === "/letters", "to stay on /letters", new URL(page.url()).pathname, "src/components/ui.tsx");
    },
  },
  {
    id: "13.5-palette-author", rows: ["13.5", "1.3"],
    title: "Palette: a song of Śrīla Prabhupāda names him so, not as the song file spells it, beside its own first line (A1b-28)",
    async run(t) {
      const { page } = t;
      const songs = t.index("public/index/songs/index.json")?.songs ?? [];
      const s = songs.filter((x) => /Bhaktivedanta Swami Prabhup/i.test(x.a ?? "") && !x.dup && /[a-z]{3}/i.test(x.t)).sort((a, b) => b.n - a.n)[0];
      if (!s) throw new SkipFlow("no song of Śrīla Prabhupāda in the songs index");
      await t.go("/about", { wait: "main h1" });
      await openPalette(t);
      t.step(`type “${fold(s.t)}”`);
      await input(page).fill(fold(s.t));
      const row = page.locator(`[cmdk-item][data-value="song:${s.id}"]`);
      await row.waitFor({ timeout: 25_000 });
      const text = await row.innerText();
      t.expect(text.includes("Śrīla Prabhupāda") && !/Bhaktivedanta Swami/i.test(text), "“Śrīla Prabhupāda” as the author", text.replace(/\s+/g, " "), PAL);
      // the first line beside it is the one the songs pages show (short openings joined to the next: "ei / sthāne …")
      if (s.first) t.expect(text.includes(s.first), `the songs' own first line “${s.first}”`, text.replace(/\s+/g, " "), "scripts/build_search.mjs (vani-songs.json)");
    },
  },
  {
    id: "1.3-palette-count", rows: ["1.3", "6.1"], timeout: 180,
    title: "Palette: “See all N results” gives the number the search page shows — also under a time lens",
    async run(t) {
      const { page } = t;
      const places = t.index("public/index/places.json") ?? [];
      const top = places.filter((p) => p.lat != null && p.lectures > 0).sort((a, b) => b.lectures - a.lectures)[0];
      if (!top) throw new SkipFlow("no place with talks in the index");
      const word = placeName(top.name);
      const promised = async () => {
        const row = page.locator('[cmdk-item][data-value^="all:"]').first();
        let n = null;
        await until(async () => { const m = /See (?:all ([\d,]+)|the one) results? for/.exec(await row.innerText().catch(() => "")); n = m ? (m[1] ? num(m[1]) : 1) : null; return n != null; }, `“See all N results for ${word}” with a number`, { timeout: 30_000 });
        return { row, n };
      };
      const shown = async () => {
        let n = null;
        await until(async () => { const v = await page.locator("[data-count-line] [data-count]").first().getAttribute("data-count").catch(() => null); n = v == null ? null : Number(v); return n != null && !Number.isNaN(n); }, "the search page's count", { timeout: 40_000 });
        return n;
      };
      await t.go("/about", { wait: "main h1" });
      await openPalette(t);
      t.step(`type “${word}”`);
      await input(page).fill(word);
      const a = await promised();
      t.step("choose “See all results”");
      if (t.mobile) await a.row.tap(); else await a.row.click();
      await page.waitForURL(/\/search\?/, { timeout: 20_000 });
      const pageN = await shown();
      t.expect(pageN === a.n, `the search page to show the ${a.n} results the palette promised`, pageN, PAL);

      // a time lens on the year with the most talks at that place: the same agreement, and the heading names the lens
      const year = Object.entries(top.byYear ?? {}).sort((x, y) => y[1][0] - x[1][0])[0]?.[0];
      if (!year) return;
      t.step(`set the time lens to ${year}`);
      await page.evaluate((y) => localStorage.setItem("vani-lens", JSON.stringify({ state: { from: `${y}-01-01`, to: `${y}-12-31` }, version: 0 })), year);
      await t.go("/about", { wait: "main h1" });
      await openPalette(t);
      t.step(`type “${word}”`);
      await input(page).fill(word);
      const b = await promised();
      const head = await page.locator("[cmdk-group]").filter({ hasText: "In the texts" }).locator("[cmdk-group-heading]").first().innerText();
      t.expect(/time lens/i.test(head) && head.includes(year), `the heading to name the time lens ${year}`, head.replace(/\s+/g, " "), PAL);
      t.expect(b.n <= a.n, `fewer results inside the lens than in all years (${a.n})`, b.n, PAL);
      if (t.mobile) await b.row.tap(); else await b.row.click();
      await page.waitForURL(/\/search\?/, { timeout: 20_000 });
      const lensN = await shown();
      t.expect(lensN === b.n, `the search page to show the ${b.n} results the palette promised under the lens`, lensN, PAL);
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
    },
  },
  {
    id: "1.3-palette-refs", rows: ["1.3"], timeout: 150,
    title: "Palette references: a canto as a whole, “bg c/v” with a slash, a day written 19.4.1975",
    async run(t) {
      const { page } = t;
      const refs = t.index("public/pagefind/vani-refs.json");
      const cantos = [...new Set(Object.keys(refs?.divisions ?? {}).filter((k) => k.startsWith("SB:")).map((k) => Number(k.split(":")[1])))].sort((a, b) => b - a);
      const v = t.need("verse"); const day = t.need("day");
      await t.go("/about", { wait: "main h1" });
      if (cantos.length) {
        const c = cantos[0];
        await openPalette(t);
        await typeUntilSelected(t, `sb ${c}`, (x) => x === `jump:canto:${c}`, `the jump to Canto ${c}`);
        await takeSelected(t);
        await page.waitForURL((u) => { const x = new URL(u); return x.pathname === "/read/SB" && x.searchParams.get("g") === `SB_${c}`; }, { timeout: 20_000 });
        const tab = page.locator('main [role="tab"][aria-selected="true"]').first();
        await tab.waitFor({ timeout: 30_000 });
        const label = await tab.innerText();
        t.expect(new RegExp(`Canto ${c}\\b`).test(label), `the contents open on Canto ${c}`, label.replace(/\s+/g, " "), "src/features/reader/BookToc.tsx");
      }
      const p = v.id.split("_");
      if (p.length === 3 && /^\d+$/.test(p[1]) && /^\d+$/.test(p[2])) {
        await openPalette(t);
        await typeUntilSelected(t, `${p[0].toLowerCase()} ${Number(p[1])}/${Number(p[2])}`, (x) => x === `jump:/verse/${v.id}`, `the jump to /verse/${v.id}`);
        t.step("Esc");
        await page.keyboard.press("Escape");
        await input(page).waitFor({ state: "detached", timeout: 10_000 });
      }
      const [y, m, d] = day.date.split("-");
      await openPalette(t);
      await typeUntilSelected(t, `${Number(d)}.${Number(m)}.${y}`, (x) => x === `jump:/day/${day.date}`, `the jump to /day/${day.date}`);
      await takeSelected(t);
      await page.waitForURL(`**/day/${day.date}`, { timeout: 20_000 });
      await page.locator("main h1").first().waitFor({ timeout: 30_000 });
    },
  },
];
