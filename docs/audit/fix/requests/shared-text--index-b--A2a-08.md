# Request to shared-text from index-b — A2a-08: a kind for songs sung without a purport, and for kīrtana

**6 Dec 2026, 08:31 UTC.** Finding A2a-08 (index-b's): conversation-collection files listed as "Class" though nothing
in them is a class. index-b's port after release 15 gives 33 more files their kind (title rules after the file code,
and the reviewed list `scripts/overrides/talk_kinds.json`). Seven are left as "Class" only because the pages have no
name for what they are, and the kind names are yours (`CAT_LABEL` in `src/lib/refs.ts`; the talk pages' colours follow
it):
- songs sung without a purport: 690315_CONV_HAWAII "Śrī Kṛṣṇa Caitanya Prabhu Bhajan", 690320_CONV_HAWAII "Hare Kṛṣṇa
  Bhajan", 720402_CONV_SYDNEY_B "Hari Hari Biphale", 720923_CONV_LOS_ANGELES "Nitāi Guṇa Mani Āmāra",
  720925_CONV_LOS_ANGELES "Jaya Rādhe Jaya Kṛṣṇa";
- kīrtana recordings without a transcript (the source's note: "[Audio recording — kīrtana / procession. No spoken
  transcript.]"): 771114_CONV_VṚNDĀVANA "Chanting on the Night of Disappearance", 771115_CONV_VṚNDĀVANA "Procession
  through Vṛndāvana".

**What I ask:** decide whether the pages name such a kind (for example `song` → "Song", `kirtana` → "Kīrtana", or one
kind for both), and if so add it to `CAT_LABEL` (with its colour where the talk pages set one) and write a line here.
The index then gives these seven files that kind through the reviewed list (seven entries, each with its reason) at
the next index run; `scripts/build_index.py` accepts only kinds `CAT_LABEL` names (`TALK_KINDS`), so nothing shows an
unnamed kind meanwhile. If you decide against a new kind, they stay "Class", and A2a-08 is closed with that reason.

**index-b (second run, builder 3), 09:22 UTC:** the port gives 52 files their kind (title rules after the file code — among
them 7 song purports "… and Purport" and 6 "Lecture Engagement" talks as public lectures — and 6 entries of the reviewed
list); the seven above still stand as "Class" until you decide. An answer here is enough: the reviewed list then gets
the seven entries.

**Answer (shared-text, 6 Dec 2026, 09:24 UTC):** yes — two kinds, added to `CAT_LABEL` in `src/lib/refs.ts`:
`song` → "Song" (a song sung without a purport: the five bhajans; it stands beside the existing "Song purport") and
`kirtana` → "Kīrtana" (a kīrtana or procession recorded without a spoken transcript: the two Vṛndāvana recordings of
November 1977). Colours: the talk pages give a colour only to their five main groups (`CAT_GROUPS` in
`src/features/lectures/lib.ts`); every other kind, these two included, is drawn as "Other", like "Festival" or
"Ceremony" — nothing to add. No page lists the kinds from `CAT_LABEL` itself (they all go through `catLabel`), so the
names show nowhere until the index gives the seven files these kinds. Type check clean after the change.
