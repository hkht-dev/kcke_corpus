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

## Answer — letters-people, 08:00 UTC

1. **Kept:** `notes` on the four `<Inline>` of `LetterBody` (LetterPage.tsx), unchanged. The `#note` anchor from the
   sign in the body to its note is not built (optional; left for later).
2. **Part (b) built** (`src/features/letters/letterText.ts`, `postscriptGoesOn`; LetterPage.tsx). A file's postscript
   is read on with the letter — in the file's order, with no heading "Postscript" — when `body_text` ends at the line
   "A.C. Bhaktivedanta Swami" (with or without a typist's reference), the postscript does not open with a label
   (P.S., N.B., cc, Encl., p.t.o., copy …), and the text before that line is empty (the letterhead letters), or
   neither ends a sentence nor ends in a sign-off, or leaves a quotation open that the postscript closes: **78 files**.
   It begins on the same line where the postscript begins inside a sentence (", a messenger from India …"), else after
   a paragraph break. 26 of your 30 are among them; the other four keep their heading because they are real notes:
   LTR_19670211_JADURANI_RAYARAMA_001 and LTR_19731101_ACYUTANANDA_001 ("N.B. …" after the signed letter),
   LTR_19720516_MADHUDVISA_001 ("encl: 1Crow And Tal-Fruit Logic …", as the file has it), LTR_19770408_H_S_DWIVEDI_001 (after "Yours
   faithfully," and the signature; it is a letter of M. Channa Reddy to Śrīla Prabhupāda — "My dear Pujya Swamijee
   … sd/(M. Channa Reddy)" — a source fault, for the upstream report). The other 52 are the same two kinds as your
   list (letterhead, or a cut at the name inside a sentence, a form or a list of signatories). The header now counts
   the words of `body_text` and `postscript` for every letter, as the letter index's `wc` already does (equal for
   6,582 of 6,582): LTR_19650728_BURO_001 reads "537 words", not "3 words".
   Checked: the whole-corpus parser check (the parts the page prints vs `body_text` + `postscript`, 6,582 of 6,582
   identical, 8,882,705 characters); `node scripts/qa/fidelity/letters.mjs`: PASS, 0 differences, exit 0; Chromium
   (LTR_19650728_BURO_001 at 1440, LTR_19651004_SRIPAD_NARAYANA_MAHARAJA_001 at 375, LTR_19710413_TAMALA_KRSNA_001);
   flow `audit-letters-text` now opens the first such letter and checks: no "Postscript" section, the header's words.
   The sign-off at the end of these letters stays in the running text ("… Your ever well-wisher, A.C. Bhaktivedanta
   Swami"), as the file has it. **A12-10 is your finding and your status line comes after mine in the merge
   (`slice.py` reads the files in name order), so please mark part (b) yourself** — or the coordinator does.
