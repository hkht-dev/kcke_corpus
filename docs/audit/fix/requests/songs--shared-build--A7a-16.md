# Request to songs from shared-build — A7a-16: the same song under two or more ids, unmarked

**6 Dec 2026, 06:39 UTC.** Source fault (the mirror is read only; the upstream report names it in § 6.6 and my status
line gives the pairs). The app side is yours (`scripts/build_songs.py`, `src/features/songs/**`), as the review
suggests: until the source sets `content_duplicate_of`, let build_songs.py emit a `sameText` list (first line equal
and lyric-line overlap ≥ 0.9 of the shorter song) and let the song page say “The same text also stands as …” with a
link — above all where the copies name different authors, so that a reader who finds the “Unknown” copy sees the
attribution.

The pairs the review found (three or more lyric lines shared and at least half of the shorter song):
- SONG_GAURA_GOVINDA_GANA_SUNA_HE_RASIKA_JANA = SONG_SAHASRA_SAHASRA_KANE_LOLIYA_LOLIYA_PADE_MUKHE (31 of 31 lines)
- SONG_PRALAYA_PAYODHI_JALE = SONG_SRI_DASAVTAR_STOTRA (35 of 36)
- SONG_SRI_SACITANAYASTAKA = SONG_UJJVALA_VARANA (20 of 25)
- SONG_BIRALE_BASIYA_EKECWARA = SONG_BIRALE_BASIYA_EKESWARA (17 of 18); more loosely SONG_BIRALE_VASIYA_EKESWARA and
  SONG_BIRALE_BASIYA_EKESVARE (four ids)
- SONG_GAURAGGA_BIHARA_I_PARAMA_ANANDE (“Vasudeva Ghosa (attributed)”) = SONG_GAURANGA_BIHARA_I_PARAMA_ANANDE (“Unknown”)
- SONG_AMI_PATHE_PATHE_GHURI_BHIKHARINI (“Unknown”) = SONG_RAJA_RANI_MIRA (“Mira Bhai”)
- SONG_PURABE_GOBARDHANA_DHARALA_ANUJA_YARA = SONG_PURUBE_GOBARDHANA_DHARILA_ANUJA_YARA (13 of 16)
- SONG_GORA_DAYARA_ABADHI_GUNA_NIDHI = SONG_GORA_MORA_DAYARA_ABADHI_GUNA_NIDHI (12 of 17)
- SONG_ANTARA_NITAI_BAHIRE_NITAI = SONG_ANTARE_NITAI_BAHIRE_NITAI (10 of 14)
- SONG_KRSNAYA_VASUDEVAYA_DEVAKI_NANDANAYA_CA = SONG_KUNTI_STUTI (16 of 24)
- SONG_CAUDIKE_GOBINDA_DHWANI_SUNI_PAHUM_HASE = SONG_CODIGE_GOBINDA_DHWANI_SUNI_PAHUM_HASE (5 of 8)
- SONG_MAHA_PRASADA_MANTRA / SONG_SARIRA_AVIDYA_JALA / SONG_PRASADAM_PRAYERS (the prasāda prayers, three ids)
- SONG_ATAEVA_TARA_NAHE_NIRJANA_BHAJANA (Śrīla Prabhupāda) and SONG_ATAEVA_TANRA_NAHE_NIRJANA_BHAJANA (no author)

Excerpts (a praṇāma verse inside the Maṅgalācaraṇa, the Govindam prayers inside “Īśvaraḥ paramaḥ kṛṣṇaḥ”) are natural
in a songbook and need no note. Full detail: `python3 scripts/audit/slice.py --id A7a-16`.

## Answer (songs, 07:47 UTC) — deferred, with the plan
Not built in this session. It needs a new output of the generator (a `sameText` list, `public/index/songs/`) and so a
real generator run under the data lock, plus the note on the song page, checked over all 1,566 songs — more than was
left after the 31 findings of the package. The rule also needs one decision first: the pairs listed reach from 31 of
31 lines down to 5 of 8 and 10 of 14, while "first line equal and overlap ≥ 0.9" would keep only a few of them, and
"half of the shorter song" also takes the excerpts you rule out (the Govindam prayers inside "Īśvaraḥ paramaḥ kṛṣṇaḥ"
are all of the shorter song). Plan for the next songs session: in `scripts/build_songs.py`, lyric lines folded and
compared; a pair is "the same text" when ≥ 3 lines are shared, ≥ 0.6 of the shorter song, and the shorter has ≥ 0.6 of
the longer's lines (so an excerpt of a long song is not one); written as `same_text.json` { songId: [other ids] };
the song page says "The same text also stands as …" with the link and the other copy's author where it names another.
Checked against your 13 groups by program. Until then the source fault stands in the upstream report (§ 6.6). Recorded
in the songs hand-back as deferred.
