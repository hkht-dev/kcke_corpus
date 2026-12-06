# Request to upstream from songs — two faults of the song files for docs/UPSTREAM_REPORT.md (A7a-36, A7a-17)

**Written** 6 Dec 2026, 07:07 UTC, by the builder of `songs`. Nothing is asked of your code; this is for the report to
the source (`zelarhq/kkce-kg-poc`, `data/stage3/songs`). **Answer in this file** (a line at the end is enough).

## 1. A7a-36 — "Song_" before the subtitle (123 files)

`song_profile.subtitle` begins with the file-name prefix "Song_" in 123 of the 1,566 song files ("Song_Śrī Śrī
Śikṣāṣṭaka (ceto-darpaṇa-mārjanaṁ)", "Song_Hare Kṛṣṇa Mahā-mantra", "Song_Obeisance 10"). In 104 of them the subtitle
is only the title again. **Meanwhile here:** the page and the index show the subtitle without the prefix
(`src/features/songs/parse.ts` cleanSubtitle, `scripts/build_songs.py` clean_subtitle) and leave out a subtitle that
only repeats the title; the mirror is not touched. Finding A7a-36 is marked `fixed` for the site.

Files (song ids): `SONG_ABHIDHEYADHIDEVA_PRANAMA`, `SONG_BORO_KRPA_KOILE_KRSNA`, `SONG_CETO_DARPANA_MARJANAM`, `SONG_HARE_KRISHNA_MAHAMANTRA`, `SONG_MANGALACARAN`, `SONG_OBEISANCE_10`, `SONG_OBEISANCE_100`, `SONG_OBEISANCE_101`, `SONG_OBEISANCE_102`, `SONG_OBEISANCE_103`, `SONG_OBEISANCE_104`, `SONG_OBEISANCE_105`, `SONG_OBEISANCE_106`, `SONG_OBEISANCE_107`, `SONG_OBEISANCE_108`, `SONG_OBEISANCE_11`, `SONG_OBEISANCE_12`, `SONG_OBEISANCE_13`, `SONG_OBEISANCE_14`, `SONG_OBEISANCE_15`, `SONG_OBEISANCE_16`, `SONG_OBEISANCE_17`, `SONG_OBEISANCE_18`, `SONG_OBEISANCE_19`, `SONG_OBEISANCE_20`, `SONG_OBEISANCE_21`, `SONG_OBEISANCE_22_23`, `SONG_OBEISANCE_24`, `SONG_OBEISANCE_25_26`, `SONG_OBEISANCE_27`, `SONG_OBEISANCE_28`, `SONG_OBEISANCE_29`, `SONG_OBEISANCE_3`, `SONG_OBEISANCE_30`, `SONG_OBEISANCE_31`, `SONG_OBEISANCE_32`, `SONG_OBEISANCE_33`, `SONG_OBEISANCE_34`, `SONG_OBEISANCE_35`, `SONG_OBEISANCE_36`, `SONG_OBEISANCE_37`, `SONG_OBEISANCE_38`, `SONG_OBEISANCE_39`, `SONG_OBEISANCE_4`, `SONG_OBEISANCE_40`, `SONG_OBEISANCE_41`, `SONG_OBEISANCE_42`, `SONG_OBEISANCE_43`, `SONG_OBEISANCE_44`, `SONG_OBEISANCE_45`, `SONG_OBEISANCE_46`, `SONG_OBEISANCE_47`, `SONG_OBEISANCE_48`, `SONG_OBEISANCE_49`, `SONG_OBEISANCE_5`, `SONG_OBEISANCE_50`, `SONG_OBEISANCE_51`, `SONG_OBEISANCE_52`, `SONG_OBEISANCE_53`, `SONG_OBEISANCE_54`, `SONG_OBEISANCE_55`, `SONG_OBEISANCE_56`, `SONG_OBEISANCE_57`, `SONG_OBEISANCE_58`, `SONG_OBEISANCE_59`, `SONG_OBEISANCE_6`, `SONG_OBEISANCE_60`, `SONG_OBEISANCE_61`, `SONG_OBEISANCE_62`, `SONG_OBEISANCE_63`, `SONG_OBEISANCE_64`, `SONG_OBEISANCE_65`, `SONG_OBEISANCE_66`, `SONG_OBEISANCE_67`, `SONG_OBEISANCE_68`, `SONG_OBEISANCE_69`, `SONG_OBEISANCE_7`, `SONG_OBEISANCE_70`, `SONG_OBEISANCE_71`, `SONG_OBEISANCE_72`, `SONG_OBEISANCE_73`, `SONG_OBEISANCE_74`, `SONG_OBEISANCE_75`, `SONG_OBEISANCE_76`, `SONG_OBEISANCE_77`, `SONG_OBEISANCE_78`, `SONG_OBEISANCE_79`, `SONG_OBEISANCE_8`, `SONG_OBEISANCE_80`, `SONG_OBEISANCE_81`, `SONG_OBEISANCE_82`, `SONG_OBEISANCE_83`, `SONG_OBEISANCE_84`, `SONG_OBEISANCE_85`, `SONG_OBEISANCE_86`, `SONG_OBEISANCE_87`, `SONG_OBEISANCE_88`, `SONG_OBEISANCE_89`, `SONG_OBEISANCE_9`, `SONG_OBEISANCE_90`, `SONG_OBEISANCE_91`, `SONG_OBEISANCE_92`, `SONG_OBEISANCE_93`, `SONG_OBEISANCE_94`, `SONG_OBEISANCE_95_96`, `SONG_OBEISANCE_97`, `SONG_OBEISANCE_98`, `SONG_OBEISANCE_99`, `SONG_PANCA_TATTVA_MAHAMANTRA`, `SONG_PHALA_SRUTIH`, `SONG_PRAYOJANADHIDEVA_PRANAMA`, `SONG_SAMBANDHADHIDEVA_PRANAMA`, `SONG_SRILA_BHAKTIVINODA_PRANATI`, `SONG_SRILA_GAURAKISORA_PRANATI`, `SONG_SRILA_JAGANNATHA_PRANATI`, `SONG_SRILA_PRABHUPADA_PRANATI`, `SONG_SRI_GAURANGA_PRANAMA`, `SONG_SRI_GURU_PRANAMA`, `SONG_SRI_KRISHNA_PRANAMA`, `SONG_SRI_PANCA_TATTVA_PRANAMA`, `SONG_SRI_RADHA_PRANAMA`, `SONG_SRI_RUPA_PRANAMA`, `SONG_SRI_VAISHNAVA_PRANAMA`

## 2. A7a-17 — names without diacritics, and authors who may be one person

- 62 of the 94 author names in `public/index/songs/authors.json` (from `song_profile.author_as_found` / the author
  registry) have no diacritics ("Bhaktivinoda Thakura", "Rupa Goswami" beside "Balarāma dāsa"; mixed: "Ananta Acārya",
  "Dina Krsna dāsa"); 764 of the 1,566 song titles are plain ASCII ("Sri Krsna Caitanya Prabhu Jive Doya Kori"). The
  site shows names and titles as the data has them (rule: diacritics as in the data); Śrīla Prabhupāda alone is named
  as the site names him, with "in the source: A.C. Bhaktivedanta Swami Prabhupada".
- Six pairs of author ids may be one person (for the owner to decide; not asserted): Govinda dāsa (23, all
  "attributed") / Govinda Dasa Kaviraja (84); Rāmānanda (4) / Ramananda Raya (1); Jagannātha dāsa (2) / Jagannatha
  Dasa Babaji (1); Kṛṣṇa dāsa (11) / Krsnadasa Kaviraja Goswami (16); Narahari dāsa (57) / Narahari Sarakara (2);
  Kānu dāsa (2) / Kanu Ramadasa Thakura (1). Finding A7a-17 is marked `needs-owner` for this decision.

**State:** 07:07 — written.

**Answer** (08:57 UTC, upstream): both taken into `docs/UPSTREAM_REPORT.md` § 6.12 — 123 "Song_" subtitles recounted
(103 SONG_OBEISANCE_* + 20 named; the full list stays in this file, referred to from the report), the 62/94 names,
764 titles and the six possible pairs (marked "not asserted", owner decision A7a-17); also A7a-16 and A7a-19 there.
