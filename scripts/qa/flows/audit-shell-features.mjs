/* Audit build, package shell-features — the keyboard shortcuts and their off switch, focus on arrival at a new page,
 * the time lens panel (days kept, two taps, stays), the offline and error screens. Rows 1.7, 3.2, 10.1, 10.3, 11.3. */
import { FlowError, SkipFlow, heading, sleep, storage, until } from "./lib.mjs";

const KEYS = "src/features/shell/Shortcuts.tsx";
const LENS = "src/features/shell/TimeLens.tsx";
const TITLE = "src/features/shell/title.ts";
const ERROR = "src/components/RouteError.tsx";

const themeOf = (page) => page.evaluate(() => ["light", "sepia", "dark"].find((c) => document.documentElement.classList.contains(c)) ?? "");
const helpDialog = (page) => page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Keyboard shortcuts" }) });
const lensChip = (page) => page.locator('button[aria-haspopup="dialog"][aria-label^="Time lens"]').first();
const lensPanel = (page) => page.locator('div.vani-lens-pop[role="dialog"]');
const panelTitle = (page) => lensPanel(page).locator(".font-display").first().innerText();
const storedLens = async (page) => (await storage(page, "vani-lens"))?.state ?? null;
const putLens = (page, from, to) => page.evaluate(([f, t]) => localStorage.setItem("vani-lens", JSON.stringify({ state: { from: f, to: t }, version: 0 })), [from, to]);

export default [
  {
    id: "audit-A9b-07-single-keys-off", rows: ["10.3", "1.7"], desktop: true,
    title: "A9b-07 — single-key shortcuts can be turned off (kept after a reload); the arrows and the Display menu still work",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`);
      t.step("press ?, turn “Single-key shortcuts” off");
      await page.keyboard.press("?");
      const help = helpDialog(page);
      await help.waitFor();
      const sw = help.getByRole("switch", { name: /Single-key shortcuts/ });
      await sw.click();
      await until(async () => (await sw.getAttribute("aria-checked")) === "false", "the switch to read off");
      await page.keyboard.press("Escape");
      await help.waitFor({ state: "detached" });
      t.step("reload");
      await page.reload();
      await page.locator("main h1").first().waitFor();
      t.expect((await storage(page, "vani-shortcuts"))?.state?.singleKeys === false, "the choice kept on this device (vani-shortcuts)", JSON.stringify(await storage(page, "vani-shortcuts")), KEYS);
      await page.locator("main h1").first().click();
      const theme0 = await themeOf(page);
      t.step("press t, ?, f, g h");
      for (const k of ["t", "?", "f", "g", "h"]) await page.keyboard.press(k);
      await sleep(700);
      t.expect((await themeOf(page)) === theme0, "t to leave the theme alone", await themeOf(page), KEYS);
      t.expect(!(await helpDialog(page).count()), "? to open nothing", "the list of shortcuts opened", KEYS);
      t.expect(!(await page.locator("[data-reading-sheet]").count()), "f to open no focus view", "the focus view opened", "src/features/reader/VersePage.tsx");
      t.expect(new URL(page.url()).pathname === `/verse/${v.id}`, `g h to stay on /verse/${v.id}`, new URL(page.url()).pathname, KEYS);
      t.step("press →");
      await page.keyboard.press("ArrowRight");
      await page.waitForURL(`**/verse/${v.next}`, { timeout: 15_000 });
      t.step("Display menu: turn them on again, press t");
      await page.getByRole("button", { name: /^Display settings/ }).first().click();
      const dsw = page.getByRole("dialog", { name: "Display settings" }).getByRole("switch", { name: /Single-key shortcuts/ });
      await dsw.click();
      await until(async () => (await dsw.getAttribute("aria-checked")) === "true", "the Display menu's switch to read on");
      await page.keyboard.press("Escape");
      await page.locator("main h1").first().click();
      const theme1 = await themeOf(page);
      await page.keyboard.press("t");
      await until(async () => (await themeOf(page)) !== theme1, "t to change the theme again");
    },
  },
  {
    id: "audit-A4a-20-page-keys", rows: ["1.7"], desktop: true,
    title: "A4a-20 / A4a-06 — the ? list names the page's own keys under “On this page”; Go to has Songs (g n) and the Knowledge hub (g k)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`);
      await page.keyboard.press("?");
      const help = helpDialog(page);
      await help.waitFor();
      const here = help.getByRole("region", { name: "On this page" }).or(help.locator('section[aria-label="On this page"]')).first();
      const text = (await here.innerText().catch(() => "")).replace(/\s+/g, " ");
      t.expect(/Previous verse/.test(text) && /Next verse/.test(text) && /Focus view/.test(text), "“On this page” with Previous verse, Next verse, Focus view", text.slice(0, 160) || "no such section", KEYS);
      const goTo = (await help.locator('section[aria-label="Go to"]').innerText()).replace(/\s+/g, " ");
      t.expect(/Songs/.test(goTo) && /Knowledge hub/.test(goTo), "Go to lists Songs and Knowledge hub", goTo.slice(0, 200), KEYS);
      await page.keyboard.press("Escape");
      await help.waitFor({ state: "detached" });
      t.step("press g, then n");
      await page.keyboard.press("g"); await page.keyboard.press("n");
      await page.waitForURL((u) => new URL(u).pathname === "/songs", { timeout: 15_000 });
    },
  },
  {
    id: "audit-A4a-25-up-at-home", rows: ["1.7"], desktop: true,
    title: "A4a-25 — u on the home page stays there (never back in history)",
    async run(t) {
      const { page } = t;
      await t.go("/lectures");
      t.step("press g, then h");
      await page.keyboard.press("g"); await page.keyboard.press("h");
      await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 15_000 });
      await page.locator("main h1").first().waitFor();
      t.step("press u");
      await page.keyboard.press("u");
      await sleep(900);
      t.expect(new URL(page.url()).pathname === "/", "to stay on the home page", new URL(page.url()).pathname, KEYS);
    },
  },
  {
    id: "audit-A4a-29-song-k", rows: ["1.7", "13.3"], desktop: true,
    title: "A4a-29 — on a song, k right after j steps back to the block marked before (after at least four j)",
    async run(t) {
      const { page } = t; const s = t.need("song");
      if (s.stanzas < 4) throw new SkipFlow(`the song has ${s.stanzas} stanzas`);
      await t.go(`/songs/${s.id}`);
      await sleep(800);
      const marked = () => page.evaluate(() => (document.querySelector("[data-kbd-block]")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 48));
      // j steps to the next block, or reads on inside a block taller than the screen (the mark stays): press until at
      // least four presses are done and the last one stepped from one block to another
      let from = "", to = "";
      for (let i = 0; i < 10; i++) {
        t.step("press j");
        const before = await marked();
        await page.keyboard.press("j");
        await sleep(700);
        const after = await marked();
        if (before && after && after !== before) { from = before; to = after; if (i >= 3) break; } else { from = ""; to = ""; }
      }
      if (!from) throw new SkipFlow("j did not step from one block to the next within ten presses on this song");
      t.step("press k");
      await page.keyboard.press("k");
      const back = await until(async () => { const m = await marked(); return m && m !== to ? m : null; }, "k to mark another block", { timeout: 5000 }).catch(() => to);
      t.expect(back === from, "k to mark the block before", `“${back}” (before: “${from}”)`, KEYS);
    },
  },
  {
    id: "audit-A9b-08-focus-on-arrival", rows: ["10.3"], desktop: true,
    title: "A9b-08 — a link followed with the keyboard puts focus on the new page's heading; Back announces the page",
    async run(t) {
      const { page } = t;
      await t.go("/lectures");
      await sleep(600);
      const link = page.locator('main a[href^="/lectures/"]').first();
      const href = await link.getAttribute("href");
      t.step(`Enter on the link to ${href}`);
      await link.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => new URL(u).pathname === href.split("#")[0], { timeout: 15_000 });
      const ok = await until(() => page.evaluate(() => { const h = document.querySelector("main h1"); return !!h && document.activeElement === h; }), "focus on the new page's heading", { timeout: 12_000 }).then(() => true, () => false);
      const now = await page.evaluate(() => `${document.activeElement?.tagName} “${(document.activeElement?.textContent ?? "").trim().slice(0, 40)}”`);
      t.expect(ok, "focus on the new page's <h1>", now, TITLE);
      t.step("Back");
      await page.goBack();
      const said = await until(() => page.evaluate(() => document.getElementById("vani-page-announcer")?.textContent || null), "the page announced after Back", { timeout: 6000 }).catch(() => null);
      t.expect(!!said && /page opened$/.test(said), "a polite announcement “… — page opened”", said ?? "none", TITLE);
    },
  },
  {
    id: "audit-A3a-02-lens-days-kept", rows: ["3.2"],
    title: "A3a-02 / A3a-11 — a lens exact to the day is shown to the day and Apply leaves it as it is; typed dates set days",
    async run(t) {
      const { page } = t;
      await t.go("/lectures");
      await putLens(page, "1973-03-10", "1973-04-20");
      await page.reload();
      await page.locator("main h1").first().waitFor();
      t.step("open the time lens");
      await lensChip(page).click();
      await lensPanel(page).waitFor();
      const title = await panelTitle(page);
      t.expect(/10 Mar 1973/.test(title) && /20 Apr 1973/.test(title), "the panel to name the days (10 Mar 1973 – 20 Apr 1973)", title, LENS);
      t.step("Apply without a change");
      await lensPanel(page).getByRole("button", { name: "Apply" }).click();
      const kept = await storedLens(page);
      t.expect(kept?.from === "1973-03-10" && kept?.to === "1973-04-20", "the stored lens unchanged", JSON.stringify(kept), LENS);
      t.step("type From 1972-02-03, To 1972-02-17");
      await lensChip(page).click();
      await lensPanel(page).waitFor();
      const dates = lensPanel(page).locator('input[type="date"]');
      await dates.nth(0).fill("1972-02-03");
      await dates.nth(1).fill("1972-02-17");
      await sleep(300);
      await lensPanel(page).getByRole("button", { name: "Apply" }).click();
      const typed = await storedLens(page);
      t.expect(typed?.from === "1972-02-03" && typed?.to === "1972-02-17", "the typed days stored", JSON.stringify(typed), LENS);
    },
  },
  {
    id: "audit-A13-16-lens-two-taps-stay", rows: ["3.2"],
    title: "A13-16 / A3a-25 — two year taps make a span; a stay of the journey can be chosen as the period",
    async run(t) {
      const { page } = t;
      await t.go("/lectures");
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
      await page.reload();
      await page.locator("main h1").first().waitFor();
      await lensChip(page).click();
      await lensPanel(page).waitFor();
      const years = lensPanel(page).locator('[aria-label^="Single years"] button');
      t.step("tap ’68, then ’69");
      await years.filter({ hasText: "’68" }).click();
      await years.filter({ hasText: "’69" }).click();
      await until(async () => /1968\s*–\s*1969/.test(await panelTitle(page)), "the panel to read 1968 – 1969");
      await lensPanel(page).getByRole("button", { name: "Apply" }).click();
      const span = await storedLens(page);
      t.expect(span?.from === "1968-01-01" && span?.to === "1969-12-31", "1968-01-01 … 1969-12-31 stored", JSON.stringify(span), LENS);
      t.step("Choose a stay: “los angeles 1970”, the first");
      await lensChip(page).click();
      await lensPanel(page).waitFor();
      await lensPanel(page).getByRole("button", { name: /Choose a stay/ }).click();
      const find = lensPanel(page).getByLabel("Find a stay by place or year");
      await find.fill("los angeles 1970");
      const row = lensPanel(page).locator('ul[aria-label="Stays, in order"] li button').first();
      await row.waitFor({ timeout: 15_000 });
      const rowText = (await row.innerText()).replace(/\s+/g, " ");
      if (!/Los Angeles/.test(rowText)) throw new FlowError("expected a Los Angeles stay of 1970", { expected: "Los Angeles …", actual: rowText, file: LENS });
      await row.click();
      await lensPanel(page).getByRole("button", { name: "Apply" }).click();
      const stay = await storedLens(page);
      t.expect(!!stay?.from && stay.from.startsWith("1970") && !!stay.to && stay.to >= stay.from, "the stay's days stored (1970)", JSON.stringify(stay), LENS);
    },
  },
  {
    id: "audit-A9a-17-offline-screen", rows: ["10.1"],
    title: "A9a-17 — offline, a page whose code is not here yet says so (not “site updated”), and loads by itself when back online",
    async run(t) {
      const { page } = t;
      t.allow(/ERR_INTERNET_DISCONNECTED|Failed to fetch|dynamically imported module|Importing a module script failed|net::/i);
      await t.go("/");
      await sleep(1200);
      t.step("go offline, open Globe from a link");
      await page.context().setOffline(true);
      await page.evaluate(() => { const as = [...document.querySelectorAll('a[href="/globe"]')]; (as.find((a) => a.getBoundingClientRect().width > 0) ?? as[0])?.click(); });
      const screen = page.locator("[data-error]");
      await screen.waitFor({ timeout: 15_000 });
      const kind = await screen.getAttribute("data-error");
      await page.context().setOffline(false);
      t.expect(kind === "offline", "the offline screen (data-error=offline)", kind, ERROR);
      t.step("back online");
      await heading(page, "Globe", "the Globe page once the connection is back", { timeout: 20_000 });
    },
  },
  {
    id: "audit-A9a-18-error-details", rows: ["11.3"],
    title: "A9a-18 — the error screen takes focus and keeps the technical words in a closed “Technical details”",
    async run(t) {
      const { page } = t;
      t.allow(/is not a function|caught the following error|lectures\.json/i);
      await page.route(/\/index\/lectures\.json/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"oops":true}' }));
      await t.go("/lectures", { wait: "[data-error]" });
      const got = await page.evaluate(() => {
        const box = document.querySelector("[data-error]"), d = box?.querySelector("details");
        return { focused: document.activeElement === box?.querySelector("h1"), open: d?.open ?? null, shown: d ? d.querySelector("p")?.checkVisibility() : null };
      });
      t.expect(got.focused, "focus on the screen's heading", JSON.stringify(got), ERROR);
      t.expect(got.open === false && got.shown === false, "the technical words inside a closed disclosure", JSON.stringify(got), ERROR);
    },
    tolerateErrors: true,
  },
  {
    id: "audit-A7b-08-reset-settings", rows: ["11.3"],
    title: "A7b-08 — “Reset settings” on the error screen clears the site's other values in this browser, keeps the reading record, and the site opens",
    async run(t) {
      const { page } = t;
      t.allow(/is not a function|caught the following error|lectures\.json/i);
      t.step("stored: a sepia look, single-key shortcuts off, a daily goal of 37 minutes (written from a plain file, so no page writes over them)");
      await page.goto(`${t.base}/robots.txt`);
      await page.evaluate(() => {
        localStorage.setItem("vani-prefs", JSON.stringify({ state: { theme: "sepia" }, version: 0 }));
        localStorage.setItem("vani-shortcuts", JSON.stringify({ state: { singleKeys: false }, version: 0 }));
        localStorage.setItem("vani-time", JSON.stringify({ state: { goalMinutes: 37 }, version: 1 }));
      });
      const broken = /\/index\/lectures\.json/;
      await page.route(broken, (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"oops":true}' }));
      await t.go("/lectures", { wait: "[data-error]" });
      const kind = await page.locator("[data-error]").getAttribute("data-error");
      t.expect(kind === "error", "the “Something went wrong” screen", kind, ERROR);
      await page.unroute(broken);
      const reset = page.getByRole("button", { name: "Reset settings" });
      t.step("Reset settings, Cancel: nothing changes");
      page.once("dialog", (d) => void d.dismiss());
      await reset.click();
      await sleep(400);
      t.expect((await storage(page, "vani-prefs"))?.state?.theme === "sepia" && !!(await page.locator("[data-error]").count()), "the look kept and the screen still up after Cancel", JSON.stringify(await storage(page, "vani-prefs")), ERROR);
      t.step("Reset settings, OK");
      let asked = "";
      page.once("dialog", (d) => { asked = d.message(); void d.accept(); });
      await reset.click();
      await page.waitForFunction(() => !document.querySelector("[data-error]") && !!document.querySelector("main h1"), null, { timeout: 20_000 });
      t.expect(/reading time, bookmarks, notes/.test(asked), "the question names what is kept", asked, ERROR);
      const after = { theme: await themeOf(page), prefs: await storage(page, "vani-prefs"), keys: await storage(page, "vani-shortcuts"), time: await storage(page, "vani-time") };
      t.expect(after.theme !== "sepia" && after.prefs?.state?.theme !== "sepia", "the look reset", JSON.stringify(after), ERROR);
      t.expect(after.keys === null, "the shortcut switch reset (vani-shortcuts gone)", JSON.stringify(after.keys), ERROR);
      t.expect(after.time?.state?.goalMinutes === 37, "the reading record kept (goal 37)", JSON.stringify(after.time), ERROR);
    },
    tolerateErrors: true,
  },
  {
    id: "audit-A10a-22-did-you-mean", rows: ["11.3"],
    title: "A10a-22 / A9d-04 — the not-found page: h1 through PageHeader, a mistyped reference offered its page, nothing offered for other words",
    async run(t) {
      const { page } = t;
      t.allow(/404 \/(bg2\.13|read\/BG\/2\/13|this-route)/i);
      const NF = "src/components/NotFound.tsx";
      const meant = page.locator('[data-page="not-found"] [aria-live] a');
      t.step("/bg2.13 and /read/BG/2/13: “Did you mean …2.13?”");
      for (const typed of ["/bg2.13", "/read/BG/2/13"]) {
        await t.go(typed, { wait: '[data-page="not-found"] h1' });
        await meant.waitFor({ timeout: 15_000 }).catch(() => undefined);
        const got = { n: await meant.count(), text: (await meant.allInnerTexts()).join(" "), href: await meant.first().getAttribute("href").catch(() => null) };
        t.expect(got.n === 1 && /2\.13/.test(got.text) && got.href === "/verse/BG_2_13", `${typed}: one link to /verse/BG_2_13`, JSON.stringify(got), NF);
      }
      t.step("follow it");
      await meant.click();
      await heading(page, /2\.13/, "the page of Bg. 2.13");
      t.step("/this-route-does-not-exist: the heading, no offer");
      await t.go("/this-route-does-not-exist", { wait: '[data-page="not-found"] h1' });
      await sleep(1500);
      const h1 = await page.evaluate(() => { const h = document.querySelector('[data-page="not-found"] h1'); return { text: h?.textContent, header: !!h?.closest("header"), n: document.querySelectorAll("main h1").length }; });
      t.expect(h1.text === "Page not found" && h1.header && h1.n === 1, "one h1, “Page not found”, inside PageHeader's <header>", JSON.stringify(h1), NF);
      t.expect((await meant.count()) === 0, "no “Did you mean” for words that are no reference", String(await meant.count()), NF);
    },
  },
  {
    id: "audit-A13-25-lens-in-link", rows: ["3.2"],
    title: "A13-25 — “Copy link with this period” carries the lens in the address; opening such a link sets it (Undo puts back the earlier one)",
    async run(t) {
      const { page } = t;
      const note = page.locator("[data-lens-link]");
      await t.go("/places");
      await putLens(page, "1968-01-01", "1969-12-31");
      await page.reload();
      t.step("/places with 1968 – 1969: “Copy link with this period”");
      const copy = page.locator("main [data-lens-copy]").first();
      await copy.waitFor({ timeout: 20_000 });
      await page.evaluate(() => { window.__copied = null; navigator.clipboard.writeText = async (s) => { window.__copied = s; }; });
      await copy.click();
      const link = await until(() => page.evaluate(() => window.__copied), "the link to be copied");
      const u = new URL(link);
      t.expect(u.pathname === "/places" && u.searchParams.get("lens") === "1968..1969", "a link to /places?lens=1968..1969", link, LENS);
      await until(async () => /Link copied/.test(await copy.innerText()), "the button to say “Link copied”");
      t.step("all years; open the link");
      await page.evaluate(() => localStorage.removeItem("vani-lens"));
      await t.go(u.pathname + u.search);
      await note.waitFor({ timeout: 15_000 });
      const set = await storedLens(page);
      t.expect(set?.from === "1968-01-01" && set?.to === "1969-12-31", "the link's period stored", JSON.stringify(set), LENS);
      t.expect(/1968\s*–\s*1969/.test(await note.innerText()), "the note to name 1968 – 1969", await note.innerText(), LENS);
      t.expect(!new URL(page.url()).searchParams.has("lens"), "the parameter gone from the address", page.url(), LENS);
      t.step("Undo");
      await note.getByRole("button", { name: "Undo" }).click();
      const undone = await storedLens(page);
      t.expect(!undone?.from && !undone?.to, "all years again", JSON.stringify(undone), LENS);
      t.expect((await note.count()) === 0, "the note closed", String(await note.count()), LENS);
      t.step("1972 – 1975 set; open /lectures?lens=1970-03..1970-05, Undo");
      await putLens(page, "1972-01-01", "1975-12-31");
      await t.go("/lectures?lens=1970-03..1970-05");
      await note.waitFor({ timeout: 15_000 });
      const months = await storedLens(page);
      t.expect(months?.from === "1970-03-01" && months?.to === "1970-05-31", "1970-03-01 … 1970-05-31 stored", JSON.stringify(months), LENS);
      await note.getByRole("button", { name: "Undo" }).click();
      const back = await storedLens(page);
      t.expect(back?.from === "1972-01-01" && back?.to === "1975-12-31", "1972 – 1975 put back", JSON.stringify(back), LENS);
      t.step("/lectures?lens=abc: said, nothing changed");
      await t.go("/lectures?lens=abc");
      await note.waitFor({ timeout: 15_000 });
      t.expect(/could not be read/.test(await note.innerText()), "the note to say the period could not be read", await note.innerText(), LENS);
      const same = await storedLens(page);
      t.expect(same?.from === "1972-01-01" && same?.to === "1975-12-31", "the lens unchanged", JSON.stringify(same), LENS);
    },
  },
];
