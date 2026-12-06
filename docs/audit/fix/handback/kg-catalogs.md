# Hand-back — kg-catalogs (knowledge catalogues, Question atlas, KgNotice / FamilyMark / kg routes)

**Running record — in progress (second builder, started 06 Dec 2026 ~05:50 UTC).** The first builder was stopped at
05:36 UTC by a usage limit; its edits are in commit 22a5f58 (the tree type-checks). It marked one finding (A3a-34
fixed) and wrote four requests to kg-generator and one to kg-panel. This file is kept current: if this builder is
stopped too, continue from "In progress" below.

## What I took over, and my judgement of it
- The first builder's change set (`git diff 218e415 -- src/features/kg/catalogs src/features/kg/asked
  src/features/kg/KgNotice.tsx`) was checked in a real browser (my build, ports 5330 = present data, 5331 = present
  data + the fields asked of kg-generator, written by `py/asked_cols.py` and `py/cat_index2.py` in my scratch folder):
  - figures (A5b-02): every figure of one screen agrees at every moment (eyebrow, "All domains" chip, desk line,
    toolbar line, selection sentence) on 10 routes; 0 console errors.
  - Question atlas (A9c-04): first load 5 files / 0.73 MB gzip on the present data (was 18 / 3.3 MB); the year files
    are still read when the chart "Who asked" comes near, until kg-generator writes the two facet columns; with the
    columns (port 5331) nothing more is read and every figure of the charts "Kind of question" and "Who asked", the
    414 people of the tail and the tally after a kind filter are identical to the present data.
  - The unfinished step (questions samples in a file of their own, `index.samples` names it) was complete on the page
    side and sound; it is kept. Part 2 of request A9c-04 still described the older shape (samples inside the index):
    rewritten (see Requests).
- Problems I found in it and fixed:
  - On a phone the first entry of a catalogue started at 927 px of an 812 px screen — lower than before the build —
    because a progress box (128 px) and the selection sentence had been added above the list: the box is now one line
    of the toolbar, "Surprise me" sits in the toolbar's one row on phones (44 px dice), the status-line controls use
    the shared `.touch-target`, the selection sentence is shorter.
  - The selection sentence gave the questions as "of the 308,060 the extraction found": that is the manifest's count of
    every question noted (repeats included); the catalogue chooses among 198,605 different wordings (index.extracted).
    It now says "from 198,605 different questions" and names the hub's 308,060.
  - Colour contrast in my chips: the figure of the chosen chip was 4.36:1, and chips that match nothing were faded to
    3.1:1; now the chip's own colour, and a dashed rim instead of the fade.

## Done (marked)
- A3a-34 fixed (first builder).

## In progress
- Rebuild + browser check of the phone layout (A5b-11), then marking A5b-02, A9c-04, A5b-06, A5b-11 …

## Left
- A9b-13 (foreign routes still fail axe target-size at 1440 px: /read/BG 18, /explore/atlas 22, /letters 19,
  /people/network 2, /people/satsvarupa 21, verse pages 2 each — files of reader-books, explore, letters-people,
  network, reader-verse); my 11 routes: 0 at 1440 and 375 px.
- A9b-22 (my part done: sr-only h2 before the lists, refuted halves are groups; foreign: /knowledge/review tables,
  unit page duplicate id, article role=listitem on letters/people), A9d-10, A9d-19, A9a-14, A5b-15, A5b-26.

## Requests
- Out: `requests/kg-generator--kg-catalogs--{A2a-26,A5b-02,A5b-15,A9c-04}.md`, `requests/kg-panel--kg-catalogs--A9a-14.md`.
- In: `requests/kg-catalogs--kg-panel--A5b-18.md` (kept: the cards of the Catalogues page wait for their data; the route
  placeholder of the catalogues is as tall as the screen).
