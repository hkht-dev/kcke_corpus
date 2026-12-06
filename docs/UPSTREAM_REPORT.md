# What has to be corrected in the source repository

For the maintainers of `zelarhq/kkce-kg-poc`, through the owner of Vāṇī Atlas. Written by the audit build of
6 December 2026 (work package `upstream`); kept by whoever continues it (see the end).

**What this is.** Vāṇī Atlas shows two folders of the source repository exactly as they are: `data/stage3` (mirrored
at commit `b25a86038f61`, 5 Dec 2026) and `data/stage4` (at `3026e50e40f0`, 6 Dec 2026, 10:13 +05:30 — 44 letter files
more than at the review's `4dae31fe7d87`). Neither folder has changed at the source since then (checked against the
source's commit `de5f924fa1e4` of 6 Dec 2026, 13:47 +05:30), so everything below is still to be corrected there. The app never corrects a source file: it shows the file as it is and,
where a text is wrong, it may set a short note beside it until the corrected file arrives with the next sync.

**How the lists were made.** By program, over the mirrors, which are byte-for-byte copies of the source; every place
named below was found again in its file just before this report was written. Paths are those of the source
repository. "As the file has it" is quoted exactly; "meant" is our reading of an obvious fault — the printed book is
the authority, and the source team should check each correction against it.

- `scripts/overrides/source_errata.json` — every text place of sections 1–4 and 6.8–6.9 (127 files, 167 places):
  file, field, the text as the file has it, what is meant, and one plain sentence a page may show to readers (61 of
  the files; the references and link code of §§ 6.8–6.9 carry none).
- `python3 scripts/overrides/check_source_errata.py` — checks that every listed place is still in the mirror (exit 1
  as soon as the source has corrected one: take it out of the list and of this report); `--scan` also looks for new
  faults of the same kinds, broken link code included (exit 1 when it finds one that is not listed); `--status
  --missing` names any finding marked `upstream` that this report does not name. All are read only.

**Privacy.** No e-mail address, storage address or local path, and no value of a personal field, is written in this
report: fields and files are named (a file's name is its id in the corpus), never the values.

## At a glance

| § | What is wrong in the source | Where | Files | Severity | Finding |
|---|---|---|---|---|---|
| 1 | "as" printed as "of" in 15 words of the Sanskrit verses quoted in *Beyond Birth and Death*, chapter 1 | `data/stage3/other_texts/BBD/BBD_CH01.json` (+ 2 knowledge files made from it) | 1 | high | A1a-15 |
| 2 | Verse `translation` fields that hold more than the translation: a purport or another passage run in, a translation split into the purport, chapter closing words, headings and markup residue, words given twice | `data/stage3/verses/{CC,SB}/` | 21 | high | A6b-08 |
| 3 | Scanning errors in verse translations and purports: a capital I for l (26 words), lost or wrong letters (19 places) | `data/stage3/verses/{CC,BG}/` | 42 | high | A6b-08 |
| 4 | Word-for-word texts: emphasis marks and characters lost or misplaced, terms not marked, a list closed with ";" | `data/stage3/verses/` | 30 | low | A12-07, A12-03 |
| 5 | Knowledge files that name an internal cloud-storage location (every verse file) and a local machine path (every letter and prose file) | `data/stage4/kg_extracted_v8/`, `…_v10_letters/`, `…_v10_prose/` | 28,028 | low (security) | A8b-03 |
| 6.1 | E-mail addresses of a person in the knowledge files | `data/stage4/` (4 folders) | 378 | critical | A8b-02 |
| 6.2–6.3 | 13 chapters filed under another chapter's title; 18 pieces by other writers filed under Śrīla Prabhupāda's tier; stage 3 and stage 4 give different tiers (1,461 talks) | `data/stage3/verses/`, `…/other_texts/`, `data/stage4/` | 1,008 + 18 + 1,521 | critical, high | A5a-34, A10e-01 |
| 6.4–6.5 | The next chapter's heading at the end of a text; addressee lists cut at 242 characters | `data/stage3/verses/BG/`, `…/other_texts/`, `…/letters/` | 26 + 9 | medium, low | A12-06, A2b-25 |
| 6.6–6.7 | Letters filed as their own postscript (78, and one letter of another writer); places that run into the next words (61 + 1) | `data/stage3/letters/` | 79 + 62 | medium, low | A12-10, A2b-24, A4a-31 |
| 6.8–6.9 | References that point to the wrong verse or to none; broken link code | `data/stage3/verses/`, `…/other_texts/`, `…/lectures/` | 35 + 5 | low | A1a-10, A1a-11, A2a-20, A4a-31, U16 |
| 6.10 | Talk transcripts: speaker turns that leave out 8.8 % of the words, speakers that are no speakers, damaged marks, web markup, overlapping parts | `data/stage3/lectures/` | 2,515 talks | critical to low | A12-01, A12-05, A12-17, A2a-26 |
| 6.11 | 149 recordings in two files; dates known only in part | `data/stage3/lectures/`, `…/letters/` | 298 + 17 | low | A10c-21, A3b-03 |
| 6.12 | Songs: the same song under several ids, "Song_" in 123 subtitles, names without diacritics, 940 stanzas without text | `data/stage3/songs/` | — | low | A7a-16, A7a-36, A7a-17, A7a-19 |
| 6.13 | Knowledge files: no prompt name, ids re-assigned without a map, the concept registry not exposed, silent changes in copied text | `data/stage4/` | 28,030 | medium to low | A10e-07, A10e-04, A10e-15, A6b-09 |
| 7 | What the app waits for from the source: the review ledger, later pipeline stages (the pastime corpus among them), the songs' knowledge files | — | — | — | roadmap U2, U5, U6 |

§ 8 lists every finding of this build whose correction is at the source, with its status.

## 1. Sanskrit verses garbled in *Beyond Birth and Death*, chapter 1 — A1a-15 (high)

**File:** `data/stage3/other_texts/BBD/BBD_CH01.json` — fields `full_chapter_text` and `chunks[0..2].text` (the file
holds every text twice). **What is wrong:** in the Sanskrit verses the chapter quotes, the letters "as" have become
"of" in 15 words on 14 lines (30 places with the chunks). The very first lines a reader meets in the first prose book
are Bhagavad-gītā 2.30 with three wrong words: `dehe sarvofya bhārata / tofmāt sarvāṇi bhūtāni / na tvaṁ śocitum
arhofi`. The library's own verse files have every word right (column "verse"), so the correction is certain.

| # | `full_chapter_text` line | the same in | as the file has it | meant (as in the verse file) | verse |
|---|---|---|---|---|---|
| 1 | 9 | chunks[0] l.9 | `sarvofya` | `sarvasya` | Bg. 2.30 |
| 2 | 11 | chunks[0] l.11 | `tofmāt` | `tasmāt` | Bg. 2.30 |
| 3 | 13 | chunks[0] l.13 | `arhofi` | `arhasi` | Bg. 2.30 |
| 4 | 35 | chunks[0] l.35 | `titikṣofva` | `titikṣasva` | Bg. 2.14 |
| 5 | 51 | chunks[1] l.9 | `ofya` | `asya` | Bg. 2.67 |
| 6 | 53 | chunks[1] l.11 | `ivāmbhofi` | `ivāmbhasi` | Bg. 2.67 |
| 7 | 59 | chunks[1] l.17 | `bhogaiśvarya-profaktānāṁ` | `bhogaiśvarya-prasaktānāṁ` | Bg. 2.44 |
| 8 | 61 | chunks[1] l.19 | `tayāpahṛta-cetofām` | `tayāpahṛta-cetasām` | Bg. 2.44 |
| 9 | 63 | chunks[1] l.21 | `vyavofāyātmikā` | `vyavasāyātmikā` | Bg. 2.44 |
| 10 | 87 | chunks[2] l.3 | `yajña-tapofāṁ` | `yajña-tapasāṁ` | Bg. 5.29 |
| 11 | 107 | chunks[2] l.23 | `titikṣofva` | `titikṣasva` | Bg. 2.14 |
| 12 | 115 | chunks[2] l.31 | `nityofyoktāḥ` | `nityasyoktāḥ` | Bg. 2.18 |
| 13 | 117 | chunks[2] l.33 | `prameyofya` | `prameyasya` | Bg. 2.18 |
| 14 | 119 | chunks[2] l.35 | `tofmād` | `tasmād` | Bg. 2.18 |
| 15 | 119 | chunks[2] l.35 | `yudhyofva` | `yudhyasva` | Bg. 2.18 |

Also to be redone after the correction: the file's `text_hash` (and `word_count` if it counts them differently), and
the two knowledge files made from the garbled text, which carry the same words:
`data/stage4/kg_extracted_v10_prose/BBD_CH01_IC_001_kg_v10_claude.json` and `…/BBD_CH01_IC_003_kg_v10_claude.json`.

**Nowhere else.** A program that looks for a word with "of" where the same word with "as" is a word of the verse
files found this fault in this file only, over all 32,705 stage 3 files (talks, letters, prose, songs, verses).

**Meanwhile in the app:** the chapter is shown as the file has it; the reviewed list holds the 30 places and a note
for the chapter page ("… the source file has "of" for "as" in 15 words …; each verse is given correctly on its own
page").

## 2. Verse translations that hold more than the translation — A6b-08 (high)

**Files:** `data/stage3/verses/<BOOK>/<id>.json`, field `translation` (and `purport_full` / `purport_paragraphs`
where said). The verse page shows the field under TRANSLATION, in the type of Śrīla Prabhupāda's translation, so a
purport, a colophon or a heading inside it is read as his translation. Found by program over all 20,301 verse files
(a purport opening inside the translation; text run on after a full stop without a space; "Thus end the Bhaktivedanta
purports" in a translation; `TEXT n`, `PURPORT`, `\\` and page-heading residue; the end of a sentence given twice)
and by comparing every translation with the copy of it inside its knowledge file (46 differ in substance), then read
one by one.

- **A purport or another passage run in** — CC_MADHYA_23_051 (the whole purport: 2,711 characters, the longest
  translation of the corpus), CC_MADHYA_23_052, CC_ADI_07_102.
- **A translation split into the purport** — CC_ANTYA_05_124 (the translation of the second verse quoted stands as
  the first paragraph of the purport), CC_ANTYA_19_044 (the translation stops at "then"; its last words are the whole
  purport, in italics).
- **The chapter's closing words inside the translation** of its last verse — 7 files of Śrīmad-Bhāgavatam; two also
  hold "END OF THE … CANTO", two the heading of the next chapter. (SB_4_03_025's closing words say "First Canto" for
  a chapter of the Fourth; that is as the file has it.)
- **Headings, markup and page residue** — `TEXT 57 57>`, a final `PURPORT` (2), a final line-break mark `\\` (2,
  one of them CC_ANTYA_05_124), a page heading inside a word, a link that swallowed the closing bracket of an
  editor's note (2).
- **Words given twice** — 2 files.

| verse | file (`data/stage3/…`) | field | as the file has it | what is meant |
|---|---|---|---|---|
| CC_MADHYA_23_051 | `verses/CC/CC_MADHYA_23_051.json` | `translation` | `[anubhāva].In the *Bhakti-rasāmṛta-sindhu, vibhāva* is described as follows:` | [anubhāva]. — the translation (214 characters) is followed, without a space, by 2,497 characters of the purport; the whole field is 2,711 characters |
| CC_MADHYA_23_052 | `verses/CC/CC_MADHYA_23_052.json` | `translation` | `the mellow becomes very wonderful.There are thirty-three transitory elements` | the mellow becomes very wonderful." — the rest of the field (from "There are thirty-three transitory elements") is the English of the verses quoted in the purport, run on without a space; it also ends with an unclosed "*" |
| CC_ADI_07_102 | `verses/CC/CC_ADI_07_102.json` | `translation` | `regarding Vedānta philosophy."The seriously inquisitive student or sage` | regarding Vedānta philosophy." — a sentence from elsewhere ("The seriously inquisitive student or sage, … from the *Vedānta-śruti.") is run on without a space; it ends with an unclosed "*" |
| CC_ANTYA_05_124 | `verses/CC/CC_ANTYA_05_124.json` | `translation` | `Yet You are untouched by matter. \\` | Yet You are untouched by matter. 'This present form, … speculating on material topics.' — the translation ends with a line-break mark (two backslashes); the translation of the second verse quoted (Bhāg. 3.9.4) is the first paragraph of purport_full, which ends with a stray "**" |
| CC_ANTYA_05_124 | `verses/CC/CC_ANTYA_05_124.json` | `purport_full` | `speculating on material topics.'**` | (move this paragraph into the translation) |
| CC_ANTYA_19_044 | `verses/CC/CC_ANTYA_19_044.json` | `translation` | `Śrī Caitanya Mahāprabhu then` | Śrī Caitanya Mahāprabhu then read a verse from Śrīmad-Bhāgavatam that chastises Providence and makes an accusation against Kṛṣṇa." — the translation stops after "then"; the rest is the whole purport (purport_full and purport_paragraphs[0], in italics) |
| CC_ANTYA_19_044 | `verses/CC/CC_ANTYA_19_044.json` | `purport_full` | `*read a verse from Śrīmad-Bhāgavatam that chastises Providence and makes an accusation against Kṛṣṇa.*` | (this is the end of the translation; the verse has no purport) |
| CC_ANTYA_19_044 | `verses/CC/CC_ANTYA_19_044.json` | `translation` | `does not wish to liver?` | does not wish to live? |
| SB_1_07_058 | `verses/SB/SB_1_07_058.json` | `translation` | `Thus end the Bhaktivedanta purports of the First Canto, Seventh Chapter, of the Śrīmad-Bhāgavatam, entitled "The Son of Droṇa Punished."` | (belongs at the end of the purport, not in the translation) |
| SB_1_12_036 | `verses/SB/SB_1_12_036.json` | `translation` | `Thus end the Bhaktivedanta purports of the First Canto, Twelfth Chapter, of the Śrīmad-Bhāgavatam, entitled "Birth of Emperor Parīkṣit."` | (belongs at the end of the purport, not in the translation) |
| SB_1_16_036 | `verses/SB/SB_1_16_036.json` | `translation` | `Thus end the Bhaktivedanta purports of the First Canto, Sixteenth Chapter, of the Śrīmad-Bhāgavatam, entitled “How Parīkṣit Received the …` | (belongs at the end of the purport, not in the translation) |
| SB_1_19_040 | `verses/SB/SB_1_19_040.json` | `translation` | `Thus end the Bhaktivedanta purports of the First Canto, Nineteenth Chapter of Śrīmad-Bhāgavatam, “Appearance of Śrī Śukadeva Gosvāmī.” EN…` | (belongs at the end of the purport, not in the translation) |
| SB_4_03_025 | `verses/SB/SB_4_03_025.json` | `translation` | `Thus end the Bhaktivedanta purports of the First Canto, Third Chapter, of the Śrīmad-Bhāgavatam, entitled "Talks Between Lord Śiva and Sa…` | (belongs at the end of the purport, not in the translation) |
| SB_4_11_035 | `verses/SB/SB_4_11_035.json` | `translation` | `Thus end the Bhaktivedanta purports of the Fourth Canto, Eleventh Chapter, of the Śrīmad-Bhāgavatam, entitled "Svāyambhuva Manu Advises D…` | (belongs at the end of the purport, not in the translation) |
| SB_4_31_031 | `verses/SB/SB_4_31_031.json` | `translation` | `Thus end the Bhaktivedanta purports of the Fourth Canto, Thirty-first Chapter, of the Śrīmad-Bhāgavatam, entitled "Nārada Instructs the P…` | (belongs at the end of the purport, not in the translation) |
| CC_ADI_07_057 | `verses/CC/CC_ADI_07_057.json` | `translation` | `TEXT 57 57>The brāhmaṇa knew` | The brāhmaṇa knew |
| SB_5_13_025 | `verses/SB/SB_5_13_025.json` | `translation` | `give up the bodily conception. PURPORT` | give up the bodily conception. |
| SB_8_08_038 | `verses/SB/SB_8_08_038.json` | `translation` | `Me first, not you!”’ PURPORT` | Me first, not you!" |
| CC_ADI_04_125 | `verses/CC/CC_ADI_04_125.json` | `translation` | `where are you coming from?" \\` | where are you coming from?" — a line-break mark (two backslashes) at the end of the translation |
| CC_ANTYA_15_075 | `verses/CC/CC_ANTYA_15_075.json` | `translation` | `hill- The Transcendental Madness of Lord Caitanya like` | hill-like |
| SB_10_03_046 | `verses/SB/SB_10_03_046.json` | `translation` | `svayam* [[sb/1/3/28\|[SB 1.3.28] ]].` | svayam* [SB 1.3.28].] (as the copy in the knowledge file has it) — the link to the verse quoted has taken in the closing bracket of the editor's note, so the note in square brackets is never closed |
| SB_10_06_003 | `verses/SB/SB_10_06_003.json` | `translation` | `viṣṇoḥ* [[sb/7/5/23\|SB 7.5.23] ]],` | viṣṇoḥ*], (as the copy in the knowledge file has it) — the link to the verse quoted has taken in the closing bracket of the editor's note, so the note in square brackets is never closed |
| CC_ANTYA_06_108 | `verses/CC/CC_ANTYA_06_108.json` | `translation` | `Rāghava Paṇḍita felt increasing happiness. Rāghava Paṇḍita felt increasing happiness.` | Rāghava Paṇḍita felt increasing happiness. |
| CC_ANTYA_03_093 | `verses/CC/CC_ANTYA_03_093.json` | `translation` | `hundreds of mouths. hundreds of mouths.` | hundreds of mouths. |

**Where the same text travels:** the knowledge file of a verse copies its translation
(`data/stage4/kg_extracted_v8/<id>_kg_v8_claude.json`, `source_hierarchy.translation_text`); in 15 of the files of
§§ 2–3 the copy carries the same fault unchanged (CC_ANTYA_01_035, _01_041, _01_127, _01_150, _04_019, _05_103,
_05_124, _05_129, _06_014, _07_093, _19_044, CC_MADHYA_22_001, _22_043, _23_052, SB_1_12_036). Whether those are
extracted again after the correction is for the source team.

**Meanwhile in the app:** the page shows every file as it is; the reviewed list holds each place with a one-sentence
note for the verse page (for example "The source file runs the purport into the translation: everything after
"[anubhāva]." belongs to the purport."). Cutting the text for display is not done: that is the owner's decision.

## 3. Scanning errors in verse texts — A6b-08 (high)

Translations of Śrī Caitanya-caritāmṛta carry the marks of a scanned text that was not read again: a capital **I for
l** inside or at the start of a word (`FormerIy`, `fuIl`, `Iove` — 23 words in 22 translations of Antya-līlā 1 and
4–7 and Madhya-līlā 22, and 3 more in Bhagavad-gītā purports: 26 words in 25 files), and words that lost or changed a
letter (`ca` for "can", `ma` for "man", `Be` for "He", `Ra` for "Rūpa", `ḷ` for "I" — 19 places in 19 files, most of
them in Antya-līlā 3–6). The capital-I words were
found by program over every translation, purport and word-for-word text of the 20,301 verse files (no other prose,
letter or song file has them); the others by the comparison with the knowledge files' copies, read one by one, so
more of this kind may exist where the copy repeats the error.

| verse | field | as the file has it | meant |
|---|---|---|---|
| CC_ADI_12_044 | `translation` | `"ḷ cannot understand` | `"I cannot understand` |
| CC_ADI_07_136 | `translation` | `Śaṅkarārārya` | `Śaṅkarācārya` |
| CC_ADI_17_281 | `translation` | `were crippledī.` | `were crippled.` |
| CC_ANTYA_01_139 | `translation` | `a low-class ma, fire` | `a low-class man, fire` |
| CC_ANTYA_01_139 | `translation` | `wiIl` | `will` |
| CC_ANTYA_03_004 | `translation` | `The boy came dally` | `The boy came daily` |
| CC_ANTYA_03_068 | `translation` | `already grated this mercy` | `already granted this mercy` |
| CC_ANTYA_03_194 | `translation` | `yet this ma says` | `yet this man says` |
| CC_ANTYA_03_249 | `translation` | `what ca I do?` | `what can I do?` |
| CC_ANTYA_05_088 | `translation` | `this ocean ca inundate` | `this ocean can inundate` |
| CC_ANTYA_06_131 | `translation` | `lowest of men ca attain` | `lowest of men can attain` |
| CC_ANTYA_04_056 | `translation` | `no other meas to attain` | `no other means to attain` |
| CC_ANTYA_06_218 | `translation` | `Vaiṣṇava thus chats the holy name` | `Vaiṣṇava thus chants the holy name` |
| CC_MADHYA_01_140 | `translation` | `back home, back to Godheand.` | `back home, back to Godhead.` |
| CC_MADHYA_08_091 | `translation` | `[4.11],'As all surrender unto Me-l reward` | `[4.11], 'As all surrender unto Me, I reward` |
| CC_MADHYA_19_255 | `translation` | `Śrī Ra Gosvāmī` | `Śrī Rūpa Gosvāmī` |
| CC_MADHYA_20_055 | `translation` | `His own transcendental had,` | `His own transcendental hand,` |
| CC_MADHYA_21_097 | `translation` | `"Because Be possesses` | `"Because He possesses` |
| CC_MADHYA_24_144 | `translation` | `Be thus installs a Deity` | `He thus installs a Deity` |
| CC_ANTYA_01_146 | `translation` | `My last request."(Vidagdha-mādhava` | `My last request." (Vidagdha-mādhava` |
| CC_ANTYA_01_146 | `translation` | `wiIl` | `will` |
| CC_ANTYA_01_035 | `translation` | `particuIar` | `particular` |
| CC_ANTYA_01_041 | `translation` | `celestiaIly` | `celestially` |
| CC_ANTYA_01_041 | `translation` | `folIowing` | `following` |
| CC_ANTYA_01_070 | `translation` | `FormerIy` | `Formerly` |
| CC_ANTYA_01_136 | `translation` | `fuIl` | `full` |
| CC_ANTYA_01_150 | `translation` | `outwardIy` | `outwardly` |
| CC_ANTYA_04_019 | `translation` | `folIows` | `follows` |
| CC_ANTYA_04_073 | `translation` | `concIuded` | `concluded` |
| CC_ANTYA_05_047 | `translation` | `bIiss` | `bliss` |
| CC_ANTYA_05_103 | `translation` | `transcendentaI` | `transcendental` |
| CC_ANTYA_05_129 | `translation` | `fearfuI` | `fearful` |
| CC_ANTYA_06_014 | `translation` | `foIlowing` | `following` |
| CC_ANTYA_07_093 | `translation` | `humiIity` | `humility` |
| CC_MADHYA_22_001 | `translation` | `niceIy` | `nicely` |
| CC_MADHYA_22_019 | `translation` | `PersonaIity` | `Personality` |
| CC_MADHYA_22_028 | `translation` | `heIlish` | `hellish` |
| CC_MADHYA_22_043 | `translation` | `deIivered` | `delivered` |
| CC_ANTYA_01_145 | `translation` | `Ioudly` | `loudly` |
| CC_MADHYA_22_036 | `translation` | `Ioving` | `loving` |
| CC_MADHYA_22_130 | `translation` | `Iove` | `love` |
| CC_ANTYA_01_127 | `translation` | `PIease` | `Please` |
| BG_18_63 | `purport_full` | `telIs` | `tells` |
| BG_3_09 | `purport_full` | `wilI` | `will` |
| BG_3_37 | `purport_full` | `Iiving` | `living` |

Also in CC_ANTYA_19_044 (§ 2): `does not wish to liver?` for "live?".

**Meanwhile in the app:** shown as the file has it; the reviewed list gives each verse a note such as "In the source
file this translation has a scanning error: "dally" for "daily"."

## 4. Word-for-word texts — A12-07, A12-03 (low; listed by the reader-verse builder)

Field `synonyms_text` of `data/stage3/verses/<BOOK>/<id>.json` unless another is named. Found by the app's own
word-for-word reader run over every verse file (6 Dec 2026), each place checked again by program for this report.
The verse page already shows these sensibly (a lone asterisk emphasises nothing and is not printed; the page sets its
own dash between term and gloss), so they carry no note for readers — but the files should be put right.

| verse | field | as the file has it | what is meant / what is wrong |
|---|---|---|---|
| CC_MADHYA_23_052 | `translation` | `they are called *vyabhicārī.` | unclosed "*" (in the run-on text, see above) |
| CC_ADI_07_102 | `translation` | `from the *Vedānta-śruti.` | unclosed "*" (in the run-on sentence, see above) |
| CC_MADHYA_02_002 | `synonyms_text` | `All glories to Nityānanda! nityānanda*—all glories to Lord Nityānanda;` | opening "*" missing (probably "; *jaya nityānanda*—…") |
| CC_MADHYA_24_166 | `synonyms_text` | `*udaram*—the abdomen*` | stray closing "*" |
| SB_10_02_026 | `synonyms_text` | `who never deviates from His vow*` | stray "*" |
| SB_10_02_026 | `synonyms_text` | `*nihitam*—entered*` | stray "*" |
| SB_10_02_026 | `synonyms_text` | `*yonim*—t;he cause` | *yonim*—the cause; |
| SB_10_08_006 | `synonyms_text` | `*guruḥ*—the guide.*` | stray "*" |
| SB_7_09_034 | `synonyms_text` | `according to the demigods*` | stray "*" |
| CC_MADHYA_23_068 | `synonyms_text` | `*para-devatā*—;most worshipable` | *para-devatā*—most worshipable; |
| CC_ANTYA_03_116 | `synonyms_text` | `v*asiyā rahilā*—stayed there sitting` | *vasiyā rahilā*—stayed there sitting |
| ISO_12 | `synonyms_text` | `*ye*—those avidyām—nescience; *upāsate*—worship` | two pairs run together; "avidyām" is a word of mantra 9, not of this mantra |
| BG_8_10 | `synonyms_text` | `*prayāṇa-kāle*--at the time of death` | *prayāṇa-kāle*—at the time of death (the `synonyms` list has a gloss beginning with "-") |
| CC_MADHYA_12_219 | `synonyms_text` | `*pāsarilā*--forgot` | *pāsarilā*—forgot (the same in `synonyms`) |
| SB_8_08_041 | `synonyms_text` | `kāmam—lusty desire; uddīpayat—awakening; muhuḥ—constantly` | three terms not marked as terms (*kāmam*, *uddīpayat*, *muhuḥ*) |
| SB_9_04_061 | `synonyms_text` | `ajita - śastra - vahninā` | none of the 14 terms in italics; spaced hyphens and dashes; a space before every ";" |

**The list ends with ";" instead of "."** — 16 files: `CC/CC_ANTYA_03_061`, `_063`, `_064`, `_069`, `_071`, `_072`,
`_075`, `_076`, `_077`, `_078`, `_086`, `_087`, `_088`, `_090`, `_092` and `CC/CC_MADHYA_15_106`. (Another 255 texts
have no closing mark after the last pair; in 215 of them the stop stands inside the italics of the last gloss — a
matter of style, not listed.) In `SB/SB_9_04_061.json` the verse line is also one line with typographic apostrophes.

*For the record — unusual but right, not to be changed:* two italic words with an editor's word between them
(`*ātman* (*ātmani*)` SB 2.2.34, 2.5.5, 2.5.21; `*mā* (*mām*)` SB 2.9.21; `*atri* to *nārada*` SB 1.19.9–10;
`*pradyumnāya, aniruddhāya* and *saṅkarṣaṇāya*` SB 1.5.37) and glosses with an alternative reading and its own dash
(NOI 2, SB 1.7.18, 1.11.36, 6.18.45, 8.5.28, 8.6.19) or a ";" of their own (SB 6.16.41, 7.5.19) are as the books
print them.

## 5. Storage addresses and local paths in the knowledge files — A8b-03 (low, security)

Counted by program over all 50,933 files of `data/stage4` at the review, and again over all 50,977 at the final run (every string value, its key path recorded, the value never
printed):

| What | Files | Which files | Fields |
|---|---|---|---|
| An address of an internal cloud-storage bucket (`gs://…`, with its folder layout) | 20,301 | **every** file of `data/stage4/kg_extracted_v8/` (the verses); no other folder | 101,083 occurrences under 76 key paths. In nearly every file: `source_record.source_path_or_reference` (20,301 files), `source_record.raw_text_ref` (20,289), `source_record.input_file_trace.input_file_supplied_by` (15,499), `evidence_records[].raw_text_pointer` (11,305 files, 18,330 times); in the items: `input_file_trace.input_file_supplied_by`, `…book_source_ref`, `…verse_source_ref`, `…input_file_name` of `concept_nodes`, `claim_nodes`, `relationship_records`, `sanskrit_terms`, `semantic_chunks`, `source_structure_nodes`, `evidence_records`, `instructions`, `process_chains`, `stories_or_events`, `refuted_views`, `analogies`, `scriptural_source_nodes`, `source_hierarchy.paragraphs`; and in text the model wrote: `evidence_span_or_pointer` of `emergent_discoveries.emergent_observations[]` (634 files), `.proposed_relationship_types[]` (351), `.proposed_chunk_or_claim_types[]` (36), `.proposed_node_types[]` (15), `.proposed_domains[]` (3); `scriptural_source_nodes[].citation_text_or_pointer` (37 files), `source_hierarchy.purport_ref` (9), `quality_report.warnings[]` (2), `source_gap_report[]` and `validation_warnings[]` (1 each) |
| A local Windows path of the extraction tool (drive letter, a generic account name — no person's name) | 7,727 | **every** file of `data/stage4/kg_extracted_v10_letters/` (6,582, of which 44 arrived with the source's commit `3026e50e4`) and `data/stage4/kg_extracted_v10_prose/` (1,145) | `extraction_metadata.extraction_cli_version` — once per file, nowhere else |

No credential is involved. **Asked of the source:** confirm that the bucket can be neither read nor listed from
outside; drop these fields from the published files or reduce each value to a bare file name, and the tool's version to
its number, without its path. **Meanwhile in the app:** the values are visible in the raw view of a
knowledge file to approved readers only (the site is locked); the files themselves are public wherever the mirror is
(see A8b-01, an owner decision). A privacy check of the sync that reports such strings on arrival is A8b-24 (sync).

## 6. Further source faults found by the review — the app side is with other work packages

These findings belong to other packages of this build. Each subsection says what the app does meanwhile and the
finding's status at the end of the build (from `docs/audit/fix/status/*.jsonl`, the last line of an id counts;
§ 8 has the table). The correction is in each case at the source. The lists were taken by program from the mirrors,
or from the reviewed lists the app already uses, and every place was found again in its file at the final run
(6 Dec 2026, 09:00 UTC).

### 6.1 E-mail addresses in 378 knowledge files — A8b-02 (critical; app side: pipeline — status `upstream`)

The key `input_file_supplied_by` (inside `input_file_trace`, at the file level and in the items) holds the e-mail
address of the person who supplied the input file — 2 distinct addresses — in 378 files; every e-mail-like string of
`data/stage4` is in this key, and stage 3 has none. The 44 letter files added at the source's commit `3026e50e4` hold
none. **Asked of the source:** replace the address by a role or initials in these files and in the tool that writes
them. The addresses also stay in the repository's history, and rewriting it is the source owner's decision.
**Meanwhile in the app:** no address is ever shown. The raw viewer, its Copy and Download, the Data files page and
the data proxy withhold every e-mail-like string (`src/features/pipeline/redact.ts`). `node scripts/check_stage4_privacy.mjs`
proves it over all files. The sync checks arriving files (A8b-24). The files:

<details><summary>378 files, by folder</summary>

- `data/stage4/kg_extracted_v8/` — 31 files (`<id>_kg_v8_claude.json`): `CC_ADI_02_012`, `CC_ADI_02_121`, `CC_ADI_03_060`, `CC_ADI_03_077`, `CC_ADI_03_096`, `CC_ADI_03_105`, `CC_ADI_04_092`, `CC_ADI_04_106`, `CC_ADI_04_110`, `CC_ADI_04_126`, `CC_ADI_04_140`, `CC_ADI_04_172`, `CC_ADI_04_185`, `CC_ADI_04_229`, `CC_ADI_04_241`, `CC_ADI_04_251`, `CC_ADI_04_253`, `CC_ADI_04_256`, `CC_ADI_04_263`, `CC_ADI_04_270`, `CC_ADI_14_088`, `CC_ADI_16_027`, `CC_ADI_16_035`, `CC_ADI_16_043`, `CC_ADI_16_047`, `CC_ADI_16_051`, `CC_ADI_16_053`, `CC_ADI_16_079`, `NOI_05`, `SB_10_13_043`, `SB_2_10_024`
- `data/stage4/kg_extracted_v10_prose/` — 30 files (`<id>_kg_v10_claude.json`): `BBD_CH01_IC_001`, `BG_INTRO_SP_IC_002`, `BG_INTRO_SP_IC_006`, `EKC_CH02_IC_001`, `KRSNA_CH08_IC_003`, `KRSNA_CH13_IC_002`, `KRSNA_CH23_IC_001`, `KRSNA_CH25_IC_001`, `KRSNA_CH72_IC_002`, `KRSNA_CH81_IC_003`, `KRSNA_CH86_IC_003`, `KRSNA_CH86_IC_004`, `KRSNA_WORDS_FROM_APPLE_IC_001`, `LB_TEXT_20_IC_001`, `LB_TEXT_32_IC_001`, `NOD_CH38_IC_001`, `NOD_CH43_IC_001`, `POP_CH01_IC_001`, `POP_CH04_IC_001`, `POY_CH02_IC_001`, `PQPA_CH02_IC_002`, `RV_CH05_IC_001`, `RV_CH06_IC_003`, `SSR_CH02_IC_006`, `SSR_CH06_IC_002`, `SSR_CH06_IC_003`, `TLC_CH11_IC_003`, `TLC_CH28_IC_001`, `TLC_INTRODUCTION_IC_001`, `TQK_CH18_IC_001`
- `data/stage4/kg_extracted_v10_letters/` — 18 files (`<id>_kg_v10_claude.json`): `LTR_19490327_PUJYAPADA_KESAVA_MAHARAJ_001`, `LTR_19550101_BROTHERS_001`, `LTR_19670407_K_RTAN_NANDA_001`, `LTR_19670601_SRI_KRISHNA_PANDIT_001`, `LTR_19680225_MARIO_WINDISCH_001`, `LTR_19681202_K_RTAN_NANDA_001`, `LTR_19690309_SIVANANDA_001`, `LTR_19690922_BHAGAVAN_001`, `LTR_19700220_JAGANNATHAM_PRABHU_001`, `LTR_19700228_MANAGER_OF_PUNJAB_NATION_002`, `LTR_19700314_LABANGALATIKA_001`, `LTR_19711127_ABHIRAMA_001`, `LTR_19720326_LILAVATI_001`, `LTR_19720715_AMOGHA_001`, `LTR_19731213_BEHARILAL_001`, `LTR_19740112_KAUSALYA_001`, `LTR_19741103_RADHAVALLABHA_001`, `LTR_19750216_DR_SANTOSH_KUMAR_001`
- `data/stage4/kg_extracted_v9_lectures/` — 299 files of 162 talks (`<talk>_<segment>_kg_v9_claude.json`): `660328_BG_2_46_NEW_YORK` S05 S08; `660520_BG_3_8_NEW_YORK` S08 S12; `660718_BG_4_7_NEW_YORK` S03; `660805_BG_4_19_NEW_YORK` S04; `660826_BG_5_7_NEW_YORK` S05 S08 S09; `660909_CONV_NEW_YORK` S03 S04 S05; `660919_BG_6_40_NEW_YORK` S05; `661031_BG_8_15_NEW_YORK` S05; `661127_CC_MADHYA_20_66_NEW_YORK` S01 S03 S04 S05 S07; `661130_CC_MADHYA_20_100_NEW_YORK` S02 S04 S05; `661205_CC_MADHYA_20_125_NEW_YORK` S02 S07 S08 S09; `661209_BG_9_22_NEW_YORK` S01 S08; `661213_CC_MADHYA_20_156_NEW_YORK` S03; `661223_CC_MADHYA_20_318_NEW_YORK` S03; `661227_CC_MADHYA_20_353_NEW_YORK` S04 S05 S06; `661230_BG_10_1_UNKNOWN` S03 S05; `661231_CC_MADHYA_20_367_NEW_YORK` S04 S06; `670327_SB_1_2_14_SAN_FRANCISCO` S01; `670415_CC_ADI_7_108_SAN_FRANCISCO` S01 S02 S03 S04; `680309_CONV_SAN_FRANCISCO` S03; `680603_BG_7_3_MONTREAL` S03; `680611_CONV_MONTREAL` S01 S04 S05 S06; `680626_CONV_MONTREAL` S02 S03 S04 S06 S09; `680629_CONV_MONTREAL` S02; `680717_CONV_MONTREAL` S02; `680718_CONV_MONTREAL` S01; `680722_CONV_MONTREAL` S01 S04; `680802_SB_1_2_5_MONTREAL` S08; `680819_SB_7_9_12_MONTREAL` S01 S03 S07; `680830_CONV_MONTREAL` S01 S02 S04 S09; `680905_CONV_NEW_YORK` S01 S04; `680911_BG_7_2_SAN_FRANCISCO` S05 S07; `680914_CONV_SAN_FRANCISCO` S01; `680925_CONV_SEATTLE` S01 S05 S08 S09 S12; `681018_CONV_SEATTLE` S05; `681118_CONV_LOS_ANGELES` S03; `681201_CONV_LOS_ANGELES` S02 S04 S05; `681206_BG_2_26_LOS_ANGELES` S01 S04 S05 S06 S08; `681221_CONV_LOS_ANGELES` S02; `681227_BG_3_11_LOS_ANGELES` S03 S04; `690112_BG_4_34_LOS_ANGELES` S08; `690131_CONV_LOS_ANGELES` S02; `690215_BG_6_6_LOS_ANGELES` S04 S10 S12; `690416_SB_UNKNOWN_NEW_YORK` S08; `690510_RC1_COLOMBUS` S03; `690511_RC1_COLOMBUS` S10; `690512_RC1_COLOMBUS` S03; `690514_RC1_COLOMBUS` S02; `690613_SB_1_5_13_NEW_VRINDAVAN` S05; `690618_SB_1_5_14_NEW_VRINDAVAN` S03 S11; `690907_SB_7_9_19_HAMBURG` S01; `690913_SB_5_5_1_LONDON` S03 S07; `690926_CONV_LONDON` S07; `691226_CONV_BOSTON` S04; `701214_RC1_INDORE` S03 S05 S08; `701219_SB_6_1_34_SURAT` S04; `710106_SB_6_2_1_CALCUTTA` S06; `710214_SB_6_3_20_GORAKPHUR` S04 S05; `710217_SB_11_3_27_GORAKPHUR` S03; `710222_SB_6_3_30_GORAKHPUR` S04 S05; `710324_CC_MADHYA_20_137_BOMBAY` S02 S04 S05; `710326_CONV_BOMBAY` S06; `710328_BG_7_1_BOMBAY` S01 S04 S05 S06; `710622_RC1_MOSCOW` S09; `710720_CONV_NEW_YORK` S02; `710729_BG_7_1_GAINESVILLE` S01 S04; `710803_SB_6_1_15_LONDON` S05 S06; `710815_SB_1_1_2_LONDON` S01 S04 S06; `711125_RC1_DELHI` S07; `720224_CONV_CALCUTTA` S02 S03; `720308_BG_9_2_CALCUTTA` S02 S06 S10; `720405_BG_13_2_MELBOURNE` S08; `720417_RC1_AUCKLAND` S05; `720421_SB_2_9_1_TOKYO` S04; `720423_SB_2_9_1_TOKYO` S03 S04 S05; `720501_CONV_TOKYO` S07; `720503_SB_2_9_13_TOKYO` S01 S03 S04 S05 S06; `720525_RC1_LOS_ANGELES` S06; `720529_SB_2_3_11_LOS_ANGELES` S02 S05; `720627_SB_2_4_3_LOS_ANGELES` S05; `720824_SB_1_2_21_LOS_ANGELES` S01; `720907_SB_1_2_9_NEW_VRINDAVAN` S08; `720922_SB_1_3_17_LOS_ANGELES` S05; `720926_SB_1_3_21_LOS_ANGELES` S02; `720930_CONV_LAGUNA_BEACH` S01; `721003_RC1_LOS_ANGELES` S05 S06 S09; `721007_MW_BERKELEY` S06; `721008_MW_BERKELEY` S01; `721009_BG_02_44_HONOLU` S01 S05; `721022_SB_1_2_11_VṚNDĀVANA` S02 S03 S05; `721024_CONV_VṚNDĀVANA` S06; `721030_SB_1_2_19_VṚNDĀVANA` S01 S02 S03 S04; `721103_CONV_VṚNDĀVANA` S06; `721108_SB_1_2_28_VṚNDĀVANA` S03 S04; `721112_SB_1_2_33_VṚNDĀVANA` S03; `721125_BG_2_20_HYDERABAD` S08 S09 S11; `721209_BG_18_67_AHMEDABAD` S07 S09; `721228_SB_1_2_10_BOMBAY` S02 S03 S04; `721230_BG_13_3_BOMBAY` S02 S04 S05 S07; `730221_SB_6_1_13_AUCKLAND` S10; `730226_BG_02_12_JAKART` S02 S06; `730226_RC2_JAKARTA` S01; `730421_MW_LOS_ANGELES` S03; `730425_SB_1_8_33_LOS_ANGELES` S01; `730426_MW_LOS_ANGELES` S05; `730427_SB_1_8_35_LOS_ANGELES` S03 S04; `730508_SB_1_8_46_LOS_ANGELES` S01 S04 S06; `730620_SB_1_10_5_MĀYĀPUR` S04; `730709_BG_1_2_LONDON` S01; `730717_BG_1_20_LONDON` S01 S03; `730906_CONV_STOCKHOLM` S04; `730918_RC1_BOMBAY` S06; `731115_SB_1_2_10_DELHI` S01; `731118_SB_1_2_12_DELHI` S03 S05; `731125_SB_1_10_4_LONDON` S01 S02 S03 S04 S06; `731206_MW_LOS_ANGELES` S02 S14; `731216_SB_1_15_38_LOS_ANGELES` S02; `731231_SB_1_16_3_LOS_ANGELES` S03 S05; `740104_SB_1_16_7_LOS_ANGELES` S05; `740119_SB_1_16_23_HONOLULU` S06; `740303_CC_ADI_7_3_MĀYĀPUR` S01 S04; `740309_MW_MĀYĀPUR` S05; `740316_SB_2_1_1_VṚNDĀVANA` S01 S02; `740527_SB_1_2_3_ROME` S06 S07; `740531_RC1_GENEVA` S03; `740606_BG_13_35_GENEVA` S06; `740928_SB_1_8_18_MĀYĀPUR` S05; `741027_SB_1_8_47_MĀYĀPUR` S04; `741108_SB_3_25_8_BOMBAY` S01 S05; `741125_SB_3_25_25_BOMBAY` S02 S03 S05 S06; `741209_SB_3_25_41_BOMBAY` S02 S06; `741217_SB_3_26_5_BOMBAY` S01 S05 S07; `750521_SB_6_1_1_MELBOURNE` S02 S03 S07 S08; `750522_SB_6_1_1_MELBOURNE` S01 S02 S03 S04 S11; `750601_SB_3_28_1_HONOLULU` S04 S07; `750623_SB_6_1_10_LOS_ANGELES` S01; `750829_BG_UNKNOWN_VṚNDĀVANA` S02; `751112_CC_MADHYA_20_120_BOMBAY` S02; `751117_CC_MADHYA_20_110_BOMBAY` S05; `751125_RC1_DELHI` S01; `751205_SB_7_6_4_VṚNDĀVANA` S05; `751208_SB_7_6_6_VṚNDĀVANA` S01 S02; `751212_SB_7_6_10_VṚNDĀVANA` S05; `760102_SB_7_6_1_MADRAS` S04; `760105_SB_6_1_6_NELLORE` S03 S04; `760112_SB_UNKNOWN_BOMBAY` S04 S05; `760404_SB_7_9_49_VṚNDĀVANA` S01; `760409_SB_7_9_54_VṚNDĀVANA` S05; `760419_BG_9_1_MELBOURNE` S01 S04 S05 S07; `760511_SB_6_1_10_HONOLULU` S02; `760517_SB_6_1_17_HONOLULU` S02; `760519_SB_6_1_19_HONOLULU` S04; `760520_SB_6_1_20_HONOLULU` S02; `760530_SB_6_1_31_HONOLULU` S01 S02; `760609_SB_6_1_43_LOS_ANGELES` S02; `760915_SB_1_7_18_VṚNDĀVANA` S02; `760924_SB_1_7_27_VṚNDĀVANA` S03; `760929_SB_1_7_36_VṚNDĀVANA` S02 S05; `761007_SB_1_7_49_VṚNDĀVANA` S02; `761010_SB_UNKNOWN_ALIGARH` S03 S04 S05 S07 S13 S17 S21; `761118_SB_5_5_31_VṚNDĀVANA` S01; `761224_SB_UNKNOWN_BOMBAY` S02
</details>

### 6.2 Thirteen chapters filed under a title that is not theirs — A5a-34 (high; app side: index-a — status `upstream`)

Field `chapter_title` of **every** verse file of the chapter (`data/stage3/verses/<BOOK>/<chapter>_*.json`), and
`source_hierarchy.chapter_title` of the knowledge files of those verses. The app shows the right title from the
reviewed list `scripts/overrides/chapter_titles.json`, which gives for each chapter the evidence (the chapter's own
closing line in Śrīla Prabhupāda's purport).

| Chapter | Verse files | The files say | The chapter's closing line gives |
|---|---|---|---|
| SB 2.7 | 50 | Brief Description of the Past and Coming Avatāras | Scheduled Incarnations with Specific Functions |
| SB 5.18 | 39 | The Śrī Śuka and Other Cultural Paraphernalia of the Different Islands | The Prayers Offered to the Lord by the Residents of Jambūdvīpa |
| SB 8.6 | 34 | The Supreme Lord Agrees to Annihilate the Demons | The Demigods and Demons Declare a Truce |
| SB 9.6 | 48 | The Decline of Nahuṣa | The Downfall of Saubhari Muni |
| SB 9.7 | 24 | The Dynasties of the Sons of Purūravā | The Descendants of King Māndhātā |
| SB 9.8 | 27 | The Descendants of Ambarīṣa Mahārāja | The Sons of Sagara Meet Lord Kapiladeva |
| SB 9.9 | 45 | The Dynasty of Śrādhadeva, the Current Manu | The Dynasty of Aṁśumān |
| SB 9.19 | 27 | King Yayāti's Mistake and Its Consequences | King Yayāti Achieves Liberation |
| SB 10.8 | 49 | The Vision of the Universal Form | Lord Kṛṣṇa Shows the Universal Form Within His Mouth |
| Cc. Madhya 2 | 95 | The Cleansing of the Guṇḍicā Temple (the title of Madhya 12) | no title — it describes "the ecstatic manifestations of Lord Caitanya Mahāprabhu" |
| Cc. Madhya 10 | 190 | Lord Śrī Caitanya Mahāprabhu Accepts Śrī Kṛṣṇadāsa as His Servant | no title — "the Lord's meeting the Vaiṣṇavas upon His return to Jagannātha Purī from South India" |
| Cc. Antya 3 | 268 | Dealings with Amogha, the Critic | no title — "the glories of Śrīla Haridāsa Ṭhākura" |
| Cc. Antya 19 | 112 | A Description of the Siṁhācala Temple | no title — "the Lord's devotion to His mother, … His dancing in the Jagannātha-vallabha garden" |

1,008 verse files in all. For the four chapters of Śrī Caitanya-caritāmṛta the source should supply the printed title.

**Meanwhile in the app:** the reviewed list `scripts/overrides/chapter_titles.json` corrects them, and every build
checks it against each chapter's closing line. The nine SB chapters get the title their closing line states; the four
CC chapters get none, and the page names the chapter by its number and says what it describes. A standing guard
compares every chapter title with its closing line at every build (281 of 296 chapters have one, 201 state a title:
189 as the files have it, 12 small variants, 0 conflicts) and reports a new disagreement in `build_report.json → chapterTitles`.

### 6.3 Pieces by other writers filed under Śrīla Prabhupāda's tier — A10e-01 (critical; app side: index-a, kg-generator — status `upstream`)

Field `authority_profile` (`authority_code` "P0A", `author_attribution` naming Śrīla Prabhupāda) of these 18 files of
`data/stage3/other_texts/<BOOK>/`, each of which is signed by another writer or is a quotation of another author; the
reviewed list `scripts/overrides/authorship.json` names the writer, the right tier and the evidence (the signature or
the heading in the text): `KRSNA_WORDS_FROM_APPLE`, `SSR_DEDICATION`, `SSR_FOREWORD`, `SSR_INTRODUCTION`,
`LCFL_FOREWORD`, `POP_INTRODUCTION`, `TQK_INTRODUCTION`, `LB_PREFACE`, `PQPA_INTRODUCTION`, `PQPA_CH10`,
`TLC_PROLOGUE`, `SSR_EXCERPT_FROM_THE_LOS_ANGELES_TIMES_ARTICLE`, `SSR_HEART_SURGEON_WANTS_TO_KNOW_WHAT_A_SOUL_IS`,
`SSR_CH03`, `LCFL_SCIENCE_TRUTH_AND_FICTION`, `SSR_O_BHAGAVAD_GITA`, `SSR_MAY_THE_SPOTLESS_LOTUS_OF_THE_MAHABHARATA`,
`SSR_OF_THAT_TERRIFYING_RIVER`. Their knowledge files (`data/stage4/kg_extracted_v10_prose/<id>_IC_*`, 23 files)
already give another tier for 9 of them; for the other 9 they repeat "P0A" (`TQK_INTRODUCTION` part 1, `TLC_PROLOGUE`,
both newspaper pieces, `SSR_CH03`, `LCFL_SCIENCE_TRUTH_AND_FICTION` and the three pieces of SSR the list gives tier S5).

**The two stages also disagree on the code** (kg-generator; `public/kg/build_report.json → authorship.stage4_code_differs_from_stage3`):
the stage 4 `source_record.authority_code` differs from the stage 3 `authority_profile.authority_code` for talks
P0C → P0B in **1,461 files**, P0C → D1 12, P0B → D1 2, P0B → D2, P0B → P0A, P0C → CULT3, P0C → D2, P0C → D4 1 each;
for verses D1 → P0A 29 (the disciples' translation from SB 10.13.35 on is D1 in stage 3, P0A in stage 4); for books
P0A → D1 9, P0A → A1 1, P0A → D2 1; for a song P0D → D1 1. In 52 units only one of the two stages names another
author (same report, `units_where_only_one_stage_names_another_author`). **Asked of the source:** one code per file,
the same in both stages.

**Meanwhile in the app:** books, contents and the chapter page give each of the 18 pieces its writer, its code and one
sentence, taken from the reviewed list `scripts/overrides/authorship.json`. Each entry's evidence is checked against
the text at every build. The chapter page says "By … — not Śrīla Prabhupāda's own words". The digest uses stage 3's
code, corrected by the same list.

### 6.4 The heading of the next chapter at the end of a text — A12-06 (medium; app side: shared-build, reader-verse, reader-books — status `upstream`)

- The purport of the last verse of 17 chapters of the Bhagavad-gītā ends with the raw heading of the next chapter
  (`\n## Chapter 2` … `## Chapter 18`), in `purport_full` and in the last of `purport_paragraphs`:
  `data/stage3/verses/BG/` BG_1_46, BG_2_72, BG_3_43, BG_4_42, BG_5_29, BG_6_47, BG_7_30, BG_8_28, BG_9_34, BG_10_42,
  BG_11_55, BG_12_20, BG_13_35, BG_14_27, BG_15_20, BG_16_24, BG_17_28.
- The `full_chapter_text` of 9 prose chapters ends with the next chapter's heading ("Chapter Two" …):
  `data/stage3/other_texts/` BBD/BBD_CH01–CH04, EKC/EKC_CH01–CH05.

**Meanwhile in the app:** the verse page and the prose chapter leave the stray heading out and say so under the text.
All 26 are listed as known source faults of the word-for-word release check (`scripts/qa/fidelity/known.json`).

### 6.5 Addressee lists cut at 242 characters — A2b-25 (low; app side: index-b — status `upstream`)

Field `metadata.recipient_name` of 9 letters is cut at 242 characters and ends in "..." (the remaining names stand in
the letter's address block): `data/stage3/letters/` LTR_19670410_JANAKI_HARIDASA_MUKUNDA_001,
LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001, LTR_19710612_MUKUNDA_NARA_NARAYANA_JE_001,
LTR_19710815_ISKCON_CALCUTTA_SUBALA_M_001, LTR_19710815_ISKCON_L_A_NAGAPATNI_TRA_001,
LTR_19710815_ISKCON_N_Y_BHAVANANDA_PA_001, LTR_19710815_ISKCON_PRESS_ADVAITA_UDD_001,
LTR_19711203_KARANDHARA_DON_PRSNI_JAY_001, LTR_19760324_NALINIKANTA_ROY_PANCHU_G_001. The letters' parser should not
cut the field. **Meanwhile in the app:** for 8 of them the index reads the rest of the names from the address block,
where the names are known elsewhere in the index (`build_report.json → people.recipientListCutInSource`).
LTR_19760324_NALINIKANTA_ROY_PANCHU_G_001 stays as the file has it.

### 6.6 Letters: the letter filed as its own postscript — A12-10, A2b-24 (medium; app side: shared-text, letters-people, index-b — status `upstream`)

In these files the source's conversion ends `body_text` where the name "A.C. Bhaktivedanta Swami" first stands. That
name can stand inside the text: in a sentence, a form, a list of signatories, or the letterhead above a letter. The
rest of the letter, often nearly all of it, is then filed as `postscript`. In 44 of the files the `postscript` holds
more words than `body_text`, and in 13 `body_text` has fewer than 15 words. Example: LTR_19650728_BURO_001 has 3
words in `body_text` and 534 in `postscript` (its `word_count` says 3). **Asked of the source:** split a letter at its closing signature only,
and keep `postscript` for a real P.S., N.B., cc or Encl. note. **78 files** (`data/stage3/letters/LTR_<…>.json`):

<details><summary>78 letters (prefix <code>LTR_</code>)</summary>

`19600918_VISITORS_BOOK_001`, `19650728_BURO_001`, `19651004_SRIPAD_NARAYANA_MAHARAJA_001`, `19660216_MR_DHARWARKAR_001`, `19661119_SRIPAD_NARAYANA_MAHARAJA_001`, `19661215_SRIPAD_NARAYANA_MAHARAJA_001`, `19670311_SAR_MAHARAJA_001`, `19670524_SRIPAD_NARAYANA_MAHARAJA_001`, `19670614_SRIPAD_NARAYANA_MAHARAJA_001`, `19670714_SRIPAD_NARAYANA_MAHARAJA_001`, `19670715_SRIPAD_NARAYANA_MAHARAJA_001`, `19670828_TO_WHOM_IT_MAY_CONCERN_001`, `19680225_PRADYUMNA_001`, `19680301_MANAGER_OF_PUNJAB_NATION_001`, `19680402_RAYARAMA_001`, `19680909_JANARDANA_001`, `19690314_SWAMI_BHAKTIVEDANTA_001`, `19690315_KRSNA_DASA_001`, `19690320_SELECTIVE_SERVICE_SYSTEM_001`, `19690903_GOPALA_KRSNA_001`, `19690907_MANAGER_OF_THE_PUNJAB_NA_001`, `19700315_ACYUTANANDA_001`, `19700414_BRAHMANANDA_001`, `19700729_UNKNOWN_001`, `19700817_JAYAPATAKA_001`, `19700929_CENTRAL_BANK_OF_INDIA_001`, `19701220_JAYAPATAKA_001`, `19710222_DEVAKINANDANA_001`, `19710314_WHOM_IT_MAY_CONCERN_001`, `19710320_CENTRAL_BANK_OF_INDIA_001`, `19710406_CENTRAL_BANK_OF_INDIA_001`, `19710413_TAMALA_KRSNA_001`, `19710417_KSIRODAKASAYI_001`, `19710419_TAMALA_KRSNA_002`, `19710503_THE_MANAGER_PUNJAB_NATIO_001`, `19710526_CENTRAL_BANK_OF_INDIA_001`, `19710906_KSIRODAKASAYI_ADHIKARI_001`, `19720110_HAYAGRIVA_001`, `19720224_MR_K_M_DIWANJI_001`, `19720407_ALL_ISKCON_TEMPLE_PRESID_001`, `19720422_ALL_TEMPLE_PRESIDENTS_001`, `19720828_UNKNOWN_001`, `19720909_GERALD_SAWAS_001`, `19720916_UNKNOWN_001`, `19721220_RESOLUTION_001`, `19740119_MANAGER_OF_PUNJAB_NATION_001`, `19740401_RESOLUTION_001`, `19740624_CENTRAL_BANK_OF_INDIA_001`, `19740718_WHOM_IT_MAY_CONCERN_001`, `19740914_GBC_GODBROTHERS_001`, `19740915_RESOLUTION_001`, `19740921_SYNDICATE_BANK_001`, `19741113_DEOJI_PUNJA_001`, `19741117_AGENT_CENTRAL_BANK_OF_IN_001`, `19741117_UNKNOWN_001`, `19741119_PUNJAB_NATIONAL_BANK_001`, `19741126_ATTORNEY_GENERAL_S_DEPAR_001`, `19741227_HRDAYANANDA_001`, `19741229_MR_PUNJA_001`, `19750405_ALFRED_FORD_001`, `19750604_PRANAVA_001`, `19750616_W_D_CURRIER_001`, `19750712_RAMESVARA_001`, `19750824_CERTIFICATION_FOR_JAYAPA_001`, `19751111_THE_MANAGER_SYNDICATE_BA_001`, `19760319_GURUKRPA_001`, `19760626_MANAGER_AMERICAN_EXPRESS_001`, `19760630_VASUDEVA_001`, `19760918_MANAGER_OF_LLOYDS_BANK_001`, `19761103_SACIMATA_001`, `19761118_GURUDASA_001`, `19770116_ATTORNEY_GENERAL_S_DEPAR_001`, `19770118_MANAGER_CENTRAL_BANK_OF_001`, `19770320_LOAN_AGREEMENT_001`, `19770709_ALL_G_B_C_ALL_TEMPLE_PRE_001`, `UNDATED_BTG_FRIEND_MATHURA_U_P_D_001`, `UNDATED_RAYARAMA_UNKNOWN_PLACE_U_001`, `UNDATED_UNKNOWN_UNKNOWN_PLACE_UN_001`

</details>

Also: `LTR_19770408_H_S_DWIVEDI_001` holds after the signature, as its `postscript`, a letter of M. Channa Reddy to
Śrīla Prabhupāda ("My dear Pujya Swamijee, … sd/(M. Channa Reddy)", with "My" run together with the typist's
reference). That is another writer's letter and should be a unit of its own, or marked as an enclosure.
**Meanwhile in the app:** the letter page reads such a postscript on with the letter, in the file's order, without the
heading "Postscript" (`postscriptGoesOn`, `src/features/letters/letterText.ts`), and real notes keep the heading. The
word count includes the postscript (index-b: of 1,270 letters with a postscript, 67 by its rule hold the letter itself
there).

### 6.7 Letters: the place runs into the next words — A4a-31 (low; app side: search, letters-people — status `fixed` for the app)

Field `metadata.place_written` of **61 letters** runs on into the text that follows it in the letter: the typist's
reference "LT", the salutation "My dear …", a name or an address ("Los AngelesMy" 9 times, "BombayLT" 4, "Los AngelesLT" 3,
"BombayMy" 3, …). It is found by program as a lower-case letter followed by a capital inside the field. One more,
`LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001`, has "Bombayh". **Asked of the source:** end the field at the place
name. The letters (prefix `LTR_`):

<details><summary>61 letters</summary>

`19670314_BRAHMANANDA_002`, `19670410_JANAKI_HARIDASA_MUKUNDA_001`, `19690211_UPENDRA_001`, `19700425_KASTURIKA_001`, `19701119_PURI_MAHARAJ_001`, `19710118_SRI_D_JI_001`, `19710219_GERALD_001`, `19710222_JITENDRIYA_001`, `19710503_THE_MANAGER_PUNJAB_NATIO_001`, `19710815_ISKCON_N_Y_BHAVANANDA_PA_001`, `19711003_SATSVARUPA_001`, `19711121_RSI_KUMARA_001`, `19720109_BHAVANANDA_002`, `19720117_ANNUTTAMA_DAS_BRAHMACHAR_001`, `19720131_AMARENDRA_DAS_001`, `19720304_DASARHA_001`, `19720327_KOUMADAKI_001`, `19720408_PURI_MAHARAJ_001`, `19720427_HAYAGRIVA_001`, `19720505_NIRANJAN_001`, `19720519_AKSOJA_001`, `19720526_PURI_MAHARAJ_001`, `19720614_SURASRESTHA_001`, `19720625_AKSOJA_1_001`, `19720721_GOVARDHAN_001`, `19720815_BANK_OF_AMERICA_001`, `19720816_SUKADEVA_001`, `19721007_PURI_MAHARAJ_001`, `19721105_PURI_MAHARAJJI_001`, `19721228_JAGGADEVA_001`, `19730120_PURI_MAHARAJJI_001`, `19730129_SUKADEVA_2_001`, `19730403_PURI_MAHARAJ_001`, `19730410_SPIRITUAL_SONS_001`, `19730425_DINATARINI_001`, `19730425_MAHAJAN_2_001`, `19730427_BAPI_001`, `19730508_GOVARDHAN_2_001`, `19730508_SONS_AND_DAUGHTERS_001`, `19730617_CAROL_001`, `19730820_SUKADEVA_4_001`, `19730929_BHAGAVAN_DAS_001`, `19731018_GOVARDHAN_DAS_001`, `19731208_MAHAJAN_3_001`, `19731215_BHUTATMA_001`, `19731229_YASOMATINANDANA_001`, `19740109_SUKADEVA_1_001`, `19740526_SAURABHA_001`, `19740921_SYNDICATE_BANK_001`, `19741018_DHANANJAYA_DAS_001`, `19741119_PUNJABE_NATIONAL_BANK_001`, `19741119_PUNJAB_NATIONAL_BANK_001`, `19751005_BHAGAVAN_001`, `19760210_AKSHAYANANDA_SWAMI_001`, `19760324_NALINIKANTA_ROY_PANCHU_G_001`, `19761022_SATSVARUPA_001`, `19770205_YAMUNA_001`, `19770429_JAYANTA_001`, `19770429_SURENDRA_KUMAR_001`, `19770503_PRABHAKAR_MISHRA_001`, `19770506_GERMAN_DISCIPLES_001`

</details>

**Meanwhile in the app:** the index reads the place name at the start of each value, so all 61 letters are on their
place's page ("Los AngelesMy" → Los Angeles). The search index drops the run-on words. The letter header shows the
file's value with the index's place beside it where the two differ ("Bombayh (Bombay)").

### 6.8 References that point to the wrong verse or to no verse — A1a-10, A1a-11, A2a-20 (low; app side: shared-text, talks-text, index-a — status `upstream` / `fixed`)

Text of the books and transcripts as the source files have it (field: the purport `purport_full` with its copy in
`purport_paragraphs`, the prose `full_chapter_text` with its copy in `chunks[].text`, the talk `segments[].text`).
The printed book is the authority; "meant" is our reading.

| File(s) | As the file has it | Meant |
|---|---|---|
| verses SB_3_14_032, SB_3_31_038, SB_3_32_027, SB_3_33_020, SB_5_01_041, SB_5_03_003, SB_9_04_025, SB_9_09_045; other_texts TQK_CH13 | `[Bg. 9.59]` (the link inside points to Bg. 2.59) | Bg. 2.59 |
| other_texts POP_CH08, POP_CH10, RV_CH07; verses SB_5_01_035, SB_5_16_020, SB_5_18_009, SB_5_25_014, SB_6_01_050, SB_6_04_027 (in the verses also in `quoted_scriptures[].quoted_text_iast`) | `[Cc. Antya 20.29, Śikṣāṣṭaka 5]` | Cc. Antya 20.32 (Śikṣāṣṭaka 5) |
| other_texts OWTK_CH01 | `(Bg. 6.28)` | Bg. 6.27 |
| verses SB_3_29_038 | `Caitanya caritāmṛta (Ādi 5.14)` for "ekale īśvara kṛṣṇa" | Ādi 5.142 (SB_10_09_020 has it right) |
| verses SB_4_24_044, SB_4_30_024 | `(Bg. 5.30)`, `Brahma-saṁhitā (Bg. 5.45)` | verses of the Brahma-saṁhitā written as "Bg." (Bs. 5.30, 5.45) |
| verses SB_1_13_019, SB_1_17_025 | `(Bg.12.32)`, `(Bg. 17.56)` | no such verse (Bg. 12 has 20 verses, Bg. 17 has 28) |
| verses CC_MADHYA_24_330 | `Śrīmad-Bhāgavatam (7.32.11)` | no such chapter (SB 7 has 15) |
| talks 720304_CONV_CALCUTTA S03, S07 (in `normalized_text`) | `[SB 6.30]`, `[Cc 17.186]` | no verse named |
| talks 740721_SB_1_2_19_NEW_VRINDABAN S01 | `[SB 1.2 17]` | probably SB 1.2.17 (a dot lost) |
| talks 741116_SB_3_25_16_BOMBAY S07 | `[SB 2.1 invocation]` | no verse named |
| talks 761123_SB_5_6_1_VṚNDĀVANA S04 | `[Bg. 118.61]` | probably Bg. 18.61 |
| talks 710501_CONV_BOMBAY S01 | `(SB.7.6.3)` | SB 7.6.3, spelt so that no reference reader takes it |

Brackets left open or never opened around references are in 661202_CC_MADHYA_20_119_NEW_YORK S05,
661204_CC_MADHYA_20_124_NEW_YORK S03, 670120_CC_MADHYA_25_19_SAN_FRANCISCO S04, 670121_CC_MADHYA_25_29_SAN_FRANCISCO
S01–S02 and 680521_CONV_BOSTON S04. **Meanwhile in the app:** a label slip opens the verse its link names (the label
is shown as written), and the verse panel says plainly when a reference finds no verse. `public/index/unresolved.json`
lists all 266 references in 2,159 places that find no text in the library. Most of them are verses the library does
not hold yet (SB after Canto 10, Chapter 13); the rest are slips like those above.

### 6.9 Broken link code of the conversion — A4a-31, U16 (low; app side: shared-text, fidelity — status `fixed` for the app)

A whole-collection scan of the verse, prose, letter and song texts for unbalanced `[[…]]` link code finds these 5 units
(3 more hits are an editor's bracket inside a bracket, `[sac-cid-ānanda-vigraha [Bs. 5.1]]` in SB 5.5.19, 5.19.4 and
5.26.39, as the book prints it):

| File | Field | As the file has it |
|---|---|---|
| `verses/CC/CC_MADHYA_17_096.json` | `purport_full` (¶1) | `… knower of the Vedas." (Bg. 15.15)]]`: a closing `]]` without its opening `[[bg/15/15|` |
| `verses/CC/CC_MADHYA_22_100.json` | `purport_full` (¶3) | the same |
| `other_texts/NOD/NOD_CH13.json` | `full_chapter_text`, `chunks[]` | `brahma-bhuta*[*SB 4.30.20] ]]`: a closing `]]` without its opening |
| `other_texts/NOD/NOD_CH35.json` | `full_chapter_text`, `chunks[]` | the same |
| `other_texts/LCFL/LCFL_CH02.json` | `full_chapter_text`, `chunks[]` | `[[bg/2/13|[[bg/2/13|(Bg. 2.13)]]] ]]`: a link inside a link |

Also from the search builder (A4a-31): `## Chapter N` at the end of 17 BG purports (§ 6.4). **Meanwhile in the app:**
the pages show the reference without the stray code. The search index drops link code and keeps the label. The four
closings are listed as known source faults of the release check (`scripts/qa/fidelity/known.json`).

### 6.10 The talk transcripts — A12-01, A12-05, A12-17, A2a-20, A2a-26 (critical to low; app side: talks-text, index-b, kg-generator — status `fixed` for the app)

Counts over the 3,854 files of `data/stage3/lectures/`, from the builders of talks-text and kg-generator. The `<br>`
count was recounted at this run.

1. **`speaker_turns` hold less than the text (A12-01, critical).** In 2,515 talks the turns leave out 1,158,346 words
   (8.8 %) that `segments[].text` has. Example: 710923_RC1_NAIROBI S01 has one turn of 83 words, and the first
   ~440 words of the segment are in no turn. In 4,760 segments the first turn begins after the segment does (some of
   these words hold bold speaker marks that the parser left out: 670111_BG_10_8_NEW_YORK S02–S03).
2. **Speakers that are no speakers (A12-05, A12-17, A2a-26).** Read against the index's speaker rule (`label_kind`,
   `scripts/build_index.py`), 1,778 of 245,957 turns carry a "speaker" that is no speaker mark. Most of them are filed
   `speaker_role: audience`. They are the start of a sentence of Śrīla Prabhupāda ("But just see", "Kṛṣṇa says"),
   a number, "Purport", or an italic Sanskrit word before a colon (46: "*Māyā-balena*: …"; "Tapasya:", "Always:",
   "Frog:" in 730222_SB_6_1_15_AUCKLAND). Turns marked `turn_status: INFERRED_NO_EXPLICIT_MARKER` with
   `speaker_role: primary_lecturer` give a part that opens without a mark to Śrīla Prabhupāda while another speaker
   goes on. 893 parts in 585 talks open so; one example is Puruṣottama's account in 690505_CONV_BOSTON S03.
   In stage 4, 37 question nodes are Śrīla Prabhupāda's own questions to those present, and 14 are no questions, only
   the audience's replies (the reviewed list `scripts/overrides/asked.json`, kg-generator).
3. **Marks missing or damaged in the transcript.** He speaks again with no mark after another speaker:
   710807_RC1_LONDON S06, 760904_RC1_VṚNDĀVANA S05, 710322_CC_MADHYA_20_124_BOMBAY S01. His mark has no colon:
   710222_SB_6_3_30_GORAKHPUR S13, 720511_SB_2_7_2_HONOLULU S09. Bold is set like a mark on words that are no mark:
   680818_SB_7_9_12_MONTREAL ("Jagadīśa:"), 720511_SB_2_7_2_HONOLULU ("**Yogarddhim:**"). Damaged bold:
   `**Name*****: ***` in 710203_RC1_GORAKPHUR S01 and 710807_RC1_LONDON S17, `***Name:****` in 710905_RC1_LONDON S01,
   and `De**votees: **` in 710802_SB_6_1_16_NEW_YORK S06. Empty bold runs `****` occur about 220 times in about 117
   parts of 72–74 talks (the count depends on how runs of five are counted), for example 660523_BG_3_13_NEW_YORK S10.
4. **Web markup left in the text.** `<br>` occurs 148 times in 20 parts of 7 talks: 701205_CC_MADHYA_17_133_INDORE,
   701228/701229/701230_CONV_SURAT, 761014_CONV_CHANDIGARH, 761015_BG_UNKNOWN_CHANDIGARH and 761220_CONV_WARDHA.
   770126_RC2_JAGANNATHA_PURI S01 has colour tags `<span style="color:…">`. 720114_CONV_JAIPUR has the wiki switches
   `__NOEDITSECTION__ __NOTOC__` (S14), and there the heading "==== Hindi Transcription ====" runs on into the
   text (S08).
5. **Parts cut as overlapping windows**: 3,293 words stand twice in 5 talks — 730221_BG_2_9_AUCKLAND (1,000),
   660302_BG_2_7_NEW_YORK (743), 681219_BG_2_62_LOS_ANGELES (700), 730226_BG_2_12_JAKARTA (650) and
   721009_BG_2_44_HONOLULU (200).

**Asked of the source:** build `speaker_turns` so that their words are the words of `text`, or drop the field. Start a
turn only at a bold or paragraph-initial mark that names a speaker. Keep an inferred speaker apart from a marked one,
or leave it out. Strip web markup in the conversion, and cut segments without overlap. **Meanwhile in the app:** the
talk page reads `segments[].text` and the transcript's own marks only (`parseTalk`, `src/features/lectures/lib.ts`).
Unmarked words stand without a name, and repeated window words are printed once. The Q&A index and the digest read the
turns the same way. `scripts/qa/fidelity/talks.mjs` proves that every word is shown.

### 6.11 Recordings filed twice, and dates known only in part — A10c-21, A3b-03 (low; app side: index-b, home-journeys-network — status `upstream`)

- **149 recordings stand in two files each** (`public/index/build_report.json → lectures.duplicatePairs`):
  - **138 pairs share their segment ids.** The second file's `segments[].lecture_id` is the first file's id, and the
    text is the same. In every pair one file is filed as a conversation (`CONV`), the other as an initiation (`IN`,
    71), an interview (`IV`, 38), a room conversation (`RC`, 17) or a public lecture (`PU`, 12). Both files are in
    `data/stage3/lectures/CONV_v2/`.
  - **11 more pairs were found by their text:**
    - 6 Śrīmad-Bhāgavatam classes are titled "Śrīmad-Bhāgavatam 1.x" but filed in the Bhagavad-gītā collection as
      `…_BG_UNKNOWN_…`: 720731_BG_UNKNOWN_GLASGOW (= 720731_SB_1_2_5_GLASGOW), and 740531, 740601, 740602, 740603 and
      740604_BG_UNKNOWN_GENEVA (= 740531_SB_1_7_6, 740601_SB_1_13_10, 740602_SB_1_13_11, 740603_SB_1_13_12 and
      740604_SB_1_13_15_GENEVA).
    - The remaining pairs: 710319_SB_10_22_35_BOMBAY = 710319_CONV_BOMBAY; 721009_AR_HONOLULU = 721009_BG_2_44_HONOLULU;
      660302_BG_2_7_UNKNOWN = 660302_BG_2_7_NEW_YORK (the place is only in the second); 680510_CONV_BOSTON_B =
      680510_CONV_BOSTON; 681216_BG_2_46_LOS_ANGELES = 681216_BG_2_62_LOS_ANGELES (one text, two verse ranges).
- **Dates known only in part.** 4 talks are dated by year or month: 660000_CC_ADI_03_87_NEW_YORK (1966),
  720200_SB_1_1_1_LOS_ANGELES (1972-02), 740700_CONV_NEW_VRINDABAN_USA and 740700_RC_NEW_VRINDABAN_USA (1974-07).
  13 letters have no date though their file name carries a year or month: LTR_19490000_SIR_001,
  LTR_19550000_BROTHER_001, LTR_19580000_BROTHER_001, LTR_19640000_SHASTRYJI_001, LTR_19640000_SIR_001,
  LTR_19670000_SATSVARUPA_HANSADUTTA_001, LTR_19690000_ARCHBISHOP_OF_CANTERBURY_001,
  LTR_19690000_SUMATI_MORARJEE_001, LTR_19700000_JANANIVASA_001, LTR_19730000_SUKADEVA_5_001,
  LTR_UNDATED_JAYADVAJA_1975_001, LTR_UNDATED_MAHAMSA_SWAMI_FEBRUARY_1_001 and LTR_UNDATED_SVATI_UNKNOWN_PLACE_JANU_001.

**Asked of the source:** keep one file per recording, or mark the second one (as `content_duplicate_of` does for songs)
with its own segment ids. File the six classes under the Bhāgavatam. Carry a partial date as a partial date.
**Meanwhile in the app:** the index marks the second file `dupOf` and counts the recording once, and journeys hold a
recording once. A partial date is kept as `dp` and shown as "July 1974 (day not recorded)".

<details><summary>The 138 pairs that share segment ids</summary>

`660330_CONV_NEW_YORK` = `660330_PU_NEW_YORK`; `670316_CONV_SAN_FRANCISCO` = `670316_PU_SAN_FRANCISCO`; `680309_CONV_SAN_FRANCISCO` = `680309_IV_SAN_FRANCISCO`; `680310_CONV_SAN_FRANCISCO` = `680310_IN_SAN_FRANCISCO`; `680312_CONV_SAN_FRANCISCO` = `680312_IV_SAN_FRANCISCO`; `680324_CONV_SAN_FRANCISCO` = `680324_IN_SAN_FRANCISCO`; `680509_CONV_BOSTON` = `680509_IN_BOSTON`; `680521_CONV_BOSTON` = `680521_IN_BOSTON`; `680717_CONV_MONTREAL` = `680717_PU_MONTREAL`; `680724_CONV_MONTREAL` = `680724_IN_MONTREAL`; `680729_CONV_MONTREAL` = `680729_IN_MONTREAL`; `680815_CONV_MONTREAL` = `680815_IN_MONTREAL`; `680825_CONV_MONTREAL` = `680825_RC_MONTREAL`; `680905_CONV_NEW_YORK` = `680905_IN_NEW_YORK`; `680924_CONV_SEATTLE` = `680924_IV_SEATTLE`; `681201_CONV_LOS_ANGELES` = `681201_IN_LOS_ANGELES`; `681217_CONV_LOS_ANGELES` = `681217_IV_LOS_ANGELES`; `681219_CONV_LOS_ANGELES` = `681219_IN_LOS_ANGELES`; `681221_CONV_LOS_ANGELES` = `681221_PU_LOS_ANGELES`; `681225_CONV_LOS_ANGELES` = `681225_PU_LOS_ANGELES`; `681226_CONV_LOS_ANGELES` = `681226_IV_LOS_ANGELES`; `681228_CONV_LOS_ANGELES` = `681228_IN_LOS_ANGELES`; `681228_CONV_LOS_ANGELES_B` = `681228_PU_LOS_ANGELES_B`; `681229_CONV_LOS_ANGELES` = `681229_PU_LOS_ANGELES`; `681230_CONV_LOS_ANGELES` = `681230_IV_LOS_ANGELES`; `681231_CONV_LOS_ANGELES` = `681231_PU_LOS_ANGELES`; `690107_CONV_LOS_ANGELES` = `690107_PU_LOS_ANGELES`; `690212_CONV_LOS_ANGELES` = `690212_IV_LOS_ANGELES`; `690325_CONV_HAWAII` = `690325_IN_HAWAII`; `690521_CONV_NEW_VRINDAVAN` = `690521_IN_NEW_VRINDAVAN`; `690525_CONV_NEW_VRINDAVAN` = `690525_IN_NEW_VRINDAVAN`; `690716_CONV_LOS_ANGELES_B` = `690716_IN_LOS_ANGELES_B`; `690827_CONV_HAMBURG` = `690827_IN_HAMBURG`; `691224_CONV_BOSTON_B` = `691224_RC_BOSTON`; `691226_CONV_BOSTON` = `691226_IN_BOSTON`; `700220_CONV_LOS_ANGELES` = `700220_IN_LOS_ANGELES`; `700222_CONV_LOS_ANGELES` = `700222_IN_LOS_ANGELES`; `700720_CONV_LOS_ANGELES` = `700720_IN_LOS_ANGELES`; `700802_CONV_LOS_ANGELES` = `700802_PU_LOS_ANGELES`; `710516_CONV_SYDNEY` = `710516_IV_SYDNEY`; `710626_CONV_PARIS_B` = `710626_IV_PARIS_B`; `710703_CONV_LOS_ANGELES` = `710703_IN_LOS_ANGELES`; `710705_CONV_LOS_ANGELES` = `710705_IN_LOS_ANGELES`; `710713_CONV_LOS_ANGELES` = `710713_IN_LOS_ANGELES`; `710717_CONV_DETROIT` = `710717_IN_DETROIT`; `710718_CONV_DETROIT` = `710718_IN_DETROIT`; `710721_CONV_NEW_YORK` = `710721_IN_NEW_YORK`; `710722_CONV_NEW_YORK` = `710722_IN_NEW_YORK`; `710723_CONV_NEW_YORK` = `710723_IN_NEW_YORK`; `710724_CONV_NEW_YORK` = `710724_IN_NEW_YORK`; `710725_CONV_NEW_YORK_B` = `710725_IN_NEW_YORK_B`; `710726_CONV_NEW_YORK_B` = `710726_IN_NEW_YORK_B`; `710728_CONV_NEW_YORK_B` = `710728_IN_NEW_YORK_B`; `710729_CONV_GAINESVILLE` = `710729_IV_GAINESVILLE`; `710805_CONV_LONDON_B` = `710805_IV_LONDON_B`; `710822_CONV_LONDON` = `710822_IN_LONDON`; `710907_CONV_LONDON` = `710907_IN_LONDON`; `711110_CONV_DELHI` = `711110_IV_DELHI`; `720118_CONV_JAIPUR` = `720118_IN_JAIPUR`; `720317_CONV_BOMBAY` = `720317_IN_BOMBAY`; `720406_CONV_MELBOURNE` = `720406_IN_MELBOURNE`; `720409_CONV_SYDNEY` = `720409_IN_SYDNEY`; `720430_CONV_TOKYO` = `720430_IN_TOKYO`; `720507_CONV_HONOLULU` = `720507_IN_HONOLULU`; `720523_CONV_LOS_ANGELES` = `720523_IN_LOS_ANGELES`; `720527_CONV_LOS_ANGELES` = `720527_IN_LOS_ANGELES`; `720527_CONV_LOS_ANGELES_B` = `720527_PU_LOS_ANGELES_B`; `720621_CONV_LOS_ANGELES` = `720621_IN_LOS_ANGELES`; `720625_CONV_LOS_ANGELES` = `720625_RC_LOS_ANGELES`; `720626_CONV_LOS_ANGELES` = `720626_RC_LOS_ANGELES`; `720630_CONV_SAN_DIEGO` = `720630_IN_SAN_DIEGO`; `720630_CONV_SAN_DIEGO_B` = `720630_IV_SAN_DIEGO_B`; `720720_CONV_PARIS_B` = `720720_IV_PARIS_B`; `720811_CONV_LONDON` = `720811_IV_LONDON`; `720829_CONV_LOS_ANGELES` = `720829_IN_LOS_ANGELES`; `720901_CONV_NEW_VRINDAVAN` = `720901_IN_NEW_VRINDAVAN`; `720909_CONV_PITTSBURGH` = `720909_IV_PITTSBURGH`; `721022_CONV_VṚNDĀVANA` = `721022_IN_VṚNDĀVANA`; `730126_CONV_CALCUTTA` = `730126_IN_CALCUTTA`; `730416_CONV_LOS_ANGELES` = `730416_IN_LOS_ANGELES`; `730501_CONV_LOS_ANGELES` = `730501_IN_LOS_ANGELES`; `730515_CONV_LOS_ANGELES` = `730515_IN_LOS_ANGELES`; `730806_CONV_LONDON` = `730806_IV_LONDON`; `730912_CONV_LONDON` = `730912_IV_LONDON`; `731205_CONV_LOS_ANGELES` = `731205_IN_LOS_ANGELES`; `731210_CONV_LOS_ANGELES` = `731210_IN_LOS_ANGELES`; `731225_CONV_LOS_ANGELES` = `731225_IN_LOS_ANGELES`; `740110_CONV_LOS_ANGELES` = `740110_IN_LOS_ANGELES`; `740128_CONV_HONOLULU` = `740128_IN_HONOLULU`; `740426_CONV_TIRUPATI` = `740426_IV_TIRUPATI`; `740700_CONV_NEW_VRINDABAN_USA` = `740700_RC_NEW_VRINDABAN_USA`; `740701_CONV_MELBOURNE` = `740701_IN_MELBOURNE`; `740704_CONV_CHICAGO` = `740704_IV_CHICAGO`; `740910_CONV_VṚNDĀVANA` = `740910_RC_VṚNDĀVANA`; `740911_CONV_VṚNDĀVANA` = `740911_RC_VṚNDĀVANA`; `750222_CONV_CARACAS` = `750222_IN_CARACAS`; `750228_CONV_ATLANTA` = `750228_PU_ATLANTA`; `750305_CONV_NEW_YORK` = `750305_IV_NEW_YORK`; `750525_CONV_FIJI` = `750525_IV_FIJI`; `750603_CONV_HONOLULU` = `750603_IN_HONOLULU`; `750622_CONV_LOS_ANGELES` = `750622_RC_LOS_ANGELES`; `750624_CONV_LOS_ANGELES` = `750624_RC_LOS_ANGELES`; `750709_CONV_CHICAGO` = `750709_IV_CHICAGO`; `750710_CONV_CHICAGO` = `750710_IN_CHICAGO`; `750711_CONV_CHICAGO` = `750711_IN_CHICAGO`; `750721_CONV_SAN_FRANCISCO` = `750721_IN_SAN_FRANCISCO`; `751118_CONV_BOMBAY` = `751118_IN_BOMBAY`; `760205_CONV_MĀYĀPUR` = `760205_IN_MĀYĀPUR`; `760316_CONV_MĀYĀPUR` = `760316_IN_MĀYĀPUR`; `760404_CONV_VṚNDĀVANA` = `760404_IN_VṚNDĀVANA`; `760423_CONV_MELBOURNE` = `760423_IN_MELBOURNE`; `760603_CONV_LOS_ANGELES` = `760603_IV_LOS_ANGELES`; `760604_CONV_LOS_ANGELES` = `760604_IV_LOS_ANGELES`; `760608_CONV_LOS_ANGELES` = `760608_RC_LOS_ANGELES`; `760609_CONV_LOS_ANGELES` = `760609_RC_LOS_ANGELES`; `760610_CONV_LOS_ANGELES` = `760610_RC_LOS_ANGELES`; `760612_CONV_DETROIT` = `760612_IV_DETROIT`; `760614_CONV_DETROIT` = `760614_RC_DETROIT`; `760615_CONV_DETROIT` = `760615_IN_DETROIT`; `760618_CONV_TORONTO_B` = `760618_IN_TORONTO`; `760618_CONV_TORONTO_C` = `760618_IV_TORONTO_B`; `760622_CONV_NEW_VRINDAVAN` = `760622_RC_NEW_VRINDAVAN`; `760623_CONV_NEW_VRINDAVAN` = `760623_RC_NEW_VRINDAVAN`; `760627_CONV_NEW_VRINDAVAN` = `760627_RC_NEW_VRINDAVAN`; `760630_CONV_WHEELING_W._VIRGINIA` = `760630_IV_WHEELING_W._VIRGINIA`; `760708_CONV_WASHINGTON_D.C._B` = `760708_IV_WASHINGTON_D.C._B`; `760714_CONV_NEW_YORK_B` = `760714_IV_NEW_YORK_B`; `760716_CONV_NEW_YORK` = `760716_IV_NEW_YORK`; `760717_CONV_NEW_YORK` = `760717_IV_NEW_YORK`; `760723_CONV_LONDON` = `760723_IV_LONDON`; `760727_CONV_LONDON` = `760727_IV_LONDON`; `760809_CONV_TEHRAN` = `760809_RC_TEHRAN`; `760822_CONV_HYDERABAD` = `760822_IN_HYDERABAD`; `760831_CONV_DELHI` = `760831_IN_DELHI`; `761016_CONV_CHANDIGARH` = `761016_IV_CHANDIGARH`; `761231_CONV_BOMBAY` = `761231_IV_BOMBAY`; `770226_CONV_MĀYĀPUR_B` = `770226_IV_MĀYĀPUR_B`; `770405_CONV_BOMBAY` = `770405_IV_BOMBAY`

</details>

### 6.12 Songs — A7a-16, A7a-36, A7a-17, A7a-19 (low; app side: songs, shared-build — status `upstream`, `fixed`, `needs-owner`)

- **The same song under two or more ids, unmarked (A7a-16).** `content_duplicate_of` is set on 2 other songs only.
  These are the same text: SONG_GAURA_GOVINDA_GANA_SUNA_HE_RASIKA_JANA = SONG_SAHASRA_SAHASRA_KANE_LOLIYA_LOLIYA_PADE_MUKHE;
  SONG_PRALAYA_PAYODHI_JALE = SONG_SRI_DASAVTAR_STOTRA; SONG_SRI_SACITANAYASTAKA = SONG_UJJVALA_VARANA;
  SONG_BIRALE_BASIYA_EKECWARA = SONG_BIRALE_BASIYA_EKESWARA = SONG_BIRALE_VASIYA_EKESWARA = SONG_BIRALE_BASIYA_EKESVARE;
  SONG_GAURAGGA_BIHARA_I_PARAMA_ANANDE ("Vasudeva Ghosa (attributed)") = SONG_GAURANGA_BIHARA_I_PARAMA_ANANDE ("Unknown");
  SONG_AMI_PATHE_PATHE_GHURI_BHIKHARINI ("Unknown") = SONG_RAJA_RANI_MIRA ("Mira Bhai");
  SONG_PURABE_GOBARDHANA_DHARALA_ANUJA_YARA = SONG_PURUBE_GOBARDHANA_DHARILA_ANUJA_YARA;
  SONG_GORA_DAYARA_ABADHI_GUNA_NIDHI = SONG_GORA_MORA_DAYARA_ABADHI_GUNA_NIDHI;
  SONG_ANTARA_NITAI_BAHIRE_NITAI = SONG_ANTARE_NITAI_BAHIRE_NITAI; SONG_KRSNAYA_VASUDEVAYA_DEVAKI_NANDANAYA_CA =
  SONG_KUNTI_STUTI; SONG_CAUDIKE_GOBINDA_DHWANI_SUNI_PAHUM_HASE = SONG_CODIGE_GOBINDA_DHWANI_SUNI_PAHUM_HASE;
  SONG_MAHA_PRASADA_MANTRA / SONG_SARIRA_AVIDYA_JALA / SONG_PRASADAM_PRAYERS;
  SONG_ATAEVA_TARA_NAHE_NIRJANA_BHAJANA (Śrīla Prabhupāda) / SONG_ATAEVA_TANRA_NAHE_NIRJANA_BHAJANA (no author).
  **Asked:** set `content_duplicate_of`, and one author.
- **"Song_" before the subtitle (A7a-36).** `song_profile.subtitle` begins with the file-name prefix "Song_" in
  **123** of the 1,566 song files (recounted). In 104 of them the subtitle is only the title again ("Song_Obeisance 10").
  Affected: SONG_OBEISANCE_3 … SONG_OBEISANCE_108 (103 files, `_22_23`, `_25_26` and `_95_96` among them), and
  SONG_ABHIDHEYADHIDEVA_PRANAMA, SONG_BORO_KRPA_KOILE_KRSNA, SONG_CETO_DARPANA_MARJANAM, SONG_HARE_KRISHNA_MAHAMANTRA,
  SONG_MANGALACARAN, SONG_PANCA_TATTVA_MAHAMANTRA, SONG_PHALA_SRUTIH, SONG_PRAYOJANADHIDEVA_PRANAMA,
  SONG_SAMBANDHADHIDEVA_PRANAMA, SONG_SRILA_BHAKTIVINODA_PRANATI, SONG_SRILA_GAURAKISORA_PRANATI,
  SONG_SRILA_JAGANNATHA_PRANATI, SONG_SRILA_PRABHUPADA_PRANATI, SONG_SRI_GAURANGA_PRANAMA, SONG_SRI_GURU_PRANAMA,
  SONG_SRI_KRISHNA_PRANAMA, SONG_SRI_PANCA_TATTVA_PRANAMA, SONG_SRI_RADHA_PRANAMA, SONG_SRI_RUPA_PRANAMA and
  SONG_SRI_VAISHNAVA_PRANAMA. The whole list is in `docs/audit/fix/requests/upstream--songs--A7a-36.md`.
  **Asked:** drop the prefix, and leave the subtitle empty where it repeats the title.
- **Names without diacritics, and authors who may be one person (A7a-17, an owner decision).** 62 of the 94 author
  names have no diacritics ("Bhaktivinoda Thakura" beside "Balarāma dāsa"), and 764 of the 1,566 titles are plain
  ASCII. Six pairs of author ids may each be one person; this is not asserted:
  - Govinda dāsa (23 songs, all "attributed") / Govinda Dasa Kaviraja (84)
  - Rāmānanda (4) / Ramananda Raya (1)
  - Jagannātha dāsa (2) / Jagannatha Dasa Babaji (1)
  - Kṛṣṇa dāsa (11) / Krsnadasa Kaviraja Goswami (16)
  - Narahari dāsa (57) / Narahari Sarakara (2)
  - Kānu dāsa (2) / Kanu Ramadasa Thakura (1)

  **Asked:** one checked name per author, with diacritics.
- **Stanzas without their text (A7a-19).** 940 stanzas of `stanza_index` are marked `extracted: false`; 546 of them
  are in Gītār Gān and 288 in the Śrīmad-Bhāgavatam Prayers. Of these, 363 (class `CANONICAL_FULL`) take lyric and
  translation from a linked verse. 553 (`CANONICAL_TRANSLATION`) take only the translation from a verse, so their
  Bengali lyric is nowhere in the data. The mahā-mantra page has no text of its own. **Asked:** carry the Gītār Gān
  lyrics and the mahā-mantra text.

**Meanwhile in the app:** the subtitle is shown without the prefix (`parse.ts`, `build_songs.py`). Names and titles
are shown as the data has them, and nothing is merged by guess. A stanza without a lyric shows its verse's text or a
note.

### 6.13 The knowledge files: what produced them, ids, registry — A10e-07, A10e-04, A10e-15, A6b-09 (medium to low; app side: pipeline, sync, kg-generator — status `upstream` / `partly` / `fixed`)

- **What produced each file (A10e-07).** The letters (6,582) and prose (1,145) files carry no prompt name. The verse
  files (20,301) carry none either; only `extraction_version` "KCKE_Book_With_Verses_Complete_Prompt_v8_8" names them.
  Of the 22,949 talk files, 22,947 have `prompt_version`. The prompts write version strings that are not their own:
  03_PROSE_CHAPTER_COMPLETE_PROMPT_v2_0 and 04_LETTERS_COMPLETE_PROMPT_v2_0 write `…Prompt_v1_0`, and
  06_CONVERSATION_DIALOGUE_COMPLETE_PROMPT_v1_0 writes KCKE_Lecture_Audio_Complete_Prompt_v9_4 (counted at this run
  over `extraction_metadata` of all 50,977 files). **Asked:** write the prompt's file name and its hash into
  `extraction_metadata` for every corpus, as the talks' extraction does. **Meanwhile:** the versions table calls the
  field "Version string written by the extraction" and says it does not identify the prompt.
- **Ids re-assigned without a map (A10e-04).** Commit `eacd82a0a` re-extracted 30 letters "with no content change".
  In `LTR_19670415_SRI_KRISHNA_PANDITJI_001` all 13 concept ids were replaced (8 renamed, 5 withdrawn), claims went
  from 5 to 2 and `…_CL_002` now holds what was `…_CL_004`. In the same file 13 of 14 relationship ids, 7 of 8 chunk
  ids and 5 of 6 instruction ids now stand for other content. Commit `b25a86038` changed every segment id in place in
  `data/stage3/lectures/CONV_v2/{691224_RC_BOSTON,760618_IN_TORONTO,760618_IV_TORONTO_B}.json` (24 segments; 8 ids now
  belong to another file's recording). **Asked:** whenever a repair or a re-extraction changes ids, publish an id map
  next to the change (old id → new id, or "withdrawn"), and never re-use an id for another statement.
  **Meanwhile:** every sync records renamed, withdrawn and re-assigned ids (`public/index/changes/`), and the digest
  publishes `public/kg/gone.json`.
- **The concept registry (A10e-15).** `data/stage7/concept_registry.json` and the merge decisions are outside the
  mirrored folders. **Asked:** say whether and when stage 7 can be mirrored (read only), and in which id form. The app
  applies approved merges only, through the reviewed table `scripts/overrides/concept_merges.json` (kg-generator).
- **Silent changes in the copied translation (A6b-09).** 688 knowledge files copy the verse translation with silent
  changes (quotes, dashes, diacritics, spellings), 46 of them larger (A6b-16). An extraction should copy the text
  unchanged or say that it is a copy. **Meanwhile:** the app takes every text from stage 3, and the knowledge-file
  page says that the copy inside can differ.

## 7. What the app waits for from the source — roadmap items

- **U2, steps 2–3 — the human review that exists (A10e-02, A10e-14, A10e-16; owner decisions).** The Bhagavad-gītā has
  been reviewed at the source: a ledger of 227 decisions, 216 signed by a named person, 137 on single items in 59 verse
  files (`data/stage8/review_decisions.csv`, `data/stage8/devotee_review/item_number_map.csv`). *Asked of the source:*
  publish the ledger, or an export of it, as a third folder the app can mirror, joined by item id. The ledger's text
  column has lost diacritics in 22 rows. Roles should replace names in `decided_by`, or the owner must decide to accept
  the names. The source should also accept rows written in the ledger's own columns by a future reviewers' tool, so
  that there is one review record. Ids must stay stable across re-extractions (§ 6.13). Waiting for this as well: the
  owner's decision 5 (may readers see the layer as it is) and the roles of U9a.
- **U5 — later stages of the source pipeline.** These need data from the source:
  - review at corpus scale (rulings carried forward by concept, sampling — the app would need to tell a person's ruling
    from a rule's);
  - the concept registry and its approved merges (§ 6.13);
  - the graph, embeddings and retrieval service of stages 6–12 (nothing needed for reading);
  - **the pastime corpus.** The source's intake report (`reports/stage1_pastime_intake_result.md`, § 9, at commit
    `de5f924fa` of 6 Dec 2026, 13:47 +05:30) gives the current corpus as **16,564 chapter files in 108 books by other
    authors** (83 `PDB_` books from the database dump and 25 `RTF_W` books from the RTF conversion), 25,518 episodes in
    the stage 3 dry run. Book permission is recorded for the 83 dump books: 48 yes, 30 no, 5 interviews. The report's
    earlier build (§ 1, at `e08b4597e`: 19,106 chapter files in 83 books, 19,816 episodes) is superseded. The corpus
    is not yet in `data/stage3`. First comes the owner's decision on rights (HANDOFF § 8 item 18).

  *Asked of the source:* say ahead when a new folder or a renamed collection comes, and give the per-book permission
  in the corpus's manifest. The app's sync and index stop on an unknown folder (A10e-05, A10e-06, A10e-17) and limit
  deletions per collection (A10e-08). Each knowledge file should also record which prompt produced it (§ 6.13).
- **U6 — the songs' knowledge files.** Stage 4 for the 1,566 songs does not exist yet. The source has specified it
  (stanza classes, two authority profiles per song — the lyric's and the translation's), but the prompt and the corpus
  entry are missing (A10e-18). Waiting for this as well: the owner's decision 6 (the translations are "translator
  unnamed, reference only").
- **U16 (2) — an errata list for the source:** sections 1–4 and 6.8–6.9 of this report. Their text places are all
  in `scripts/overrides/source_errata.json` (127 units, 167 places; those of 6.8–6.9 — 35 units, 36 places — with
  the kinds `reference` and `link-code`), and `check_source_errata.py` checks every one against the mirror; its
  `--scan` finds new broken link code by itself.

## 8. Findings of this build whose correction is at the source

Taken from `docs/audit/fix/status/*.jsonl` at the final run of this package (6 Dec 2026, 09:00 UTC, checked again at
15:13 UTC; the last line of an id counts). The 14 findings marked `upstream` are:

| Finding | Severity | Package (app side) | What the source must correct | § |
|---|---|---|---|---|
| A1a-15 | high | upstream | "of" for "as" in 15 words of BBD_CH01 | 1 |
| A6b-08 | high | upstream | 63 verse translations: more than the translation; scanning errors | 2, 3 |
| A8b-03 | low | upstream | storage addresses (20,301 files) and a local path (7,727 files) in stage 4 | 5 |
| A8b-02 | critical | pipeline | e-mail addresses in 378 stage 4 files | 6.1 |
| A5a-34 | high | index-a | 13 chapters (1,008 verse files) with another chapter's title | 6.2 |
| A10e-01 | critical | index-a | 18 pieces by other writers under tier P0A; stage 3 and 4 codes disagree | 6.3 |
| A12-06 | medium | shared-build (reader-verse, reader-books) | the next chapter's heading at the end of 17 BG purports and 9 prose chapters | 6.4 |
| A2b-25 | low | index-b | 9 addressee lists cut at 242 characters | 6.5 |
| A12-10 | medium | shared-text (letters-people) | 78 letters filed as their own postscript; one letter of another writer | 6.6 |
| A1a-10 | low | shared-text | references with a wrong label or naming no verse | 6.8 |
| A10c-21 | low | index-b | 149 recordings in two files; partial dates; undated letters | 6.11 |
| A7a-16 | low | shared-build | the same song under two or more ids | 6.12 |
| A10e-07 | medium | pipeline | no prompt name in 28,030 knowledge files; wrong version strings | 6.13 |
| A10e-15 | low | kg-generator | the concept registry is not in the mirrored folders | 6.13 |

Marked otherwise, because the app side is done or waits for the owner, but with a source part in this report:
A12-07 and A12-03 (§ 4), A2b-24 (§ 6.6), A4a-31 (§§ 6.7, 6.9), A1a-11 and A2a-20 (§ 6.8),
A1a-28 (§ 6.8, `unresolved.json`), U16 (§ 6.9), A12-01, A12-05, A12-17 and A2a-26 (§ 6.10), A3b-03 (§ 6.11), A7a-36,
A7a-17 and A7a-19 (§ 6.12), A10e-04 and A6b-09 (§ 6.13), A6b-16 (sections 1–4: the errata list), and A10e-02,
A10e-13, A10e-14, A10e-16, A10e-17, A10e-18 and U2, U5, U6 (§ 7). `python3 scripts/overrides/check_source_errata.py --status`
prints the `upstream` table again.

## 9. When a correction arrives

1. The source corrects the files, and `scripts/ops/sync_source.sh` brings them into the mirrors (never an edit here).
2. `python3 scripts/overrides/check_source_errata.py` then names every listed place that is no longer in the mirror.
   Take those entries out of `scripts/overrides/source_errata.json` and out of this report; the note on the page goes
   with them. `--scan` makes sure a sync has not brought new faults of the same kinds.
3. For § 5 and § 6.1, count again over `data/stage4`, files only, never a value. For example:
   `rg -l 'gs://' data/stage4 | wc -l`, `rg -l '[A-Za-z]:\\\\' data/stage4 | wc -l` and
   `rg -l '"input_file_supplied_by":\s*"[^"]*@' data/stage4 | wc -l`. Today these give 20,301, 7,727 and 378 (at the
   review, 20,301, 7,683 and 378: `docs/audit/evidence/A8b/scan_stage4_rg.txt`; the 44 letter files of the source's
   commit `3026e50e4` added 44 local paths).
4. The places of §§ 6.8–6.9 are in the reviewed list as well (step 2 applies to them). For §§ 6.6–6.7 and
   6.10–6.13 the lists stand in this report only. The builders' status lines and the index's
   `build_report.json` say how each was found, and the next run of this package recounts them.
