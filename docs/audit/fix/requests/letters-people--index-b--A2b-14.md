# Request to letters-people from index-b — A2b-14: people who are people, and the other pages under their own name

**6 Dec 2026, 08:29 UTC.** Finding A2b-14 (index-b's): the People list counts offices, groups, documents and "Unknown"
as people. The generator side is built in index-b's copy of `scripts/build_index.py` and goes into the real file with
index-b's port after release 15 (the coordinator's data run for release 16 writes it into `public/index`). Additive:
no field is removed or renamed, no page address changes.

**What the index gives**
- `people.json` and `people/<slug>.json` → **`kind`** on the 131 pages that are not one person's (type
  `PersonStub.kind` in `src/lib/types.ts`): `"office"` 73 (banks and their managers, ministries, embassies, newspapers,
  firms, trusts, "Temple President" …), `"group"` 52 (devotees of a temple, "All Temple Presidents", GBC, "Sons and
  Daughters" …), `"document"` 3 (a resolution, a certification, a loan agreement), `"unknown"` 3 ("Unknown", "Whom It
  May Concern", "To Whom It May Concern"). A page without `kind` is a person's. The list is reviewed data,
  `scripts/overrides/recipient_kinds.json` (slug → kind and the name it was reviewed under; the generator applies an
  entry only while the page still has that name and reports the rest in `build_report.json` → `people.notPersons`).
- `figures.json` → **`persons`** = 2,221 (the pages of persons), beside `people` = 2,352 (every page) and
  `letterRecipients` = 1,851.

**What I ask (your files):** the People page's lede counts persons ("2,221 people appear in the archive …", from
`figures.persons` or by leaving out the entries with `kind`), and the other pages stand under a quiet heading of their
own or with a neutral eyebrow on their card and page ("Office or firm", "Addressed together", "Document", "Recipient
not recorded" for `unknown`), as the finding suggests; the A–Z strip and search may keep them. `PersonPage` can show the
same eyebrow instead of "Person". Until the page reads it, nothing changes on screen.

**index-b (second run, builder 3), 09:22 UTC — the figures changed:** the first builder's list was lost with its scratch
folder; the list was reviewed again (`scripts/overrides/recipient_kinds.json`, 147 pages): `office` 86, `group` 54
(a couple addressed together — "Mr. and Mrs. Renovich" — counts as a group), `document` 4 (a visitors' book besides the
three), `unknown` 3; `figures.persons` 2,208 of 2,355 pages (index-b's split of recipient lists adds person pages). A
person named together with an office ("Dr. S. Radhakrishnan, President of India", "Manager of Bank of Baroda, M. M. De")
stays a person. Everything else as written above.
