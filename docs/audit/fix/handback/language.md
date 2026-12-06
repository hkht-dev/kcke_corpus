# Hand-back — language (Sanskrit dictionary, word pages, śloka index)

**Complete — 6 Dec 2026, 07:30 UTC.** Two builders. The first was stopped at 05:36 UTC by a usage limit (its edits are
in commit 22a5f58); the second (started ~05:55 UTC) judged its unfinished change, finished the package, answered the
requests addressed to it and toured the pages as a demanding reader.

Owns: `src/features/language/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/language` (check and tour
scripts: check.cjs, check_manifest.cjs, check_new.cjs, check_real.cjs, cls.cjs, targets.cjs, tsize.cjs, tour.cjs,
addr.cjs, keys.cjs, vlist.cjs, loose.cjs, longtask.cjs, shot_route.cjs; screenshots shots*/; flow reports flows*/,
page-test reports r1–r3/).

## Status: 10 of 10 fixed
| id | status | what |
|---|---|---|
| A1b-04 | fixed (1st) | Devanagari in both boxes and in /dictionary/:word is read as IAST and said so (readQuery → devanagariToIast) |
| A1b-10 | fixed (1st) | the letter row is one tab list (roving tabindex; ← → Home End), the filter box shows the site's focus ring |
| A1b-12 | fixed (1st + 2nd) | a letter without entries cannot be opened, no file is asked for in vain; /slokas reads its letters from manifest.slokaLetters (in public/index since index-a's run of 06:58) |
| A1b-15 | fixed (1st) | the word page says what each figure counts (verses; a meaning's share of all uses) |
| A1b-23 | fixed (1st) | the dictionary button on an English word ends on the lookup by meaning |
| language-x1 | fixed | phone targets ≥ 44 px in the three pages (1st builder's work, measured and recorded by the 2nd) |
| language-x2 | fixed | nothing of the pages moves when index files arrive late (letter row, /slokas filter row, word cloud) |
| language-x3 | fixed | page side of A1b-03: the word page and the dictionary read the new dictionary (b, u, mn, f, dict/w/<f>.json) |
| language-x4 | fixed | a word typed or addressed exactly finds exactly that word (5,197 headwords share a search key; 3,621 capitalised addresses went to a look-alike) |
| language-x5 | fixed | page side of A1b-19 (search's idea): everyday spellings — "Krishna", "Brindavan", "shri" — find the word or line as the texts spell it |

## What was checked, and how
All in Chromium (Playwright) on production builds of this tree (`vite build`, served by scripts/qa/serve.mjs on ports
5310 / 5311), never a dev server.
- **Data:** first on public/index as it was (old dictionary) and on index-a's sample output (port 5311); after
  index-a's real run (06:58) on public/index itself (port 5310). check_real.cjs: 53/53 — tiles, meanings, shares of
  uses, chart from `b`, "Show all N verses" → one request for dict/w/<f>.json, book by book, 120 per book, "Show the
  other N verses of …", focus kept (caption, then the first verse added) for ca, dharma, kṛṣṇa, dharma-kṣetre, the
  reverse lookup "also", /slokas letters and counts; 0 console errors, 0 failed requests.
- **Page test** (scripts/qa/smoke.mjs --only /dictionary,/slokas): /dictionary, /dictionary/dharma, /slokas in dark,
  light, sepia × desktop, phone — 18/18 on the final build with the real data (also 18/18 and 12/12 earlier).
- **Behaviour tests** (scripts/qa/flows.mjs, scripts/qa/flows/audit-language.mjs + language.mjs): 5.3-everyday (new),
  5.1-word-figures, 5.1-word-all, 5.2-letters-empty, 5.1-letter-keys, 5.3-deva-lists, 5.1-word-exact (new),
  5.1-english-word, 5.1-dictionary, 5.2-sloka, 1.2-word, 7.4-words — 12/12 desktop; 9/9 on a phone (with
  5.3-forgiving). 5.1-word-figures and 5.1-word-all now run on the real data (they skipped while no entry had `f`).
- **Layout shift** (cls.cjs, Layout Instability API, one file held back 1.3 s): letter row, /slokas filter row, cloud
  do not move at 1360 or 375 px; /slokas with the real manifest held back: 0.0004 (text of the rows, fonts) / 0.
- **Keyboard only** (keys.cjs, vlist.cjs): /dictionary/dharma 164 Tab stops in <main>, every one with a visible ring;
  Enter on a verse reference opens the side panel with the focus inside, Escape returns it; Tab walks the virtual lists
  row after row; letter row ← → Home End (flow 5.1-letter-keys).
- **Phone** (375 × 760, touch): targets.cjs / tsize.cjs — no standalone control of these files under 44 px (verse
  reference ≥ 62×44, arrow 44×44, cloud words ≥ 44×44); screenshots of all three pages in the three themes, the longest
  headwords (130 and 83 signs) — no sideways scroll.
- **Every diacritic** (tour.cjs, addr.cjs): a word page for every IAST sign (ā ī ū ṛ ṝ ḷ ṅ ñ ṭ ḍ ṇ ś ṣ ṁ ḥ),
  apostrophes, spaces, comma, full stop, capitals, '#' words, asterisks; addresses in NFD, capitals, without
  diacritics, without hyphens, in Devanagari — each opens its own word.
- Two headwords with the source's asterisks ('ātman* (*ātmani*)', 'mā* (*mām*)') showed the markers in their heading
  on the old index; index-a's run of 06:58 strips them (0 headwords with an asterisk in public/index/dict now).
- **Everyday spellings** (loose.cjs): 14 typed words, 4 first lines, 7 addresses, 5 English words that must still go to
  the lookup by meaning (cheer, sheet, wish, she, soul); typed key by key.
- Type check of the whole tree: no error in these files (the last run showed 2 errors in
  src/features/search/SearchPage.tsx, another builder's work in progress).

## Fixed by the second builder (beyond the first builder's five)
- Judged the first builder's unfinished change sound and kept it: letter tabs `px-1`, the one-row /slokas filter with
  its height reserved (measured: no shift). — Slokas.tsx, shared.tsx
- Word page reads the new dictionary contract (types.ts: DictEntry b/u/mn/f, DictWordFile) and says what the figures
  are based on; the complete list of a word's verses on request. — WordPage.tsx
- Meanings are counted in uses where a verse gives a word more than once (else the A1b-15 shares would pass 100 %);
  "+N more" and the reverse lookup follow `mn` and `u`. — WordPage.tsx, Dictionary.tsx
- Word cloud drawn only once the list above it is there (was pushed down, 0.03). — Dictionary.tsx
- /slokas keeps the line of counts under its letters while the manifest is on its way. — Slokas.tsx
- Exact word first among words with the same search key; capitalised and NFD addresses open the word itself. —
  Dictionary.tsx, WordPage.tsx
- Everyday spellings (A1b-19, with search's `looseKey` / `spellingsOf`): fallback in both boxes when nothing is written
  as typed, with a line saying so; the letter of the texts' spelling ("Brindavan" → V); /dictionary/Krishna → kṛṣṇa with
  '“Krishna” is written kṛṣṇa in the texts — an everyday spelling' (word page uses the list only, so English words are
  not misrouted). The forgiving keys of a letter are made once, only when needed. — shared.tsx, Dictionary.tsx,
  Slokas.tsx, WordPage.tsx
- Behaviour tests 5.1-word-figures (follows u/mn/b), 5.1-word-all, 5.1-word-exact, 5.3-everyday. —
  scripts/qa/flows/audit-language.mjs

## Not fixed, and why
- Breadcrumb links are 20 px high on a phone, and a very long last crumb (130-sign headwords) wraps with its chevron
  centred on the wrapped lines: `PageHeader` in src/components/ui.tsx (shell), for every page — not this package.
- The site footer jumps while any page loads: shell, finding A4b-01.
- The first everyday spelling typed under a letter makes that letter's forgiving keys once: some ten thousand words, a
  few tenths of a second on a slow phone (one task of 0.9–1.0 s on this machine at load 90 on 4 cores, for the 5,952
  words of K). Kept lazy rather than computed on every visit.
- On a phone the verse chips of a word stand two to a row (44 px halves): a choice, kept.

## Foreign files touched
- src/features/provenance/OpenData.tsx (provenance): one line, the description of dict/{letter}.json ("its meanings
  with how often each is given (top 12) and verse ids (up to 60)") — true of both shapes of the index.
- scripts/qa/flows/language.mjs (shared flow file): two lines of the word-page check, by the first builder (the count is
  of verses; the first meaning without the source's emphasis markers).
- Request files (answers only): requests/language--reader-verse--A1b-08.md, requests/language--search--A1b-19.md.

## Requests
- Out, answered: requests/index-a--language--A1b-12.md (manifest.slokaLetters — in public/index since 06:58; A1b-12
  re-marked fixed after a look at /slokas); requests/index-a--language--A1b-03.md (new dictionary in public/index;
  flows 5.1-word-figures, 5.1-word-all run on it and pass).
- In, answered: requests/language--reader-verse--A1b-08.md (both places were already done — language-x1 — measured
  again; breadcrumbs are ui.tsx); requests/language--search--A1b-19.md (done — language-x5; search may re-mark A1b-19).

## Not checked
- The real, locked site on Lovable (only local production builds); the access pass on direct dict/w/<f>.json links.
- Firefox and WebKit; a real screen reader (only roles, names and focus were checked in the DOM); slow networks (only
  held-back single files); a real phone (only Chromium's phone emulation).

## Next
- Meaning → verses: the word page could list the verses of one meaning (`g` of DictWordFile gives, for every verse,
  the meaning rendered there) — e.g. the verses where vṛndāvana is rendered "to Vṛndāvana".
- OpenData.tsx (provenance): a row for dict/w/<f>.json and the fields b, u, mn, f.
- Group the forms of a word (kṛṣṇa, kṛṣṇam, kṛṣṇena …) on its page — needs a lemma table from the generator.
- Shell: 44 px breadcrumbs on phones, and the chevron of a wrapped crumb aligned to its first line.
