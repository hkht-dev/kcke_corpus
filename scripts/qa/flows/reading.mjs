/* Section 1 of the feature tracker — the reading experience: layered verse page, word-for-word, jump anywhere,
 * chapter scroll, shareable verses, comfort settings, keyboard shortcuts. */
import fs from "node:fs";
import { fold, heading, storage, until, sleep, inView } from "./lib.mjs";

const VERSE_FILE = "src/features/reader/VersePage.tsx";
const layersMenu = (page) => page.getByRole("button", { name: /^Layers shown: \d of 5$/ });
const present = (page, label) => page.locator(`main section[aria-label="${label}"]`).count().then((n) => n > 0);
/** "BG_7_01" → "bg 7.1", the way a reader types it */
export const typedRef = (id) => { const p = id.split("_"); return `${p[0].toLowerCase()} ${p.slice(1).map(Number).join(".")}`; };

export default [
  {
    id: "1.1-layers", rows: ["1.1"], title: "Verse layers switch off and on, and stay as chosen after a reload",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      const label0 = await layersMenu(page).getAttribute("aria-label");
      t.expect(label0 === "Layers shown: 5 of 5", "all five layers on a first visit", label0, VERSE_FILE);
      t.expect(await present(page, "Word-for-word") && await present(page, "Purport"), "word-for-word and purport on the page", "one of them missing", "src/features/reader/VerseLayers.tsx");
      t.step("open the Layers menu; switch off Word-for-word and Purport");
      await layersMenu(page).click();
      await page.getByRole("switch", { name: "Word-for-word" }).click();
      await page.getByRole("switch", { name: "Purport" }).click();
      await page.keyboard.press("Escape");
      await until(async () => !(await present(page, "Word-for-word")) && !(await present(page, "Purport")), "word-for-word and purport to leave the page");
      t.expect(await present(page, "Translation"), "the translation still shown", "translation gone", VERSE_FILE);
      const label1 = await layersMenu(page).getAttribute("aria-label");
      t.expect(label1 === "Layers shown: 3 of 5", "the menu to say 3 of 5", label1, VERSE_FILE);
      const prefs = await storage(page, "vani-prefs");
      t.expect(prefs?.state?.layers?.synonyms === false && prefs?.state?.layers?.purport === false, "the choice saved on the device (vani-prefs)", JSON.stringify(prefs?.state?.layers), "src/lib/store.ts");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('main section[aria-label="Translation"]').waitFor();
      await sleep(300);
      t.expect(!(await present(page, "Word-for-word")) && !(await present(page, "Purport")), "the two layers still off after a reload", "a layer came back", VERSE_FILE);
      t.step("switch both on again");
      await layersMenu(page).click();
      await page.getByRole("switch", { name: "Word-for-word" }).click();
      await page.getByRole("switch", { name: "Purport" }).click();
      await page.keyboard.press("Escape");
      await until(async () => (await present(page, "Word-for-word")) && (await present(page, "Purport")), "word-for-word and purport to come back");
    },
  },
  {
    id: "1.1-modes", rows: ["1.1"], title: "Focus and recitation modes open over the verse and close again (buttons, f, Esc)",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      const group = page.getByRole("radiogroup", { name: "Reading mode" }).first();
      t.step("choose Focus");
      await group.getByRole("radio", { name: /Focus/ }).click();
      const focus = page.getByRole("dialog", { name: /focus mode$/ });
      await focus.waitFor();
      t.expect(await focus.locator('section[aria-label="Translation"]').count() > 0, "the translation inside focus mode", "no translation", "src/features/reader/VerseLayers.tsx");
      t.expect(await focus.locator('section[aria-label="Word-for-word"]').count() === 0, "focus mode without word-for-word", "word-for-word shown", "src/features/reader/VerseLayers.tsx");
      t.step("press Esc");
      await page.keyboard.press("Escape");
      await focus.waitFor({ state: "detached" });
      if (!t.mobile) {
        t.step("press f, then f again");
        await page.locator("main h1").first().click({ position: { x: 2, y: 2 } }).catch(() => {});
        await page.keyboard.press("f");
        await focus.waitFor();
        await page.keyboard.press("f");
        await focus.waitFor({ state: "detached" });
      }
      t.step("choose Recitation");
      await group.getByRole("radio", { name: /^Recit/ }).click();
      const recite = page.getByRole("dialog", { name: /recitation mode$/ });
      await recite.waitFor();
      t.expect(await recite.locator('[lang="sa-Latn"]').count() > 0, "the verse text in recitation mode", "no transliteration", "src/features/reader/VerseLayers.tsx");
      t.expect(!(await recite.locator('section[aria-label="Translation"]').isVisible().catch(() => false)), "no translation in recitation mode", "translation visible", "src/features/reader/VerseLayers.tsx");
      t.step("Leave this mode");
      await recite.getByRole("button", { name: "Leave this mode (Esc)" }).click();
      await recite.waitFor({ state: "detached" });
      const checked = await group.getByRole("radio", { name: /Study/ }).getAttribute("aria-checked");
      t.expect(checked === "true", "Study selected again", `Study aria-checked=${checked}`, VERSE_FILE);
    },
  },
  {
    id: "1.1-arrows", rows: ["1.1", "1.6"], title: "← and → move to the next and previous verse", desktop: true,
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      const h1 = await page.locator("main h1").first().innerText();
      t.step("press →");
      await page.keyboard.press("ArrowRight");
      await page.waitForURL(`**/verse/${v.next}`);
      await heading(page, (s) => s !== h1, "the heading of the next verse");
      await sleep(400);      // a reader's pause: a key pressed in the very frame the next verse appears goes to the verse before
      t.step("press ←");
      await page.keyboard.press("ArrowLeft");
      await page.waitForURL(`**/verse/${v.id}`);
      await heading(page, (s) => s === h1, `the heading “${h1}” again`);
    },
  },
  {
    id: "1.2-word", rows: ["1.2", "5.1"], title: "A word of the word-for-word shows its meaning and leads to its dictionary page and other verses",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Word-for-word"] button' });
      const words = await page.locator('main section[aria-label="Word-for-word"] button').allInnerTexts();
      // a word the dictionary lists with at least two verses (read from the dictionary shards, as the page does)
      const entry = (w) => {
        const f = fold(w.trim()), c = f[0] >= "a" && f[0] <= "z" ? f[0] : "_";
        const d = t.index(`public/index/dict/${c}.json`) ?? {};
        if (d[w.trim()]) return { key: w.trim(), e: d[w.trim()] };
        let best; for (const k in d) if (fold(k) === f && (!best || d[k].n > d[best].n)) best = k;
        return best ? { key: best, e: d[best] } : null;
      };
      const listed = (w) => (entry(w)?.e.v?.length ?? 0) >= 2;
      let i = words.findIndex((w) => !/\s/.test(w.trim()) && listed(w));
      if (i < 0) i = words.findIndex(listed);
      t.expect(i >= 0, "a word of this verse that the dictionary lists in other verses", `none of ${words.length} words`, "public/index/dict");
      const word = words[i].trim(); const { key, e } = entry(word);
      t.step(`click the word “${word}”`);
      await page.locator('main section[aria-label="Word-for-word"] button').nth(i).click();
      const tip = page.getByRole("tooltip").filter({ has: page.getByRole("link", { name: /Dictionary/ }) });
      await tip.waitFor();
      t.expect((await tip.innerText()).trim().length > word.length, "the meaning shown beside the word", await tip.innerText(), "src/features/reader/VerseLayers.tsx");
      t.step("follow “Dictionary”");
      await tip.getByRole("link", { name: /Dictionary/ }).click();
      await page.waitForURL(/\/dictionary\//);
      await heading(page, key, `the word page of “${key}”`);
      const opens = page.locator('main section[aria-labelledby="verses"] a[aria-label^="Open "]');
      await opens.first().waitFor();
      const n = await opens.count();
      t.expect(n === e.v.length, `${e.v.length} verses listed under “Verses with this word” (dictionary index)`, n, "src/features/language/WordPage.tsx");
      const hrefs = await opens.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      const other = hrefs.find((h) => !h.endsWith(`/${v.id}`));
      t.step(`open another verse with the word (${other})`);
      await page.locator(`main a[href="${other}"][aria-label^="Open "]`).first().click();
      await page.waitForURL(`**${other}`);
      await heading(page, (s) => !fold(s).includes(fold(key)), "the verse page");
      const there = await until(async () => { const ws = await page.locator('main section[aria-label="Word-for-word"] button').allInnerTexts(); return ws.length ? ws : null; }, "the word-for-word of that verse");
      t.expect(there.some((w) => fold(w).includes(fold(key)) || fold(key).includes(fold(w))), `“${key}” in the word-for-word of that verse`, there.slice(0, 12).join(", "), "public/index/dict");
    },
  },
  {
    id: "1.3-jump", rows: ["1.3"], title: "⌘K / Ctrl+K: type a verse reference, Enter lands on the verse; / and a date land on the day",
    async run(t) {
      const { page } = t; const v = t.need("verse"); const day = t.need("day");
      await t.go("/", { wait: "main h1" });
      t.step("press Ctrl+K");
      await page.keyboard.press("Control+k");
      const input = page.getByPlaceholder(/^Search the teachings, or jump/);
      await input.waitFor();
      const typed = typedRef(v.id);
      t.step(`type “${typed}”, wait for “Jump to”, press Enter`);
      await input.fill(typed);
      const jump = page.locator('[cmdk-item][data-value^="jump:"]');
      await jump.waitFor({ timeout: 10_000 });
      t.expect((await jump.getAttribute("data-value")) === `jump:/verse/${v.id}`, `the jump to /verse/${v.id}`, await jump.getAttribute("data-value"), "src/components/CommandPalette.tsx");
      await until(async () => (await jump.getAttribute("aria-selected")) === "true", "the jump to be the selected row");
      await page.keyboard.press("Enter");
      await page.waitForURL(`**/verse/${v.id}`);
      await page.locator('main section[aria-label="Translation"]').waitFor();
      if (!t.mobile) {
        const [y, m, d] = day.date.split("-");
        const typedDay = `${Number(d)} ${["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"][Number(m) - 1]} ${y}`;
        t.step(`press /, type “${typedDay}”, Enter`);
        await page.locator("main h1").first().click({ position: { x: 2, y: 2 } }).catch(() => {});
        await page.keyboard.press("/");
        await input.waitFor();
        await input.fill(typedDay);
        await jump.waitFor();
        t.expect((await jump.getAttribute("data-value")) === `jump:/day/${day.date}`, `the jump to /day/${day.date}`, await jump.getAttribute("data-value"), "src/components/CommandPalette.tsx");
        await until(async () => (await jump.getAttribute("aria-selected")) === "true", "the jump to be the selected row");
        await page.keyboard.press("Enter");
        await page.waitForURL(`**/day/${day.date}`);
        await heading(page, (s) => s.includes(y), `the page of ${day.date}`);
      }
    },
  },
  {
    id: "1.3-command", rows: ["1.3", "1.6"], title: "Palette command: type “sepia”, Enter switches the theme",
    async run(t) {
      const { page } = t;
      await t.go("/", { wait: "main h1" });
      const before = await page.evaluate(() => document.documentElement.className);
      const want = /\bsepia\b/.test(before) ? "light" : "sepia";
      t.step(`Ctrl+K, type “${want}”, Enter`);
      await page.keyboard.press("Control+k");
      const input = page.getByPlaceholder(/^Search the teachings, or jump/);
      await input.waitFor();
      await input.fill(want);
      const item = page.locator(`[cmdk-item][data-value="theme:${want}"]`);
      await item.waitFor();
      await sleep(400);      // let the full-text hits arrive: Enter must still pick the command that leads the list
      const selected = await page.locator('[cmdk-item][aria-selected="true"]').getAttribute("data-value").catch(() => null);
      await page.keyboard.press("Enter");
      await until(() => page.evaluate((w) => document.documentElement.classList.contains(w), want), `html.${want} after Enter (the selected row was “${selected}”)`, { timeout: 4000 });
      const url = new URL(page.url()).pathname;
      t.expect(url === "/", "to stay on the home page", url, "src/components/CommandPalette.tsx");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor();
      t.expect(await page.evaluate((w) => document.documentElement.classList.contains(w), want), `the ${want} theme kept after a reload`, await page.evaluate(() => document.documentElement.className), "src/lib/store.ts");
    },
  },
  {
    id: "1.4-position", rows: ["1.4"], title: "Chapter as one scroll: the place is remembered when the reader comes back",
    async run(t) {
      const { page } = t; const ch = t.need("chapter");
      const route = `/read/${ch.book}/${ch.key}`;
      await t.go(route, { wait: "main article[data-vid]" });
      const target = ch.verses[Math.floor(ch.verses.length * 0.6)];
      t.step(`scroll down to ${target}`);
      await page.locator(`#v-${target}`).waitFor({ state: "attached" });
      await page.evaluate((id) => { const el = document.getElementById(`v-${id}`); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 160); }, target);
      await page.mouse.wheel(0, 40);
      const saved = await until(async () => { const p = await storage(page, "vani-reader-pos"); const s = p?.[ch.key]; return s && s.id !== ch.verses[0] ? s : null; }, "the position saved for this chapter (vani-reader-pos)");
      const idx = ch.verses.indexOf(saved.id), want = ch.verses.indexOf(target);
      t.expect(Math.abs(idx - want) <= 2, `the saved place near ${target}`, saved.id, "src/features/reader/Chapter.tsx");
      t.step("leave for the home page, then open the chapter again");
      await t.go("/", { wait: "main h1" });
      await t.go(route, { wait: "main article[data-vid]" });
      const toast = page.getByRole("status").filter({ hasText: "Resumed at" });
      await toast.waitFor({ timeout: 8000 });
      t.expect((await toast.innerText()).includes(saved.label), `“Resumed at text ${saved.label}”`, (await toast.innerText()).replace(/\s+/g, " "), "src/features/reader/Chapter.tsx");
      await until(() => inView(page, `#v-${saved.id}`, { minTop: -40, maxFrac: 0.6 }), `text ${saved.label} at the top of the screen`, { timeout: 5000 });
      t.step("Start over");
      await toast.getByRole("button", { name: /Start over/ }).click();
      await until(() => page.evaluate(() => window.scrollY < 150), "the chapter back at its start", { timeout: 4000 });
      const after = await storage(page, "vani-reader-pos");
      t.expect(!after?.[ch.key], "the saved place forgotten after Start over", JSON.stringify(after?.[ch.key]), "src/features/reader/lib.ts");
    },
  },
  {
    // on a phone (--mobile) the same flow by touch: every control tapped, the menu closed by its own button, and the
    // paragraph link taken from the “¶ n” button the phone shows under each paragraph (VerseLayers.tsx PurportPara)
    id: "1.5-share", rows: ["1.5"], title: "Copy with citation, paragraph link and a PNG share card of a verse (mouse or touch)",
    permissions: ["clipboard-read", "clipboard-write"],
    async run(t) {
      const { page } = t; const v = t.need("verse");
      const press = (loc, o) => (t.mobile ? loc.tap(o) : loc.click(o));
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      t.step("Verse actions → Copy with citation");
      const actions = page.getByRole("button", { name: "Verse actions: copy, share card, embed" });
      const menu = page.getByRole("group", { name: "Verse actions: copy, share card, embed" });
      await press(actions);
      await press(menu.getByRole("button", { name: /Copy with citation/ }));
      const clip = await until(async () => { const s = await page.evaluate(() => navigator.clipboard.readText()); return s?.includes(`/verse/${v.id}`) ? s : null; }, "the citation on the clipboard", { timeout: 4000 });
      const tr = (await page.locator('main section[aria-label="Translation"]').innerText()).replace(/^Translation\s*/i, "").trim().slice(0, 40);
      t.expect(fold(clip).replace(/\s+/g, " ").includes(fold(tr).replace(/\s+/g, " ").slice(0, 30)), "the translation in the copied text", clip.slice(0, 160), VERSE_FILE);
      if (!t.mobile) await page.keyboard.press("Escape");
      else if (await menu.isVisible()) await actions.tap({ force: true });       // a phone has no Escape key
      // the paragraph's own link: on a wide screen beside it (shown on hover), on a phone the “¶ n” under it
      const para = page.locator('main section[aria-label="Purport"] button[aria-label^="Copy link to paragraph"]').filter({ visible: true }).first();
      // the verse has a purport (ids.mjs picks a much-cited Bhagavad-gītā verse): its paragraphs carry the link button
      t.expect(await para.count() > 0, "a “Copy link to paragraph” button in the purport", "none", VERSE_FILE);
      const label = await para.getAttribute("aria-label");
      const n = label.match(/\d+/)[0];
      t.step(`copy the link to paragraph ${n}`);
      if (t.mobile) { await para.scrollIntoViewIfNeeded(); await para.tap(); } else await para.click({ force: true });
      await until(async () => (await page.evaluate(() => navigator.clipboard.readText())).endsWith(`/verse/${v.id}#p${n}`), `the paragraph link (#p${n}) on the clipboard`, { timeout: 4000 });
      t.step("Verse actions → Share card → Download PNG");
      await press(actions);
      await press(menu.getByRole("button", { name: "Share card", exact: true }));
      const dlg = page.getByRole("dialog", { name: "Share this verse as an image" });
      await dlg.waitFor();
      // the card shows THIS verse: the beginning of its translation as the source file has it
      const words = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
      const src = t.index(`public/corpus/stage3/verses/${v.id.split("_")[0]}/${v.id}.json`);
      const want = words(src?.translation ?? "").split(" ").slice(0, 6).join(" ");
      const onCard = await until(async () => { const s = words(await dlg.innerText()); return s.includes(want) ? s : null; }, "the translation on the card", { timeout: 8000 }).catch(async () => words(await dlg.innerText()));
      t.expect(!!want && onCard.includes(want), `the card to show the translation of ${v.id} (“${want} …”)`, onCard.slice(0, 160), "src/features/reader/ShareCard.tsx");
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 25_000 }), press(dlg.getByRole("button", { name: /Download PNG/ }))]);
      const file = await dl.path();
      const size = file ? fs.statSync(file).size : 0;
      t.expect(/\.png$/i.test(dl.suggestedFilename()) && size > 5000, "a PNG image of the verse", `${dl.suggestedFilename()} (${size} bytes)`, "src/features/reader/ShareCard.tsx");
      // …and the image holds that text: decoded in the browser, the middle of the card must have the sharp edges of
      // letters (its background is a soft gradient, its ornament faint) — an image with an empty text area fails here
      const ink = await page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const cv = new OffscreenCanvas(bmp.width, bmp.height), g = cv.getContext("2d");
        g.drawImage(bmp, 0, 0);
        const { data, width, height } = g.getImageData(0, 0, bmp.width, bmp.height);
        const lum = (i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        let edges = 0, all = 0;
        for (let y = Math.round(height * 0.3); y < Math.round(height * 0.75); y += 2)
          for (let x = Math.round(width * 0.15); x < Math.round(width * 0.85) - 2; x += 2) { const i = (y * width + x) * 4; all++; if (Math.abs(lum(i) - lum(i + 8)) > 40) edges++; }
        return { w: width, h: height, share: edges / Math.max(1, all) };
      }, fs.readFileSync(file).toString("base64"));
      t.metric("cardInkShare", Math.round(ink.share * 10000) / 10000);
      t.expect(ink.share > 0.01, "letters in the middle of the PNG", `${(ink.share * 100).toFixed(2)} % of its points on an edge (${ink.w} × ${ink.h})`, "src/features/reader/ShareCard.tsx");
      await press(dlg.getByRole("button", { name: "Close share card" }));
      await dlg.waitFor({ state: "detached" });
    },
  },
  {
    id: "1.6-display", rows: ["1.6"], title: "Display menu: theme and reading size are applied and kept after a reload",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      const scale = () => page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue("--reading-scale").trim() || "1"));
      const size = () => page.locator('main section[aria-label="Translation"] p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      const s0 = await scale(), px0 = await size();
      // the Display menu of the header; on a phone the same controls are in the site menu
      const [opener, dlg] = t.mobile
        ? [page.getByRole("button", { name: "Open menu" }), page.getByRole("dialog", { name: "Site menu" })]
        : [page.getByRole("button", { name: /^Display settings/ }), page.getByRole("dialog", { name: "Display settings" })];
      t.step(`open ${t.mobile ? "the site menu" : "Display settings"}; choose Sepia; Larger reading text twice`);
      await opener.click();
      await dlg.waitFor();
      await dlg.locator('[data-theme-option="sepia"]').click();
      await dlg.getByRole("button", { name: "Larger reading text" }).click();
      await dlg.getByRole("button", { name: "Larger reading text" }).click();
      if (t.mobile) await dlg.getByRole("button", { name: "Close menu" }).click(); else await page.keyboard.press("Escape");
      await dlg.waitFor({ state: "hidden" });
      await until(() => page.evaluate(() => document.documentElement.classList.contains("sepia")), "the sepia theme on the page");
      const s1 = await scale(), px1 = await size();
      t.expect(Math.abs(s1 - (s0 + 0.1)) < 0.011, `reading scale ${(s0 + 0.1).toFixed(2)}`, s1, "src/components/shell/DisplayMenu.tsx");
      t.expect(px1 > px0, "larger verse text", `${px0}px → ${px1}px`, "src/features/reader/VerseLayers.tsx");
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator('main section[aria-label="Translation"]').waitFor();
      t.expect(await page.evaluate(() => document.documentElement.classList.contains("sepia")), "sepia kept after a reload", await page.evaluate(() => document.documentElement.className), "src/lib/store.ts");
      const s2 = await scale();
      t.expect(Math.abs(s2 - s1) < 0.001, `reading scale ${s1} kept after a reload`, s2, "src/lib/store.ts");
      t.step("Reset reading text size");
      await opener.click();
      await dlg.getByRole("button", { name: "Reset reading text size" }).click();
      await until(async () => Math.abs((await scale()) - 1) < 0.001, "the reading scale back to 100%");
    },
  },
  {
    id: "1.7-keys", rows: ["1.7"], title: "Keyboard: ? help with filter, g l, t theme, + size, . zen, u up", desktop: true,
    async run(t) {
      const { page } = t; const letter = t.need("letter");
      await t.go("/", { wait: "main h1" });
      t.step("press ?");
      await page.keyboard.press("?");
      const help = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Keyboard shortcuts" }) });
      await help.waitFor();
      t.step("type “zen” in the filter");
      await help.getByLabel("Filter shortcuts").fill("zen");
      await until(async () => /Zen mode/.test(await help.innerText()) && !/Next theme/.test(await help.innerText()), "only the zen shortcut listed");
      t.step("Esc");
      await page.keyboard.press("Escape");
      await help.waitFor({ state: "detached" });
      t.step("press g, then l");
      await page.keyboard.press("g"); await page.keyboard.press("l");
      await page.waitForURL("**/letters");
      await page.locator("main h1").first().waitFor();
      const theme0 = await page.evaluate(() => ["light", "sepia", "dark"].find((c) => document.documentElement.classList.contains(c)) ?? "");
      t.step("press t");
      await page.keyboard.press("t");
      const order = ["light", "sepia", "dark"]; const want = order[(order.indexOf(theme0) + 1) % 3];
      await until(() => page.evaluate((w) => document.documentElement.classList.contains(w), want), `the theme to move from ${theme0 || "?"} to ${want}`);
      t.step("press + (the = key)");
      const s0 = await page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue("--reading-scale").trim() || "1"));
      // the toast stays for 1.6 s only — on a busy machine a poll can miss it: the page itself notes every message the
      // moment it is drawn (a MutationObserver on the live regions), from before the key is pressed
      await page.evaluate(() => {
        window.__said = [];
        const note = () => { for (const el of document.querySelectorAll('[role="status"]')) { const s = (el.textContent ?? "").replace(/\s+/g, " ").trim(); if (s && !window.__said.includes(s)) window.__said.push(s); } };
        new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true });
      });
      await page.keyboard.press("=");
      await until(async () => Math.abs((await page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue("--reading-scale").trim() || "1"))) - (s0 + 0.05)) < 0.006, `reading scale ${(s0 + 0.05).toFixed(2)}`);
      const pct = Math.round((s0 + 0.05) * 100);
      const said = await until(async () => (await page.evaluate(() => window.__said ?? [])).find((s) => /Reading size \d+%/.test(s)), "the message “Reading size N%”", { timeout: 5000 }).catch(() => null);
      t.expect(said === `Reading size ${pct}%`, `the message “Reading size ${pct}%”`, said ? `“${said}”` : "no such message", "src/features/shell/Shortcuts.tsx");
      t.step("press . (zen), then Esc");
      await page.keyboard.press(".");
      await until(() => page.evaluate(() => document.documentElement.classList.contains("zen")), "zen mode (html.zen)");
      t.expect(await page.getByRole("button", { name: "Leave zen mode" }).isVisible(), "a “Leave zen mode” button", "none", "src/features/shell/Shortcuts.tsx");
      await page.keyboard.press("Escape");
      await until(() => page.evaluate(() => !document.documentElement.classList.contains("zen")), "zen mode to end on Esc");
      t.step(`open a letter, press u`);
      await t.go(`/letters/${letter.id}`, { wait: "main h1" });
      await page.keyboard.press("u");
      await page.waitForURL((u) => new URL(u).pathname === "/letters");
    },
  },
];
