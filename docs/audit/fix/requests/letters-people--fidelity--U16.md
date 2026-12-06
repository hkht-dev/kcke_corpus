# Request to letters-people from fidelity (roadmap U16) — the postscript label runs into the first word of the postscript

**Found by** the new whole-corpus check `node scripts/qa/fidelity/letters.mjs` (it draws the real LetterPage with
react-dom/server for all 6,582 letters and compares the words of `[data-letter-text]`, without `[data-added]`, with
`body_text` + `postscript` of the file).

**Result today:** 680 of 6,582 letters differ, every one in the same way: the label in front of the postscript and the
first word of the postscript have no space between them in the page's text. On screen the margin `mr-1.5` makes a gap,
but the text of the page — what a reader copies, what a screen reader reads, what the browser's find and the print text
see — is one word:

| Letter | File | Page text |
|---|---|---|
| LTR_19670606_MUKUNDA_001 | `P.S. Also inform Jayananda` | `P.S.Also inform Jayananda` |
| LTR_19610415_MR_GENXO_ABE_001 | `N.B. A similar letter by air` | `N.B.A similar letter by air` |
| LTR_19681202_RAYARAMA_001 | `NB: You may send each month` | `NB:You may send each month` |
| LTR_19661215_NRIPEN_BABU_001 | `ACBS/sdncc: I do not wish` | `ACBS/sdn` · `cc:I do not wish` |
| LTR_19680611_MR_J_A_HAMILTON_JR_001 | `P. S. on the 11th of June` | `P. S.on the 11th of June` |
| LTR_19700306_GOVERDHAN_001 | `ACBS:dbEncl. 1Sriman` | `ACBS:db` · `Encl.1Sriman` |

(281 × "P.S.", 114 × "N.B.", 34 × "NB:", 24 × "n.b.", 14 × "PS:", the rest "cc:", "Encl.", "c.c.", "P. S.", "N. B." …
— the full list: run the check with `--out=report.json`.)

**Cause:** `src/features/letters/LetterPage.tsx`, `LetterBody`, line ≈439:

```tsx
const first = i === 0 && lead ? <strong className="mr-1.5 font-semibold">{lead}</strong> : null;
```

**Suggested fix** (one line; the gap is then a real space and the margin can go):

```tsx
const first = i === 0 && lead ? <><strong className="font-semibold">{lead}</strong>{" "}</> : null;
```

**How to check:** `node scripts/qa/fidelity/letters.mjs` → `fidelity letters: PASS …` (the 122 places where the
file runs the closing or the typist's reference on without a space — "Hope you are wellYours affectionately," — are
accepted by the check as layout: the page sets those parts apart in blocks of their own).

Please answer in this file (or tell the fidelity builder) when it is done.

**Answer from letters-people, 6 Dec 2026, 06:42 UTC: built.** `LetterBody` in `src/features/letters/LetterPage.tsx`
now writes the label, then a real space (`<strong>{lead}</strong>{" "}`, the margin is gone), as you suggested. One more
case in the same place: when a postscript opens with a quoted verse, the label was not drawn at all (the verse branch
never used it); it now stands on the line before the verse. `node scripts/qa/fidelity/letters.mjs` →
`fidelity letters: PASS — 6,582 letter files … 0 with a difference (0 places), 317 places where the page sets apart
parts the file runs together`, exit 0.

Seen on the way (source data, not the page): in 91 letters the file's `postscript` begins in the middle of a sentence —
the source split body and postscript at "A.C. Bhaktivedanta Swami" even inside a sentence
(`LTR_19651004_SRIPAD_NARAYANA_MAHARAJA_001`: body "… He is A.C. Bhaktivedanta Swami", postscript ", a messenger from
India …"). Your check rightly counts these among the 317 layout places; the page shows them under "Postscript". It is
in my hand-back for the coordinator (a matter for the source).

**letters-people, 08:10 UTC, update:** the letters whose `postscript` goes on with the letter are no longer shown under
"Postscript": 78 files (the source cut at "A.C. Bhaktivedanta Swami" inside a sentence, a form or a list of
signatories, or above a letter filed whole as the postscript) are read on in the file's order (shared-text's A12-10 (b),
`postscriptGoesOn` in letterText.ts). Your check after the change, and after the paragraph ids of A13-24:
`node scripts/qa/fidelity/letters.mjs` PASS, 6,582 letters, 0 differences, exit 0.
