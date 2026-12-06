/* Section 13 of the feature tracker — songs: the song page, its stanza addresses and the sing-along view; a song found
 * by its title in the jump palette. */
import { SkipFlow, fold, heading, inView, nf, num, until } from "./lib.mjs";

const SONG = "src/features/songs/SongPage.tsx";

export default [
  {
    id: "13.3-singalong", rows: ["13.3"], title: "Sing-along: opens from the song page and from ?sing=1, the text grows, it closes",
    async run(t) {
      const { page } = t; const s = t.need("song");
      await t.go(`/songs/${s.id}`, { wait: "main h1" });
      t.step("Sing along");
      await page.locator("main").getByRole("button", { name: /Sing along/ }).or(page.locator("main").getByRole("link", { name: /Sing along/ })).first().click();
      await page.waitForURL(/[?&]sing=1/);
      const dlg = page.getByRole("dialog", { name: /^Sing along: / });
      await dlg.waitFor();
      const text = dlg.locator(":scope > div").nth(1);
      const size = () => text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      const s0 = await size();
      t.step("Larger text");
      await dlg.getByRole("button", { name: "Larger text" }).click();
      await until(async () => (await size()) > s0, "the lyrics to grow");
      await dlg.getByRole("button", { name: "Smaller text" }).click();
      await until(async () => Math.abs((await size()) - s0) < 0.5, "the lyrics back to their size");
      if (s.first) {
        const words = fold(s.first).replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3).slice(0, 3);
        const body = fold(await dlg.innerText()).replace(/[^a-z ]/g, " ");
        t.expect(words.every((w) => body.includes(w)), `the first line “${s.first}” in the sing-along view`, body.slice(0, 120), SONG);
      }
      t.step("Close the sing-along view");
      await dlg.getByRole("button", { name: "Close the sing-along view" }).click();
      await dlg.waitFor({ state: "detached" });
      t.expect(!/[?&]sing=1/.test(page.url()), "?sing=1 gone from the address", page.url(), SONG);
      t.step("open the address with ?sing=1");
      await t.go(`/songs/${s.id}?sing=1`, { wait: null });
      await dlg.waitFor({ timeout: 15_000 });
      t.step("Esc");
      await page.keyboard.press("Escape");
      await dlg.waitFor({ state: "detached" });
    },
  },
  {
    id: "13.3-stanza", rows: ["13.3", "9.3"], title: "Stanza addresses: #st3 opens the song at stanza 3; each stanza links to itself",
    async run(t) {
      const { page } = t; const s = t.need("song");
      const n = Math.min(3, s.stanzas);
      await t.go(`/songs/${s.id}#st${n}`, { wait: `main section#st${n}`, state: "attached" });
      await until(() => inView(page, `section#st${n}`, { minTop: -10, maxFrac: 0.6 }), `stanza ${n} at the top of the screen`, { timeout: 8000 });
      const links = await page.locator('main a[aria-label^="Stanza "][aria-label$="(link)"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      t.expect(links.length === s.stanzas, `a link for each of the ${s.stanzas} stanzas (songs/index.json)`, links.length, SONG);
      t.expect(links.every((h, i) => h === `#st${i + 1}`), "links #st1, #st2, … in order", links.slice(0, 4).join(" "), SONG);
    },
  },
  {
    id: "13.5-palette-song", rows: ["13.5", "1.3"], title: "Jump palette: a song's title finds the song",
    async run(t) {
      const { page } = t; const s = t.need("song");
      await t.go("/", { wait: "main h1" });
      await page.keyboard.press("Control+k");
      const input = page.getByPlaceholder(/^Search the teachings, or jump/);
      await input.waitFor();
      const typed = fold(s.title);
      t.step(`type “${typed}”`);
      await input.fill(typed);
      const row = page.locator(`[cmdk-item][data-value="song:${s.id}"]`);
      await row.waitFor({ timeout: 10_000 });
      t.step("choose it");
      await row.click();
      await page.waitForURL(`**/songs/${s.id}`);
      await heading(page, s.title, `the page of “${s.title}”`);
    },
  },
  {
    id: "13.2-browse", rows: ["13.2", "11.1"], title: "Songbook and author pages: the number of songs matches the index, a filter finds one song, its author's page lists all of theirs",
    async run(t) {
      const { page } = t;
      const books = t.index("public/index/songs/books.json") ?? [], idx = t.index("public/index/songs/index.json")?.songs ?? [], authors = t.index("public/index/songs/authors.json") ?? [];
      const byId = new Map(idx.map((x) => [x.id, x]));
      const b = books.filter((x) => (x.chapters?.length ?? 0) > 1 && x.songs.length >= 20 && x.songs.length <= 120).sort((x, y) => y.songs.length - x.songs.length)[0];
      if (!b) throw new SkipFlow("no songbook with sections and 20–120 songs in the index");
      const LISTS = "src/features/songs/SongLists.tsx";
      const counter = page.locator("main [aria-live]").filter({ hasText: /^\s*[\d,]+ of [\d,]+\s*$/ }).first();
      const shown = async () => ((await counter.innerText().catch(() => "")) ?? "").split(" of ").map(num);
      await t.go("/songs?by=books", { wait: "main h1" });
      t.step(`open the songbook “${b.title}”`);
      await page.locator(`main a[href="/songs/books/${b.id}"]`).first().click();
      await page.waitForURL(`**/songs/books/${b.id}`);
      await heading(page, (s) => fold(s) === fold(b.title), `the page of “${b.title}”`);
      const [x0, y0] = await until(async () => { const v = await shown(); return v[1] ? v : null; }, "the “x of y” line of the songbook");
      t.expect(x0 === b.songs.length && y0 === b.songs.length, `${nf(b.songs.length)} of ${nf(b.songs.length)} songs (songs/books.json)`, `${x0} of ${y0}`, LISTS);
      const sid = b.songs[b.songs.length - 1][1], song = byId.get(sid);
      // two files of the same generator (scripts/build_songs.py) that disagree are a fault, not a reason to stop quietly
      t.expect(!!song, `${sid}, the last song of ${b.id} in songs/books.json, also in songs/index.json`, "not there", "scripts/build_songs.py");
      t.step(`filter the songbook by “${song.t}”`);
      await page.getByPlaceholder("Filter this songbook…").fill(song.t);
      const [x1] = await until(async () => { const v = await shown(); return v[0] < y0 ? v : null; }, "fewer songs shown");
      t.expect(x1 >= 1, `at least the one song “${song.t}”`, x1, LISTS);
      const link = page.locator(`main a[href^="/songs/${sid}"]`).first();
      await link.waitFor({ timeout: 8000 });
      t.step("open it");
      await link.click();
      await page.waitForURL((u) => new URL(u).pathname === `/songs/${sid}`);
      await heading(page, (s) => fold(s).includes(fold(song.t)), `the song “${song.t}”`);
      const a = authors.find((x) => x.id === song.aid);
      if (!a) { t.step("(the song names no author in the index)"); return; }
      t.step(`open the author ${a.name}`);
      await page.locator(`main a[href="/songs/authors/${a.id}"]`).first().click();
      await page.waitForURL(`**/songs/authors/${a.id}`);
      await heading(page, (s) => s !== song.t && !fold(s).includes(fold(song.t)), `the page of ${a.name}`);
      const [x2, y2] = await until(async () => { const v = await shown(); return v[1] ? v : null; }, "the “x of y” line of the author");
      t.expect(x2 === a.songs && y2 === a.songs, `${nf(a.songs)} of ${nf(a.songs)} songs by ${a.name} (songs/authors.json)`, `${x2} of ${y2}`, LISTS);
    },
  },
];
