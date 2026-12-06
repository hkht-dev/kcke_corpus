# Letters and the people named in them — draft for the owner's decision

**Status: draft, nothing decided.** Written by the audit build on 6 December 2026 (finding A8b-08, with A2b-12 merged
into it). The decision belongs to the owner; until it is taken the site keeps showing what it shows today. The open
decision is to be listed in `HANDOFF.md` §8. Every figure below was checked against the data and the code on that day.

## What the site holds today

- **6,582 letters and 2,316 people** with a page of their own (`public/index/manifest.json`, `counts.letters`,
  `counts.people`). Pages: `/letters`, `/letters/:id`, `/people`, `/people/:slug` (`src/features/letters/routes.tsx`)
  and the network of people at `/people/network` (`src/features/network/routes.tsx`).
- **Where the letters come from:** every letter is recorded in the source as collection `VANISOURCE_LETTERS`, drawn
  from a published collection; 6,581 are marked `personal_correspondence`, one `letter_digest`.
- **A letter page** shows the whole letter as the source gives it, with recipient, date and place, and a link "View
  source JSON" that opens the full stage-3 record.
- **Names** are shown as the source gives them. Where a letter records an initiation, the recipient field can give
  each initiated name with the former legal name in brackets (for example the letter of 28 April 1971 to newly
  initiated disciples in Los Angeles).
- **Personal matters, as written.** A plain count of whole words (any case) in `body_text` and `postscript` — a count
  of words, not a reading; a letter that uses a word is not necessarily about anyone's private life:

  | Words | Letters that use one of them |
  |---|---:|
  | marriage, married, marry, wife, husband, divorce, divorced | 1,074 |
  | divorce, divorced | 14 |
  | illness, ill, sick, sickness, disease, hospital, operation | 243 |
  | illness, hospital, hospitals, hospitalised, hospitalized, operation | 101 |
  | debt, debts, loan, loans | 168 |
  | money, rupees, dollars, debt, debts, loan, loans | 1,298 |

- **The source's own marks.** Every one of the 6,582 letters carries, in `authority_profile`,
  `default_context_sensitivity: very_high`, `default_requires_context_check: true` and
  `default_requires_senior_review: true`. The letter page shows the first only, in one line above the letter:
  "Personal correspondence — read in context. Written to one person at one moment; context sensitivity: very high."
  (`src/features/letters/LetterPage.tsx`). There is no notice on `/letters`, `/people`, the person pages or the network.
- **The knowledge layer.** 6,538 letters have a machine-extracted layer (`public/kg/unit/t/`, from stage 4), shown on
  the letter page and counted on the letter cards of person pages, always with "AI-extracted, pending review"
  (`<KgNotice/>`). Whether readers may see that layer at all is open decision 5 in `HANDOFF.md` §8.
- **Who can read it.** The site is locked: only approved readers see anything. The data repository, however, is public
  on GitHub today (open decision 1; finding A8b-01), so every letter, the people index and the knowledge layer can be
  read there without the site.
- **Privacy texts** (`docs/LOVABLE_SUPABASE.md` §9, *My Atlas* "Your data, plainly") speak of readers' own data only.

## What the owner is asked to decide

1. **Which letters are shown:** all, as today; or all except those on a withheld list (see below).
2. **Names:** as the source gives them; or former legal names in brackets left out on screen (the source file
   unchanged).
3. **A standing notice** on `/letters`, `/people` and each person page — inside the lock only: by the owner's decision
   of 6 December 2026 the sign-in page says nothing about what is inside. A possible wording: "Private correspondence,
   shown for study. Names and personal matters are given as written in the published letters." — followed by how to
   raise a concern (point 6).
4. **The source's marks:** show "requires a context check" and "requires senior review" as the source marks them (on
   every letter), or keep only "context sensitivity" as now.
5. **Machine-extracted statements about named persons:** keep them as now, labelled "AI-extracted, pending review";
   or hold back the knowledge layer of letters (or its counts on person pages) until reviewed. This goes with open
   decision 5.
6. **A way to ask for a correction or removal**, and who answers it and how soon. The channel is the owner's choice
   and is never written into this repository as an e-mail address or a person's name (`CLAUDE.md` rule 4). Two ways
   that need no address in the code: a "Report a concern about this page" button that stores the page address and a
   short message in a new table only administrators can read, shown on `/admin/access` (a migration under
   `supabase/**`, so both lock suites run); or a contact page whose address is kept as a setting in Lovable.

## How it would be built, once decided — without touching the mirrors

- **Withheld list:** a reviewed list under `scripts/overrides/` (like `source_errata.json`) read by the generators, so
  a withheld letter or name drops out of `public/index`, the knowledge pages and search; the letter page and "View
  source JSON" refuse it; and the server data proxy (`lovable/overlay/src/vani/server/data-proxy.ts`), which serves
  `/corpus/stage3/**` from the repository, refuses its path.
- **What a withheld list cannot do:** the files under `public/corpus/stage3/` and `data/stage4/` stay byte for byte
  (`CLAUDE.md` rule 1), so a withheld letter is still in the mirror and in the source repository, and while the data
  repository is public it can still be read on GitHub. Removing a text for good needs the source team (through
  `docs/UPSTREAM_REPORT.md`).
- **Notice, legal names, the source's marks, "report a concern":** `src/features/letters/` (letter and person pages)
  and `src/features/network/`; a short note on the About page (`src/features/provenance/About.tsx`).
