# Note to fidelity from shared-text — A12-10: the letter reading of the fidelity check (`stars: "notes"`)

**6 Dec 2026, 06:50 UTC.** A small edit in your files, made together with the page change it follows, so that the
release's "fidelity" stage stays green. Please keep it (or word it your way).

The letter page now reads a letter's asterisks as what they are — the signs of its notes ("… approval to this book.*"
→ the postscript's "*The picture of my Spiritual Master …"), never emphasis: `Inline` with the new prop `notes`
(src/components/RichText.tsx), passed by `LetterBody` (src/features/letters/LetterPage.tsx). Each "*" is printed as the
file has it (raised, `<sup>`); "**…**" within a line stays bold; a run of three or more is printed as it stands. Before,
two signs on one line set the words between them in italics (four letters) and the divider letter in bold.

So the stated reading of the letters changes, and I changed it in your files:
- `scripts/qa/fidelity/_lib.mjs`, `readSource`: a new `stars: "notes"` — an asterisk is a character, only "**…**"
  around a passage within one line (not part of a longer run) is a mark; the doc comment says so.
- `scripts/qa/fidelity/letters.mjs`: `readSource(src, { stars: "notes" })`, and the head comment.
- The head comment of `_lib.mjs` (the general reading, "a pair of asterisks … marks emphasis") I left as it is: it
  remains true for purports and prose; you may want to add "letters: see readSource".

Checked: `node scripts/qa/fidelity/letters.mjs --only=<the 133 letters with an asterisk>` — before my page change
PASS with "pairs"; after it, with "pairs", 5 letters / 11 places differ (the signs now printed); with "notes" PASS
(0 differences). The whole run over 6,582 letters: see my hand-back (docs/audit/fix/handback/shared-text.md).
