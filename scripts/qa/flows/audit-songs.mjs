/* Audit build, package songs — what a reader of the songbook would notice if a fault of the audit came back: whose
 * English a stanza shows (A7a-01), the search and the place in the library kept through a song and Back (A7a-03,
 * A7a-04), the sing-along's keys and its one step of history (A7a-07, A7a-23), a stanza's link copied (A7a-23), the
 * ways between a verse, a song and a talk (A10b-05, A7a-18, A7a-26), the rāga and mood pages (A7a-29, A7a-13), and
 * the names in the lists (A7a-21, A7a-36). Every id comes from t.need("song") or from the files on disk
 * (public/index/songs/*.json and the song files of the mirror, only read), never written in here. */
import { SkipFlow, fold, heading, here, inView, nf, settledTally, until } from "./lib.mjs";

const PAGE = "src/features/songs/SongPage.tsx", STANZA = "src/features/songs/stanza.tsx", PARSE = "src/features/songs/parse.ts";
const LIB = "src/features/songs/SongsLibrary.tsx", LISTS = "src/features/songs/SongLists.tsx", PARTS = "src/features/songs/parts.tsx";
const SING = "src/features/songs/SingAlong.tsx", GEN = "scripts/build_songs.py";

const songsOf = (t) => t.index("public/index/songs/index.json")?.songs ?? [];
const fileOf = (t, id) => t.index(`public/corpus/stage3/songs/${id}.json`);
/** The words of a title as a reader types them: no diacritics, no punctuation. */
const typed = (s) => fold(s).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** The link of a song in a list (the A–Z rows link /songs/ID; a songbook's rows may add ?book=). */
const songLink = (page, id) => page.locator(`main a[href="/songs/${id}"], main a[href^="/songs/${id}?"]`).first();
const pathIs = (p) => (u) => new URL(u).pathname === p;

/* Whose English each stanza shows, from the files alone (the rule of src/features/songs/parse.ts, stanzaEnglish):
   "own" where the song file gives a translation of its own, else "prabhupada" where the first link that supplies the
   English resolves (songs/canon.json) to a verse file whose authority is Śrīla Prabhupāda's (songs/verse_authority.json),
   else "other". */
const OWN_EN = /^(?:Translation|Extended translation)(?:\s*\([^)\n]*\))?:/m;
function blocksOf(text) {
  const out = new Map(); let cur = null;
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const h = /^Stanza (\d+)\b/.exec(line);
    if (h) { cur = []; out.set(Number(h[1]), cur); } else if (cur) cur.push(line);
  }
  return new Map([...out].map(([n, lines]) => [n, lines.join("\n")]));
}
function englishOf(t, raw) {
  const canon = t.index("public/index/songs/canon.json") ?? {};
  const va = t.index("public/index/songs/verse_authority.json") ?? { codes: {}, verses: {} };
  const blocks = blocksOf(raw.full_chapter_text);
  return (raw.stanza_index ?? []).map((st) => {
    if (!blocks.has(st.stanza_number)) return "missing";
    if (OWN_EN.test(blocks.get(st.stanza_number))) return "own";
    const link = (st.canonical_links ?? []).find((l) => l.match === "both" || l.match === "translation");
    const verse = link ? canon[link.unit_id] : null;
    return verse && va.codes[va.verses[verse]]?.family === "SRILA_PRABHUPADA_PRIMARY" ? "prabhupada" : "other";
  });
}
/** A song whose English is all Śrīla Prabhupāda's translation of its verses, and one that mixes it with the song
 *  file's own reference translation (at least two stanzas of each). Only songs that link a verse can be either. */
function englishCases(t) {
  const idx = new Map(songsOf(t).map((s) => [s.id, s]));
  let whole = null, mixed = null;
  for (const [id] of t.index("public/index/songs/by_verse.json")?.songs ?? []) {
    const s = idx.get(id), raw = s && !s.dup ? fileOf(t, id) : null;
    if (!raw) continue;
    const e = englishOf(t, raw);
    if (e.length !== s.n) continue;
    const pp = e.filter((k) => k === "prabhupada").length, own = e.filter((k) => k === "own").length;
    if (!whole && pp === e.length && !OWN_EN.test(raw.full_chapter_text ?? "")) whole = { s, pp };
    if (!mixed && pp >= 2 && own >= 2 && pp + own === e.length) mixed = { s, pp, own };
    if (whole && mixed) break;
  }
  return { whole, mixed };
}
const OWN_LABEL = "Reference translation · translator unnamed", PP_LABEL = "Śrīla Prabhupāda’s translation ·";
/** The labels over the English of the stanzas (their text as written: the class `label` sets them in capitals). */
const stanzaLabels = (page) => page.locator('main section[id^="st"] .label').evaluateAll((els) => els.map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim()));
const headlineOf = async (page) => ((await page.locator("main p").filter({ hasText: /^English: / }).first().textContent({ timeout: 1000 }).catch(() => null)) ?? "").trim();

export default [
  {
    id: "audit-songs-english", rows: ["13.4"], timeout: 120,
    title: "A7a-01 — whose English: a song wholly in Śrīla Prabhupāda’s translation of its verses says so, and a song that mixes it with a reference translation counts each, stanza by stanza",
    async run(t) {
      const { page } = t;
      const { whole, mixed } = englishCases(t);
      if (!whole && !mixed) throw new SkipFlow("no song links its stanzas to verses of Śrīla Prabhupāda’s translation (songs/by_verse.json)");
      if (whole) {
        const { s, pp } = whole;
        const want = `English: Śrīla Prabhupāda’s translation of the linked ${pp === 1 ? "verse" : "verses"}`;
        await t.go(`/songs/${s.id}`, { wait: "main h1" });
        await heading(page, (x) => fold(x).includes(fold(s.t)), `the song “${s.t}”`);
        const line = await until(async () => { const h = await headlineOf(page); return h === want ? h : null; }, `the line “${want}” under the title of ${s.id}`, { timeout: 15_000 })
          .catch(async () => headlineOf(page));
        t.expect(line === want, `“${want}” (each of its ${s.n} stanzas takes its English from a verse file of Śrīla Prabhupāda’s translation)`, line || "no line on the English", PARSE);
        const labels = await until(async () => { const l = await stanzaLabels(page); return l.filter((x) => x.startsWith(PP_LABEL)).length >= s.n ? l : null; }, `${s.n} stanzas labelled “${PP_LABEL} …”`, { timeout: 25_000 })
          .catch(async () => stanzaLabels(page));
        t.expect(labels.filter((x) => x.startsWith(PP_LABEL)).length === s.n, `${s.n} labels “${PP_LABEL} …”, one per stanza`, labels.filter((x) => x.startsWith(PP_LABEL)).length, STANZA);
        t.expect(!labels.includes(OWN_LABEL), `no stanza of ${s.id} labelled “${OWN_LABEL}”`, labels.filter((x) => x === OWN_LABEL).length, STANZA);
      }
      if (mixed) {
        const { s, pp, own } = mixed;
        const groups = [[pp, `in Śrīla Prabhupāda’s translation of the linked ${pp === 1 ? "verse" : "verses"}`], [own, "in a reference translation, translator unnamed — not by Śrīla Prabhupāda"]].sort((a, b) => b[0] - a[0]);
        const want = `English: ${groups.map(([n, w]) => `${n} ${n === 1 ? "stanza" : "stanzas"} ${w}`).join("; ")}`;
        await t.go(`/songs/${s.id}`, { wait: "main h1" });
        await heading(page, (x) => fold(x).includes(fold(s.t)), `the song “${s.t}”`);
        const line = await until(async () => { const h = await headlineOf(page); return h === want ? h : null; }, `the line “${want}”`, { timeout: 15_000 })
          .catch(async () => headlineOf(page));
        t.expect(line === want, `“${want}” (from the song file and the verse files)`, line || "no line on the English", PARSE);
        const labels = await until(async () => { const l = await stanzaLabels(page); return l.filter((x) => x.startsWith(PP_LABEL)).length >= pp ? l : null; }, `${pp} stanzas labelled “${PP_LABEL} …”`, { timeout: 25_000 })
          .catch(async () => stanzaLabels(page));
        const n = { pp: labels.filter((x) => x.startsWith(PP_LABEL)).length, own: labels.filter((x) => x === OWN_LABEL).length };
        t.expect(n.pp === pp && n.own === own, `${pp} stanzas labelled “${PP_LABEL} …” and ${own} “${OWN_LABEL}”`, `${n.pp} and ${n.own}`, STANZA);
      }
    },
  },
  {
    id: "audit-songs-search-kept", rows: ["13.2"], timeout: 90,
    title: "A7a-03, A7a-04 — the library's search stays in the address through a song, Back and a reload; Back returns to the same place in the list",
    async run(t) {
      const { page } = t; const s = t.need("song");
      const titles = new Map(songsOf(t).map((x) => [x.id, x.t]));
      const words = typed(s.title);
      // the count of the whole list (songs/index.json): the filtered count is read once it has left it — on a busy
      // machine the list may still show every song for a moment after the words are typed
      const all = songsOf(t).length;
      await t.go("/songs?by=az", { wait: "main h1" });
      const box = page.getByPlaceholder("Title, first line or author…");
      t.step(`search “${words}”`);
      await box.fill(words);
      await page.waitForURL((u) => new URL(u).searchParams.get("q") === words);
      const n0 = await settledTally(page, "song", { not: all });
      t.step(`open “${s.title}”`);
      await songLink(page, s.id).click();
      await page.waitForURL(pathIs(`/songs/${s.id}`));
      await heading(page, (x) => fold(x).includes(fold(s.title)), `the song “${s.title}”`);
      t.step("Back");
      await page.goBack();
      await page.waitForURL(pathIs("/songs"));
      t.expect(new URL(page.url()).searchParams.get("q") === words, `“${words}” still in the address after Back`, here(page), LIB);
      await until(async () => (await box.inputValue()) === words, `“${words}” in the search box after Back`);
      const n1 = await settledTally(page, "song", { not: all });
      t.expect(n1 === n0, `the same ${nf(n0)} results after Back`, n1, LIB);
      t.step("reload");
      await page.reload({ waitUntil: "domcontentloaded" });
      await box.waitFor();
      await until(async () => (await box.inputValue()) === words, `“${words}” in the search box after a reload`);
      const n2 = await settledTally(page, "song", { not: all });
      t.expect(n2 === n0, `the same ${nf(n0)} results after a reload`, n2, LIB);

      t.step("the whole list, scrolled far down");
      await t.go("/songs?by=az", { wait: 'main a[href^="/songs/SONG_"]' });
      // scrolled as a reader scrolls (the wheel): the page's own return to a place kept for this address earlier in the
      // session (a load counts as a return) gives way to the reader at once, as it does to a finger or a key
      await page.mouse.move(180, 420);
      const target = await until(async () => {
        if (await page.evaluate(() => window.scrollY) < 5000) { await page.mouse.wheel(0, 1500); return null; }
        return page.evaluate(() => {
          for (const a of document.querySelectorAll('main a[href^="/songs/SONG_"]')) { const r = a.getBoundingClientRect(); if (r.top > 140 && r.bottom < window.innerHeight - 40) return a.getAttribute("href"); }
          return null;
        });
      }, "a song of the list on screen after scrolling down", { every: 300 });
      const y1 = await page.evaluate(() => Math.round(window.scrollY));
      if (y1 < 1000) throw new SkipFlow(`the list is too short to scroll (${y1} px)`);
      const tid = target.split(/[?#]/)[0].slice("/songs/".length);
      t.step(`open ${titles.get(tid) ?? tid}, ${nf(y1)} px down the list`);
      await page.locator(`main a[href="${target}"]`).first().click();
      await page.waitForURL(pathIs(`/songs/${tid}`));
      await heading(page, (x) => fold(x).includes(fold(titles.get(tid) ?? "")), `the song ${tid}`);
      t.step("Back");
      await page.goBack();
      await page.waitForURL(pathIs("/songs"));
      const y2 = await until(async () => { const y = await page.evaluate(() => Math.round(window.scrollY)); return Math.abs(y - y1) <= 40 ? { y } : null; }, `the list back at ${nf(y1)} px`, { timeout: 8000 })
        .then((r) => r.y, async () => page.evaluate(() => Math.round(window.scrollY)));
      t.expect(Math.abs(y2 - y1) <= 40, `the list back at its place (${nf(y1)} px)`, `${nf(y2)} px`, PARTS);
    },
  },
  {
    id: "audit-songs-singalong-keys", rows: ["13.3"], desktop: true,
    title: "A7a-07, A7a-23 — sing-along: Space and the arrows move the current stanza; Esc closes it, and one Back then leaves the song",
    async run(t) {
      const { page } = t; const s = t.need("song");
      await t.go(`/songs?by=az&q=${encodeURIComponent(typed(s.title))}`, { wait: "main h1" });
      const link = songLink(page, s.id);
      await link.waitFor();
      t.step(`open “${s.title}”`);
      await link.click();
      await page.waitForURL(pathIs(`/songs/${s.id}`));
      await heading(page, (x) => fold(x).includes(fold(s.title)), `the song “${s.title}”`);
      t.step("Sing along");
      await page.locator("main").getByRole("button", { name: /Sing along/ }).first().click();
      const dlg = page.getByRole("dialog", { name: /^Sing along: / });
      await dlg.waitFor();
      const cur = async () => (await dlg.locator('[data-sing-stanza][aria-current="true"]').first().getAttribute("data-sing-stanza", { timeout: 500 }).catch(() => null));
      const first = await until(cur, "a current stanza in the sing-along view");
      const order = await dlg.locator("[data-sing-stanza]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sing-stanza")));
      const i = order.indexOf(first);
      if (i < 0 || i + 2 >= order.length) throw new SkipFlow(`the song has too few stanzas after stanza ${first}`);
      for (const [key, want] of [["Space", order[i + 1]], ["ArrowDown", order[i + 2]], ["ArrowUp", order[i + 1]]]) {
        t.step(key);
        await page.keyboard.press(key);
        const now = await until(async () => { const c = await cur(); return c === want ? c : null; }, `stanza ${want} current after ${key}`, { timeout: 5000 }).catch(cur);
        t.expect(now === want, `stanza ${want} current after ${key}`, `stanza ${now}`, SING);
      }
      t.step("Esc");
      await page.keyboard.press("Escape");
      await dlg.waitFor({ state: "detached" });
      await page.waitForURL((u) => !new URL(u).searchParams.has("sing"));
      t.expect(new URL(page.url()).pathname === `/songs/${s.id}`, "the song page after Esc", here(page), PAGE);
      t.step("Back, once");
      await page.goBack();
      await page.waitForURL(pathIs("/songs"), { timeout: 8000 }).catch(() => {});
      t.expect(new URL(page.url()).pathname === "/songs", "one Back after the sing-along leaves the song for the list", here(page), PAGE);
    },
  },
  {
    id: "audit-songs-copy-link", rows: ["13.3", "9.3"], permissions: ["clipboard-read", "clipboard-write"],
    title: "A7a-23 — a stanza's link is copied: “Link copied”, and the clipboard holds the address of that stanza",
    async run(t) {
      const { page } = t; const s = t.need("song");
      const n = Math.min(2, s.stanzas);
      await t.go(`/songs/${s.id}`, { wait: `main section#st${n}` });
      t.step(`Copy the link to stanza ${n}`);
      const btn = page.getByRole("button", { name: `Copy the link to stanza ${n}`, exact: true });
      await btn.click();
      await page.locator(`main section#st${n} [role="status"]`).filter({ hasText: "Link copied" }).waitFor({ timeout: 5000 });
      const got = await page.evaluate(() => navigator.clipboard.readText());
      const want = `${new URL(page.url()).origin}/songs/${s.id}#st${n}`;
      t.expect(got === want, want, got, STANZA);
    },
  },
  {
    id: "audit-songs-verse-links", rows: ["13.3", "1.1"], timeout: 90,
    title: "A10b-05 — a verse page names the song stanzas that are that verse (“Sung as …”, “Rendered in song in …”); the link opens the stanza, which names the verse again",
    async run(t) {
      const { page } = t;
      const bv = t.index("public/index/songs/by_verse.json");
      const idx = new Map(songsOf(t).map((s) => [s.id, s]));
      const pick = (kinds) => {
        for (const [vid, rows] of Object.entries(bv?.verses ?? {})) {
          for (const [i, n, k] of rows) { const [sid, title] = bv.songs[i] ?? []; if (kinds.includes(k) && idx.has(sid) && !idx.get(sid).dup) return { vid, sid, title, n, k }; }
        }
        return null;
      };
      const cases = [pick(["b", "l"]), pick(["t"])].filter(Boolean);
      if (!cases.length) throw new SkipFlow("public/index/songs/by_verse.json links no verse to a song");
      for (const c of cases) {
        const words = c.k === "t" ? "Rendered in song in" : "Sung as";
        await t.go(`/verse/${c.vid}`, { wait: 'aside[aria-label="This verse in the songs"]' });
        const aside = page.locator('aside[aria-label="This verse in the songs"]');
        const link = aside.locator(`a[href="/songs/${c.sid}#st${c.n}"]`);
        t.expect(await link.count() === 1, `a link to stanza ${c.n} of ${c.title} on the page of ${c.vid} (songs/by_verse.json)`, (await aside.innerText()).slice(0, 200), "src/features/songs/VerseInSongs.tsx");
        const line = (await link.locator("xpath=..").innerText()).replace(/\s+/g, " ").trim();
        t.expect(line.startsWith(`${words} stanza ${c.n} of `), `the line “${words} stanza ${c.n} of ${c.title}”`, line, "src/features/songs/VerseInSongs.tsx");
        t.step(`open stanza ${c.n} of ${c.title}`);
        await link.click();
        await page.waitForURL((u) => new URL(u).pathname === `/songs/${c.sid}` && new URL(u).hash === `#st${c.n}`);
        await page.locator(`main section#st${c.n}`).waitFor();
        await until(() => inView(page, `section#st${c.n}`, { minTop: -10, maxFrac: 0.6 }), `stanza ${c.n} at the top of the screen`, { timeout: 8000 });
        const back = page.locator(`main section#st${c.n}`).locator(`[data-verse="${c.vid}"], a[href="/verse/${c.vid}"]`);
        await until(async () => (await back.count()) > 0, `stanza ${c.n} of ${c.sid} names ${c.vid} again, as a link`, { timeout: 15_000 });
      }
    },
  },
  {
    id: "audit-songs-talk-links", rows: ["13.3", "11.5"], timeout: 90,
    title: "A7a-18, A7a-26 — a song links the talk in which Śrīla Prabhupāda speaks on it, and the talk links back to the song",
    async run(t) {
      const { page } = t;
      const p = t.index("public/index/songs/purports.json");
      const idx = new Map(songsOf(t).map((s) => [s.id, s]));
      const pick = Object.entries(p?.songs ?? {}).find(([sid, v]) => idx.has(sid) && !idx.get(sid).dup && (v.talks ?? []).some((x) => p.talks[x]));
      if (!pick) throw new SkipFlow("public/index/songs/purports.json names no talk for a song of the index");
      const [sid, v] = pick; const tid = v.talks.find((x) => p.talks[x]); const title = idx.get(sid).t;
      await t.go(`/songs/${sid}`, { wait: "#song-talks" });
      const link = page.locator(`section[aria-labelledby="song-talks"] a[href="/lectures/${tid}"]`);
      t.expect(await link.count() === 1, `a link to the talk ${tid} under “Śrīla Prabhupāda on this song” (songs/purports.json)`, await link.count(), PAGE);
      t.step(`open the talk “${p.talks[tid].t}”`);
      await link.click();
      await page.waitForURL(pathIs(`/lectures/${tid}`));
      const aside = page.locator('aside[aria-label="The song this talk is about"]');
      await aside.waitFor({ timeout: 20_000 });
      const back = aside.locator(`a[href="/songs/${sid}"], a[href^="/songs/${sid}#"]`).first();
      t.expect(await back.count() === 1, `the talk links back to “${title}”`, (await aside.innerText()).slice(0, 200), "src/features/songs/TalkSongs.tsx");
      t.step("back to the song by that link");
      await back.click();
      await page.waitForURL(pathIs(`/songs/${sid}`));
      await heading(page, (x) => fold(x).includes(fold(title)), `the song “${title}”`);
    },
  },
  {
    id: "audit-songs-ragas", rows: ["13.2"], timeout: 120,
    title: "A7a-29, A7a-13 — every rāga has its page with the number of its songs; a song links its rāga; a mood has its page; an unknown rāga or mood says so",
    async run(t) {
      const { page } = t;
      const ragas = t.index("public/index/songs/ragas.json") ?? [], moods = t.index("public/index/songs/moods.json") ?? [];
      if (!ragas.length) throw new SkipFlow("public/index/songs/ragas.json is empty");
      const xOfY = async () => ((await page.locator("main [aria-live]").filter({ hasText: /^\s*[\d,]+ of [\d,]+\s*$/ }).first().innerText({ timeout: 1000 }).catch(() => "")) ?? "").split(" of ").map((x) => Number(x.replace(/\D/g, "")));
      await t.go("/songs/ragas", { wait: "main h1" });
      await heading(page, /^Rāgas$/, "the list of rāgas");
      const [a0, b0] = await until(async () => { const v = await xOfY(); return v[1] ? v : null; }, "the “x of y” line of the rāgas");
      t.expect(a0 === ragas.length && b0 === ragas.length, `${ragas.length} of ${ragas.length} rāgas (songs/ragas.json)`, `${a0} of ${b0}`, LISTS);
      const links = await page.locator('main a[href^="/songs/ragas/"]').count();
      t.expect(links === ragas.length, `a link for each of the ${ragas.length} rāgas`, links, LISTS);
      const r = ragas[0];
      t.step(`open ${r.name}`);
      await page.locator(`main a[href="/songs/ragas/${encodeURIComponent(r.id)}"]`).first().click();
      await page.waitForURL(pathIs(`/songs/ragas/${encodeURIComponent(r.id)}`));
      await heading(page, (x) => fold(x) === fold(r.name), `the page of ${r.name}`);
      const [a1, b1] = await until(async () => { const v = await xOfY(); return v[1] ? v : null; }, `the “x of y” line of ${r.name}`);
      t.expect(a1 === r.songs && b1 === r.songs, `${r.songs} of ${r.songs} songs in ${r.name} (songs/ragas.json)`, `${a1} of ${b1}`, LISTS);
      const song = songsOf(t).find((s) => s.raga === r.name && !s.dup);
      if (song) {
        await t.go(`/songs/${song.id}`, { wait: "main h1" });
        const chip = page.locator(`main a[href="/songs/ragas/${encodeURIComponent(r.id)}"]`);
        await chip.first().waitFor({ timeout: 10_000 }).catch(() => {});
        t.expect(await chip.count() > 0, `“${song.t}” links its rāga ${r.name}`, "no link", PAGE);
      }
      if (moods.length) {
        const m = moods[0];
        await t.go(`/songs/moods/${encodeURIComponent(m.id)}`, { wait: "main h1" });
        await heading(page, (x) => fold(x) === fold(m.name), `the page of the mood ${m.name}`);
        const [a2, b2] = await until(async () => { const v = await xOfY(); return v[1] ? v : null; }, `the “x of y” line of ${m.name}`);
        t.expect(a2 === m.songs && b2 === m.songs, `${m.songs} of ${m.songs} songs in the mood ${m.name} (songs/moods.json)`, `${a2} of ${b2}`, LISTS);
      }
      for (const [path, thing, back] of [["/songs/ragas/no-such-raga", "Rāga", "/songs/ragas"], ["/songs/moods/no-such-mood", "Mood", "/songs?by=az"]]) {
        await t.go(path, { wait: "main h1" });
        await heading(page, `${thing} not found`, `“${thing} not found” on ${path}`);
        t.expect(await page.locator(`main a[href="${back}"]`).count() > 0, `a way back to ${back}`, "none", LISTS);
      }
    },
  },
  {
    id: "audit-songs-names", rows: ["13.2", "13.3"],
    title: "A7a-21, A7a-36 — the list by first line tells the “hari he” songs apart; no title or subtitle shows the file prefix “Song_”",
    async run(t) {
      const { page } = t; const songs = songsOf(t);
      const CALL = /^(hari he|radhe|bhai-?re|gurudev)[\s!.,]*$/;
      const lone = songs.filter((s) => s.first && CALL.test(fold(s.first).trim()));
      t.expect(!lone.length, "no first line in the index that is only an opening call (songs/index.json)", lone.slice(0, 3).map((s) => `${s.id}: ${s.first}`).join(" · "), GEN);
      if (songs.some((s) => /^hari he\b/.test(fold(s.first ?? "")))) {
        await t.go(`/songs?by=az&sort=first&q=${encodeURIComponent("hari he")}`, { wait: 'main a[href^="/songs/SONG_"]' });
        await settledTally(page, "song", { not: songs.length });
        const firsts = await page.locator('main a[href^="/songs/SONG_"] span.font-serif.italic').evaluateAll((els) => els.map((e) => (e.textContent ?? "").trim()));
        const bare = firsts.filter((x) => CALL.test(fold(x)));
        t.expect(firsts.length > 0 && !bare.length, "each first line in the list reads on past “hari he”", firsts.length ? bare.slice(0, 3).join(" · ") : "no first line shown", PARTS);
      }
      let prefixed = null;
      for (const s of songs) { if (/^Song_/.test(String(fileOf(t, s.id)?.song_profile?.subtitle ?? "").trim())) { prefixed = s; break; } }
      if (!prefixed) { t.step("(no song file has a subtitle with the prefix “Song_”)"); return; }
      await t.go(`/songs/${prefixed.id}`, { wait: "main h1" });
      await heading(page, (x) => fold(x).includes(fold(prefixed.t)), `the song “${prefixed.t}”`);
      const text = await page.locator("main").innerText();
      t.expect(!/Song_/.test(text), `no “Song_” on the page of ${prefixed.id}, whose file's subtitle begins with it`, text.match(/.{0,30}Song_.{0,30}/)?.[0], PAGE);
      await t.go(`/songs?by=az&q=${encodeURIComponent(typed(prefixed.t))}`, { wait: 'main a[href^="/songs/SONG_"]' });
      const list = await page.locator("main").innerText();
      t.expect(!/Song_/.test(list), "no “Song_” in the library's list", list.match(/.{0,30}Song_.{0,30}/)?.[0], GEN);
    },
  },
];
