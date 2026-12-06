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
