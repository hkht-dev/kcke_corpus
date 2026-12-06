/* Audit build, package kg-panel — the knowledge view of one item and the knowledge panel (src/features/kg/panel).
 *   audit-kg-chip-door     A5a-05: a concept chip is never a link that fails, whatever the digest says — a link only
 *                          when the concept has a record; otherwise a plain chip, or (an older digest) a chip that asks first
 *   audit-kg-unit-unknown  A9a-14 (kg-catalogs' request): an address that names no text says so, with no "Read the original"
 *   audit-kg-source-words  roadmap U2 step 1: a statement opens at the words of the source it rests on, with their place */
import { SkipFlow, heading, until } from "./lib.mjs";

const SECTIONS = "src/features/kg/panel/sections.tsx";
const DOOR = "src/features/kg/panel/door.ts";
const UNIT = "src/features/kg/panel/UnitPage.tsx";

export default [
  {
    id: "audit-kg-chip-door", rows: ["14.4", "14.6"], title: "Concept chips: a link only where a concept page exists; the others never lead to “Concept not found”",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      t.allow(/\/kg\/concepts\/shard\//);                 // a chip that asks may find that its concept has no shard file at all
      await t.go(`/knowledge/unit/v/${v.id}`, { wait: "main a[data-door]", state: "attached" });
      const chips = await page.locator("main a[data-door]").evaluateAll((as) => as.map((a) => ({ door: a.dataset.door, href: a.getAttribute("href"), role: a.getAttribute("role"), label: a.textContent.trim().slice(0, 60) })));
      const bad = chips.filter((c) => (c.door === "open" ? !/^\/knowledge\/concept\//.test(c.href ?? "") : c.href !== null || (c.door === "ask" && c.role !== "link")));
      t.expect(chips.length > 0 && bad.length === 0, "every chip a real link (a record), a plain chip (none) or a chip that asks (role link, no address)", JSON.stringify(bad.slice(0, 3)), DOOR);
      const open = chips.filter((c) => c.door === "open").slice(0, 2);
      for (const c of open) {
        t.step(`follow the chip “${c.label}”`);
        await t.go(c.href);
        const h = await heading(page, (s) => s.length > 0, "the concept page's heading");
        t.expect(!/Concept not found/.test(h), `the concept page of “${c.label}”`, h, SECTIONS);
      }
      const ask = chips.find((c) => c.door === "ask");
      if (ask) {
        await t.go(`/knowledge/unit/v/${v.id}`, { wait: "main a[data-door]", state: "attached" });
        t.step(`choose the chip “${ask.label}”, which asks first`);
        await page.locator("main a[data-door='ask']").first().click();
        const end = await until(async () => (/\/knowledge\/concept\//.test(page.url()) ? "page"
          : /recorded once|could not be looked up/.test((await page.locator("main [role='status']").allInnerTexts()).join(" ")) ? "said" : null), "the chip to open its page or say it has none", { timeout: 15_000 });
        if (end === "page") {
          const h = await heading(page, (s) => s.length > 0, "the concept page's heading");
          t.expect(!/Concept not found/.test(h), "a chip that asked opens a concept page that exists", h, DOOR);
        }
      }
    },
  },
  {
    id: "audit-kg-unit-unknown", rows: ["14.6"], title: "Knowledge view of an address that names no text: “No text with this id”, links to the library and the hub",
    async run(t) {
      const { page } = t;
      t.allow(/XX_9_9/);                                  // the address is made up on purpose: its files answer 404
      await t.go("/knowledge/unit/v/XX_9_9", { wait: null });
      await heading(page, "No text with this id", "the heading “No text with this id”", { timeout: 20_000 });
      const main = page.locator("main");
      const primary = await main.locator(".btn-primary").count();
      const original = await main.getByText("Read the original").count();
      const links = await main.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(primary === 0 && original === 0, "no “Read the original” and no primary button", `${original} / ${primary}`, UNIT);
      t.expect(links.includes("/read") && links.includes("/knowledge"), "links to Scriptures (/read) and the knowledge hub", links.join(" "), UNIT);
    },
  },
  {
    id: "audit-kg-source-words", rows: ["14.6"], title: "A statement opens at the words of the source it rests on, with their place (roadmap U2, step 1)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/knowledge/unit/v/${v.id}`, { wait: "main section[aria-label='At a glance']" });
      const btn = page.locator("main li").getByRole("button", { name: /In the text/ }).first();
      if (!(await btn.count())) throw new SkipFlow("the digest on disk carries no passages yet (kg-generator, U2 step 1)");
      t.expect((await btn.getAttribute("aria-expanded")) === "false", "the words closed until asked for", await btn.getAttribute("aria-expanded"), SECTIONS);
      t.step("In the text");
      await btn.click();
      const box = page.locator(`[id="${await btn.getAttribute("aria-controls")}"]`);
      const fig = box.locator("figure[data-source-words]");
      await fig.waitFor();
      const words = (await fig.locator("blockquote").innerText()).trim();
      const href = await fig.locator("figcaption a").getAttribute("href");
      const face = await fig.locator("blockquote").evaluate((q) => getComputedStyle(q).fontFamily);
      t.expect(words.length > 0 && /Serif/.test(face), "the passage, in the reading face", `${words.slice(0, 60)} · ${face}`, SECTIONS);
      t.expect(href?.startsWith(`/verse/${v.id}`), `its place links to the verse (/verse/${v.id}…)`, href, SECTIONS);
      t.expect((await btn.getAttribute("aria-expanded")) === "true", "the button says it is open", await btn.getAttribute("aria-expanded"), SECTIONS);
    },
  },
];
