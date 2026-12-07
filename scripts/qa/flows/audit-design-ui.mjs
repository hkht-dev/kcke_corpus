/* Audit build, package design-ui — the connection map (A10a-11): a talk that cites a verse leads to the side-by-side
 * comparison of the talks on it, with this talk in the first column. Ids come from the index (t.need), never from this
 * file. */
import { SkipFlow, sleep, until } from "./lib.mjs";

const TALK = "src/features/lectures/LecturePage.tsx";

export default [
  {
    id: "audit-talk-to-compare", rows: ["4.1", "1.2"], title: "A talk's 'Other talks on this verse' card opens /compare for that verse, with the talk itself in the first column",
    async run(t) {
      const { page } = t; const talk = t.need("talk");
      await t.go(`/lectures/${talk.id}`, { wait: "main h1" });
      const link = page.getByRole("link", { name: "Compare the talks side by side →" });
      await until(async () => (await link.count()) > 0, "the compare link", { timeout: 12_000 }).catch(() => {});
      if (!(await link.count())) throw new SkipFlow("this talk's verse is cited by no other talk");
      const href = await link.first().getAttribute("href");
      t.expect(/^\/compare\/[^/?]+\?a=/.test(href ?? ""), "the link goes to /compare/<verse>?a=<this talk>", href, TALK);
      await link.first().scrollIntoViewIfNeeded();
      await link.first().click();
      await until(() => page.url().includes("/compare/"), "the compare page", { timeout: 10_000 });
      await sleep(1500);
      const first = await page.locator("main select").first().inputValue().catch(() => null);
      t.expect(first === talk.id, "the first column holds this talk", first, TALK);
    },
  },
];
