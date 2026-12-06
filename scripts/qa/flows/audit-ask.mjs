/* The audit of 6 December 2026, package ask — the Ask page (/ask, roadmap U3): a question answered only with Śrīla
 * Prabhupāda's own passages and the questions people put to him, never with a written answer. One flow per fault a
 * reader would notice coming back:
 *   the answer composed or empty, a passage that does not open its text at the sentence shown, the question put in the
 *   address or sent with a request, a question about nothing answered as if it were one, and a question the texts do
 *   not hold answered with passages that are not close.
 * Nothing here names an id: the passages come from the page; the questions are everyday ones. */
import { SkipFlow, until } from "./lib.mjs";

const PAGE = "src/features/ask/AskPage.tsx";
const ANSWER = "src/features/ask/answer.ts";
const BOX = "main [data-ask-input]";
const MANIFEST = "public/index/sem/manifest.json";

const skipWithout = (t) => { if (!t.index(MANIFEST)) throw new SkipFlow("the meaning index is not generated (public/index/sem)"); };
/** Ask through the box and the Ask button, and wait until every part of the answer has settled. */
async function ask(t, q) {
  const { page } = t;
  t.step(`ask “${q}”`);
  await page.locator(BOX).fill(q);
  await page.locator("main [data-ask-form] button[type=submit]").click();
  await until(() => page.evaluate(() => {
    if (document.querySelector("main [data-ask-empty], main [data-ask-nothing], main [data-ask-error]")) return true;
    const r = document.querySelector("main [data-ask-results]"), s = document.querySelector('main [data-ask-group="asked"]');
    return !!(r && r.getAttribute("data-pending") === "0" && s && !s.querySelector(".skeleton"));
  }), `the answer to “${q}”`, { timeout: 60_000 });
}

export default [
  {
    id: "audit-ask-answer", rows: ["6.4"], title: "Ask: the answer is his passages from the books, talks and letters and questions put to him, each opening its text; the question stays out of the address and the requests",
    async run(t) {
      const { page } = t; skipWithout(t);
      const q = "How can I control my mind?";
      const urls = [];
      page.on("request", (r) => urls.push(r.url()));
      await t.go("/ask", { wait: BOX });
      await ask(t, q);
      for (const g of ["books", "talks", "letters", "asked"]) {
        const n = Number(await page.locator(`main [data-ask-group="${g}"]`).getAttribute("data-shown"));
        t.expect(n >= 1, `at least one ${g === "asked" ? "question put to him" : `passage from his ${g}`}`, n, ANSWER);
      }
      // every passage is quoted from its text and opens it at the sentence shown
      const cards = await page.locator("main [data-ask-passage]").evaluateAll((as) => as.map((a) => ({
        href: a.querySelector("a[data-ask-link]")?.getAttribute("href") ?? "", best: a.querySelector("[data-best]")?.textContent ?? "",
      })));
      t.expect(cards.length >= 3 && cards.every((c) => /[?&]hl=/.test(c.href) && c.best.trim().length > 10), "each passage marks its closest sentence and its link carries it", JSON.stringify(cards.slice(0, 2)), ANSWER);
      const asked = await page.locator('main [data-ask-group="asked"] a[data-ask-link]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(asked.every((h) => /^\/lectures\//.test(h ?? "")), "each question put to him opens its talk", asked.join(" "), PAGE);
      // the question is not kept: not in the address, not in any request
      const u = new URL(page.url());
      t.expect(u.pathname === "/ask" && !u.search && !u.hash, "the address is still /ask", u.pathname + u.search + u.hash, PAGE);
      const leaked = urls.filter((x) => /control(%20|\+|\s)*(my(%20|\+|\s)*)?mind/i.test(decodeURIComponent(x)) || /[?&]q=/.test(x));
      t.expect(!leaked.length, "no request carries the question", leaked.slice(0, 2).join(" "), PAGE);
      // a talk passage opens the talk
      const talk = page.locator('main [data-ask-passage="talk"] a[data-ask-link]').first();
      const href = await talk.getAttribute("href");
      t.step("open the first passage from his talks");
      await talk.click();
      await page.waitForURL((x) => decodeURIComponent(x.pathname) === decodeURIComponent(href.split(/[?#]/)[0]), { timeout: 20_000 });
      await page.locator("main h1").first().waitFor();
    },
  },
  {
    id: "audit-ask-empty", rows: ["6.4"], title: "Ask: a question that only names Śrīla Prabhupāda asks for a subject; one the texts do not hold says nothing close was found",
    async run(t) {
      const { page } = t; skipWithout(t);
      await t.go("/ask", { wait: BOX });
      await ask(t, "What does Śrīla Prabhupāda say?");
      t.expect(await page.locator('main [data-ask-empty="frame"]').count() === 1, "“Ask about something”", (await page.locator("main section").first().innerText()).slice(0, 120), PAGE);
      await ask(t, "how do I configure my wifi router and install printer drivers");
      const passages = await page.locator("main [data-ask-passage], main [data-ask-asked]").count();
      const said = await page.locator("main [data-ask-nothing], main [data-ask-empty]").count();
      t.expect(passages === 0 && said === 1, "no passage, and the page says nothing close was found", `${passages} passages`, ANSWER);
    },
  },
];
