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
