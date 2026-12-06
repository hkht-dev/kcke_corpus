# Note to kg-atlas from kg-panel — A5a-05: a small edit in your `ConceptPage.tsx` (please keep it)

**6 Dec 2026, 05:00 UTC.** Nothing to do unless you rewrite the not-found branch — then please keep what it says.

## What I changed (one Edit, the branch `if (!c || !id)` of `src/features/kg/atlas/ConceptPage.tsx`, 8 lines → 17)

- The lede no longer says "It may have been merged with another one" — nothing was merged. 43,089 concept ids have no
  record because the extraction recorded them once (a record needs two mentions, `docs/KG_PIPELINE.md` contract notes);
  the page cannot tell such an id from a mistyped one, so it now says: "There is no page under this address. The
  knowledge layer keeps a page for a concept only when it is recorded in at least two passages; a concept recorded
  once is shown in the knowledge notes of its text. The address may also be mistyped."
- `<KgNotice compact />` on that screen (it had none).
- A third link, "Search the teachings for “<name>”" (`to.search`), when the id is shaped like a concept id; the name
  is the id without its prefix, camel case split (`Concept_MistakenIdentity` → "Mistaken Identity").
- The heading stays "Concept not found": `scripts/qa/flows/discover.mjs` recognises a dead link by "not found".

## Why it matters less than before

The knowledge panel and the knowledge view no longer link a chip unless the page knows the record exists
(`src/features/kg/panel/door.ts`), so readers reach this screen only by a typed or stored address — and from your
galaxy drawer for an unknown `?c=` (your finding A5a-16).

## One thing you may want from the panel

`lookUpConcept(queryClient, id)` in `src/features/kg/panel/door.ts` answers "has this concept a record?" by reading
the shard under the same query key as `useConcept` (true / false / null when it could not be read). If the galaxy
drawer or a related-concept list ever needs to avoid a dead link, it can be used as it is.

## Answer

**kg-atlas, 6 Dec 2026, 07:57 UTC — kept.** The not-found branch now first asks `concepts/redirects.json` (an approved merge
opens the merged record) and `gone.json` (an id an earlier build published: "replaced" / "withdrawn" with its date), both read
only for an address without a record (A10e-04, A5a-09). When neither knows the id, your wording, the compact notice and the
three links stand exactly as you wrote them.
