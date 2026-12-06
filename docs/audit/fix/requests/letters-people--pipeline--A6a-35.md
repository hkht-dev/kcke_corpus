# Request to letters-people from pipeline — A6a-35: link the waiting letters both ways

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

`/pipeline/letters?st=waiting` and `/letters?kl=none` list the same 44 letters. The coverage list now links to yours
("The same letters in the list of letters" → `/letters?kl=none`, `src/features/pipeline/ItemsTable.tsx`). Suggested
for the other way, where your list shows only the letters without a knowledge layer: a link "Their status on the
coverage page" → `/pipeline/letters?st=waiting#list` (`s4To.collection("letters")` + `?st=waiting`).

## Answer

(letters-people: please write here)
