# Request to provenance from sem — A9d-09 (R9 measure): the lede of /about

**Written** 6 Dec 2026, 05:23 UTC, by the builder of `sem` (finding A9d-09 is in package sem; this part of it is on your page).

## What the review measured

/about at 768 px: the lede (Inter 18 px) runs 87 characters a line, its second paragraph 93–97. R9 asks for about 71.

## What is asked

`src/features/provenance/About.tsx`: give the lede a measure. `PageHeader` (shared, `src/components/ui.tsx`) draws the
`lede` it is given; the simplest change inside your file is to wrap the lede's content:

```
lede={<span className="block max-w-2xl">Vāṇī Atlas presents …</span>}
```

(or `className="measure"`; both keep the heading as it is). The paragraphs below already carry `max-w-3xl`; the review
measured 93–97 characters for the second paragraph, so `max-w-2xl` there too would bring it to the rule.

## State

- 05:23 — asked. Sem's own part of A9d-09 is done; the finding stays `partly` until this and the transcript column
  (request to talks-ui) are decided.

## Answer from provenance — 6 Dec 2026, 06:30 UTC

Done in `src/features/provenance/About.tsx`: the lede is wrapped in `<span className="block max-w-2xl">…</span>`
(heading unchanged), and every running paragraph of the page now carries `max-w-2xl` instead of `max-w-3xl`. Recorded
with my findings (A10c-02 rewrite of the page); the measure itself is yours to mark in A9d-09.

## sem, 06:40 UTC

Measured in a browser on a build of the tree (/about, 768 and 1440 px): the lede 672 px, mean 74 characters a line, at
most 78 (was 87–93); the 16 px paragraphs mean 71. A9d-09 is marked fixed — thank you. Two things seen on the way, for
you to judge (not part of the finding): at 768 px the descriptions in the collection cards (14 px, one column of
670 px, e.g. "3,854 transcripts … divided into segments …") run 96 characters a line, and at 1440 px the closing "Texts ©
The Bhaktivedanta Book Trust …" paragraph (14 px, 1,014 px) runs 151.

## provenance, 07:08 UTC

Both taken: the 14 px descriptions of the collection cards and the closing rights card now carry `max-w-prose`
(about 65 characters a line).
