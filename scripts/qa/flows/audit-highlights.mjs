/* The audit build, package highlights — highlights and private notes (tracker row 8.5; the selection toolbar, 1.5).
 * Each flow keeps one finding of the review of 6 December 2026 from coming back; the finding is named in its title.
 * Ids come from public/index (t.need); the clipboard is caught in the page, downloads are read from the browser. */
import fs from "node:fs";
import { SkipFlow, sleep, storage, until } from "./lib.mjs";

const TOOLBAR = "src/features/highlights/SelectionToolbar.tsx", LIST = "src/features/highlights/HighlightsPage.tsx";
const STORE = "src/features/highlights/store.ts", DOM = "src/features/highlights/dom.ts";
const NOTICE = "AI-extracted, pending review";

/** Text copied by the page (navigator.clipboard.writeText), kept in window.__copied. */
async function catchClipboard(t) {
  await t.ctx.addInitScript(() => {
    window.__copied = [];
    try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async (s) => { window.__copied.push(s); }, readText: async () => "" }, configurable: true }); } catch { /* read-only */ }
  });
}
const lastCopy = (page) => page.evaluate(() => window.__copied.at(-1) ?? "");
/** Select `len` characters of the `skip`-th text of at least `minLen` characters inside `rootSel` (scrolled into view). */
function select(page, rootSel, { minLen = 40, len = 45, skip = 0, within = null } = {}) {
  return page.evaluate(({ rootSel, minLen, len, skip, within }) => {
    const root = document.querySelector(rootSel);
    if (!root) return null;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n, seen = 0;
    while ((n = w.nextNode())) {
      const s = n.textContent || "", el = n.parentElement;
      if (s.trim().length <= minLen || el.closest("button, nav, [role=tab], [data-vani-ui], [data-no-quote], [role=note]") || (within && !el.closest(within))) continue;
      if (seen++ < skip) continue;
      el.scrollIntoView({ block: "center" });
      const a = s.search(/\S/), r = document.createRange();
      r.setStart(n, a); r.setEnd(n, Math.min(s.length, a + len));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      return s.slice(a, a + len);
    }
    return null;
  }, { rootSel, minLen, len, skip, within });
}
/** Open the knowledge layer box of the page (it loads when it comes near) and return it, or skip when there is none. */
async function openKgBox(t) {
  const { page } = t;
  const slot = page.locator("[data-kg-slot]").first();
  try { await slot.waitFor({ state: "attached", timeout: 15_000 }); } catch { throw new SkipFlow("this verse page has no knowledge layer slot"); }
  await slot.scrollIntoViewIfNeeded();
  const box = page.locator("[data-kg-panel]");
  try { await box.waitFor({ timeout: 15_000 }); } catch { throw new SkipFlow("the knowledge layer box did not appear for this verse"); }
  const bar = box.locator("button[aria-expanded]").first();
  if ((await bar.getAttribute("aria-expanded")) === "false") { t.step("Open the study notes"); await bar.click(); }
  await sleep(800);
  return box;
}

export default [
  {
    id: "audit-hl-A7b-01-study-notes", rows: ["8.5", "1.5"], title: "A7b-01, A1b-11 — words of the knowledge layer box are kept as a study note: never a quotation, never a share card, apart in the list and in the exports",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      if (t.mobile) throw new SkipFlow("selects text with the mouse");
      await catchClipboard(t);
      await t.go(`/verse/${v.id}`);
      await openKgBox(t);
      t.step("Select a sentence in the study notes");
      const kg = await select(page, "[data-kg-panel]", { minLen: 60, len: 50 });
      t.expect(!!kg, "text in the knowledge layer box", kg, TOOLBAR);
      const bar = page.getByRole("toolbar");
      await bar.waitFor({ timeout: 6000 });
      const label = await bar.getAttribute("aria-label");
      t.expect(/study notes/i.test(label) && label.includes(NOTICE), `the toolbar names them study notes — ${NOTICE}`, label, TOOLBAR);
      t.expect((await bar.getByRole("button", { name: "Share as a quote card" }).count()) === 0, "no share card for study notes", "a share card button", TOOLBAR);
      t.step("Copy as a study note");
      await bar.getByRole("button", { name: /Copy as a study note/ }).click();
      await until(async () => (await lastCopy(page)).length > 0, "the copied text");
      const copied = await lastCopy(page);
      t.expect(copied.startsWith("Study note on ") && copied.includes(NOTICE) && !/[“”]/.test(copied), "a labelled study note without quotation marks", copied.slice(0, 160), DOM);
      await select(page, "[data-kg-panel]", { minLen: 60, len: 50 });
      await bar.waitFor({ timeout: 6000 });
      t.step("Keep it (first ink)");
      await bar.getByRole("button", { name: /Keep as a study note in/ }).first().click();
      await until(async () => ((await storage(page, "vani-highlights"))?.state?.items ?? []).some((h) => h.kind === "kg"), "a study note in the store");
      t.step("Select a sentence of the translation and highlight it");
      const tr = await select(page, "main section[aria-label='Translation']", { minLen: 30, len: 40 });
      await bar.waitFor({ timeout: 6000 });
      // the study-note toolbar fades out for up to 0.18 s (highlights' presence.ts): wait for the translation's own one
      await bar.getByRole("button", { name: "Share as a quote card" }).waitFor({ timeout: 6000 }).catch(() => {});
      t.expect((await bar.getByRole("button", { name: "Share as a quote card" }).count()) === 1, "the translation can be shared as a quote card", "no share button", TOOLBAR);
      await bar.getByRole("button", { name: /Highlight in/ }).nth(1).click();
      await t.go("/me/highlights");
      const main = page.locator("main");
      await main.getByRole("heading", { name: /^Study notes\b/ }).waitFor();
      t.expect((await main.innerText()).includes(NOTICE), `“${NOTICE}” on the list`, "missing", LIST);
      const quotes = await main.locator("blockquote").allInnerTexts();
      t.expect(quotes.length === 1 && quotes[0].includes(tr.slice(0, 20)) && !quotes.some((q) => q.includes(kg.slice(0, 20))), "only the translation is set as a quotation", JSON.stringify(quotes), LIST);
      t.step("Download as Markdown");
      const [md] = await Promise.all([page.waitForEvent("download"), main.getByRole("button", { name: /Markdown/ }).click()]);
      const lines = fs.readFileSync(await md.path(), "utf8").split("\n");
      const at = lines.findIndex((l) => l.includes(kg.slice(0, 25)));
      const head = lines.findIndex((l) => /^### Study notes( on .+)? — AI-extracted, pending review$/.test(l));
      t.expect(at > -1 && !lines[at].startsWith(">") && head > -1 && head < at, "in the Markdown the study note stands under its own heading, not as a > quotation", lines[at], LIST);
      t.step("Download as JSON");
      const [js] = await Promise.all([page.waitForEvent("download"), main.getByRole("button", { name: /JSON/ }).click()]);
      const data = JSON.parse(fs.readFileSync(await js.path(), "utf8"));
      t.expect(data.kinds?.kg?.includes(NOTICE) && data.highlights.some((h) => h.kind === "kg") && data.highlights.some((h) => h.kind === "text"), "the JSON says which entries are study notes", JSON.stringify(data.kinds), LIST);
    },
  },
  {
    id: "audit-hl-A7b-42-import", rows: ["8.5"], title: "A7b-42, A7b-34 — an imported file: addresses that leave the site are left out and counted, a wrong file gets a plain sentence, the list keeps working",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go("/me/highlights");
      const at = Date.now();
      const file = (name, text) => ({ name, mimeType: "application/json", buffer: Buffer.from(text) });
      const good = JSON.stringify({ app: "vani-atlas", highlights: [
        { id: "5d0a7c1e-0000-4000-8000-000000000001", path: "//offsite.invalid/x", quote: "leaves the site", createdAt: at },
        { id: "5d0a7c1e-0000-4000-8000-000000000002", path: "/\\offsite.invalid/x", quote: "slash and backslash", createdAt: at },
        { id: "5d0a7c1e-0000-4000-8000-000000000003", path: `/verse/${v.id}`, quote: "a passage the flow brings in", createdAt: at },
      ] });
      t.step("Import a file with two addresses of another site");
      await page.locator("main input[type=file]").setInputFiles(file("highlights.json", good));
      const status = page.locator("[role=status]").filter({ hasText: /Imported/ });
      await status.waitFor({ timeout: 5000 });
      const said = await status.innerText();
      t.expect(/Imported 1 new/.test(said) && /2 entries left out/.test(said), "“Imported 1 new · 2 entries left out …”", said, LIST);
      const hrefs = await page.locator("main a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
      t.expect(!hrefs.some((h) => /offsite|^\/\/|^\/\\/.test(h)), "no link that leaves the site", hrefs.filter((h) => /offsite/.test(h)).join(" "), STORE);
      t.expect((await page.locator("main").innerText()).includes("Imported from a file — not yet found"), "the imported entry is marked until its page shows it", "no mark", LIST);
      t.step("Import a file that is not JSON");
      await page.locator("main input[type=file]").setInputFiles(file("notes.json", "{ not json"));
      const plain = page.locator("[role=status]").filter({ hasText: /not a Vāṇī Atlas highlights file/ });
      await plain.waitFor({ timeout: 5000 });
      t.step("Reload");
      await page.reload(); await page.locator("main h1").waitFor();
      t.expect((await page.locator("main").innerText()).includes("a passage the flow brings in"), "the list opens again with the good entry", "missing", LIST);
    },
  },
  {
    id: "audit-hl-A7b-25-filters-kept", rows: ["8.5"], title: "A7b-25, A7b-24 — the filters of the list are kept in the address and come back with Back; places are named in words",
    async run(t) {
      const { page } = t; const v = t.need("verse"); const talk = t.need("talk");
      const at = Date.now();
      const item = (n, path, color, note) => ({ id: `5d0a7c1e-0000-4000-8000-00000000010${n}`, path, anchor: null, quote: `flow passage ${n}`, prefix: "", suffix: "", color, note, title: "", createdAt: at - n * 1000, updatedAt: at - n * 1000 });
      await t.ctx.addInitScript((d) => { try { if (!sessionStorage.getItem("__hl_planted")) { sessionStorage.setItem("__hl_planted", "1"); localStorage.setItem("vani-highlights", JSON.stringify(d)); } } catch { /* storage off */ } },
        { state: { items: [item(1, `/verse/${v.id}`, 2, "flows: my note"), item(2, `/lectures/${talk.id}`, 1, "")], lastColor: 1, dirty: {}, removed: {}, synced: {}, syncedUser: null }, version: 1 });
      await t.go("/me/highlights");
      const main = page.locator("main");
      const text = await main.innerText();
      t.expect(!text.includes(`/lectures/${talk.id}`) && /\bTalk\b/.test(text), "the talk is named “Talk …”, not by its file address", (text.match(/\/lectures\/\S+/) ?? [""])[0], LIST);
      t.step("With notes");
      await main.getByRole("button", { name: /With notes/ }).click();
      await until(() => /[?&]notes=1/.test(page.url()), "?notes=1 in the address");
      t.step("Open in context");
      await main.getByRole("link", { name: /Open in context/ }).first().click();
      await page.waitForURL((u) => u.pathname.startsWith("/verse/"));
      await page.locator("main h1").waitFor();
      t.step("Back");
      await page.goBack();
      await main.getByRole("button", { name: /With notes/ }).waitFor();
      t.expect((await main.getByRole("button", { name: /With notes/ }).getAttribute("aria-pressed")) === "true" && !(await main.innerText()).includes("flow passage 2"), "the list is filtered as it was left", page.url(), LIST);
    },
  },
  {
    id: "audit-hl-A9b-31-quote-card", rows: ["8.5", "1.5"], title: "A9b-31, A9c-09 — the toolbar comes in without an animation library and is fully shown; its share card is a true modal: focus inside and kept there, page behind out of reach, Esc closes",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`);
      t.step("Select a sentence of the translation");
      let tr = null;
      await until(async () => !!(tr = await select(page, "main section[aria-label='Translation']", { minLen: 30, len: 40 })), "text in the translation", { timeout: 15_000, every: 300 });
      const bar = page.getByRole("toolbar", { name: "Selected text" });
      await bar.waitFor({ timeout: 6000 });
      await until(() => page.evaluate(() => { const d = document.querySelector("[role=toolbar] > div"); return !!d && getComputedStyle(d).opacity === "1" && d.parentElement.style.visibility === "visible"; }), "the toolbar fully shown");
      t.step("Share as a quote card");
      await bar.getByRole("button", { name: "Share as a quote card" }).click();
      const card = page.getByRole("dialog", { name: /Share card/ });
      await card.waitFor({ timeout: 8000 });
      t.expect((await card.getAttribute("aria-modal")) === "true", "the share card is a modal dialog", await card.getAttribute("aria-modal"), "src/features/highlights/QuoteCard.tsx");
      await until(async () => (await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) === "Close share card", "the focus on “Close share card”");
      t.step("Tab round the card");
      for (let i = 0; i < 14; i++) await page.keyboard.press("Tab");
      t.expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog][aria-modal=true]")), "Tab stays inside the card", await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)), "src/features/highlights/QuoteCard.tsx");
      t.expect(await page.evaluate(() => !!document.querySelector("main")?.closest("[inert]")), "the page behind cannot be reached", "main not inert", "src/features/highlights/QuoteCard.tsx");
      t.step("Esc");
      await page.keyboard.press("Escape");
      await card.waitFor({ state: "detached", timeout: 4000 });
      t.expect(await page.evaluate(() => !document.querySelector("[inert]")) && new URL(page.url()).pathname === `/verse/${v.id}`, "closed, the page usable again, still on the verse", page.url(), "src/features/highlights/QuoteCard.tsx");
    },
  },
];
