# What has to be corrected in the source repository

For the maintainers of `zelarhq/kkce-kg-poc`, through the owner of Vāṇī Atlas. Written by the audit build of
6 December 2026 (work package `upstream`); kept by whoever continues it (see the end).

**What this is.** Vāṇī Atlas shows two folders of the source repository exactly as they are: `data/stage3` (mirrored
at commit `b25a86038f61`, 5 Dec 2026) and `data/stage4` (at `4dae31fe7d87`, 6 Dec 2026). Neither folder has changed
at the source since then (checked against the source's commit `e08b4597e556` of 6 Dec 2026, 03:43 +05:30), so
everything below is still to be corrected there. The app never corrects a source file: it shows the file as it is and,
where a text is wrong, it may set a short note beside it until the corrected file arrives with the next sync.

**How the lists were made.** By program, over the mirrors, which are byte-for-byte copies of the source; every place
named below was found again in its file just before this report was written. Paths are those of the source
repository. "As the file has it" is quoted exactly; "meant" is our reading of an obvious fault — the printed book is
the authority, and the source team should check each correction against it.

- `scripts/overrides/source_errata.json` — every text place of sections 1–4 (92 files, 131 places): file, field,
  the text as the file has it, what is meant, and one plain sentence a page may show to readers (61 of the files).
- `python3 scripts/overrides/check_source_errata.py` — checks that every listed place is still in the mirror (exit 1
  as soon as the source has corrected one: take it out of the list and of this report); `--scan` also looks for new
  faults of the same kinds (exit 1 when it finds one that is not listed). Both are read only.

**Privacy.** No e-mail address, storage address or local path, and no value of a personal field, is written in this
report: fields and files are named (a file's name is its id in the corpus), never the values.

## At a glance

| § | What is wrong in the source | Where | Files | Severity | Finding |
|---|---|---|---|---|---|
| 1 | "as" printed as "of" in 15 words of the Sanskrit verses quoted in *Beyond Birth and Death*, chapter 1 | `data/stage3/other_texts/BBD/BBD_CH01.json` (+ 2 knowledge files made from it) | 1 | high | A1a-15 |
| 2 | Verse `translation` fields that hold more than the translation: a purport or another passage run in, a translation split into the purport, chapter closing words, headings and markup residue, words given twice | `data/stage3/verses/{CC,SB}/` | 21 | high | A6b-08 |
| 3 | Scanning errors in verse translations and purports: a capital I for l (26 words), lost or wrong letters (19 places) | `data/stage3/verses/{CC,BG}/` | 42 | high | A6b-08 |
| 4 | Word-for-word texts: emphasis marks and characters lost or misplaced, terms not marked, a list closed with ";" | `data/stage3/verses/` | 30 | low | A12-07, A12-03 |
| 5 | Knowledge files that name an internal cloud-storage location (every verse file) and a local machine path (every letter and prose file) | `data/stage4/kg_extracted_v8/`, `…_v10_letters/`, `…_v10_prose/` | 27,984 | low (security) | A8b-03 |
| 6 | Further source faults the review found; the app side is with other work packages (e-mail addresses in 378 knowledge files, 13 chapter titles, 18 pieces by other writers filed under Śrīla Prabhupāda's tier, stray headings, cut addressee lists) | see § 6 | — | critical to low | A8b-02, A5a-34, A10e-01, A12-06, A2b-25, … |
| 7 | What the app waits for from the source: the review ledger, later pipeline stages, the songs' knowledge files | — | — | — | roadmap U2, U5, U6 |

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

Counted by program over all 50,933 files of `data/stage4` (every string value, its key path recorded, the value never
printed):

| What | Files | Which files | Fields |
|---|---|---|---|
| An address of an internal cloud-storage bucket (`gs://…`, with its folder layout) | 20,301 | **every** file of `data/stage4/kg_extracted_v8/` (the verses); no other folder | 101,083 occurrences under 76 key paths. In nearly every file: `source_record.source_path_or_reference` (20,301 files), `source_record.raw_text_ref` (20,289), `source_record.input_file_trace.input_file_supplied_by` (15,499), `evidence_records[].raw_text_pointer` (11,305 files, 18,330 times); in the items: `input_file_trace.input_file_supplied_by`, `…book_source_ref`, `…verse_source_ref`, `…input_file_name` of `concept_nodes`, `claim_nodes`, `relationship_records`, `sanskrit_terms`, `semantic_chunks`, `source_structure_nodes`, `evidence_records`, `instructions`, `process_chains`, `stories_or_events`, `refuted_views`, `analogies`, `scriptural_source_nodes`, `source_hierarchy.paragraphs`; and in text the model wrote: `evidence_span_or_pointer` of `emergent_discoveries.emergent_observations[]` (634 files), `.proposed_relationship_types[]` (351), `.proposed_chunk_or_claim_types[]` (36), `.proposed_node_types[]` (15), `.proposed_domains[]` (3); `scriptural_source_nodes[].citation_text_or_pointer` (37 files), `source_hierarchy.purport_ref` (9), `quality_report.warnings[]` (2), `source_gap_report[]` and `validation_warnings[]` (1 each) |
| A local Windows path of the extraction tool (drive letter, a generic account name — no person's name) | 7,683 | **every** file of `data/stage4/kg_extracted_v10_letters/` (6,538) and `data/stage4/kg_extracted_v10_prose/` (1,145) | `extraction_metadata.extraction_cli_version` — once per file, nowhere else |

No credential is involved. **Asked of the source:** confirm that the bucket can be neither read nor listed from
outside; drop these fields from the published files or reduce each value to a bare file name, and the tool's version to
its number, without its path. **Meanwhile in the app:** the values are visible in the raw view of a
knowledge file to approved readers only (the site is locked); the files themselves are public wherever the mirror is
(see A8b-01, an owner decision). A privacy check of the sync that reports such strings on arrival is A8b-24 (sync).

## 6. Further source faults found by the review — the app side is with other work packages

These findings belong to other packages of this build; at the time of writing none of them has a status yet. The
correction is in each case at the source; the lists are taken by program from the mirrors (and, for 6.2 and 6.3, from
the reviewed lists the app already uses). The coordinator's last run of this package brings their statuses in.

### 6.1 E-mail addresses in 378 knowledge files — A8b-02 (critical; app side: pipeline)

The key `input_file_supplied_by` (inside `input_file_trace`, at the file level and in the items) holds the e-mail
address of the person who supplied the input file — 2 distinct addresses — in 378 files; every e-mail-like string of
`data/stage4` is in this key, and stage 3 has none. **Asked of the source:** replace the address by a role or initials
in these files and in the tool that writes them; the addresses also stay in the repository's history (rewriting it
is the source owner's decision). The files:

<details><summary>378 files, by folder</summary>

- `data/stage4/kg_extracted_v8/` — 31 files (`<id>_kg_v8_claude.json`): `CC_ADI_02_012`, `CC_ADI_02_121`, `CC_ADI_03_060`, `CC_ADI_03_077`, `CC_ADI_03_096`, `CC_ADI_03_105`, `CC_ADI_04_092`, `CC_ADI_04_106`, `CC_ADI_04_110`, `CC_ADI_04_126`, `CC_ADI_04_140`, `CC_ADI_04_172`, `CC_ADI_04_185`, `CC_ADI_04_229`, `CC_ADI_04_241`, `CC_ADI_04_251`, `CC_ADI_04_253`, `CC_ADI_04_256`, `CC_ADI_04_263`, `CC_ADI_04_270`, `CC_ADI_14_088`, `CC_ADI_16_027`, `CC_ADI_16_035`, `CC_ADI_16_043`, `CC_ADI_16_047`, `CC_ADI_16_051`, `CC_ADI_16_053`, `CC_ADI_16_079`, `NOI_05`, `SB_10_13_043`, `SB_2_10_024`
- `data/stage4/kg_extracted_v10_prose/` — 30 files (`<id>_kg_v10_claude.json`): `BBD_CH01_IC_001`, `BG_INTRO_SP_IC_002`, `BG_INTRO_SP_IC_006`, `EKC_CH02_IC_001`, `KRSNA_CH08_IC_003`, `KRSNA_CH13_IC_002`, `KRSNA_CH23_IC_001`, `KRSNA_CH25_IC_001`, `KRSNA_CH72_IC_002`, `KRSNA_CH81_IC_003`, `KRSNA_CH86_IC_003`, `KRSNA_CH86_IC_004`, `KRSNA_WORDS_FROM_APPLE_IC_001`, `LB_TEXT_20_IC_001`, `LB_TEXT_32_IC_001`, `NOD_CH38_IC_001`, `NOD_CH43_IC_001`, `POP_CH01_IC_001`, `POP_CH04_IC_001`, `POY_CH02_IC_001`, `PQPA_CH02_IC_002`, `RV_CH05_IC_001`, `RV_CH06_IC_003`, `SSR_CH02_IC_006`, `SSR_CH06_IC_002`, `SSR_CH06_IC_003`, `TLC_CH11_IC_003`, `TLC_CH28_IC_001`, `TLC_INTRODUCTION_IC_001`, `TQK_CH18_IC_001`
- `data/stage4/kg_extracted_v10_letters/` — 18 files (`<id>_kg_v10_claude.json`): `LTR_19490327_PUJYAPADA_KESAVA_MAHARAJ_001`, `LTR_19550101_BROTHERS_001`, `LTR_19670407_K_RTAN_NANDA_001`, `LTR_19670601_SRI_KRISHNA_PANDIT_001`, `LTR_19680225_MARIO_WINDISCH_001`, `LTR_19681202_K_RTAN_NANDA_001`, `LTR_19690309_SIVANANDA_001`, `LTR_19690922_BHAGAVAN_001`, `LTR_19700220_JAGANNATHAM_PRABHU_001`, `LTR_19700228_MANAGER_OF_PUNJAB_NATION_002`, `LTR_19700314_LABANGALATIKA_001`, `LTR_19711127_ABHIRAMA_001`, `LTR_19720326_LILAVATI_001`, `LTR_19720715_AMOGHA_001`, `LTR_19731213_BEHARILAL_001`, `LTR_19740112_KAUSALYA_001`, `LTR_19741103_RADHAVALLABHA_001`, `LTR_19750216_DR_SANTOSH_KUMAR_001`
- `data/stage4/kg_extracted_v9_lectures/` — 299 files of 162 talks (`<talk>_<segment>_kg_v9_claude.json`): `660328_BG_2_46_NEW_YORK` S05 S08; `660520_BG_3_8_NEW_YORK` S08 S12; `660718_BG_4_7_NEW_YORK` S03; `660805_BG_4_19_NEW_YORK` S04; `660826_BG_5_7_NEW_YORK` S05 S08 S09; `660909_CONV_NEW_YORK` S03 S04 S05; `660919_BG_6_40_NEW_YORK` S05; `661031_BG_8_15_NEW_YORK` S05; `661127_CC_MADHYA_20_66_NEW_YORK` S01 S03 S04 S05 S07; `661130_CC_MADHYA_20_100_NEW_YORK` S02 S04 S05; `661205_CC_MADHYA_20_125_NEW_YORK` S02 S07 S08 S09; `661209_BG_9_22_NEW_YORK` S01 S08; `661213_CC_MADHYA_20_156_NEW_YORK` S03; `661223_CC_MADHYA_20_318_NEW_YORK` S03; `661227_CC_MADHYA_20_353_NEW_YORK` S04 S05 S06; `661230_BG_10_1_UNKNOWN` S03 S05; `661231_CC_MADHYA_20_367_NEW_YORK` S04 S06; `670327_SB_1_2_14_SAN_FRANCISCO` S01; `670415_CC_ADI_7_108_SAN_FRANCISCO` S01 S02 S03 S04; `680309_CONV_SAN_FRANCISCO` S03; `680603_BG_7_3_MONTREAL` S03; `680611_CONV_MONTREAL` S01 S04 S05 S06; `680626_CONV_MONTREAL` S02 S03 S04 S06 S09; `680629_CONV_MONTREAL` S02; `680717_CONV_MONTREAL` S02; `680718_CONV_MONTREAL` S01; `680722_CONV_MONTREAL` S01 S04; `680802_SB_1_2_5_MONTREAL` S08; `680819_SB_7_9_12_MONTREAL` S01 S03 S07; `680830_CONV_MONTREAL` S01 S02 S04 S09; `680905_CONV_NEW_YORK` S01 S04; `680911_BG_7_2_SAN_FRANCISCO` S05 S07; `680914_CONV_SAN_FRANCISCO` S01; `680925_CONV_SEATTLE` S01 S05 S08 S09 S12; `681018_CONV_SEATTLE` S05; `681118_CONV_LOS_ANGELES` S03; `681201_CONV_LOS_ANGELES` S02 S04 S05; `681206_BG_2_26_LOS_ANGELES` S01 S04 S05 S06 S08; `681221_CONV_LOS_ANGELES` S02; `681227_BG_3_11_LOS_ANGELES` S03 S04; `690112_BG_4_34_LOS_ANGELES` S08; `690131_CONV_LOS_ANGELES` S02; `690215_BG_6_6_LOS_ANGELES` S04 S10 S12; `690416_SB_UNKNOWN_NEW_YORK` S08; `690510_RC1_COLOMBUS` S03; `690511_RC1_COLOMBUS` S10; `690512_RC1_COLOMBUS` S03; `690514_RC1_COLOMBUS` S02; `690613_SB_1_5_13_NEW_VRINDAVAN` S05; `690618_SB_1_5_14_NEW_VRINDAVAN` S03 S11; `690907_SB_7_9_19_HAMBURG` S01; `690913_SB_5_5_1_LONDON` S03 S07; `690926_CONV_LONDON` S07; `691226_CONV_BOSTON` S04; `701214_RC1_INDORE` S03 S05 S08; `701219_SB_6_1_34_SURAT` S04; `710106_SB_6_2_1_CALCUTTA` S06; `710214_SB_6_3_20_GORAKPHUR` S04 S05; `710217_SB_11_3_27_GORAKPHUR` S03; `710222_SB_6_3_30_GORAKHPUR` S04 S05; `710324_CC_MADHYA_20_137_BOMBAY` S02 S04 S05; `710326_CONV_BOMBAY` S06; `710328_BG_7_1_BOMBAY` S01 S04 S05 S06; `710622_RC1_MOSCOW` S09; `710720_CONV_NEW_YORK` S02; `710729_BG_7_1_GAINESVILLE` S01 S04; `710803_SB_6_1_15_LONDON` S05 S06; `710815_SB_1_1_2_LONDON` S01 S04 S06; `711125_RC1_DELHI` S07; `720224_CONV_CALCUTTA` S02 S03; `720308_BG_9_2_CALCUTTA` S02 S06 S10; `720405_BG_13_2_MELBOURNE` S08; `720417_RC1_AUCKLAND` S05; `720421_SB_2_9_1_TOKYO` S04; `720423_SB_2_9_1_TOKYO` S03 S04 S05; `720501_CONV_TOKYO` S07; `720503_SB_2_9_13_TOKYO` S01 S03 S04 S05 S06; `720525_RC1_LOS_ANGELES` S06; `720529_SB_2_3_11_LOS_ANGELES` S02 S05; `720627_SB_2_4_3_LOS_ANGELES` S05; `720824_SB_1_2_21_LOS_ANGELES` S01; `720907_SB_1_2_9_NEW_VRINDAVAN` S08; `720922_SB_1_3_17_LOS_ANGELES` S05; `720926_SB_1_3_21_LOS_ANGELES` S02; `720930_CONV_LAGUNA_BEACH` S01; `721003_RC1_LOS_ANGELES` S05 S06 S09; `721007_MW_BERKELEY` S06; `721008_MW_BERKELEY` S01; `721009_BG_02_44_HONOLU` S01 S05; `721022_SB_1_2_11_VṚNDĀVANA` S02 S03 S05; `721024_CONV_VṚNDĀVANA` S06; `721030_SB_1_2_19_VṚNDĀVANA` S01 S02 S03 S04; `721103_CONV_VṚNDĀVANA` S06; `721108_SB_1_2_28_VṚNDĀVANA` S03 S04; `721112_SB_1_2_33_VṚNDĀVANA` S03; `721125_BG_2_20_HYDERABAD` S08 S09 S11; `721209_BG_18_67_AHMEDABAD` S07 S09; `721228_SB_1_2_10_BOMBAY` S02 S03 S04; `721230_BG_13_3_BOMBAY` S02 S04 S05 S07; `730221_SB_6_1_13_AUCKLAND` S10; `730226_BG_02_12_JAKART` S02 S06; `730226_RC2_JAKARTA` S01; `730421_MW_LOS_ANGELES` S03; `730425_SB_1_8_33_LOS_ANGELES` S01; `730426_MW_LOS_ANGELES` S05; `730427_SB_1_8_35_LOS_ANGELES` S03 S04; `730508_SB_1_8_46_LOS_ANGELES` S01 S04 S06; `730620_SB_1_10_5_MĀYĀPUR` S04; `730709_BG_1_2_LONDON` S01; `730717_BG_1_20_LONDON` S01 S03; `730906_CONV_STOCKHOLM` S04; `730918_RC1_BOMBAY` S06; `731115_SB_1_2_10_DELHI` S01; `731118_SB_1_2_12_DELHI` S03 S05; `731125_SB_1_10_4_LONDON` S01 S02 S03 S04 S06; `731206_MW_LOS_ANGELES` S02 S14; `731216_SB_1_15_38_LOS_ANGELES` S02; `731231_SB_1_16_3_LOS_ANGELES` S03 S05; `740104_SB_1_16_7_LOS_ANGELES` S05; `740119_SB_1_16_23_HONOLULU` S06; `740303_CC_ADI_7_3_MĀYĀPUR` S01 S04; `740309_MW_MĀYĀPUR` S05; `740316_SB_2_1_1_VṚNDĀVANA` S01 S02; `740527_SB_1_2_3_ROME` S06 S07; `740531_RC1_GENEVA` S03; `740606_BG_13_35_GENEVA` S06; `740928_SB_1_8_18_MĀYĀPUR` S05; `741027_SB_1_8_47_MĀYĀPUR` S04; `741108_SB_3_25_8_BOMBAY` S01 S05; `741125_SB_3_25_25_BOMBAY` S02 S03 S05 S06; `741209_SB_3_25_41_BOMBAY` S02 S06; `741217_SB_3_26_5_BOMBAY` S01 S05 S07; `750521_SB_6_1_1_MELBOURNE` S02 S03 S07 S08; `750522_SB_6_1_1_MELBOURNE` S01 S02 S03 S04 S11; `750601_SB_3_28_1_HONOLULU` S04 S07; `750623_SB_6_1_10_LOS_ANGELES` S01; `750829_BG_UNKNOWN_VṚNDĀVANA` S02; `751112_CC_MADHYA_20_120_BOMBAY` S02; `751117_CC_MADHYA_20_110_BOMBAY` S05; `751125_RC1_DELHI` S01; `751205_SB_7_6_4_VṚNDĀVANA` S05; `751208_SB_7_6_6_VṚNDĀVANA` S01 S02; `751212_SB_7_6_10_VṚNDĀVANA` S05; `760102_SB_7_6_1_MADRAS` S04; `760105_SB_6_1_6_NELLORE` S03 S04; `760112_SB_UNKNOWN_BOMBAY` S04 S05; `760404_SB_7_9_49_VṚNDĀVANA` S01; `760409_SB_7_9_54_VṚNDĀVANA` S05; `760419_BG_9_1_MELBOURNE` S01 S04 S05 S07; `760511_SB_6_1_10_HONOLULU` S02; `760517_SB_6_1_17_HONOLULU` S02; `760519_SB_6_1_19_HONOLULU` S04; `760520_SB_6_1_20_HONOLULU` S02; `760530_SB_6_1_31_HONOLULU` S01 S02; `760609_SB_6_1_43_LOS_ANGELES` S02; `760915_SB_1_7_18_VṚNDĀVANA` S02; `760924_SB_1_7_27_VṚNDĀVANA` S03; `760929_SB_1_7_36_VṚNDĀVANA` S02 S05; `761007_SB_1_7_49_VṚNDĀVANA` S02; `761010_SB_UNKNOWN_ALIGARH` S03 S04 S05 S07 S13 S17 S21; `761118_SB_5_5_31_VṚNDĀVANA` S01; `761224_SB_UNKNOWN_BOMBAY` S02

</details>

### 6.2 Thirteen chapters filed under a title that is not theirs — A5a-34 (high; app side: index-a)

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

### 6.3 Pieces by other writers filed under Śrīla Prabhupāda's tier — A10e-01 (critical; app side: index-a)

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

### 6.4 The heading of the next chapter at the end of a text — A12-06 (medium; app side: shared-build)

- The purport of the last verse of 17 chapters of the Bhagavad-gītā ends with the raw heading of the next chapter
  (`\n## Chapter 2` … `## Chapter 18`), in `purport_full` and in the last of `purport_paragraphs`:
  `data/stage3/verses/BG/` BG_1_46, BG_2_72, BG_3_43, BG_4_42, BG_5_29, BG_6_47, BG_7_30, BG_8_28, BG_9_34, BG_10_42,
  BG_11_55, BG_12_20, BG_13_35, BG_14_27, BG_15_20, BG_16_24, BG_17_28.
- The `full_chapter_text` of 9 prose chapters ends with the next chapter's heading ("Chapter Two" …):
  `data/stage3/other_texts/` BBD/BBD_CH01–CH04, EKC/EKC_CH01–CH05.

### 6.5 Addressee lists cut at 242 characters — A2b-25 (low; app side: index-b)

Field `metadata.recipient_name` of 9 letters is cut at 242 characters and ends in "..." (the remaining names stand in
the letter's address block): `data/stage3/letters/` LTR_19670410_JANAKI_HARIDASA_MUKUNDA_001,
LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001, LTR_19710612_MUKUNDA_NARA_NARAYANA_JE_001,
LTR_19710815_ISKCON_CALCUTTA_SUBALA_M_001, LTR_19710815_ISKCON_L_A_NAGAPATNI_TRA_001,
LTR_19710815_ISKCON_N_Y_BHAVANANDA_PA_001, LTR_19710815_ISKCON_PRESS_ADVAITA_UDD_001,
LTR_19711203_KARANDHARA_DON_PRSNI_JAY_001, LTR_19760324_NALINIKANTA_ROY_PANCHU_G_001. The letters' parser should not
cut the field.

### 6.6 Named by the review; the exact lists come with their builders' status lines

- **A7a-16** (shared-build) — the same song under two or more ids, unmarked (at least 12 songs; in three the copies
  name different authors): `content_duplicate_of` should be set at the source.
- **A10c-21** (index-b) — data notes for the source team: second files of a recording filed differently, dates whose
  month is known but not recorded, undated letters whose file name carries a year.
- **A2a-26** (index-b, kg-generator) — Śrīla Prabhupāda's own words extracted as questions asked by others; the
  reviewed list `scripts/overrides/asked.json` (kg-generator) names the items.
- **A6b-09** (pipeline) — 688 knowledge files copy the verse translation with silent changes (quotes, dashes,
  diacritics, spellings): an extraction should copy the text unchanged or say that it is a copy.

## 7. What the app waits for from the source — roadmap items

- **U2, steps 2–3 — the human review that exists.** The Bhagavad-gītā has been reviewed at the source: a ledger of
  227 decisions, 216 signed by a named person, 137 on single items in 59 verse files. *Asked of the source:* publish
  the ledger (or an export of it) as a third folder the app can mirror, joined by item id — the ledger's text column
  has lost diacritics in 22 rows — and accept rows written in the ledger's own columns by a future reviewers' tool, so
  that there is one review record. Ids must stay stable across re-extractions (A10e-04: a re-extracted letter came back
  with every concept id replaced). Waiting for this as well: the owner's decision 5 (may readers see the layer as it
  is) and the roles of U9a.
- **U5 — later stages of the source pipeline.** What needs data from the source: review at corpus scale (rulings
  carried forward by concept, sampling — the app would need to tell a person's ruling from a rule's), the concept
  registry and its approved merges (Bhagavad-gītā; A10e-15: the app should apply approved merges only), the pastime
  corpus (15,810 chapters in 99 books by other authors: first the owner's decision on rights), and the graph,
  embeddings and retrieval service of stages 6–12 (nothing needed for reading). *Asked of the source:* say ahead when a
  new folder or a renamed collection comes (the app's sync is being made to stop on an unknown folder, A10e-05 and
  A10e-06, and to limit deletions per collection, A10e-08), and
  record in each knowledge file which prompt produced it (A10e-07).
- **U6 — the songs' knowledge files.** Stage 4 for the 1,566 songs does not exist yet; the source has specified it
  (stanza classes, two authority profiles per song — the lyric's and the translation's) but the prompt and the corpus
  entry are missing (A10e-18). Waiting for this as well: the owner's decision 6 (the translations are "translator
  unnamed, reference only").
- **U16 (2) — an errata list for the source:** sections 1–4 of this report and `scripts/overrides/source_errata.json`.

## 8. Findings the builders of this build marked `upstream`

Taken from `docs/audit/fix/status/*.jsonl` (the last line of an id counts) at the time of writing: **none yet** apart
from this package's own (A1a-15, A6b-08, A8b-03). The coordinator runs this package once more at the end of the build
to fold in what the others mark later (`python3 scripts/overrides/check_source_errata.py --status` prints them).

## 9. When a correction arrives

1. The source corrects the files; `scripts/ops/sync_source.sh` brings them into the mirrors (never an edit here).
2. `python3 scripts/overrides/check_source_errata.py` then names every listed place that is no longer in the mirror:
   take those entries out of `scripts/overrides/source_errata.json` and out of this report (the note on the page goes
   with them). `--scan` makes sure a sync has not brought new faults of the same kinds.
3. For § 5 and § 6.1: count again over `data/stage4`, files only, never a value — for example
   `rg -l 'gs://' data/stage4 | wc -l`, `rg -l '[A-Za-z]:\\\\' data/stage4 | wc -l` and
   `rg -l '"input_file_supplied_by":\s*"[^"]*@' data/stage4 | wc -l` (today 20,301, 7,683 and 378; the review's
   counts: `docs/audit/evidence/A8b/scan_stage4_rg.txt`).
