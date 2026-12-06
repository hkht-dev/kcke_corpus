/* Sections 10 and 11 of the feature tracker — the whole app: what a screen reader is told, and the shell around every
 * page (the skip link, one main landmark and one page heading). */
import { until } from "./lib.mjs";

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
];
