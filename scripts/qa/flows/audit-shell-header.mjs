/* Audit build, package shell-header — the frame of every page: header, desktop menu, phone tab bar and menu sheet,
 * footer, the place kept on Back, the short addresses that go one level up. Several flows are for one screen size only
 * (phone: run with --mobile; desktop: skipped there). Ids come from the index (t.need / t.index), never from this file. */
import { SkipFlow, heading, here, sleep, until } from "./lib.mjs";

const NAV = "src/components/shell/nav.ts", MOBILE_NAV = "src/components/shell/MobileNav.tsx", MEGA = "src/components/shell/MegaNav.tsx",
  FOOTER = "src/components/shell/Footer.tsx", LAYOUT = "src/components/Layout.tsx", PLACE = "src/components/shell/place.ts",
  SITE = "src/components/Site.tsx", AWAY = "src/components/shell/away.ts", KEYS = "src/components/shell/keys.tsx",
  DISPLAY = "src/components/shell/DisplayMenu.tsx";

/** The page the frame is tried on: a plain page of the site (the flows are about the frame around it). */
const START = "/read";
const phoneOnly = (t) => { if (!t.mobile) throw new SkipFlow("a phone layout: run with --mobile"); };
const scrollY = (page) => page.evaluate(() => Math.round(window.scrollY));
/** The tab bar's lit tab(s): the addresses of the links marked as the current page. */
const lit = (page) => page.evaluate(() => [...document.querySelectorAll('nav[data-shell="tabbar"] a[aria-current="page"]')].map((a) => a.getAttribute("href")));
/** Controls of `scope` (a selector) that are visible and smaller than 44 × 44 px: "label w×h". */
const small = (page, scope) => page.evaluate((scope) => [...document.querySelectorAll(`${scope} a[href], ${scope} button, ${scope} summary`)]
  .map((el) => [el, el.getBoundingClientRect()]).filter(([el, r]) => r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden")
  .filter(([, r]) => r.height < 43.5 || r.width < 43.5)
  .map(([el, r]) => `${(el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30)} ${Math.round(r.width)}×${Math.round(r.height)}`), scope);

export default [
  {
    id: "11.3-shell-tab-every-page", rows: ["11.3"], title: "Phone tab bar: every page of the menu lights its tab (places, days, the knowledge layer, What\u2019s new, Highlights) and the labels are 12 px",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      const place = (t.index("public/index/places.json") ?? [])[0]?.slug;
      const concept = t.ids.concept?.id;
      const pages = [
        ["/", "/"], [`/verse/${t.need("verse").id}`, "/read"], ["/timeline", "/lectures"], ["/knowledge", "/search"], ["/whats-new", "/me"], ["/me/highlights", "/me"],
        ...(place ? [[`/places/${place}`, "/lectures"]] : []),
        [`/day/${t.need("day").date}`, "/lectures"],
        ...(concept ? [[`/knowledge/concept/${encodeURIComponent(concept)}`, "/search"]] : []),
      ];
      for (const [route, tab] of pages) {
        await t.go(route, { wait: 'nav[data-shell="tabbar"]' });
        const on = await until(async () => { const l = await lit(page); return l.length ? l : null; }, `a lit tab on ${route}`, { timeout: 8000 }).catch(() => []);
        t.expect(on.length === 1 && on[0] === tab, `${route}: one lit tab, ${tab}`, JSON.stringify(on), route.startsWith("/knowledge") || route.startsWith("/places") || route.startsWith("/day") ? NAV : MOBILE_NAV);
      }
      const sizes = await page.evaluate(() => [...document.querySelectorAll('nav[data-shell="tabbar"] a')].map((a) => parseFloat(getComputedStyle(a).fontSize)));
      t.expect(sizes.length === 5 && sizes.every((s) => s >= 12), "five tab labels of at least 12 px", sizes.join(" "), MOBILE_NAV);
    },
  },
  {
    id: "10.1-shell-sheet-back", rows: ["10.1", "11.3"], title: "Phone menu: Back closes the menu and stays on the page; a link in the menu leaves no extra history entry (one Back returns)",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      await t.go(START);
      const sheet = page.getByRole("dialog", { name: "Site menu" });
      t.step("open the menu");
      await page.getByRole("button", { name: "Open menu" }).click();
      await sheet.waitFor();
      t.step("Back (the phone's Back gesture)");
      await page.goBack();
      await sheet.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
      t.expect(!(await sheet.isVisible()), "the menu closed by Back", "still open", MOBILE_NAV);
      t.expect(here(page) === START, `still on ${START} after Back`, here(page), MOBILE_NAV);
      t.step("open the menu again and choose Talks");
      await page.getByRole("button", { name: "Open menu" }).click();
      await sheet.waitFor();
      await sheet.locator('a[href="/lectures"]').first().click();
      await heading(page, /^Talks$/, "the Talks page");
      // the sheet stays drawn for its way out (ui.tsx usePresence, 320 ms) before it leaves the page
      await sheet.waitFor({ state: "hidden", timeout: 2000 }).catch(() => {});
      t.expect(!(await sheet.isVisible()), "the menu closed after choosing a page", "still open", MOBILE_NAV);
      t.step("Back");
      await page.goBack();
      await until(async () => here(page) === START, `back on ${START}`, { timeout: 8000 }).catch(() => {});
      t.expect(here(page) === START, `one Back returns to ${START}`, here(page), MOBILE_NAV);
      await sleep(400);
      t.expect(!(await sheet.isVisible()), "the menu stays closed", "open", MOBILE_NAV);
    },
  },
  {
    id: "11.3-shell-phone-targets", rows: ["11.3", "10.3"], title: "Phone frame at 375 and 320 px: header, menu sheet, tab bar and footer controls are 44 px; the header fits",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      for (const width of [375, 320]) {
        await page.setViewportSize({ width, height: 760 });
        await t.go(START);
        const over = await page.evaluate(() => { const row = document.querySelector('[data-shell="header"] > div'); return row ? row.scrollWidth - row.clientWidth : -1; });
        t.expect(over <= 1, `${width} px: the header row fits (no hidden overflow)`, `${over} px over`, LAYOUT);
        const hdr = await small(page, '[data-shell="header"]');
        t.expect(!hdr.length, `${width} px: header controls of 44 px`, hdr.join(" · "), LAYOUT);
      }
      const tabs = await small(page, 'nav[data-shell="tabbar"]');
      t.expect(!tabs.length, "tab bar controls of 44 px", tabs.join(" · "), MOBILE_NAV);
      t.step("footer: open the first group of the site map");
      const fold = page.locator('footer nav[aria-label="Sitemap"] details').first();
      await fold.locator("summary").scrollIntoViewIfNeeded();
      await fold.locator("summary").click();
      const foot = await small(page, "footer");
      t.expect(!foot.length, "footer controls of 44 px (the open group's links too)", foot.join(" · "), FOOTER);
      t.step("open the menu");
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole("button", { name: "Open menu" }).click();
      const sheet = page.getByRole("dialog", { name: "Site menu" });
      await sheet.waitFor();
      const inSheet = await small(page, '[role="dialog"][aria-label="Site menu"]');
      t.expect(!inSheet.length, "menu controls of 44 px (Close, catalogue chips, the home link)", inSheet.join(" · "), MOBILE_NAV);
    },
  },
  {
    id: "11.3-shell-display-phone", rows: ["11.3", "1.6"], title: "Phone: theme and reading size open from the header, with the page still in view",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      await t.go(START);
      const before = await page.evaluate(() => ["light", "sepia", "dark"].find((c) => document.documentElement.classList.contains(c)));
      t.step("tap the Display button in the header");
      await page.locator('[data-shell="header"] button[aria-label^="Display settings"]').click();
      const panel = page.getByRole("dialog", { name: "Display settings" });
      await panel.waitFor();
      const box = await panel.boundingBox();
      t.expect(box && box.x >= 0 && box.x + box.width <= 376 && box.y + box.height < 700, "the panel inside the screen, under the header, the page below it", JSON.stringify(box), DISPLAY);
      const other = before === "sepia" ? "light" : "sepia";
      t.step(`choose ${other}`);
      await panel.locator(`[data-theme-option="${other}"]`).click();
      await until(() => page.evaluate((c) => document.documentElement.classList.contains(c), other), `html.${other}`, { timeout: 3000 });
      t.expect(await panel.isVisible(), "the panel stays open while the theme changes (the page is seen changing)", "closed", DISPLAY);
      t.step("Escape closes it; the earlier theme back");
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden", timeout: 3000 });
      await page.locator('[data-shell="header"] button[aria-label^="Display settings"]').click();
      await panel.locator(`[data-theme-option="${before}"]`).click();
    },
  },
  {
    id: "11.3-shell-mega-keyboard", rows: ["11.3", "10.3"], desktop: true, title: "Desktop menu: Tab past a panel's last link closes it; Escape closes a panel opened by hovering, wherever focus is",
    async run(t) {
      const { page } = t;
      await t.go(START);
      const trigger = page.locator('[data-trigger="read"]');
      t.step("focus the Read button, Enter");
      await trigger.focus();
      await page.keyboard.press("Enter");
      await page.locator('[data-panel="read"]').waitFor();
      t.step("Tab through the panel and past its last link");
      let left = false;
      for (let i = 0; i < 40 && !left; i++) {
        await page.keyboard.press("Tab");
        left = await page.evaluate(() => !document.activeElement?.closest('[data-panel="read"], [data-trigger="read"]'));
      }
      t.expect(left, "focus leaves the Read panel within 40 Tabs", "still inside", MEGA);
      await sleep(250);
      t.expect(!(await page.locator('[data-panel="read"]').count()), "the Read panel closed once focus left it", "still open", MEGA);
      t.expect((await trigger.getAttribute("aria-expanded")) === "false", "Read button aria-expanded=false", await trigger.getAttribute("aria-expanded"), MEGA);
      t.step("hover the Explore button; focus stays in the page; Escape");
      await page.evaluate(() => { const h = document.querySelector("main h1"); h?.setAttribute("tabindex", "-1"); h?.focus(); });
      await page.locator('[data-trigger="explore"]').hover();
      await page.locator('[data-panel="explore"]').waitFor();
      await page.locator('[data-panel="explore"] a').first().hover();
      await page.keyboard.press("Escape");
      await page.locator('[data-panel="explore"]').waitFor({ state: "hidden", timeout: 2000 }).catch(() => {});
      t.expect(!(await page.locator('[data-panel="explore"]').count()), "Escape closed the hover panel", "still open", MEGA);
    },
  },
  {
    id: "11.3-shell-search-key", rows: ["11.3"], desktop: true, title: "The search hint names the key of this platform (Ctrl K off Apple devices) and the key opens the palette",
    async run(t) {
      const { page } = t;
      await t.go(START);
      const apple = await page.evaluate(() => /mac|iphone|ipad|ipod/i.test(navigator.userAgentData?.platform || navigator.platform || ""));
      const want = apple ? "⌘K" : "Ctrl K";
      const hints = await page.evaluate(() => [...document.querySelectorAll("header kbd, footer kbd")].filter((k) => k.getBoundingClientRect().width > 0)
        .map((k) => k.textContent.trim()).filter((k) => /K$/.test(k)));       // the search hints (the footer's "?" is the shortcuts key)
      t.expect(hints.length && hints.every((h) => h === want), `every visible hint reads "${want}"`, JSON.stringify(hints), KEYS);
      t.step(`press ${apple ? "Meta" : "Control"}+K`);
      await page.keyboard.press(apple ? "Meta+K" : "Control+K");
      await page.locator("[cmdk-input]").waitFor({ timeout: 5000 });
    },
  },
  {
    id: "11.5-shell-back-after-reload-verse", rows: ["11.5"], title: "Back after a reload: the verse page opens where it was left (the talk list), not in its footer",
    timeout: 90,
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`);
      const pick = await until(() => page.evaluate(() => {
        const a = [...document.querySelectorAll('#content main a[href^="/lectures/"]')].find((x) => x.getBoundingClientRect().top + window.scrollY > 1400 && x.getBoundingClientRect().height > 0);
        return a ? a.getAttribute("href") : null;
      }), "a talk link far down the verse page", { timeout: 15000 }).catch(() => null);
      if (!pick) throw new SkipFlow("the verse page has no talk link far enough down");
      const link = page.locator(`#content main a[href="${pick}"]`).first();
      await link.evaluate((a) => { window.scrollTo({ top: a.getBoundingClientRect().top + window.scrollY - 260, behavior: "instant" }); });
      await page.evaluate(() => document.fonts.ready);
      await sleep(600);
      const left = await link.evaluate((a) => { const at = { y: Math.round(window.scrollY), top: Math.round(a.getBoundingClientRect().top) }; a.click(); return at; });
      t.step(`at scrollY ${left.y}, open the talk ${pick}`);
      await page.waitForURL((u) => u.pathname.startsWith("/lectures/"));
      await page.locator("main h1").first().waitFor();
      await sleep(800);
      t.step("reload the talk page, then Back");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      await sleep(800);
      await page.goBack({ waitUntil: "domcontentloaded" });
      await page.locator(`#content main a[href="${pick}"]`).first().waitFor({ timeout: 20000 });
      await sleep(2500);
      const back = { y: await scrollY(page), top: await page.locator(`#content main a[href="${pick}"]`).first().evaluate((a) => Math.round(a.getBoundingClientRect().top)) };
      t.metric("left", left); t.metric("back", back);
      const footer = await page.evaluate(() => Math.round(document.querySelector('[data-shell="footer"]')?.getBoundingClientRect().top ?? 1e9));
      t.expect(footer > 200, "the footer not on the upper screen after Back", `footer at ${footer} px`, PLACE);
      t.expect(Math.abs(back.top - left.top) <= 8, `the talk link back at ${left.top} px (±8)`, `${back.top} px (scrollY ${back.y}, was ${left.y})`, PLACE);
    },
  },
  {
    id: "11.5-shell-back-after-reload-list", rows: ["11.5"], title: "Back after a reload: the talks list opens at the row that was opened (a long virtualised list)",
    timeout: 90,
    async run(t) {
      const { page } = t;
      await t.go("/lectures");
      await page.locator('#content main a[href^="/lectures/"]').first().waitFor({ timeout: 20000 });
      t.step("scroll eight screens down the list");
      await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 8, behavior: "instant" }));
      await page.evaluate(() => document.fonts.ready);
      await sleep(900);
      // the row is measured in the same moment as it is clicked (a row may still move while the page settles)
      const pick = await page.evaluate(() => {
        const a = [...document.querySelectorAll('#content main a[href^="/lectures/"]')].find((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.top > 200 && r.top < 420; });
        if (!a) return null;
        const at = { href: a.getAttribute("href"), top: Math.round(a.getBoundingClientRect().top), y: Math.round(window.scrollY) };
        a.click();
        return at;
      });
      if (!pick) throw new SkipFlow("no talk row in the upper screen after scrolling");
      t.step(`open the row at ${pick.top} px (scrollY ${pick.y}): ${pick.href}`);
      await page.waitForURL((u) => u.pathname === pick.href);
      await page.locator("main h1").first().waitFor();
      await sleep(800);
      t.step("reload the talk page, then Back");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      await sleep(800);
      await page.goBack({ waitUntil: "domcontentloaded" });
      const row = page.locator(`#content main a[href="${pick.href}"]`).first();
      await row.waitFor({ state: "attached", timeout: 20000 });
      await sleep(2500);
      const back = { top: await row.evaluate((a) => Math.round(a.getBoundingClientRect().top)), y: await scrollY(page) };
      t.metric("left", pick); t.metric("back", back);
      t.expect(Math.abs(back.top - pick.top) <= 8, `the row back at ${pick.top} px (±8)`, `${back.top} px (scrollY ${back.y}, was ${pick.y})`, PLACE);
    },
  },
  {
    id: "11.3-shell-up-one-level", rows: ["11.3"], title: "A shortened address goes one level up instead of 'not found' (/day, /verse, /knowledge/concept, /embed/verse, /constellation/verse, /songs/books)",
    async run(t) {
      const { page } = t;
      const cases = [["/day", "/today"], ["/verse", "/read"], ["/compare", "/read"], ["/knowledge/concept", "/knowledge/atlas"], ["/knowledge/unit", "/knowledge"],
        ["/embed/verse", "/embed"], ["/constellation/verse", "/constellation"], ["/songs/books", "/songs?by=books"]];
      for (const [from, to] of cases) {
        await t.go(from, { wait: "main" });
        await until(async () => here(page) === to, `${from} → ${to}`, { timeout: 8000 }).catch(() => {});
        t.expect(here(page) === to, `${from} goes to ${to}`, here(page), SITE);
        const notFound = await page.locator('[data-page="not-found"]').count();
        t.expect(!notFound, `${to}: a page, not 'not found'`, "not found", SITE);
      }
    },
  },
  {
    id: "10.3-shell-top-reduced-motion", rows: ["10.3"], title: "Reduced motion: the footer's Top button jumps (no glide)",
    async run(t) {
      const { page } = t;
      await page.emulateMedia({ reducedMotion: "reduce" });
      await t.go(START);
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await sleep(400);
      t.step("footer: Top");
      await page.locator("footer").getByRole("button", { name: /^Top$/ }).click();
      await sleep(80);
      const y = await scrollY(page);
      t.expect(y === 0, "at the top 80 ms after the tap", `scrollY ${y}`, FOOTER);
    },
  },
  {
    id: "13-shell-reading-mode", rows: ["11.3"], title: "Phone, reading a talk: header and tab bar make way while scrolling down and return on scrolling up; in landscape the tab bar stays away",
    async run(t) {
      phoneOnly(t);
      const { page } = t; const talk = t.need("talk");
      await t.go(`/lectures/${talk.id}`);
      await sleep(800);
      const away = () => page.evaluate(() => document.documentElement.classList.contains("chrome-away"));
      t.step("scroll down 640 px in steps");
      for (let i = 0; i < 8; i++) { await page.evaluate(() => window.scrollBy(0, 80)); await sleep(60); }
      await until(away, "html.chrome-away", { timeout: 3000 }).catch(() => {});
      t.expect(await away(), "the header and the tab bar make way (html.chrome-away)", "they stay", AWAY);
      await sleep(400);
      const pos = await page.evaluate(() => ({
        header: Math.round(document.querySelector('[data-shell="header"]').getBoundingClientRect().bottom),
        tabbar: Math.round(document.querySelector('nav[data-shell="tabbar"]').getBoundingClientRect().top),
        bar: [...document.querySelectorAll("#content .sticky")].map((el) => Math.round(el.getBoundingClientRect().top)).filter((v) => v >= 0)[0] ?? null,
      }));
      t.expect(pos.header <= 0 && pos.tabbar >= 759, "header above the screen, tab bar below it", JSON.stringify(pos), AWAY);
      t.expect(pos.bar == null || pos.bar <= 1, "the talk's sticky bar moves up to the top", JSON.stringify(pos), "src/features/lectures/LecturePage.tsx");
      t.step("scroll up 120 px");
      for (let i = 0; i < 3; i++) { await page.evaluate(() => window.scrollBy(0, -40)); await sleep(60); }
      await until(async () => !(await away()), "chrome back", { timeout: 3000 }).catch(() => {});
      t.expect(!(await away()), "header and tab bar back on scrolling up", "still away", AWAY);
      t.step("turn the phone (812 × 375)");
      await page.setViewportSize({ width: 812, height: 375 });
      await sleep(400);
      const off = await page.evaluate(() => ({ cls: document.documentElement.classList.contains("tabbar-off"), shown: getComputedStyle(document.querySelector('nav[data-shell="tabbar"]')).display !== "none" }));
      t.expect(off.cls && !off.shown, "landscape: no tab bar on a reading page", JSON.stringify(off), AWAY);
    },
  },
  {
    id: "10.2-shell-no-footer-jump", rows: ["10.2"], title: "While a page loads, the footer stays below the first screen: no layout shift from it (/knowledge, /me, /places)",
    async run(t) {
      const { page } = t;
      await page.addInitScript(() => {
        window.__cls = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
      });
      const out = {};
      for (const route of ["/knowledge", "/me", "/places"]) {
        await t.go(route);
        await sleep(2500);
        out[route] = await page.evaluate(() => Math.round(window.__cls * 1000) / 1000);
      }
      t.metric("cls", out);
      const bad = Object.entries(out).filter(([, v]) => v >= 0.1);
      t.expect(!bad.length, "layout shift under 0.1 on each page", JSON.stringify(out), LAYOUT);
    },
  },
  {
    id: "11.3-shell-nav-h1", rows: ["11.3"], desktop: true, timeout: 420,
    title: "Every menu name is the page's own h1 (design rule 'nav label = page h1', with its rulings); Embed is not offered while on hold",
    async run(t) {
      const { page } = t;
      // the rulings of docs/DESIGN_RULES.md ("Names"): the menu's short name, the page's longer heading
      const RULED = { "/songs": /^Songs of the ācāryas$/, "/qa": /^Questions people asked Śrīla Prabhupāda$/, "/knowledge/questions": /^Questions the teachings answer$/,
        "/today": /^\d{1,2} [A-Z][a-z]+$/ };
      await t.go(START);
      const links = await page.evaluate(() => [...document.querySelectorAll('footer nav[aria-label="Sitemap"].hidden a, footer nav[aria-label="Sitemap"]:not(.sm\\:hidden) a')]
        .map((a) => ({ label: a.textContent.replace(/\s+/g, " ").trim(), href: a.getAttribute("href") })).filter((l, i, all) => all.findIndex((x) => x.href === l.href) === i));
      t.expect(links.length >= 30, "the desktop site map lists the menu (30 or more pages)", links.length, FOOTER);
      const offered = await page.evaluate(() => [...document.querySelectorAll('footer a[href^="/embed"], [data-shell="header"] a[href^="/embed"]')].length);
      t.expect(!offered, "no link to Embed in the footer or the header menu (on hold)", offered, NAV);
      const wrong = [];
      for (const l of links) {
        await t.go(l.href, { wait: "main h1", timeout: 30_000 });
        await sleep(300);
        const h1 = await page.evaluate(() => document.querySelector("main h1")?.textContent.replace(/\s+/g, " ").trim() ?? null);
        const ok = h1 === l.label || (RULED[l.href] && RULED[l.href].test(h1 ?? ""));
        if (!ok) wrong.push(`${l.label} → ${JSON.stringify(h1)} (${l.href})`);
      }
      t.metric("pages", links.length);
      t.expect(!wrong.length, "menu name = h1 on every page (or a ruled pair)", wrong.join(" · "), NAV);
    },
  },
  {
    id: "11.3-shell-arrival", rows: ["11.3", "10.3"], title: "A link of the frame (footer; tab bar on a phone) moves focus to the new page's h1; Back says the page's name in one polite live region",
    async run(t) {
      const { page } = t;
      await t.go(START);
      const [where, link, name] = t.mobile ? ["tab bar: Talks", 'nav[data-shell="tabbar"] a[href="/lectures"]', "Talks"] : ["footer: Letters", 'footer nav[aria-label="Sitemap"] a[href="/letters"]', "Letters"];
      t.step(where);
      if (t.mobile) await page.locator(link).last().tap(); else { await page.locator(link).last().focus(); await page.keyboard.press("Enter"); }
      await heading(page, new RegExp(`^${name}$`), `the ${name} page`);
      const focused = await until(() => page.evaluate(() => document.activeElement?.matches("main h1") ? document.activeElement.textContent.trim() : null), "focus on the h1", { timeout: 8000 }).catch(() => null);
      t.expect(focused === name, "focus on the new page's h1 (the frame's link let go of it)", focused ?? await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)), "src/components/shell/handover.ts");
      const y = await scrollY(page);
      t.expect(y === 0, "the focus did not scroll the page", `scrollY ${y}`, "src/features/shell/title.ts");
      t.step("Back");
      await page.goBack();
      const said = await until(() => page.evaluate(() => document.getElementById("vani-page-announcer")?.textContent || null), "the announcement", { timeout: 8000 }).catch(() => null);
      t.expect(!!said && /page opened/.test(said), "Back is announced (a polite live region)", said, "src/features/shell/title.ts");
      const regions = await page.evaluate(() => [...document.querySelectorAll('[aria-live="polite"]')].filter((r) => /page opened/.test(r.textContent ?? "")).length);
      t.expect(regions === 1, "one announcer, not two", regions, LAYOUT);
    },
  },
  {
    id: "13-shell-tabbar-typing", rows: ["11.3"], title: "Phone: while a text field of the page has focus (the keyboard is up) the tab bar steps aside; it comes back once the field lets go",
    async run(t) {
      phoneOnly(t);
      const { page } = t;
      await t.go("/search", { wait: "#content main input" });
      const bar = () => page.evaluate(() => {
        const nav = document.querySelector('nav[data-shell="tabbar"]');
        return { off: document.documentElement.classList.contains("tabbar-off"), shown: !!nav && getComputedStyle(nav).display !== "none" && nav.getBoundingClientRect().height > 0 };
      });
      const before = await bar();
      t.expect(!before.off && before.shown, "the tab bar shown before typing", JSON.stringify(before), MOBILE_NAV);
      t.step("tap the search box and type");
      await page.locator("#content main input").first().tap();
      await until(async () => (await bar()).off, "html.tabbar-off", { timeout: 3000 }).catch(() => {});
      await page.keyboard.type("krsna");
      const typing = await bar();
      t.expect(typing.off && !typing.shown, "no tab bar while the box has focus", JSON.stringify(typing), AWAY);
      t.step("leave the box");
      await page.evaluate(() => document.activeElement?.blur());
      await until(async () => !(await bar()).off, "the tab bar back", { timeout: 3000 }).catch(() => {});
      const after = await bar();
      t.expect(!after.off && after.shown, "the tab bar back once the box lets go", JSON.stringify(after), AWAY);
    },
  },
  {
    id: "11.3-shell-offline-sign", rows: ["11.3", "10.1"], title: "Offline: a small sign in the header and one status line say so (nothing about the contents); both go when the connection is back; the header still fits on a phone",
    async run(t) {
      const { page } = t;
      t.allow(/ERR_INTERNET_DISCONNECTED|Failed to fetch|net::/i);
      await t.go(START);
      await sleep(600);
      const state = () => page.evaluate(() => {
        const sign = document.querySelector('[data-shell="offline"]'), row = document.querySelector('[data-shell="header"] > div');
        return { sign: !!sign && sign.getBoundingClientRect().width > 0, status: document.querySelector('[data-shell="online-status"]')?.textContent ?? null, over: row ? row.scrollWidth - row.clientWidth : -1 };
      });
      const before = await state();
      t.expect(!before.sign && before.status === "", "online: no sign, an empty status line", JSON.stringify(before), LAYOUT);
      t.step("the connection goes");
      await page.context().setOffline(true);
      await until(async () => (await state()).sign, "the offline sign", { timeout: 5000 }).catch(() => {});
      const off = await state();
      t.expect(off.sign && off.status === "Offline — showing what is kept on this device", "the sign shows; the status line: “Offline — showing what is kept on this device”", JSON.stringify(off), LAYOUT);
      for (const width of t.mobile ? [375, 320] : []) {
        await page.setViewportSize({ width, height: 760 });
        await sleep(200);
        const s = await state();
        t.expect(s.over <= 1, `${width} px: the header row fits with the sign`, `${s.over} px over`, LAYOUT);
        const hdr = await small(page, '[data-shell="header"]');
        t.expect(!hdr.length, `${width} px: header controls still 44 px`, hdr.join(" · "), LAYOUT);
      }
      t.step("the connection is back");
      await page.context().setOffline(false);
      await until(async () => !(await state()).sign, "the sign gone", { timeout: 5000 }).catch(() => {});
      const on = await state();
      t.expect(!on.sign && on.status === "", "back online: no sign, an empty status line", JSON.stringify(on), LAYOUT);
    },
  },
];
