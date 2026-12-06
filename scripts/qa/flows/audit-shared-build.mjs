/* Audit build, package shared-build — the embed frames: a talk's or a letter's tab carries its date (A10a-10), and the
 * talk card names only the speakers the transcript itself marks (A12-05), never a made-up "Speaker". */
import { until } from "./lib.mjs";

const FRAME = "src/features/embed/frame.tsx";
const CARDS = "src/features/embed/embeds.tsx";
/** The date in a talk's id (yymmdd…) or a letter's (LTR_yyyymmdd…), as the tab writes it; null when not a full date. */
function idDate(id) {
  const m = /^(\d\d)(\d\d)(\d\d)_/.exec(id) ?? /^LTR_\d\d(\d\d)(\d\d)(\d\d)_/.exec(id);
  if (!m || m[2] === "00" || m[3] === "00") return null;
  return new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(1900 + Number(m[1]), Number(m[2]) - 1, Number(m[3]))));
}

export default [
  {
    id: "9.5-embed-tab-date", rows: ["9.5"], title: "Embed frames: a talk's and a letter's tab name the date; a talk card prints no invented speaker",
    async run(t) {
      const { page } = t; const talk = t.need("talk"); const letter = t.need("letter");
      t.step("the talk's frame");
      await t.go(`/embed/talk/${talk.id}`, { wait: "article h1" });
      const day = idDate(talk.id);
      if (day) {
        await until(async () => (await page.title()).includes(` · ${day} — `), `the tab to read “… · ${day} — …”`);
      }
      const labels = await page.locator("article .uppercase").allInnerTexts();
      t.expect(!labels.some((s) => s.trim().toLowerCase() === "speaker"), "no turn labelled with the made-up name “Speaker”", labels.join(" | "), CARDS);
      t.step("the letter's frame");
      await t.go(`/embed/letter/${letter.id}`, { wait: "article h1" });
      const lday = idDate(letter.id);
      if (lday) await until(async () => (await page.title()).includes(` · ${lday} — `), `the letter's tab to read “… · ${lday} — …”`);
      t.expect(/^Letter( to .+)? · /.test(await page.title()), "the letter's tab begins with whom it is to", await page.title(), FRAME);
    },
  },
];
