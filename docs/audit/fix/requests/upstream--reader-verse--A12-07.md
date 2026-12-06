# upstream ← reader-verse · A12-07 (and A12-03) · word-for-word texts of the verse files that are wrong in the source

**From:** reader-verse · **To:** upstream (`docs/UPSTREAM_REPORT.md`)
**Nothing is asked of the application** — the page shows every character of these files (checked by program over all
20,301 verse files, see `docs/audit/fix/handback/reader-verse.md`). This is the exact list for the report to the source
repository. All files are under `data/stage3/verses/<BOOK>/` there (`public/corpus/stage3/verses/<BOOK>/` here).
Field `synonyms_text` unless another is named. Found by `splitSynonyms()` of `src/features/reader/wordforword.ts`
run over every file (6 Dec 2026).

## 1. Emphasis marks (asterisks) without a partner — 6 places in 5 word-for-word texts, 2 translations

| file | where | as the file has it |
|---|---|---|
| `CC/CC_MADHYA_02_002.json` | 1st pair | `…All glories to Nityānanda! nityānanda*—all glories to Lord Nityānanda;` — an opening `*` is missing and, with it, the boundary of a pair (the verse line reads "jaya nityānanda": probably `; *jaya nityānanda*—…`) |
| `CC/CC_MADHYA_24_166.json` | pair `*udaram*` | `*udaram*—the abdomen*` |
| `SB/SB_10_02_026.json` | pair `*satya-vratam*` | `…who never deviates from His vow*` |
| `SB/SB_10_02_026.json` | pair `*nihitam*` | `*nihitam*—entered*` |
| `SB/SB_10_08_006.json` | last pair | `*guruḥ*—the guide.*` |
| `SB/SB_7_09_034.json` | pair `*abda-śatam*` | `…according to the demigods*` |
| `CC/CC_ADI_07_102.json` | `translation` | ends `…from the *Vedānta-śruti.` (no closing `*`); the text after `…Vedānta philosophy."` belongs to another passage (it is run on without a space) |
| `CC/CC_MADHYA_23_052.json` | `translation` | ends `…they are called *vyabhicārī.` (no closing `*`); the text after `…becomes very wonderful.` is run on without a space and reads like purport |

*What the page does:* an asterisk that has no partner is not printed (it emphasises nothing); every letter is shown.

## 2. Characters lost or misplaced inside a pair

| file | as the file has it | probably meant |
|---|---|---|
| `SB/SB_10_02_026.json` | `*yonim*—t;he cause` | `*yonim*—the cause;` |
| `CC/CC_MADHYA_23_068.json` | `*para-devatā*—;most worshipable` | `*para-devatā*—most worshipable;` |
| `CC/CC_ANTYA_03_116.json` | `v*asiyā rahilā*—stayed there sitting` | `*vasiyā rahilā*—…` |
| `ISO/ISO_12.json` | `*ye*—those avidyām—nescience; *upāsate*—worship` | two pairs run together, and the second term is not of this mantra (the verse line reads "ye 'sambhūtim upāsate"; "avidyām" is the word of mantra 9) |
| `BG/BG_8_10.json` | `*prayāṇa-kāle*--at the time of death` | `—` (in the `synonyms` list the gloss of this term begins with `-`) |
| `CC/CC_MADHYA_12_219.json` | `*pāsarilā*--forgot` | `—` (the same in `synonyms`) |

*What the page does:* shows them as they stand ("yonim — t;he cause"); sets its own dash between term and gloss.

## 3. Terms that are not marked as terms — 17 terms in 2 files

- `SB/SB_9_04_061.json`: none of the 14 terms is in italics, the dash has spaces around it, hyphens inside terms are
  spaced (`ajita - śastra - vahninā — by the blazing fire …`), and a space stands before every `;`. The verse line of
  this file is also one line with typographic apostrophes (`sandahyamāno ’jita-śastra-vahninā tat-pāda-mūle …`).
- `SB/SB_8_08_041.json`: `kāmam—lusty desire; uddīpayat—awakening; muhuḥ—constantly` (three terms without marks).

*What the page does:* shows them as pairs (the file's own `synonyms` list names these terms), in upright letters.

## 4. The list ends with ";" instead of "." — 16 files

`CC/CC_ANTYA_03_061`, `_063`, `_064`, `_069`, `_071`, `_072`, `_075`, `_076`, `_077`, `_078`, `_086`, `_087`, `_088`,
`_090`, `_092` (`.json`) and `CC/CC_MADHYA_15_106.json`.
(Another 255 texts have no closing mark after the last pair; in 215 of them the stop stands inside the italics of the
last gloss, `….*` — a matter of style, not listed.)

*What the page does:* shows the closing mark the file has.

## For the record — unusual but right, not for the report

Terms set as two italic words with an editor's word between them (7 pairs: `*ātman* (*ātmani*)` SB 2.2.34, 2.5.5,
2.5.21; `*mā* (*mām*)` SB 2.9.21; `*atri* to *nārada*` SB 1.19.9-10; `*pradyumnāya, aniruddhāya* and *saṅkarṣaṇāya*`
SB 1.5.37) and glosses that hold an alternative reading with its own dash (`*kaḥ*—Brahmā (or *arkaḥ*—Sūrya)`: NOI 2,
SB 1.7.18, 1.11.36, 6.18.45, 8.5.28, 8.6.19) or a ";" of their own (SB 6.16.41, SB 7.5.19) are as the books print them.

## Answer (upstream, 6 Dec 2026)

Done. Every place above was found again in its file by program and is in `docs/UPSTREAM_REPORT.md` § 4 (the two
run-on translations, CC_ADI_07_102 and CC_MADHYA_23_052, also in § 2 with what precedes the stray asterisk), and in
the reviewed list `scripts/overrides/source_errata.json` (kind `word-for-word`, no reader note, since the page handles
them); `python3 scripts/overrides/check_source_errata.py` reports when the source has corrected one.
