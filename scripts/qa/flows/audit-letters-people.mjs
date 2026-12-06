/* The audit build, package letters-people — letters, recipients and people pages (tracker rows 11.6, 4.1, 2.4, 11.5).
 * Each flow keeps one finding of the review of 6 December 2026 from coming back; the finding is named in its title.
 * Every letter, person and number is taken from public/index and public/corpus/stage3, never written here. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SkipFlow, fold, nf, num, until } from "./lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const LETTER_DIR = path.join(ROOT, "public/corpus/stage3/letters");
const TEXT = "src/features/letters/letterText.ts", LETTER = "src/features/letters/LetterPage.tsx", LIST = "src/features/letters/LettersExplorer.tsx",
  PERSON = "src/features/letters/PersonPage.tsx", PEOPLE = "src/features/letters/PeoplePage.tsx", CAL = "src/features/letters/CalendarHeatmap.tsx",
  PARTS = "src/features/letters/parts.tsx", LIB = "src/features/letters/lib.ts";
const CALENDAR = 'main section[aria-label="Calendar of letters"]';

/** A letter's text as a comparison sees it: no white space, no markup asterisks (the page turns *…* into italics). */
const bare = (s) => String(s ?? "").replace(/[\s*]+/g, "");
const raw = (id) => JSON.parse(fs.readFileSync(path.join(LETTER_DIR, `${id}.json`), "utf8"));
/** The letter's own text on its page: [data-letter-text] without what the page adds to it ([data-added]) and without
 *  words for screen readers only. */
async function letterOnPage(page) {
  await page.locator("main [data-letter-text]").first().waitFor({ timeout: 20_000 });
  return page.evaluate(() => {
    const el = document.querySelector("main [data-letter-text]").cloneNode(true);
    for (const x of el.querySelectorAll("[data-added], .sr-only")) x.remove();
    return el.textContent;
  });
}
/** Same name once diacritics, capitals, spaces and punctuation are set aside ("Brahmananda" · "Brahmānanda"). */
const sameName = (a, b) => { const k = (s) => fold(s).replace(/[^a-z0-9]+/g, ""); return !!k(a) && k(a) === k(b); };
/** Titles in front of a name (src/features/letters/lib.ts, nameKey) — "Smt. & Sri …" is two of them. */
const TITLES = "mr|mrs|ms|miss|messrs|dr|prof|professor|sri|sriman|srimati|shri|shriman|smt|sir|rev|pandit|the|his|her|hon'?ble";
const JOINED_TITLES = new RegExp(`^(?:${TITLES})\\b\\.?\\s+(?:&|and|/)\\s+(?:${TITLES})\\b\\.?\\s+`, "i");
const ALL_TITLES = new RegExp(`^(?:(?:${TITLES})\\b\\.?\\s+(?:(?:&|and|/)\\s+)?)+`, "i");

export default [
  {
    id: "audit-letters-text", rows: ["11.6"],
    title: "A12-04 — every character of a letter's file is on its page: the parser over all 6,582 letters, and three pages read back",
    async run(t) {
      const { page } = t;
      let lib;
      try { lib = await import(pathToFileURL(path.join(ROOT, TEXT)).href); }
      catch (e) { throw new SkipFlow(`this Node cannot load ${TEXT} (it needs type stripping, Node 22.18 or later): ${String(e.message).split("\n")[0]}`); }
      const { parseLetter, reflow } = lib;
      t.step(`parse every file of public/corpus/stage3/letters with ${TEXT}`);
      const files = fs.readdirSync(LETTER_DIR).filter((f) => f.endsWith(".json")).sort();
      const differ = []; let chars = 0; let afterLabel = null, colonLabel = null, joinedId = null;
      for (const f of files) {
        const r = JSON.parse(fs.readFileSync(path.join(LETTER_DIR, f), "utf8"));
        const p = parseLetter(r);
        const shown = [...p.address, p.salutation ?? "", ...reflow(p.body).flatMap((b) => b.lines), p.closing ?? "", ...p.signature, p.typist ?? "", p.after ?? "",
          p.postscript ? `${p.psLabel ?? ""}${reflow(p.postscript).flatMap((b) => b.lines).join("")}` : ""].join("");
        const file = bare(`${r.body_text ?? ""}${r.postscript ?? ""}`);
        chars += file.length;
        if (bare(shown) !== file) differ.push(f.replace(/\.json$/, ""));
        // the pages read back below: a note after the typist's reference with no postscript behind it ("p.t.o.", "Encs."),
        // and a postscript label with its colon ("NB:")
        const id = f.replace(/\.json$/, "");
        if (!afterLabel && p.after && p.typist && !p.postscript && /^[A-Za-z.]{2,8}$/.test(p.after)) afterLabel = id;
        if (!colonLabel && p.psLabel && p.psLabel.endsWith(":")) colonLabel = id;
        if (!joinedId && p.joined) joinedId = id;
      }
      t.metric("letters", files.length); t.metric("characters", chars);
      t.expect(differ.length === 0, `all ${nf(files.length)} letters whole (${nf(chars)} characters of body_text and postscript, white space aside)`,
        `${nf(differ.length)} differ: ${differ.slice(0, 5).join(", ")}`, TEXT);
      const ids = [...new Set([afterLabel, colonLabel, joinedId, t.need("letter").id].filter(Boolean))];
      for (const id of ids) {
        await t.go(`/letters/${id}`, { wait: "main [data-letter-text]" });
        const r = raw(id), text = await letterOnPage(page);
        const on = bare(text), want = bare(`${r.body_text ?? ""}${r.postscript ?? ""}`);
        let i = 0; while (i < on.length && i < want.length && on[i] === want[i]) i++;
        t.expect(on === want, `the page of ${id} to hold its file's text, character for character`, `first difference after “…${want.slice(Math.max(0, i - 30), i)}”: file “${want.slice(i, i + 20)}”, page “${on.slice(i, i + 20)}”`, LETTER);
        // the postscript's label and its first word are two words in the page's text (copy, screen reader, find), not
        // "P.S.Also" (a margin is not a space) — the whole corpus is checked so by scripts/qa/fidelity/letters.mjs
        const ps = parseLetter(r);
        if (ps.psLabel && ps.postscript) {
          const head = (await page.evaluate(() => {
            const el = document.querySelector('main [data-letter-text] section[aria-label="Postscript"]')?.cloneNode(true);
            if (!el) return "";
            for (const x of el.querySelectorAll("[data-added], .sr-only")) x.remove();
            return el.textContent;
          })).trimStart();
          t.expect(head.startsWith(ps.psLabel) && /\s/.test(head[ps.psLabel.length] ?? ""), `the postscript to open with “${ps.psLabel}” and a space in the page's text`, `“${head.slice(0, ps.psLabel.length + 12)}”`, LETTER);
        }
        // A12-10 (b): a file whose postscript goes on with the letter (the source cut it at the name "A.C. Bhaktivedanta
        // Swami") is read as one letter — no heading "Postscript" — and the header counts the words of both
        if (id === joinedId) {
          const sections = await page.locator('main [data-letter-text] section[aria-label="Postscript"]').count();
          t.expect(sections === 0, `${id}: its postscript read on with the letter, under no heading “Postscript”`, "a section “Postscript”", LETTER);
          const words = `${r.body_text ?? ""} ${r.postscript ?? ""}`.split(/\s+/).filter(Boolean).length;
          const said = await page.evaluate(() => {
            for (const s of document.querySelectorAll("main .tabular-nums")) {
              const m = /^\s*([\d,]+)\s+words\s*$/.exec(s.parentElement?.textContent ?? "");
              if (m) return Number(m[1].replace(/,/g, ""));
            }
            return null;
          });
          t.expect(said === words, `${id}: ${nf(words)} words in the header (body and postscript)`, said === null ? "no word count" : nf(said), LETTER);
        }
      }
    },
  },
  {
    id: "audit-letters-heading", rows: ["11.6"],
    title: "A2b-11 — a long addressee: the heading keeps to two lines, the breadcrumb to one, and the whole line stands at the head of the letter",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [];
      const l = [...letters].sort((a, b) => b.to.length - a.to.length || a.id.localeCompare(b.id))[0];
      if (!l || l.to.length <= 60) throw new SkipFlow("no letter with an addressee of more than 60 characters");
      const written = raw(l.id).metadata?.recipient_name ?? l.to;
      await t.go(`/letters/${l.id}`, { wait: "main [data-letter-text]" });
      const m = await page.evaluate(() => {
        const h1 = document.querySelector("main h1"); const span = h1.querySelector("span") ?? h1;
        const cs = getComputedStyle(span); const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        // the items of the breadcrumb (each with its separator) are the children of the nav; one line = one top
        const items = [...(document.querySelector('main nav[aria-label="Breadcrumb"]')?.children ?? [])].filter((e) => e.getBoundingClientRect().height > 0);
        const tops = items.map((e) => Math.round(e.getBoundingClientRect().top));
        return { lines: (span.getBoundingClientRect().height - pad) / parseFloat(cs.lineHeight), crumbRows: tops.length ? Math.max(...tops) - Math.min(...tops) : 0, sw: document.documentElement.scrollWidth, vw: innerWidth };
      });
      t.expect(m.lines <= 2.1, "the heading in at most two lines (R9)", `${m.lines.toFixed(1)} lines`, LETTER);
      t.expect(m.crumbRows <= 4, "the breadcrumb on one line", `its items ${m.crumbRows} px apart in height`, LETTER);
      t.expect(m.sw <= m.vw, "no sideways scroll", `${m.sw} px wide at ${m.vw}`, LETTER);
      const head = (await page.locator("main [data-letter-text] address").first().innerText()).replace(/\s+/g, " ");
      t.expect(head.includes(written.replace(/\s+/g, " ").trim()), `the addressee in full at the head of the letter: “${written.slice(0, 60)}…”`, head.slice(0, 120), LETTER);
    },
  },
  {
    id: "audit-letters-spelling", rows: ["11.6", "4.1"],
    title: "A10b-14 — one spelling for one person on a screen: list cards and the letter's heading spell the name as the person's page does",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [], people = t.index("public/index/people.json") ?? [];
      const byName = new Map(people.map((p) => [p.slug, p.name]));
      // the person with most letters whose line differs from the person's name in diacritics or capitals only
      const n = new Map();
      for (const l of letters) { const name = byName.get(l.toSlug); if (name && l.to !== name && sameName(l.to, name)) n.set(l.toSlug, [...(n.get(l.toSlug) ?? []), l]); }
      const best = [...n].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0];
      if (!best) throw new SkipFlow("no letter whose addressee differs from the person's name in diacritics only");
      const [slug, ls] = best; const name = byName.get(slug); const l = ls[0];
      await t.go(`/letters/${l.id}`, { wait: "main [data-letter-text]" });
      const h1 = (await page.locator("main h1").first().innerText()).trim();
      t.expect(h1 === `To ${name}`, `the heading “To ${name}” (the person's page spells it so)`, h1, LETTER);
      const written = raw(l.id).metadata?.recipient_name ?? l.to;
      const head = (await page.locator("main [data-letter-text] address").first().innerText()).replace(/\s+/g, " ");
      t.expect(head.includes(written), `the letter's own spelling “${written}” at its head`, head.slice(0, 120), LETTER);
      await t.go(`/letters?to=${slug}`, { wait: 'main [role="list"][aria-label="Letters"] article' });
      const heads = await page.locator('main [role="list"][aria-label="Letters"] article h3').allInnerTexts();
      const other = heads.map((s) => s.trim().replace(/^To /, "")).filter((s) => s !== name && sameName(s, name));
      t.expect(other.length === 0, `every card for ${name} spelled “${name}”`, `also “${other[0]}”`, "src/features/letters/LetterCard.tsx");
    },
  },
  {
    id: "audit-letters-picker", rows: ["11.6"],
    title: "A2b-04 — the Recipient picker offers every recipient, with as many letters as the person's page lists",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [], people = t.index("public/index/people.json") ?? [];
      const first = new Map(); for (const l of letters) first.set(l.toSlug, (first.get(l.toSlug) ?? 0) + 1);
      // a recipient never named first (the picker once had no entry for them), and the one most under-counted by the first name
      const never = people.filter((p) => p.letters > 0 && !first.has(p.slug)).sort((a, b) => b.letters - a.letters || a.slug.localeCompare(b.slug))[0];
      const under = people.filter((p) => p.letters > (first.get(p.slug) ?? 0) && first.has(p.slug)).sort((a, b) => (b.letters - (first.get(b.slug) ?? 0)) - (a.letters - (first.get(a.slug) ?? 0)) || a.slug.localeCompare(b.slug))[0];
      const sample = [never, under].filter(Boolean);
      if (!sample.length) throw new SkipFlow("every recipient is named first on all their letters");
      await t.go("/letters", { wait: CALENDAR });
      const btn = page.locator('main button[aria-haspopup="listbox"]', { hasText: "Recipient" });
      const box = page.locator('main [role="listbox"][aria-label="Recipient"]');
      for (const p of sample) {
        if (!(await box.isVisible())) { t.step("open the Recipient picker"); await btn.click(); await box.waitFor(); }
        t.step(`type “${p.name}”`);
        await page.locator('main input[aria-label="Find a recipient"]').fill(p.name);
        const opt = box.locator('[role="option"]').filter({ has: page.locator("span", { hasText: new RegExp(`^${p.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).first();
        await opt.waitFor({ timeout: 5000 }).catch(() => {});
        t.expect(await opt.count() > 0, `${p.name} offered in the picker (${nf(p.letters)} letters on the person's page)`, "no such option", LIST);
        const said = num(await opt.locator("span").last().innerText());
        t.expect(said === p.letters, `${p.name}: ${nf(p.letters)} letters in the picker, as on the person's page`, nf(said), LIST);
      }
      const p = sample[0];
      t.step(`type “${p.name}” again and choose it`);
      await page.locator('main input[aria-label="Find a recipient"]').fill(p.name);
      await box.locator('[role="option"]').filter({ hasText: p.name }).first().click();
      await page.waitForURL(new RegExp(`[?&]to=${p.slug}(&|$)`));
      const shown = await until(async () => { const n = await page.evaluate(() => { for (const el of document.querySelectorAll("main [aria-live]")) { const m = /^\s*([\d,]+)\s+letters?\b/i.exec(el.textContent ?? ""); if (m) return Number(m[1].replace(/,/g, "")); } return null; }); return n === p.letters ? n : null; }, `${nf(p.letters)} letters listed for ${p.name}`, { timeout: 10_000 });
      t.expect(shown === p.letters, `${nf(p.letters)} letters listed`, shown, LIST);
      // Under another filter the picker counts what the list would show. Since the index names every recipient of a
      // letter (toSlugs), that is every letter naming the person, and the note "counted under the first name only" is gone.
      const named = (l) => l.toSlugs ?? [l.toSlug];
      if (!under || !letters.some((l) => l.toSlugs)) return;
      const later = new Map();
      for (const l of letters) { const y = /^\d{4}/.exec(l.d ?? "")?.[0]; if (y && l.toSlug !== under.slug && named(l).includes(under.slug)) later.set(y, (later.get(y) ?? 0) + 1); }
      const y = [...later].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
      if (!y) return;
      const want = letters.filter((l) => (l.d ?? "").startsWith(y) && named(l).includes(under.slug)).length;
      await t.go(`/letters?year=${y}`, { wait: 'main button[aria-haspopup="listbox"]' });
      t.step(`year ${y}: open the Recipient picker, type “${under.name}”`);
      await btn.click(); await box.waitFor();
      await page.locator('main input[aria-label="Find a recipient"]').fill(under.name);
      const opt = box.locator('[role="option"]').filter({ has: page.locator("span", { hasText: new RegExp(`^${under.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).first();
      await opt.waitFor({ timeout: 5000 }).catch(() => {});
      const said = (await opt.count()) ? num(await opt.locator("span").last().innerText()) : null;
      t.expect(said === want, `${under.name} in ${y}: ${nf(want)} letters in the picker, every letter of that year naming them (${nf(later.get(y))} not first)`, said === null ? "not offered" : nf(said), LIST);
      t.expect((await page.getByText("counted here under the first name only").count()) === 0, "no note that the picker counts the first name only", "the note is shown", LIST);
    },
  },
  {
    id: "audit-letters-calendar", rows: ["11.6"], desktop: true,
    title: "A2b-09 — the calendar's years: one Tab stop, the arrows move between them, '1 letter', no empty year offered as a filter",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [];
      await t.go("/letters", { wait: `${CALENDAR} [role="button"]` });
      // the calendar's span as it states it ("… 1947 to 1977: …"); it counts a letter by its date (d), as here. The svg is
      // a group, not an image, since it holds the year buttons (A9b-14)
      const span = /(\d{4}) to (\d{4})/.exec(await page.locator(`${CALENDAR} svg[aria-label]`).first().getAttribute("aria-label")) ?? [];
      const per = new Map();
      for (const l of letters) { const y = /^\d{4}/.exec(l.d ?? "")?.[0]; if (y && y >= span[1] && y <= span[2]) per.set(y, (per.get(y) ?? 0) + 1); }
      const years = await page.evaluate((c) => [...document.querySelectorAll(`${c} [role="button"]`)].map((b) => ({ label: b.getAttribute("aria-label"), tab: b.tabIndex })), CALENDAR);
      const yearButtons = years.filter((y) => /^\d{4}:/.test(y.label ?? ""));
      const want = [...per.keys()];
      t.expect(yearButtons.length === want.length, `a button for each of the ${want.length} years with letters`, yearButtons.length, CAL);
      t.expect(yearButtons.filter((b) => b.tab === 0).length === 1, "one year in the Tab order", yearButtons.filter((b) => b.tab === 0).length, CAL);
      const one = [...per].find(([, n]) => n === 1);
      if (one) t.expect(yearButtons.some((b) => b.label.startsWith(`${one[0]}: 1 letter.`)), `“${one[0]}: 1 letter.”`, yearButtons.find((b) => b.label.startsWith(`${one[0]}:`))?.label, CAL);
      t.step("focus the year in the Tab order, press ↓");
      await page.locator(`${CALENDAR} [role="button"][tabindex="0"]`).first().focus();
      const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.slice(0, 4) ?? "");
      const y0 = await at();
      await page.keyboard.press("ArrowDown");
      const y1 = await at();
      const next = [...per.keys()].sort().find((y) => y > y0);
      t.expect(y1 === next, `↓ from ${y0} to ${next}, the next year with letters`, y1 || "the focus left the years", CAL);
      t.step("Tab");
      await page.keyboard.press("Tab");
      const inYears = await page.evaluate((c) => !!document.activeElement?.closest(c) && /^\d{4}:/.test(document.activeElement.getAttribute("aria-label") ?? ""), CALENDAR);
      t.expect(!inYears, "Tab to leave the years", "Tab moved to another year", CAL);
    },
  },
  {
    id: "audit-people-links", rows: ["4.1", "2.4"],
    title: "A10b-06 — a person's page leads to the person's constellation and to the network with the person chosen; /people and a letter lead on too",
    async run(t) {
      const { page } = t; const p = t.need("person");
      await t.go(`/people/${p.slug}`, { wait: `main a[href="/constellation/person/${p.slug}"]` });
      // the link under the person's heading (the card "Most often in the same talks" may lead to the same address)
      const net = page.locator(`main nav[aria-label="This person on the maps"] a[href="/people/network?p=${encodeURIComponent(p.slug)}"]`);
      await net.waitFor({ timeout: 15_000 });
      t.step("See in the network");
      await net.click();
      await page.waitForURL(new RegExp(`/people/network\\?p=${p.slug}`));
      // the network opens with the person chosen: the panel beside it is headed with the person's name
      await until(async () => (await page.locator("main h2").allInnerTexts()).some((h) => sameName(h, p.name)), `the network with ${p.name} chosen (a heading “${p.name}”)`, { timeout: 30_000 });
      await t.go("/people", { wait: 'main a[href="/people/network"]' });
      const l = t.need("letter");
      await t.go(`/letters/${l.id}`, { wait: `main a[href="/constellation/letter/${l.id}"]` });
    },
  },
  {
    id: "audit-people-asked", rows: ["4.1", "14.10"],
    title: "A10b-07 / A5b-32 — a speaker's page says how many questions the person asked, and opens them in the Q&A list and in the Question atlas",
    async run(t) {
      const { page } = t;
      const qa = t.index("public/index/qa/index.json"), atlas = t.index("public/kg/asked/index.json");
      if (!qa?.people && !atlas?.people) throw new SkipFlow("neither qa/index.json nor kg/asked/index.json counts the questions per person yet");
      const counts = qa?.people ?? atlas.people;
      const [slug, n] = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      await t.go(`/people/${slug}`, { wait: 'main section[aria-label="Questions asked"]' });
      const card = page.locator('main section[aria-label="Questions asked"]');
      const link = qa?.people ? card.locator(`a[href="/qa?who=${encodeURIComponent(slug)}"]`) : card.locator(`a[href="/knowledge/asked?who=${encodeURIComponent(slug)}"]`);
      t.expect(num(await link.innerText()) === n, `${nf(n)} questions on the person's page`, await link.innerText(), PERSON);
      if (qa?.people) {
        t.step("open the questions in the Q&A list");
        await link.click();
        await page.waitForURL(new RegExp(`/qa\\?who=${slug}`));
        await until(async () => { for (const el of await page.locator("main [aria-live]").allInnerTexts()) { const m = /^\s*([\d,]+)\s+questions?\b/i.exec(el); if (m) return num(m[1]) === n; } return false; }, `${nf(n)} questions listed in /qa (it reads the year files one after another)`, { timeout: 60_000 });
      }
      // A5b-32: the same card opens the person's questions in the Question atlas (kg/asked/index.json → people)
      if (qa?.people && atlas?.people) {
        const [aslug, an] = Object.entries(atlas.people).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
        t.step("the Question atlas line of the card, for the person who asked most there");
        await t.go(`/people/${aslug}`, { wait: 'main section[aria-label="Questions asked"]' });
        const acard = page.locator('main section[aria-label="Questions asked"]');
        const alink = acard.locator(`a[href="/knowledge/asked?who=${encodeURIComponent(aslug)}"]`);
        await alink.waitFor({ timeout: 20_000 });
        t.expect(num(await alink.innerText()) === an, `${nf(an)} questions in the Question atlas on the person's page`, await alink.innerText(), PERSON);
        t.expect(/AI-extracted/i.test(await acard.innerText()), "the atlas line carries the AI-extracted notice", await acard.innerText(), PERSON);
        await alink.click();
        await page.waitForURL(new RegExp(`/knowledge/asked\\?who=${aslug}`));
        await until(async () => { for (const el of await page.locator("main p").allInnerTexts()) { const m = /^\s*([\d,]+)\s+questions?\s+of\s+[\d,]+/i.exec(el); if (m) return num(m[1]) === an; } return false; }, `${nf(an)} questions shown in the Question atlas`, { timeout: 60_000 });
      }
    },
  },
  {
    id: "audit-people-toolbar", rows: ["4.1"],
    title: "A2b-40 — the toolbar of a person's page (Show · Month · Order) takes one row, also on a phone",
    async run(t) {
      const { page } = t; const p = t.need("person");
      await t.go(`/people/${p.slug}`, { wait: 'main [role="group"][aria-label="Order"], main [aria-label="Order"]' });
      const tops = await page.evaluate(() => {
        const order = document.querySelector('main [aria-label="Order"]'); const row = order?.parentElement;
        return row ? [...row.children].filter((e) => e.getBoundingClientRect().height > 0).map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)) : [];
      });
      t.expect(tops.length >= 2 && Math.max(...tops) - Math.min(...tops) <= 4, "the controls side by side in one row (R12)", `${tops.length} controls, centres ${tops.join(", ")}`, PERSON);
    },
  },
  {
    id: "audit-people-az", rows: ["4.1"],
    title: "A2b-22 — A–Z: a name behind two titles joined by '&' stands under its own first letter, not under '#'",
    async run(t) {
      const { page } = t;
      const people = t.index("public/index/people.json") ?? [];
      const p = people.find((x) => JOINED_TITLES.test(x.name));
      if (!p) throw new SkipFlow("no name behind two titles joined by '&' or 'and'");
      const letter = p.name.replace(ALL_TITLES, "").trim()[0].toUpperCase();
      const word = p.name.replace(ALL_TITLES, "").trim().split(/\s+/)[0];
      const LIST = 'main [role="list"][aria-label="People"] article';
      const names = async () => (await page.locator(`${LIST} h3`).allInnerTexts()).map((s) => s.trim());
      await t.go(`/people?sort=name&az=${letter}&q=${encodeURIComponent(word)}`, { wait: "main h1" });
      await until(async () => (await names()).includes(p.name), `${p.name} among the people under ${letter}`, { timeout: 15_000 });
      await t.go(`/people?sort=name&az=%23&q=${encodeURIComponent(word)}`, { wait: "main h1" });
      await until(async () => (await page.locator(LIST).count()) > 0 || (await page.getByText("No one by that name").count()) > 0, "the list under “#” drawn", { timeout: 15_000 });
      t.expect(!(await names()).includes(p.name), `${p.name} not under “#” (other characters)`, "it is listed there", LIB);
    },
  },
  {
    id: "audit-lectures-facet-label", rows: ["11.5"], desktop: true,
    title: "A2a-12 — the filter rows of /lectures: a gap between the label and the first chip (“Collection”)",
    async run(t) {
      const { page } = t;
      await t.go("/lectures", { wait: 'main [role="group"][aria-label="Collection"]' });
      const gaps = await page.evaluate(() => [...document.querySelectorAll('main [role="group"][aria-label]')].map((g) => {
        const label = g.querySelector(":scope > span"); const chip = g.querySelector(":scope > div > *");
        if (!label || !chip) return null;
        const r = document.createRange(); r.selectNodeContents(label);
        return { row: g.getAttribute("aria-label"), gap: Math.round(chip.getBoundingClientRect().left - r.getBoundingClientRect().right) };
      }).filter(Boolean));
      const tight = gaps.filter((g) => g.gap < 6);
      t.expect(gaps.length > 0 && tight.length === 0, "at least 6 px between each row's label and its first chip", tight.map((g) => `${g.row} ${g.gap} px`).join(", ") || "no filter rows", PARTS);
    },
  },
  {
    id: "audit-letters-place", rows: ["11.6"],
    title: "A12-12 — a letter's header names the place as its file does; the place page it leads to follows in brackets when its name differs",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [];
      // the commonest pair of the file's place and the index's place that differ in more than diacritics and capitals
      const pairs = new Map();
      for (const l of letters) {
        if (!l.loc || !l.place) continue;
        const pw = raw(l.id).metadata?.place_written;
        if (!pw || sameName(pw, l.loc)) continue;
        const k = `${pw} (${l.loc})`; const e = pairs.get(k) ?? { n: 0, l, pw }; e.n++; pairs.set(k, e);
      }
      const best = [...pairs].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))[0];
      if (!best) throw new SkipFlow("every letter's file names its place as the index does");
      const [want, { l, n }] = best;
      await t.go(`/letters/${l.id}`, { wait: "main [data-letter-text]" });
      const pill = page.locator(`main a[href="/places/${l.place}"]`).first();
      await pill.waitFor({ timeout: 10_000 }).catch(() => {});
      const got = (await pill.count()) ? (await pill.innerText()).replace(/\s+/g, " ").trim() : null;
      t.expect(got === want, `${l.id}: the place “${want}” in the header, leading to /places/${l.place} (${nf(n)} letters so)`, got ?? "no link to the place page", LETTER);
    },
  },
  {
    id: "audit-letters-waiting", rows: ["11.6"],
    title: "A6a-35 — the letters without a knowledge layer lead to their status on the coverage page",
    async run(t) {
      const { page } = t;
      await t.go("/letters?kl=none", { wait: 'main button[role="switch"][aria-checked="true"]' });
      const link = page.locator('main a[href="/pipeline/letters?st=waiting#list"]');
      await link.waitFor({ timeout: 10_000 }).catch(() => {});
      t.expect((await link.count()) === 1, "a link “Their status on the coverage page”", `${await link.count()} links`, LIST);
      t.step("follow it");
      await link.click();
      await page.waitForURL(/\/pipeline\/letters\?st=waiting/);
      await page.locator("main h1").first().waitFor({ timeout: 20_000 });
    },
  },
  {
    id: "audit-letters-anchor", rows: ["11.6"],
    title: "A13-24 — a letter's paragraphs are places an address can name (#p1 …, numbered on through the postscript), and an address with one opens the letter there",
    async run(t) {
      const { page } = t; const l = t.need("letter");
      let lib;
      try { lib = await import(pathToFileURL(path.join(ROOT, TEXT)).href); }
      catch (e) { throw new SkipFlow(`this Node cannot load ${TEXT} (it needs type stripping, Node 22.18 or later): ${String(e.message).split("\n")[0]}`); }
      // as many places as the page draws blocks: the body's, then the postscript's
      const p = lib.parseLetter(raw(l.id));
      const total = lib.reflow(p.body).length + (p.postscript ? lib.reflow(p.postscript).length : 0);
      if (total < 3) throw new SkipFlow(`${l.id} has fewer than three paragraphs`);
      const n = Math.ceil(total / 2);
      // arriving by a new tab on the address (nothing of this page remembered yet), as from a saved place
      await t.go(`/letters/${l.id}#p${n}`, { wait: "main [data-letter-text] p[id]" });
      const at = await until(async () => { const y = await page.evaluate((id) => document.getElementById(id)?.getBoundingClientRect().top ?? null, `p${n}`); return y !== null && y >= 0 && y < 280 ? { y } : null; }, `paragraph p${n} at the head of the window`, { timeout: 15_000 });
      t.expect(!!at, `paragraph p${n} of ${total} shown at the head of the window (${Math.round(at?.y ?? -1)} px from the top)`, "not scrolled to", LETTER);
      const ids = await page.evaluate(() => [...document.querySelectorAll("main [id]")].map((e) => e.id).filter((x) => /^p\d+$/.test(x)));
      const want = Array.from({ length: total }, (_, i) => `p${i + 1}`).join(" ");
      t.expect(ids.join(" ") === want, `the letter's ${total} paragraphs named p1 … p${total}, in order, each once on the page`, ids.slice(0, 12).join(" "), LETTER);
    },
  },
  {
    id: "audit-letters-passage", rows: ["11.6", "14.6"],
    title: "A13-24 / kg-panel — a passage a study note quotes (#b3: the file's 3rd paragraph, #ps: its postscript) opens the letter there and marks it; every passage of every letter is found",
    async run(t) {
      const { page } = t;
      let lib;
      try { lib = await import(pathToFileURL(path.join(ROOT, TEXT)).href); }
      catch (e) { throw new SkipFlow(`this Node cannot load ${TEXT} (it needs type stripping, Node 22.18 or later): ${String(e.message).split("\n")[0]}`); }
      const UNITS = path.join(ROOT, "public/kg/unit/t");
      if (!fs.existsSync(UNITS)) throw new SkipFlow("no knowledge files of letters (public/kg/unit/t)");
      // 1. by program, over every letter: the parts of the page found for each passage hold its words
      t.step("every passage the knowledge layer quotes from a letter, found on the letter's page by passagePlaces");
      const K = (s) => String(s ?? "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
      let n = 0; const lost = []; let pick = null;
      for (const f of fs.readdirSync(UNITS).filter((x) => x.endsWith(".json")).sort()) {
        if (!fs.existsSync(path.join(LETTER_DIR, f))) continue;
        const u = JSON.parse(fs.readFileSync(path.join(UNITS, f), "utf8")), r = JSON.parse(fs.readFileSync(path.join(LETTER_DIR, f), "utf8"));
        const p = lib.parseLetter(r), body = lib.reflow(p.body), ps = p.postscript ? lib.reflow(p.postscript) : [];
        const textOf = (x) => ("block" in x ? (x.block === body.length + 1 && p.psLabel ? `${p.psLabel} ` : "") + (x.block <= body.length ? body[x.block - 1] : ps[x.block - body.length - 1]).lines.join(" ")
          : x.part === "salutation" ? p.salutation : x.part === "address" ? p.address.join(" ") : x.part === "closing" ? [p.closing, ...p.signature, p.typist].join(" ") : p.after);
        for (const part of u.parts ?? []) for (const at of part.ps ?? []) {
          if (!Array.isArray(at) || typeof at[0] !== "string" || typeof at[1] !== "string") continue;
          n++;
          const places = lib.passagePlaces(r, p, at[0]);
          if (!K(places.map(textOf).join(" ")).includes(K(at[1].replace(/…/g, " ")).slice(0, 24))) lost.push(`${f.replace(/\.json$/, "")} ${at[0]}`);
          else if (!pick && /^b[2-9]$/.test(at[0]) && places.length && "block" in places[0]) pick = { id: f.replace(/\.json$/, ""), where: at[0], ids: places.map((x) => ("block" in x ? `p${x.block}` : x.part)) };
        }
      }
      t.metric("passages", n);
      t.expect(n > 0 && lost.length === 0, `all ${nf(n)} passages of the letters' knowledge files found on their pages`, `${nf(lost.length)} not found: ${lost.slice(0, 5).join(", ")}`, TEXT);
      if (!pick) throw new SkipFlow("no letter passage in a paragraph after the first");
      // 2. in the browser: the address with the passage opens the letter at it, marked, with a line that says so
      await t.go(`/letters/${pick.id}#${pick.where}`, { wait: "main [data-letter-text] p[id]" });
      const at = await until(async () => { const y = await page.evaluate((id) => document.getElementById(id)?.getBoundingClientRect().top ?? null, pick.ids[0]); return y !== null && y >= 0 && y < 280 ? { y } : null; }, `${pick.ids[0]} at the head of the window`, { timeout: 15_000 });
      t.expect(!!at, `${pick.id}#${pick.where}: the passage at the head of the window (${Math.round(at?.y ?? -1)} px from the top)`, "not scrolled to", LETTER);
      const marked = await page.evaluate(() => [...document.querySelectorAll("main [data-letter-text] .ring-accent-soft")].map((e) => e.id || e.dataset.part));
      t.expect(marked.join(" ") === pick.ids.join(" "), `marked: ${pick.ids.join(" ")}`, marked.join(" ") || "nothing marked", LETTER);
      t.expect(await page.locator("main p", { hasText: `paragraph ${pick.where.slice(1)} of the letter as its file divides it` }).count() === 1, "a line above the letter says what is marked", "no such line", LETTER);
      t.step("“Remove the mark”");
      await page.locator("main a", { hasText: "Remove the mark" }).click();
      await until(async () => (await page.locator("main [data-letter-text] .ring-accent-soft").count()) === 0 && !page.url().includes("#"), "the mark gone and the address without it", { timeout: 10_000 });
    },
  },
  {
    id: "audit-people-few", rows: ["4.1"],
    title: "A9d-22 — no chart of fewer than five marks (R11): one letter is said in a sentence; a busy person keeps the chart",
    async run(t) {
      const { page } = t;
      const letters = t.index("public/index/letters.json") ?? [], people = t.index("public/index/people.json") ?? [];
      const dated = new Set(); for (const l of letters) if (/^\d{4}-\d{2}/.test(l.d ?? "")) for (const s of l.toSlugs ?? [l.toSlug]) dated.add(s);
      const one = people.filter((p) => p.letters === 1 && !p.talks && dated.has(p.slug)).sort((a, b) => a.slug.localeCompare(b.slug))[0];
      if (!one) throw new SkipFlow("no person with one dated letter and no talk");
      const SEC = 'main section[aria-label="Activity over time"]';
      await t.go(`/people/${one.slug}`, { wait: SEC });
      const text = (await page.locator(SEC).innerText()).replace(/\s+/g, " ").trim();
      t.expect((await page.locator(`${SEC} svg`).count()) === 0, `${one.name}: no chart for one letter`, "a chart is drawn", PERSON);
      t.expect(/^1 letter received in [A-Z][a-z]{2} \d{4}\.$/.test(text), `${one.name}: “1 letter received in <month> <year>.”`, text.slice(0, 120), PERSON);
      const p = t.need("person");
      await t.go(`/people/${p.slug}`, { wait: `${SEC} svg[role="img"]` });
    },
  },
];
