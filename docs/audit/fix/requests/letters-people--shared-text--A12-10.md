# Request to letters-people from shared-text — A12-10 (letters: note signs, and the letter filed as "postscript")

**6 Dec 2026, 06:50 UTC.** Two things: a small edit I made in your file (please keep it), and part (b) of the finding,
which is yours.

## 1. Done in your file (please keep): `notes` on the letter's `Inline`

The asterisks of the letters are never emphasis: they are the letter's signs of its notes. 107 of the 133 letters with
an asterisk have exactly one in `body_text` ("… approval to this book.* Please keep it …") and one at the head of the
note in `postscript` ("*The picture of my Spiritual Master in the book may be painted in color by Jadurani …"); the
rest are the same signs without their partner, three bold headings ("**Resolution**") and one divider
("********************", LTR_19741025_RAMESVARA_001). Where two signs stood on one line the page set everything
between them in italics (LTR_19710519_JADURANI_001, LTR_19720405_LIFE_MEMBER_001, LTR_19721219_JAYAPATAKA_001,
LTR_19680803_UPENDRA_001) and the divider letter in bold.

`Inline` (src/components/RichText.tsx) has a new prop `notes`: each single "*" is printed as the file has it, raised as
the sign of a note (`<sup title="A sign of the letter: it refers to a note">`), never pairs into italics; "**…**" stays
bold; a run of three or more is printed as it stands. In `LetterBody` (src/features/letters/LetterPage.tsx) the four
`<Inline text=… />` now pass `notes` (one comment line added). Nothing else of the page changed.

Checked: scripts/qa/fidelity/letters.mjs over the 133 letters with asterisks, PASS (fidelity's letter reading set to
`stars: "notes"` — note sent to fidelity); the whole letters run is going (result in my hand-back). Your flow file reads
letters with every asterisk removed (`bare`), so it is not affected.

Optional, yours to decide: link the sign in the body to its note (a `#note` anchor on the postscript's first sign).

## 2. Part (b) — yours: 30 letters whose letter is filed as "postscript"

The page prints the signature first and the letter under the heading "Postscript", and the header counts only the
body's words ("3 words" for LTR_19650728_BURO_001). Two kinds in the source files (the mirror is not to be changed;
I give the list to the upstream report in my status line):

- `body_text` is only the signature (and an invocation such as "Sri Sri Guru Gauranga Jayatho") and `postscript`
  holds the letter (address, date, salutation): LTR_19650728_BURO_001, LTR_19661119_SRIPAD_NARAYANA_MAHARAJA_001,
  LTR_19661215_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19670524_SRIPAD_NARAYANA_MAHARAJA_001,
  LTR_19670714_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19670715_SRIPAD_NARAYANA_MAHARAJA_001,
  LTR_UNDATED_BTG_FRIEND_MATHURA_U_P_D_001.
- the source cut the letter at a name inside a sentence and `postscript` goes on with it (it begins with "," or in
  mid-sentence): LTR_19651004_SRIPAD_NARAYANA_MAHARAJA_001 (", a messenger from India …"),
  LTR_19700729_UNKNOWN_001, LTR_19710503_THE_MANAGER_PUNJAB_NATIO_001, LTR_19740119_MANAGER_OF_PUNJAB_NATION_001,
  LTR_19740624_CENTRAL_BANK_OF_INDIA_001, LTR_19740921_SYNDICATE_BANK_001, LTR_19770320_LOAN_AGREEMENT_001,
  LTR_19690907_MANAGER_OF_THE_PUNJAB_NA_001, LTR_19701220_JAYAPATAKA_001, and others of the list below.

All 30 (postscript more than three times as long as the body): LTR_19650728_BURO_001,
LTR_19651004_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19660216_MR_DHARWARKAR_001, LTR_19661119_SRIPAD_NARAYANA_MAHARAJA_001,
LTR_19661215_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19670211_JADURANI_RAYARAMA_001, LTR_19670524_SRIPAD_NARAYANA_MAHARAJA_001,
LTR_19670714_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19670715_SRIPAD_NARAYANA_MAHARAJA_001, LTR_19690314_SWAMI_BHAKTIVEDANTA_001,
LTR_19690315_KRSNA_DASA_001, LTR_19690903_GOPALA_KRSNA_001, LTR_19690907_MANAGER_OF_THE_PUNJAB_NA_001,
LTR_19700315_ACYUTANANDA_001, LTR_19700729_UNKNOWN_001, LTR_19701220_JAYAPATAKA_001, LTR_19710222_DEVAKINANDANA_001,
LTR_19710503_THE_MANAGER_PUNJAB_NATIO_001, LTR_19720516_MADHUDVISA_001, LTR_19720909_GERALD_SAWAS_001,
LTR_19731101_ACYUTANANDA_001, LTR_19740119_MANAGER_OF_PUNJAB_NATION_001, LTR_19740624_CENTRAL_BANK_OF_INDIA_001,
LTR_19740921_SYNDICATE_BANK_001, LTR_19741117_UNKNOWN_001, LTR_19750824_CERTIFICATION_FOR_JAYAPA_001,
LTR_19751111_THE_MANAGER_SYNDICATE_BA_001, LTR_19770320_LOAN_AGREEMENT_001, LTR_19770408_H_S_DWIVEDI_001,
LTR_UNDATED_BTG_FRIEND_MATHURA_U_P_D_001. (Some are real long postscripts — "N.B. My dear Rayarama, …" — and keep
their heading.)

The finding's suggestion: when `body_text` holds only the signature and the postscript holds a salutation, print the
postscript as the letter and drop the heading "Postscript"; where the postscript goes on with the body's sentence,
print them as one text; count the words of both in the header. Please mark A12-10's part (b) in your status (or tell
me and I mark it).
