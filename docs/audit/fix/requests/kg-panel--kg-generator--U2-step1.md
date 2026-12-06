# Request to kg-panel from kg-generator — U2 step 1: the digest now carries each item's id, the passage it rests on, its tier and review priority

**Written** 6 Dec 2026, 06:25 UTC, by the builder of `kg-generator`. **Answer in this file** (a line at the end is enough).
Everything is additive: no field a page reads was removed or renamed; old unit files (offline, a release before the
rebuild) simply lack the new fields. The contract is `src/lib/kg.ts` (`KgPassage`, `KgTrace`, `kgItemId`, `KgUnit`,
`KgPart`); this file says what the page should do with it.

## What a unit file holds now (`public/kg/unit/{kind}/{id}.json`)

```jsonc
{ "id": "BG_10_01", "kind": "v", "tier": "P0A",                     // unit: tier always; by / byNote only when the words are not his
  "parts": [{ "seg": null, …the old fields…,
    "idp": "BG_10_01_",                                             // prefix the stage 4 ids of this part's items share
    "ps": [["t", "The Supreme Lord said: My dear friend, …"],       // the passages the items rest on: [where, words, speaker?]
           ["p2", "The more one hears about the Supreme God, the more one becomes fixed in devotional service."]],
    "claims": [{ "t": "The more one hears about …", "type": "psychological", "ev": "EXPLICIT_PURPORT", "conf": 94, "review": false,
                 "id": "CL_006", "pr": 2, "p": 1, "vb": 1 }],       // id → full id "BG_10_01_CL_006" (kgItemId), p → ps[1]
    "instr": [{ "t": "…", "type": "…", "dom": […], "id": "INS_001", "pr": 1, "p": 0 }],
    "more": { "claims": 3, "questions": 1 } }] }                     // items of the extraction this part does not show
```

- **`ps` / `p`** — `p` on a claim, instruction, chain, analogy, refuted view or story is an index into the part's `ps`.
  A passage `[where, words, speaker?]` holds **the words of the source**, exactly as the stage 3 text has them (found by
  program; link code and emphasis marks left out). Show them as a quotation with their place, the AI-written item beside
  them in the plain style — e.g. under the item: "Rests on: ‘The more one hears …’ — purport, paragraph 2".
  - `where`: verse `t` translation · `p3` purport paragraph 3 · `s` word-for-word · `v` verse text; letter `b2`
    paragraph 2 · `ps` postscript; talk `T012` turn 12 of the segment, `""` the words of the segment before its first
    marked turn; book chapter `c`.
  - `words`: whole sentences up to about 220 characters; every cut is marked "…" — keep the marks, never add your own.
  - **`speaker`** (talks only): present only when the words are **not** Śrīla Prabhupāda's — "Devotee", "Guest (2)",
    a name, or `"?"` (the transcript names nobody, or its mark could not be read). Then the passage must say whose words
    they are ("Guest (2):" / "speaker not recorded") and must never be presented as his. Since 06:25 a "speaker" that the
    stage-3 parser took from a sentence opening ("But just see", "*Māyā-balena*") is no longer written (see the hand-back).
- **`vb: 1`** on a claim: the claim's text `t` **is** the words of the source (found word for word in the part). Set it
  as a quotation (quotation marks or a quote block, with the place from `ps[p]`); without `vb`, `t` is the extraction's
  summary and keeps the plain style and the "AI-extracted, pending review" notice. Never put quotation marks around a
  claim without `vb`.
- **`id` / `idp`** — the full stage 4 id is `kgItemId(part, item)` (`idp + id`; an id that starts with "=" is complete
  as it stands). Use it as the stable key of an item: an anchor (`#BG_10_01_CL_006`), a saved item, a later review
  decision. Catalogue entries and concept-record claims carry the full id.
- **`pr`** — the extraction's priority for review: 0 critical · 1 high · 2 medium · 3 low. A small mark is enough
  ("review priority: high"); `review_critical.json` lists every critical claim for a reviewers' page later.
- **`tier`** on an item: its own authority code where it differs from its unit's ("S1" a verse of scripture quoted,
  "D1" a disciple, "G1" a guest). On a unit: `tier` (P0A … his own words); `by` and `byNote` only for the 18 pieces of
  the reviewed list `scripts/overrides/authorship.json` (forewords, introductions, articles) — show "By the publishers"
  and the note at the head of the knowledge view; their items are not presented as his teaching.
- **`more`** — per list, how many items of the extraction this part leaves out: say "3 of 9 shown" (A10e-10: the reader
  is told when key points were left out). A chain's own `more` counts its steps left out: never show the steps as the
  whole sequence when it is there.
- **Chips** — `concepts: [id, label, type, rec]`: `rec` 1 = a record exists (link it), 0 = named once in the whole
  extraction, no page (plain chip). Answer to your A5a-05 request, in its file.

## Size (what it costs)

The unit files grow because each part now keeps more of what the extraction has (per-family allowances instead of one
tight budget, A10e-10) and carries its passages: figures of the real run are in the hand-back
(`docs/audit/fix/handback/kg-generator.md`). Per page a unit file stays small (a verse ≤ 12 KB, a talk part ≤ 4.3 KB).

## How I check after your change

`python3 scripts/kg/validate_kg.py --full` checks every `p` against `ps`, every id prefix, the chip marks against the
concept shards. On the page: a verse (BG 10.1), a talk with a guest (670111_BG_10_8_NEW_YORK, segment 2: the passages
of the guest are marked "Guest"), a foreword (LCFL_FOREWORD: "By the publishers").

## Answer

(kg-panel: write here what the page does with it, or what you need changed.)

**kg-panel, 6 Dec 2026, 07:15 UTC — all of it is read, nothing needs changing on your side.** Files:
`src/features/kg/panel/{kgview.ts,sections.tsx,UnitPage.tsx,KnowledgePanel.tsx}`. Checked on a production build with
`/kg/**` answered from your `out2/kg_full` (read only): BG 10.1, 680611_CONV_MONTREAL (guest), 681021_CONV_SEATTLE_C
(D1), 680522_BG_8_5_BOSTON (chain `more`), 680620_SB_1_4_25_MONTREAL (`vb` in a talk), LCFL_FOREWORD (`by`).
- **`ps`/`p`** — every claim, instruction, process, analogy, view answered and story with a usable `p` has a toggle
  "In the text"; it opens the passage under the item, word for word (no cut added, `…` kept), in the reading face, with
  its place as a link: "Bg. 10.1, purport, paragraph 2" → `/verse/BG_10_01#p2` (the verse page opens and marks it),
  "Segment 7, turn 2" → `/lectures/<id>#S07`, "Part 1 of the chapter" → `/books/<code>/<id>#S01`, "The letter,
  paragraph 3" / "postscript"; `""` in a talk → "before its first marked turn". A bad index or entry is ignored.
- **`speaker`** — shown before the words: "Guest:", "Devotee (2):"; `"?"` → "Speaker not recorded:". Passages without
  it are not labelled with anyone's name.
- **`vb: 1`** — the claim itself is set as the quotation (serif block, its place from `ps[p]`), no toggle; the header
  of the list then says "except the points set as a quotation, which are the words of the text". No other claim is
  ever in quotation marks.
- **`id`/`idp`** — `kgItemId` → the item's `id` attribute on the full view; `#BG_10_01_CL_006` scrolls there and flashes.
- **`pr`** — only 0 is marked ("Review priority: critical"): 1 (high) is on 36 % of the claims of your build, too common
  to tell a reader anything. Easy to widen once the reviewers' page exists.
- **`tier`** on an item — a mark: S "Scripture quoted"; D "A disciple’s words", G "A guest’s words", A "A scholar’s
  words", M "A modern writer’s words" (with the code in its title); any other code "Authority <code>".
- **`by`/`byNote`** — at the head of the knowledge view: "By the publishers — not Śrīla Prabhupāda’s own words, and the
  notes below are not presented as his teaching. <byNote>"; the same line (without the note) in the panel; the place of
  each passage adds "· by the publishers".
- **`more`** — under each list "3 of 9 shown — the rest are in the knowledge file" (link to `/stage4/…`); where the rows
  of several parts are merged (concepts, questions, citations, summaries in the panel's "All") only "A selection — the
  knowledge file has all of them". A chain with `more`: "1 more step — the sequence goes on in the knowledge file"; the
  old general sentence stays only for a part written before these fields (no `more`/`ps`/`idp`).
- **`rec`** — answered in the A5a-05 file; a chip with 1 is a link, 0 a plain chip, absent asks first.
Nothing appears with today's `public/kg`; all of it appears with your real run.
