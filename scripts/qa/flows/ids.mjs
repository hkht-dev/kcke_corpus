/* Real ids for the flows, taken from the generated indexes on disk (public/index, public/kg) — never hard-coded, so
 * that a flow keeps working when the data changes. Each pick says why it was chosen; `null` means "no suitable item in
 * this data", and the flows that need it report "skip". The served build reads the same folders (scripts/qa/serve.mjs). */
import fs from "node:fs";
import path from "node:path";

export function loadIds(ROOT) {
  const read = (rel) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); } catch { return null; } };
  const idx = (p) => read(`public/index/${p}`);
  const out = {};
  const lectures = idx("lectures.json") ?? [], letters = idx("letters.json") ?? [], people = idx("people.json") ?? [];
  const lecById = new Map(lectures.map((l) => [l.id, l]));
  const cites = idx("citecounts.json") ?? {};
  const shardOf = (id) => { const p = id.split("_"); return p[0] === "SB" || p[0] === "CC" ? `${p[0]}_${p[1]}` : p[0]; };
  const xrefCache = new Map();
  const xref = (id) => { const s = shardOf(id); if (!xrefCache.has(s)) xrefCache.set(s, idx(`xref/${s}.json`) ?? {}); return xrefCache.get(s)[id] ?? []; };
  const chapterOf = (id) => { const p = id.split("_"); return p[0] === "ISO" || p[0] === "NOI" ? p[0] : p.slice(0, -1).join("_"); };
  const chCache = new Map();
  const chapter = (key) => { if (!chCache.has(key)) chCache.set(key, idx(`verses/ch/${key}.json`)); return chCache.get(key); };

  /* A Bhagavad-gītā verse that talks cite at a numbered segment, with a verse after it in its chapter: the verse hub,
     the layers, the arrow keys, word-for-word and the stage 4 marker all use it. Most cited first. */
  const bg = Object.entries(cites).filter(([id]) => id.startsWith("BG_")).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  for (const id of bg) {
    const talks = xref(id).filter(([k, src, seg]) => k === "L" && seg != null && lecById.has(src));
    const ch = chapter(chapterOf(id));
    const i = ch?.verses?.findIndex((v) => v.id === id) ?? -1;
    if (talks.length >= 3 && i >= 0 && i < ch.verses.length - 1) { out.verse = { id, next: ch.verses[i + 1].id, chapter: ch.key, talks: new Set(talks.map((t) => t[1])).size }; break; }
  }

  /* A verse whose purport cites another verse that is in the corpus (the purport link opens the side panel). */
  for (const id of bg.slice(0, 200)) {
    const by = xref(id).find(([k, src]) => k === "V" && src !== id && /^(BG|SB|CC|ISO|NOI)_/.test(src));
    if (by) { out.purport = { id: by[1], cites: id }; break; }
  }

  /* The longest chapter of the Bhagavad-gītā (one scroll, position kept). */
  const toc = idx("verses/toc/BG.json");
  const divs = (toc?.groups ?? []).flatMap((g) => g.divisions ?? []);
  const longest = divs.reduce((a, d) => (!a || d.count > a.count ? d : a), null);
  if (longest) { const ch = chapter(longest.key); if (ch?.verses?.length > 12) out.chapter = { key: ch.key, book: ch.book ?? "BG", verses: ch.verses.map((v) => v.id) }; }

  /* A dated talk with many segments, not a second copy of a recording. */
  const talk = lectures.filter((l) => l.d && l.ns >= 8 && !l.dupOf && l.wc > 3000).sort((a, b) => b.ns - a.ns)[Math.floor(lectures.length / 400)] ?? lectures.find((l) => l.ns >= 4);
  if (talk) out.talk = { id: talk.id, segments: talk.ns, title: talk.t };
  /* Talks that cite verses in their text (the side panel from a transcript). */
  out.citingTalks = lectures.filter((l) => l.d && !l.dupOf && (l.refs?.length ?? 0) >= 3 && l.wc < 9000).slice(0, 6).map((l) => l.id);
  /* Letters that cite a verse (the side panel from a letter). */
  out.citingLetters = letters.filter((l) => l.d && (l.refs?.length ?? 0) >= 2 && l.wc > 250 && l.wc < 3000).slice(0, 6).map((l) => l.id);
  /* A plain dated letter (reading time). */
  const letter = letters.find((l) => l.d && l.wc > 400 && l.wc < 2000);
  if (letter) out.letter = { id: letter.id, to: letter.to };

  /* Book chapters that cite verses (the side panel from a prose chapter). */
  const books = idx("books.json") ?? [];
  const chapterBook = new Map(books.flatMap((b) => b.chapters.map((c) => [c.id, b.code])));
  const proseCiting = [];
  for (const id of bg.slice(0, 120)) for (const [k, src] of xref(id)) if (k === "B" && chapterBook.has(src) && !proseCiting.includes(src)) proseCiting.push(src);
  out.citingProse = proseCiting.slice(0, 6).map((stem) => ({ code: chapterBook.get(stem), stem }));

  /* A day with talks and letters, and a date that has a talk (the palette's date jump). */
  const days = idx("days.json") ?? {};
  const busy = Object.entries(days).filter(([, v]) => (v.L?.length ?? 0) >= 2 && (v.T?.length ?? 0) >= 1).sort((a, b) => a[0].localeCompare(b[0]));
  const day = busy[Math.floor(busy.length / 2)];
  if (day) out.day = { date: day[0], talks: day[1].L.length, letters: day[1].T.length, ids: [...day[1].L, ...day[1].T] };

  /* A person with letters and talks. The page counts every letter id and every talk id except the second file of a
     recording that is already listed (src/features/letters/PersonPage.tsx). */
  const person = people.filter((p) => p.letters >= 8 && p.talks >= 8).sort((a, b) => (b.letters + b.talks) - (a.letters + a.talks))[2];
  if (person) {
    const rec = idx(`people/${person.slug}.json`);
    if (rec) {
      const listed = new Set(rec.lectureIds ?? []);
      const talks = (rec.lectureIds ?? []).filter((id) => { const t = lecById.get(id); return !(t?.dupOf && listed.has(t.dupOf)); }).length;
      out.person = { slug: person.slug, name: rec.name, letters: (rec.letterIds ?? []).length, talks };
    }
  }

  /* Years: the year with most talks (time lens), the year with most questions (Q&A), letter years. */
  const stats = idx("stats.json");
  const talkYears = Object.entries(stats?.byYear ?? {}).filter(([, v]) => v.lectures > 0).sort((a, b) => b[1].lectures - a[1].lectures);
  if (talkYears.length) {
    const y = talkYears[Math.min(2, talkYears.length - 1)][0];
    // the talks list counts each recording once and puts a talk in its year by its date (or its known year)
    const inYear = lectures.filter((l) => !l.dupOf && (l.d ? l.d.slice(0, 4) : (l.dp ?? "").slice(0, 4)) === y);
    const dated = lectures.filter((l) => !l.dupOf && l.d && l.d.slice(0, 4) === y);
    out.lensYear = { year: y, talks: inYear.length, datedTalks: dated.length, allTalks: lectures.filter((l) => !l.dupOf).length };
  }
  const letterYears = {};
  for (const l of letters) { const y = (l.d ?? l.dp)?.slice(0, 4); if (y) letterYears[y] = (letterYears[y] ?? 0) + 1; }
  const ly = Object.entries(letterYears).sort((a, b) => b[1] - a[1])[1];
  if (ly) out.letterYear = { year: ly[0], dated: ly[1], total: letters.length };
  const qa = idx("qa/index.json");
  if (qa?.years) { const y = Object.entries(qa.years).sort((a, b) => b[1] - a[1])[3] ?? Object.entries(qa.years)[0]; out.qa = { year: y[0], count: y[1], total: qa.total }; }

  /* A word of the dictionary that occurs in several verses, a first line of the śloka index. */
  const dictD = idx("dict/d.json");
  if (dictD?.dharma) out.word = { word: "dharma", verses: dictD.dharma.v?.length ?? 0 };
  else { const w = Object.entries(dictD ?? {}).sort((a, b) => (b[1].n ?? 0) - (a[1].n ?? 0))[0]; if (w) out.word = { word: w[0], verses: w[1].v?.length ?? 0 }; }
  const sl = idx("slokas/k.json") ?? idx("slokas/a.json");
  if (sl?.length) {
    const fl = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    // a first line that is not a speaker line, whose folded first three words are not shared with another line
    const keyOf = (s) => fl(s).split(/\s+/).slice(0, 3).join(" ");
    const seen = new Map(); for (const [line] of sl) seen.set(keyOf(line), (seen.get(keyOf(line)) ?? 0) + 1);
    const pick = sl.find(([line, id]) => /^BG_/.test(id) && !/uvaca/.test(fl(line)) && seen.get(keyOf(line)) === 1 && line.split(/\s+/).length >= 3);
    if (pick) out.sloka = { line: pick[0], typed: keyOf(pick[0]), id: pick[1] };
  }

  /* A song with several stanzas (sing-along, stanza anchors). */
  const songs = idx("songs/index.json")?.songs ?? [];
  const song = songs.filter((s) => s.n >= 5 && s.n <= 12).sort((a, b) => b.wc - a.wc)[0] ?? songs[0];
  if (song) out.song = { id: song.id, title: song.t, stanzas: song.n, first: song.first ?? null };

  /* Knowledge layer: a concept with sources, the question atlas. */
  const top = read("public/kg/concepts/top.json") ?? [];
  const concept = top.find((c) => /karma/i.test(c.label)) ?? top[5];
  if (concept) out.concept = { id: concept.id, label: concept.label, query: (concept.label.match(/karma/i) ? "karma" : concept.label.split(/\s+/)[0]) };
  const asked = read("public/kg/asked/index.json");
  if (asked?.byYear) { const y = Object.entries(asked.byYear).sort((a, b) => b[1] - a[1])[2]; out.asked = { year: y[0], count: y[1], total: asked.total }; }

  /* Coverage (stage 4) — what the dashboard must show. */
  const s4 = idx("stage4/summary.json");
  if (s4) {
    const colls = (s4.order ?? Object.keys(s4.collections)).map((k) => s4.collections[k]).filter(Boolean);
    const sum = (f) => colls.reduce((a, c) => a + f(c), 0);
    out.coverage = {
      files: sum((c) => c.stage3Files), complete: sum((c) => c.complete), partial: sum((c) => c.partial),
      stage4Files: sum((c) => c.stage4Files), partsFound: sum((c) => c.parts.found), partsExpected: sum((c) => c.parts.expected),
      totals: s4.totals,
    };
  }
  return out;
}
