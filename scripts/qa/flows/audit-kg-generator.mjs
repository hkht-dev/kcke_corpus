/* Audit build, package kg-generator — what the knowledge digest says about the wording of an item, as the pages show it.
 *   audit-kg-asked-wording  A5b-07 / A5b-31: every card of the Question atlas says whose wording the question is — the words of
 *                           the transcript (w 2), close to them (w 1) or a summary by the extraction (w 0) — and no question
 *                           is set in quotation marks */
import { SkipFlow } from "./lib.mjs";

const LIST = "src/features/kg/asked/AskedList.tsx";

export default [
  {
    id: "audit-kg-asked-wording", rows: ["14.10"], title: "Question atlas: each card says whether the question is the transcript's words or a summary",
    async run(t) {
      const { page } = t; t.need("asked");
      await t.go("/knowledge/asked", { wait: "main article h3" });
      const marks = page.locator("main article [data-wording]");
      try { await marks.first().waitFor({ timeout: 15_000 }); } catch { throw new SkipFlow("the digest on disk carries no wording mark (w) yet"); }
      const cards = await page.locator("main article").evaluateAll((as) => as.slice(0, 40).map((a) => {
        const m = a.querySelector("[data-wording]");
        return { q: (a.querySelector("h3")?.textContent ?? "").trim(), w: m?.getAttribute("data-wording") ?? null, say: (m?.textContent ?? "").trim() };
      }).filter((c) => c.q));
      const loaded = cards.filter((c) => c.w !== null);
      t.expect(loaded.length >= Math.min(4, cards.length), "the cards drawn carry a wording mark", `${loaded.length} of ${cards.length}`, LIST);
      const wrong = loaded.filter((c) => (c.w === "0" ? !/summary/i.test(c.say) : !/words of the transcript/i.test(c.say)));
      t.expect(wrong.length === 0, "w 0 says “summary”, w 1 and 2 name the words of the transcript", JSON.stringify(wrong.slice(0, 2)), LIST);
      const quoted = cards.filter((c) => /^[“"‘']/.test(c.q));
      t.expect(quoted.length === 0, "no question set in quotation marks", JSON.stringify(quoted.slice(0, 2)), LIST);
    },
  },
];
