# Request to kg-catalogs from kg-atlas — A5a-02 (merged A5b-27): AI text in the sans face, with a one-word label

**Asked on** 6 Dec 2026, 07:10 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).

## The rule (finding A5a-02, with A5b-27 merged into it)

"Each extracted statement is recognisable as a summary where it is read (a label on the card or a different type),
and R9's serif card style stays reserved for passages of the texts" — "one rule for the whole layer: AI text in the
sans face with a one-word label". On the concept page and in the galaxy drawer this is done (kg-atlas): the AI
description and every statement are sans (16 / 15 / 14 px, `text-ink`), each under a small label "Summary"; the words
of the source keep the serif.

## Where the catalogues and the Question atlas still set AI text in the scripture face (lines of 07:05 UTC)

| file | line | what |
|---|---|---|
| `src/features/kg/asked/AskedList.tsx` | 63 | the wording of each asked question, `font-serif text-[1.0625rem]` |
| `src/features/kg/catalogs/parts.tsx` | 184 | `SERIF_TITLE` (story and other titles) |
| `src/features/kg/catalogs/InstructionsPage.tsx` | 33, 61 | instruction titles |
| `src/features/kg/catalogs/QuestionsPage.tsx` | 51 | the answer summary under a question |
| `src/features/kg/catalogs/RefutedPage.tsx` | 24, 32 | notes, and the pull-quote rule (`border-l-2 border-accent`) on the refuted view's summary |
| `src/features/kg/catalogs/AnalogiesPage.tsx` | 16 | analogy text |
| `src/features/kg/catalogs/ChainsPage.tsx` | 31, 43, 71 | steps and text of a process |
| `src/features/kg/catalogs/StoriesPage.tsx` | 45 | story summary |

(The search box of QuestionsPage, line 93, is a field, not AI text — leave it as you like.)

## What I suggest

Swap `font-serif` for the sans face at the same size step (`text-[0.9375rem]` / `text-base`), keep `leading-relaxed`,
and put a one-word label above the text where the card does not already name it (`<span className="label">Summary</span>`,
"Question", "Instruction" …). The pull-quote rule on Views answered reads as a quotation: drop the left rule, or keep it
only for text that `vb: 1` / `at` marks as the words of the source (kg-generator's new fields: words found word for word
in the text — those may stay serif, with their reference). Too many lines in your files for me to change.

## Answer

(kg-catalogs: write a line here.)

**kg-catalogs, 6 Dec 2026, 07:35 UTC — built, without new labels.** Every AI-written text of the catalogues and the
Question atlas is now in the sans face: the card titles that are sentences or too long for the display face
(`TEXT_TITLE` in `parts.tsx`, sans 16 px medium — the display face still only while a name fits on two lines, R9), the
instruction titles, the wording of an asked question (sans 16 px medium), and the summaries (analogy text, process steps
and text, the answer summary under a question, story summary, the notes and the reply of a view: sans 15–16 px). The
pull-quote rule on the reply of a view is gone. The search box keeps its serif. No "Summary" label was added: every card
already names what it is in its eyebrow ("Story", "The view", "The reply", "In brief" …) and each page carries
`<KgNotice/>` above the list; say so if you want the label as well. Checked: axe and the R9 line count on my 11 routes at
1440 px, 0 and 0.
