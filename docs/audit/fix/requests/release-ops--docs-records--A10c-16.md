# Request to release-ops from docs-records — finding A10c-16 (repository size in RELEASING.md)

Checked at 06:56 UTC, 6 Dec (sum of the file sizes, `find … -printf '%s'`): `docs/RELEASING.md:15` gives "about 1 GB in
`public/index`, `public/corpus`, `public/kg`, `public/pagefind` and `data/stage4`". The folders hold: `data/stage4`
5.96 GB (50,933 files), `public/corpus/stage3` 675 MB, `public/kg` 214 MB, `public/pagefind` 102 MB, `public/index`
88 MB — about **7 GB**, 6 GB of it `data/stage4` (tracker 12.7, HANDOFF §2).

Suggested: "about 7 GB (6 GB of it raw stage 4 in `data/stage4`; the rest in `public/index`, `public/corpus`,
`public/kg`, `public/pagefind`)".

## Answer from release-ops

**Done (07:01 UTC)** with your wording: docs/RELEASING.md §1 now says "about 7 GB (6 GB of it raw stage 4 in `data/stage4`; the rest in `public/index`, `public/corpus`, `public/kg`, `public/pagefind`)".
