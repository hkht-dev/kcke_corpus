/* Sections 10 and 11 of the feature tracker — the whole app: what a screen reader is told, and the shell around every
 * page (the skip link, one main landmark and one page heading). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { until, sleep, SkipFlow } from "./lib.mjs";

/** Controls and images a screen reader must be able to name (WAI-ARIA roles as Chromium's accessibility tree has them). */
const NAMED = new Set(["button", "link", "textbox", "searchbox", "combobox", "checkbox", "radio", "switch", "tab", "menuitem",
  "menuitemcheckbox", "menuitemradio", "slider", "spinbutton", "listbox", "treeitem", "image", "img"]);
/** Controls without a name that are known and reported to their owners — each with the reason. A control matched here
 *  does not fail the flow; any other one does. Keep it short: an entry is a fault waiting for its fix, not a rule. */
const KNOWN = [
  // { route: /^\/songs/, html: /class="…"/, why: "request …" },
];

/** The controls of the page that have no accessible name: role and the start of their HTML. Chromium only (DevTools protocol). */
async function unnamed(page) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("DOM.enable");
    await cdp.send("Accessibility.enable");
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const bad = nodes.filter((n) => !n.ignored && NAMED.has(n.role?.value) && !String(n.name?.value ?? "").trim() && n.backendDOMNodeId);
    const out = [];
    for (const n of bad.slice(0, 40)) {
      let html = "";
      try {
        const { object } = await cdp.send("DOM.resolveNode", { backendNodeId: n.backendDOMNodeId });
        const r = await cdp.send("Runtime.callFunctionOn", { objectId: object.objectId, returnByValue: true,
          functionDeclaration: "function () { const e = this; const r = e.getBoundingClientRect ? e.getBoundingClientRect() : null; return { html: (e.outerHTML || e.nodeName).replace(/\\s+/g, ' ').slice(0, 220), shown: !!r && r.width > 0 && r.height > 0 }; }" });
        if (!r.result.value?.shown) continue;      // not drawn (a collapsed menu, a closed sheet): nothing to read out
        html = r.result.value.html;
      } catch { continue; }                         // gone in the meantime
      out.push({ role: n.role.value, html });
    }
    return out;
  } finally { await cdp.detach().catch(() => {}); }
}

/* axe-core (WCAG 2.0, 2.1 and 2.2, levels A and AA) on what a reader opens: scripts/qa/a11y.mjs (qa-smoke) runs axe over
   whole pages as they load; the command palette, the side panel, the knowledge panel, a note and the search filters
   appear only after a click, and only a flow gets there. axe-core is a dev dependency (approved by the coordinator for
   A11-24); the flow takes node_modules/axe-core/axe.min.js, or the file named by AXE_PATH, and is skipped without it. */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const AXE_FILE = [process.env.AXE_PATH, path.join(ROOT, "node_modules/axe-core/axe.min.js")].find((p) => p && fs.existsSync(p)) ?? null;
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
/** Faults axe finds today, each reported to the owner of the file — they do not fail the flow, any other one does;
 *  an entry no longer seen is named in the flow's warnings, so that it can be taken out. */
const AXE_KNOWN = [
  { state: "palette", rule: "aria-required-children", why: "requests/palette--qa-flows--A11-24.md (a role=status inside the listbox)" },
  { state: "palette", rule: "color-contrast", why: "requests/palette--qa-flows--A11-24.md (text-faint on the chosen row, 4.36:1 in dark)" },
  { state: "palette", rule: "label-content-name-mismatch", wide: true, why: "requests/palette--qa-flows--A11-24.md (Close shows “Esc” on a wide screen)" },
];
/** axe's serious and critical faults inside `scope` (a CSS selector), in the themes given: ["rule", "theme", count, first node]. */
async function axeFaults(page, scope, themes) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: fs.readFileSync(AXE_FILE, "utf8") });
  const theme0 = await page.evaluate(() => ["dark", "light", "sepia"].find((c) => document.documentElement.classList.contains(c)) ?? "dark");
  const out = [];
  // colours change with a transition: without this, axe would read the old theme's ink on the new theme's paper
  await page.evaluate(() => { const st = document.createElement("style"); st.id = "flows-no-transitions"; st.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }"; document.head.append(st); });
  try {
    for (const theme of themes) {
      await page.evaluate((th) => { const c = document.documentElement.classList; c.remove("dark", "light", "sepia"); c.add(th); }, theme);
      await sleep(100);
      const v = await page.evaluate(async ({ scope, tags }) => {
        const el = document.querySelector(scope);
        if (!el) return null;
        const r = await window.axe.run(el, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
        return r.violations.filter((x) => x.impact === "serious" || x.impact === "critical")
          .map((x) => [x.id, x.impact, x.nodes.length, `${(x.nodes[0]?.html ?? "").replace(/\s+/g, " ").slice(0, 160)} (${(x.nodes[0]?.failureSummary ?? "").replace(/\s+/g, " ").replace(/^Fix (any|all) of the following: ?/, "").slice(0, 200)})`]);
      }, { scope, tags: AXE_TAGS });
      if (v == null) throw new Error(`${scope} is gone`);
      for (const [rule, impact, n, html] of v) out.push({ rule, impact, n, html, theme });
    }
  } finally {
    await page.evaluate((th) => { const c = document.documentElement.classList; c.remove("dark", "light", "sepia"); c.add(th); document.getElementById("flows-no-transitions")?.remove(); }, theme0);
  }
  return out;
}
/** Escape, and wait until the dialog has gone: a dialog that closes steps back in the history, which would cut short an
 *  address opened at the same moment. */
async function close(page, scope) {
  await page.keyboard.press("Escape");
  await page.locator(scope).first().waitFor({ state: "detached" });
  await sleep(300);
}

export default [
  {
    id: "10.3-names", rows: ["10.3"], chromium: true, timeout: 180,
    title: "Every button, link, field and picture on the main screens has a name a screen reader can read",
    async run(t) {
      const { page } = t;
      const chap = (t.ids.citingProse ?? [])[0];
      const routes = ["/", "/lectures", "/letters", t.ids.verse && `/verse/${t.ids.verse.id}`, (t.ids.citingTalks ?? [])[0] && `/lectures/${t.ids.citingTalks[0]}`,
        (t.ids.citingLetters ?? [])[0] && `/letters/${t.ids.citingLetters[0]}`, chap && `/books/${chap.code}/${chap.stem}`, "/search?q=krishna",
        "/knowledge", "/songs", "/today", "/me", "/explore", "/timeline"].filter(Boolean);
      const found = [];
      for (const route of routes) {
        await t.go(route, { wait: "main h1" });
        await page.waitForTimeout(1200);         // the parts that load after the heading (lists, charts, panels)
        for (const u of await unnamed(page)) {
          if (KNOWN.some((k) => k.route.test(route) && k.html.test(u.html))) continue;
          found.push(`${route}: ${u.role} ${u.html}`);
        }
      }
      t.expect(!found.length, `a name for every control and picture on ${routes.length} screens (aria-label, text, alt or a label)`,
        `${found.length} without: ${found.slice(0, 4).join(" · ")}`, "the component that draws it (see the HTML)");
    },
  },
  {
    id: "10.3-shell", rows: ["10.3", "11.3"], desktop: true,
    title: "The shell: Tab first reaches “Skip to content”, which moves the focus to the page; one main landmark and one page heading",
    async run(t) {
      const { page } = t;
      for (const route of ["/", "/lectures", t.ids.verse && `/verse/${t.ids.verse.id}`].filter(Boolean)) {
        await t.go(route, { wait: "main h1" });
        const shape = await page.evaluate(() => ({ main: document.querySelectorAll("main").length, h1: [...document.querySelectorAll("h1")].filter((h) => h.getClientRects().length).length, lang: document.documentElement.lang, title: document.title }));
        t.expect(shape.main === 1, `one <main> on ${route}`, shape.main, "src/components/Layout.tsx");
        t.expect(shape.h1 === 1, `one visible page heading (h1) on ${route}`, shape.h1, "the page's own file");
        t.expect(/^en\b/.test(shape.lang) && !!shape.title.trim(), `the language (en) and a title on ${route}`, `lang “${shape.lang}”, title “${shape.title}”`, "index.html");
        t.step(`Tab on ${route}`);
        await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
        await page.keyboard.press("Tab");
        const first = await page.evaluate(() => ({ text: document.activeElement?.textContent?.trim() ?? "", shell: document.activeElement?.getAttribute("data-shell") }));
        t.expect(first.shell === "skip" && /^Skip to content$/.test(first.text), "“Skip to content” as the first stop of Tab", `“${first.text.slice(0, 60)}”`, "src/components/Layout.tsx");
        await page.keyboard.press("Enter");
        await until(() => page.evaluate(() => !!document.activeElement && document.activeElement !== document.body && !!document.activeElement.closest("#content")), "the focus inside the page after “Skip to content”");
      }
    },
  },
  {
    id: "10.3-axe", rows: ["10.3"], timeout: 240,
    title: "axe-core finds no serious or critical fault in what a reader opens: the command palette, the side panel, the knowledge panel, a note, the search filters (three themes)",
    async run(t) {
      const { page } = t;
      if (!AXE_FILE) throw new SkipFlow("axe-core is not installed (a dev dependency: node_modules/axe-core/axe.min.js), nor AXE_PATH set");
      const THEMES = ["dark", "light", "sepia"];
      const found = [], seen = new Set(), known = [];
      const check = async (state, scope) => {
        t.step(`axe on ${state} (${scope})`);
        for (const f of await axeFaults(page, scope, THEMES)) {
          seen.add(`${state} ${f.rule}`);
          if (AXE_KNOWN.some((k) => k.state === state && k.rule === f.rule)) { known.push(`${state} [${f.theme}] ${f.rule} ×${f.n}`); continue; }
          found.push(`${state} [${f.theme}]: ${f.rule} (${f.impact}) ×${f.n} — ${f.html}`);
        }
      };
      // the command palette with a query and its rows
      await t.go("/", { wait: "main h1" });
      const search = page.locator('header button[aria-label*="earch"]').first();
      if (t.mobile && (await search.count())) { t.step("tap Search in the header"); await search.tap(); }
      else { t.step("Ctrl+K"); await page.keyboard.press("Control+k"); }
      const input = page.getByPlaceholder(/^Search the teachings, or jump/);
      await input.waitFor();
      t.step("type “bg 2.13”");
      await input.fill("bg 2.13");
      await page.locator('[cmdk-item][aria-selected="true"]').first().waitFor();
      await sleep(800);      // the full-text rows arrive after the jump
      await check("palette", '[role="dialog"]:has([cmdk-input])');
      await close(page, '[role="dialog"]:has([cmdk-input])');
      // the side panel with a verse quoted in a purport
      const p = t.need("purport");
      await t.go(`/verse/${p.id}`, { wait: 'main section[aria-label="Purport"]' });
      const ref = page.locator('main section[aria-label="Purport"] :is(button, [role="button"]):not([aria-label])').filter({ hasText: /\d{1,2}\.\d{1,3}/ }).first();
      t.expect((await ref.count()) > 0, `a verse reference in the purport of ${p.id} (the citation index says it cites ${p.cites})`, "none", "src/components/RichText.tsx");
      t.step(`open the verse “${(await ref.innerText()).trim()}” in the side panel`);
      await ref.scrollIntoViewIfNeeded();
      await ref.click();
      const drawer = page.getByRole("dialog", { name: /^Verse / });
      await drawer.waitFor();
      await until(async () => !/opening the verse/i.test(await drawer.innerText()) && (await drawer.innerText()).length > 120, "the verse loaded in the side panel", { timeout: 15_000 });
      await check("side panel", '[role="dialog"][aria-label^="Verse "]');
      await close(page, '[role="dialog"][aria-label^="Verse "]');
      // the knowledge panel, open, on a verse
      const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: "main h1" });
      const panel = page.locator("section[data-kg-panel]");
      await until(async () => { if (await panel.count()) return true; await page.evaluate(() => window.scrollBy(0, Math.round(innerHeight * 1.2))); return false; },
        "the knowledge panel of the verse (fetched when it comes near the screen)", { timeout: 20_000, every: 300 });
      const bar = panel.first().locator("button[aria-expanded]").first();
      if ((await bar.getAttribute("aria-expanded")) !== "true") { t.step("open the knowledge panel"); await bar.click(); }
      await panel.first().getByRole("link", { name: /Open full knowledge view/ }).waitFor();
      await check("knowledge panel", "section[data-kg-panel]");
      // a note on a saved letter
      const letter = t.need("letter");
      await t.go(`/letters/${letter.id}`, { wait: "main h1" });
      t.step("Save, Add a note");
      await page.locator('main button[aria-pressed][aria-label^="Save: "]').first().click();
      await page.getByRole("button", { name: "Add a note" }).click();
      await page.getByRole("dialog", { name: /^Note on / }).waitFor();
      await check("note", '[role="dialog"][aria-label^="Note on "]');
      await close(page, '[role="dialog"][aria-label^="Note on "]');
      // the search filters with this search's counts (a sheet on a phone)
      await t.go("/search?q=devotional+service", { wait: "#search-results" });
      if (t.mobile) { t.step("tap Filters"); await page.locator("[data-filters-button]").first().tap(); }
      // beside the results on a wide screen; on a phone a sheet, the years as a grid (SearchPage.tsx YearFacet, data-year-grid)
      const where = t.mobile ? '[role="dialog"]:has([data-year-grid])' : 'main aside[aria-label="Filters"]';
      await until(async () => (await page.locator(`${where} [role="checkbox"]:not([disabled])`).filter({ visible: true }).count()) > 0
        && (await page.locator(`${where} [aria-busy="true"]`).count()) === 0, "the year filters with this search's counts", { timeout: 30_000 });
      await check("search filters", where);
      t.metric("axeKnown", known);
      for (const k of AXE_KNOWN) if (!(k.wide && t.mobile) && !seen.has(`${k.state} ${k.rule}`)) t.warn(`known axe fault no longer seen: ${k.state} ${k.rule} (${k.why}) — take it out of AXE_KNOWN in scripts/qa/flows/shell.mjs`);
      t.expect(!found.length, "no serious or critical axe-core fault in the opened palette, side panel, knowledge panel, note and search filters, in three themes",
        `${found.length}: ${found.slice(0, 4).join(" · ")}`, "the component that draws it (see the HTML)");
    },
  },
  {
    // the owner's decision of 6 Dec 2026 (CLAUDE.md rule 3): what anyone can read without being let in — the page the
    // server sends for any address before the app runs, its title, description and link-preview tags, the install
    // manifest, robots.txt — names the library and says nothing about what is inside: no description, figures or
    // lists; no preview picture; not indexed. The embeds, link previews and prerendered pages are on hold for it (16.6).
    // A public copy built on purpose (VITE_REQUIRE_ACCESS=0, vite.config.ts) would fail here, as it should be noticed.
    id: "16.6-quiet", rows: ["16.6", "10.4", "10.5"],
    title: "Before sign-in nothing tells what is inside: the page sent for any address, its title, description and preview tags, the install manifest and robots.txt",
    async run(t) {
      const { page } = t;
      const INSIDE = /\d|verse|lecture|talk|letter|song|book|prabhup|bhagavad|bh[aā]gavatam|k[rṛ][sṣ][nṇ]a|knowledge|teaching|scripture|purport/i;
      const get = async (route) => { const r = await page.request.get(route); t.expect(r.ok(), `${route} answered`, r.status(), "scripts/qa/serve.mjs / the host"); return r.text(); };
      const v = t.ids.verse?.id, l = t.ids.letter?.id;
      const routes = ["/", v && `/verse/${v}`, l && `/letters/${l}`, "/knowledge", "/search?q=krishna"].filter(Boolean);
      for (const route of routes) {
        t.step(`fetch ${route} as a visitor (the HTML before the app runs)`);
        const html = await get(route);
        const attr = (re) => (html.match(re) ?? [])[1] ?? null;
        const title = attr(/<title>([^<]*)<\/title>/i);
        t.expect(title != null && !INSIDE.test(title), `a title that names the library only on ${route}`, `“${title}”`, "index.html");
        t.expect(/<meta name="robots" content="[^"]*noindex/i.test(html), `“noindex” on ${route}`, attr(/<meta name="robots" content="([^"]*)"/i) ?? "no robots tag", "index.html / vite.config.ts");
        const tags = [...html.matchAll(/<meta (?:name|property)="((?:description|og:[\w:]+|twitter:[\w:]+))" content="([^"]*)"/gi)].map((m) => [m[1], m[2]]);
        const telling = tags.filter(([k, c]) => (/description|title/.test(k) && INSIDE.test(c)) || /image|url$/i.test(k));
        t.expect(!telling.length, `no description, preview text or preview picture that tells what is inside on ${route}`, telling.map(([k, c]) => `${k}=“${c.slice(0, 80)}”`).join(" · "), "index.html");
        const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        t.expect(!INSIDE.test(body.replace(/JavaScript/g, "")), `no text from inside in the page before the app runs on ${route}`, `“${body.slice(0, 160)}”`, "index.html / scripts/prerender.mjs");
      }
      t.step("fetch /manifest.webmanifest and /robots.txt");
      const man = JSON.parse(await get("/manifest.webmanifest"));
      const said = [man.name, man.short_name, man.description].filter(Boolean);
      t.expect(said.length > 0 && said.every((s) => !INSIDE.test(s)) && !man.shortcuts && !man.screenshots, "an install manifest that names the library only (no description of the contents, shortcuts or screenshots)", JSON.stringify({ name: man.name, description: man.description, shortcuts: !!man.shortcuts, screenshots: !!man.screenshots }), "public/manifest.webmanifest");
      const robots = await get("/robots.txt");
      t.expect(/User-agent:\s*\*\s*[\r\n]+\s*Disallow:\s*\/\s*($|[\r\n])/i.test(robots), "robots.txt asking every crawler to stay out (Disallow: /)", `“${robots.trim().slice(0, 120)}”`, "public/robots.txt");
    },
  },
];
