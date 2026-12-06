# Vāṇī Atlas — roadmap: upgrades for the later stages

Written by the independent reviewer on 6 December 2026, from the review of commit `4274632bd` (re-checked against
`1814c1f3c`, release 14). It belongs to `AUDIT_REPORT.md` and `findings.jsonl` in this folder; ids such as `A10e-14`
point to a line in `findings.jsonl`, where the evidence is.

**How to read it.** Each upgrade has the same five parts: the problem, the proposal, the effort, the impact, and what
it depends on.

- Effort: **S** = hours; **M** = a day or two of one builder; **L** = several days and a decision.
- Depends on: an **owner decision** (numbers are those of `HANDOFF.md` §8), **data upstream** (something the source
  repository `zelarhq/kkce-kg-poc` must deliver or agree to), or **money**.
- Nothing here was built. Where a figure is an estimate and not a measurement, it says so.

## The five to do first

| # | Upgrade | Why first | Effort |
|---|---|---|---|
| 1 | **Close the library on GitHub** (U1, step 1) and make the server refuse data when its own settings are missing (`A8a-01`) | The site is locked; the same texts are open to anyone on GitHub. Until this is done every other protection is for show | S + owner decision 1 |
| 2 | **Every text exactly as in the source, checked by a program at every release** (U16) | A library of sacred texts stands on exactness. The review found talk pages that leave out part of the transcript, raw link code in purports, other speakers' words under Śrīla Prabhupāda's name. The comparison the reviewer wrote can run in the release | M |
| 3 | **Tests on every push, including the lock, with verdicts that can be trusted** (U12) | Today nothing runs between releases except a checksum check; the click-through tests count a retry as a pass and run with the lock off | M |
| 4 | **Show the human review that exists, then build the reviewers' tool on it** (U2) | Every knowledge screen says "pending review" although 227 decisions by named people exist upstream. Carrying item ids and the source sentence is the base for the reviewers' tool, for "ask", and for trust in the layer | M, then L |
| 5 | **An outside watch and back-ups** (U13) | A lock that fails open, or readers' notes that are lost, would be noticed by nobody today | S + M |

Next after these: one search (words and meaning together, any spelling, landing on the sentence — U4), which is also
the ground the "ask" box stands on (U3); and the speed budget (U14), where one small fix removes the page jump on
twelve of twenty-six routes.

---

## A. The lock and the data

### U1. Data hosting beyond Git, and a real content lock

**Problem.** The published site refuses every data request without an access pass (checked from outside at releases
12, 13 and 14). The same files — all 32,705 texts, the 50,933 AI-extraction files, the generated indexes — sit in a
public GitHub repository and can be fetched by anyone without signing in (`A8b-01`, confirmed; listed by the builders
as owner decision 1). 378 of the mirrored files carry an e-mail address of a person (`A8b-02`). The published
application reads its data from GitHub's raw file service at a pinned commit, which GitHub may limit (tracker row
12.7). The data grows in bursts: raw stage 4 went from 1.97 GB to 5.96 GB in three months, 2.25 GB of it in one day;
songs and the pastime corpus would add an estimated 2.6–4.2 GB (`A10e-20`). This review's own folder is in the same
public repository.

**Proposal.** Two steps.
1. *Now:* make `hkht-dev/kcke_corpus` private and give the server a read-only token (the code path exists; the
   builders name the setting `GITHUB_DATA_TOKEN`). Run the two lock suites and `verify_live.sh`, then prove by hand
   that a signed-in reader still gets data — this path could not be tested by the review (owner check). What was
   already copied while the repository was public cannot be recalled; say so in the hand-over.
2. *Then:* take GitHub out of the read path (`A8b-26`). Put the published data (stage 3 mirror, `index`, `kg`,
   `pagefind`; raw stage 4 only if the source browser is to keep showing it) in a private object store that only the
   server can read. Each release writes under its own prefix, so a release still pins its data exactly as the pinned
   commit does today. Git keeps the checksum lists and the source record, not the files. The sync uploads only what
   changed and verifies the checksums afterwards. `DATA_ORIGIN` is already the switch in the server.

**Effort.** Step 1: S. Step 2: L.
**Impact.** Closes the one finding that makes the lock untrue; removes the dependency on GitHub's request limits;
releases no longer move gigabytes through Git; the door for audio (U7) opens.
**Depends on.** Owner decisions 1 and 10. Money: storage of 8–10 GB costs little at any provider (an estimate — check
the price list of the provider chosen; choose one that does not charge for outgoing traffic).

### U9a. Roles: administrator, reviewer, reader

**Problem.** There are two kinds of people today: administrators and approved readers (plus "waiting" and
"blocked"). A senior devotee who is to review AI-extracted items would need an administrator's seat, which also lets
them approve and block readers.

**Proposal.** A role beside the access state: *reader*, *reviewer*, *administrator*. Reviewers see the review queue
and may write decisions (U2); readers read; administrators manage people and roles. Every change of role is written
to the audit trail that exists. On the administrators' page: role, when the person last came in, and the request that
is waiting (`A8a-20`, `A8a-21`); a block that takes effect at once and "sign out everywhere" (`A8a-19`). The mock login
used by the lock suites gets a made-up reviewer, and the suites get the checks "a reader cannot write a decision" and
"a reviewer cannot approve a reader".

**Effort.** M.
**Impact.** The reviewers' tool becomes possible without handing out administrator rights.
**Depends on.** Owner decision 2 (who the administrators and reviewers are); a database change that the owner applies
in Supabase; the database rules as a release stage (`A8a-22`), which does not exist yet.

---

## B. Trust in the knowledge layer

### U2. A reviewers' tool for senior devotees — and first, show the review that exists

**Problem.** Every knowledge screen says "AI-extracted, pending review", and the review page says nothing has been
reviewed. Upstream, the Bhagavad-gītā has been through validation and human review: a ledger of 227 decisions, 216 of
them signed by a named person, 137 on single items in 59 verse files (`A10e-14`, `A10e-02`). None of it reaches the
app, because only stage 3 and stage 4 are mirrored. The digest also drops what a reviewer needs: the id of each item,
the sentence of the source it rests on (231,579 evidence records exist in stage 4), its tier and its review priority
(`A10e-03`, `A10e-19`, `A10b-36`).

**Proposal.** In three steps, each useful alone.
1. *Carry the ids and the source sentence.* The digest keeps each item's id, the passage it rests on, the tier and the
   review priority. Every statement can then be opened at the sentence it was drawn from, in the passage style with
   its reference, the AI summary beside it in the plain style (`A5a-30`).
2. *Show the decisions that exist.* A third mirror for the upstream decision ledger, joined by id — never by the
   ledger's text column, which has lost diacritics in 22 rows. A mark beside each item a person has ruled on;
   rejected items hidden; the review page counts real decisions. Decisions signed by a model are left out.
3. *The tool.* A queue for reviewers: the statement, the source sentence beside it, four choices (approve, approve
   with a correction, reject, send to a senior reviewer) and a comment; keyboard first; one item a screen on a phone.
   It writes rows in the upstream ledger's own columns and words and exports them for the source team, so that there
   is **one** review record — the source repository's — and the app shows it after the next sync (`A10e-16`). A second
   record kept only in the app's database would drift from the first within weeks.

**Effort.** Steps 1 and 2: M each. Step 3: L.
**Impact.** "Pending review" becomes a state that can end. Readers can tell reviewed from unreviewed; reviewers work
where the text is.
**Depends on.** Data upstream: the source team agrees to publish the ledger (or an export of it) and to accept the
tool's rows. Owner decision 5 (may readers see the layer as it is) and the roles of U9a. The forewords by other
authors that carry Śrīla Prabhupāda's tier in the source (`A10e-01`) must be corrected upstream first, or reviewers
will be shown other people's words as his.

### U5. Later stages of the source pipeline — what the app must be ready for

The source documents sixteen stages; the app mirrors the output of stages 3 and 4. What comes next upstream, and what
each step needs here, from reviewer A10e's reading of the source repository (`reviewers/notes/A10e-later-stages.md`):

| Upstream event | What the app needs | Effort | Depends on | If nothing is done |
|---|---|---|---|---|
| **Re-extraction of files, repairs that re-assign ids** (has happened: 30 letters and 3 talk files on 5 Dec) | Keep the previous build's id lists; write what disappeared; "this entry was replaced" instead of a silent miss; saved items keep their last title and source (`A10e-04`) | M | — | Links and saved items break or point elsewhere, without a word |
| **A new folder upstream** (songs' knowledge files, the pastime corpus) | A list of known folders in the sync; an unknown one stops the sync with a plain message instead of being copied and shown unlabelled (`A10e-05`, `A10e-06`, `A6a-34`) | S | — | Books by other authors, in copyright, appear in a public repository and in the source browser |
| **A collection deleted or renamed upstream** | A limit per collection, not 25 % of the whole mirror (the letters are 20 %) (`A10e-08`) | S | — | A whole collection can vanish in one sync and the release still passes |
| **Personal data inside a mirrored file** | A content check in the sync and a raw viewer that hides what the check lists (`A8b-24`) | M | — | Addresses of people are copied and shown (`A8b-02`) |
| **Review at corpus scale** (upstream plan, not adopted: rulings carried forward by concept, sampling) | The mark of U2 with a second value: "approved by rule from …", worded differently from a person's ruling | M after U2 | Data upstream | Readers cannot tell a person's review from a rule's |
| **Concept registry and merges** (Bhagavad-gītā today) | Apply approved merges only; old addresses redirect (`A10e-15`, `A5a-28`) | M | Data upstream (third mirror) | The app builds its own merge table that later contradicts the reviewed one; 43,089 concept chips already open "Concept not found" (`A5a-05`) |
| **The pastime corpus** (15,810 chapters in 99 books by other authors) | A collection of its own with its own labels; remembered words never in quotation style; a permission per book | L | Owner decision on rights first | See the second row |
| **Graph, embeddings, retrieval service** (stages 6–12, Bhagavad-gītā only) | Nothing for reading. Do not make the library depend on a proof-of-concept service | — | Data upstream | None |

### U6. Songs in the knowledge layer

**Problem.** The 1,566 songs are in stage 3 and on the site; stage 4 for songs does not exist. Upstream has specified
it (stanza classes, two authority profiles per song — the lyric's and the translation's); the prompt and the corpus
entry are still missing (`A10e-18`). When the folder appears, today's sync would mirror it and every generator would
ignore it without a word.

**Proposal.** Before upstream delivers: a kind "song" in the digest, the coverage tables and the size allowance; on
the song page a knowledge panel that names both tiers and never lets a statement drawn from an unnamed translator's
rendering stand as the ācārya's teaching. Without waiting for upstream, connect what is already there: the 40 talks in
which Śrīla Prabhupāda explains a song, joined to their songs (`A7a-26`); from a verse to the songs that sing it —
1,141 verse units are already linked from songs (`A7a-28`); search inside the lyrics (`A7a-29`); one checked name with
dates per author (`A7a-30`).

**Effort.** M for the connections now; M for the knowledge panel when the data comes.
**Impact.** The songs stop being an island beside the rest of the library.
**Depends on.** Data upstream (the extraction); owner decision 6 (the translations are "translator unnamed, reference
only").

### U16. Every text exactly as in the source — checked at every release

**Problem.** The standing rule is "plain, respectful, exact". Reviewer A12 compared what the pages show with the
stage 3 files and found differences that no existing test looks for: talk pages that leave out about 8.8 % of the
transcript words (`A12-01`), raw link code inside the purports of 811 verses and in 75 prose chapters (`A12-02`), a
word-for-word pair that is not shown (`A12-03`), words of other speakers under Śrīla Prabhupāda's name (`A12-05`,
`A2a-13`, `A2a-26`), and source files that are themselves damaged (`A1a-15`, `A5a-34`, `A6b-08`, `A12-06`,
`A10e-01`). A second reviewer tried every one of them again with his own programs and confirmed them all; the
gradings are in `AUDIT_REPORT.md` §4.

**Proposal.** (1) A fidelity test in the release: for a fixed sample of every kind plus a random sample that changes
each time, the text a reader sees is compared, character for character after a stated normalisation, with the stage 3
file; any difference fails the release and is listed. (2) An errata list for the source: what is wrong in the stage 3
file itself is reported upstream and shown in the app with a note until it is corrected — never "corrected" in the app
(`A6b-16`). (3) "Copy with citation" that always copies the exact text and its reference (`A1a-27`).

**Effort.** M.
**Impact.** The one promise a reader of sacred texts relies on becomes something the project can prove.
**Depends on.** Data upstream for the errata.

---

## C. Finding

### U4. Search by meaning, and hybrid search

**Problem.** There are two search boxes that do not know each other: word search (`/search`) and, since release 11,
search by meaning (`/meaning`, and "Close in meaning" on verses, chapters, talks and letters). The meaning index is
honest about itself — word stems with a small share of word vectors trained on the corpus, 52,821 passages, entirely
in the browser — and its own measurement shows a modest gain over word search (the right passage in the first ten for
38.6 % of test questions against 36.8 %). The first question downloads about 4.2 MB (measured); a first word search
about 3.2 MB. Neither box forgives spelling: "Krishna" and "Kṛṣṇa", Devanagari, or a common English spelling of a
Sanskrit word do not find the same things (`A1b-19`, `A5a-29`). A typed name does not show the person, place or word
itself first (`A10b-39`). A result opens the top of the text, not the sentence (`A4b-31`, `A10b-10`). A data file for a
map of the corpus by meaning is generated and no page shows it (`A4b-27`).

**Proposal.** One search page with one box and a switch "exact words · close in meaning · both". "Both" merges the two
ranked lists and says for each hit why it is there. Input is folded before matching: diacritics, Devanagari and the
common spellings lead to the same word. Names first: when the query is a person, a place, a dictionary word or a
verse reference, that thing is offered above the text hits. One row per talk with its passages grouped (`A4a-34`);
filters for place and for the time lens (`A4a-33`). Every hit carries the matched sentence in its address and the page
marks it. Split the meaning data by collection so that the first answer needs less than 1 MB.

A stronger meaning model is a separate, later choice: sentence embeddings computed once at build time and searched on
the server behind the lock would raise quality well beyond word vectors, at the cost of a model, a vector store and a
server path that must pass the lock suites.

**Effort.** M for the merged page, the folding of spellings and landing on the sentence. L for a server-side index.
**Impact.** The most used tool of any library; also the ground for U3.
**Depends on.** Nothing for the first part. Money and an owner decision for a server-side model.

### U3. An "ask" box that answers only with Śrīla Prabhupāda's own passages

**Problem.** A reader comes with a question, not with a search word. The knowledge layer has answers, but they are
written by a model and must never read as his words.

**Proposal.** "Ask" is retrieval, not composition. The question is matched (U4) against passages of his books, talks
and letters only — the tiers that mean his own words — and the answer **is** the passages: shown word for word in the
passage style, each with its exact reference and a link that lands on the sentence. Grouped: from the books, from the
talks, from the letters. A second source, unique to this library: the questions people really put to him — the Q&A
index holds more than 14,000 with his recorded answers — "A similar question was asked in Los Angeles on …" opens his
answer in the talk. No summary is written. If nothing is close, the box says so. Questions are not stored.

If the owner later wants one explaining line ("why these passages"), it is written by a model, labelled as such, off
by default, and never mixed into the passage.

**Effort.** M on top of U4. L with a server-side model.
**Impact.** The feature readers will ask for first, built so that it cannot put words in his mouth.
**Depends on.** U4; correct tiers in the source (`A10e-01`: ten pieces by other authors carry his tier today, and
`A12-05`/`A2a-13`: other speakers' words under his name — both would surface in "his own passages"); an owner
decision on any generated wording; money only for a server-side model.

---

## D. More of the library

### U7. Audio

**Problem.** 3,842 of the 3,854 talk files name a recording (a file name such as `660530BG-NEW-YORK.mp3`); the site
has no audio. The tracker lists audio and a melody index for the songs as not done.

**Proposal.** (1) The owner settles where the recordings come from and under which permission; nothing is linked from
another site without it. (2) The recordings go into the private store of U1 and are served through the server with
the pass, with range requests so that a listener can jump. (3) A player on the talk page: play, speed, fifteen seconds
back, the position remembered across devices in the progress table that exists. (4) Later: time codes per paragraph,
so that a click on a paragraph plays it and the paragraph being heard is marked; the same for stanza-by-stanza
sing-along on the songs where recordings and rights exist. The talks counted twice because a recording has two files
(`A3b-03`, `A10b-27`, `A10b-30`) must be counted once before audio is attached.

**Effort.** M for the player once files are hosted; L for time codes.
**Impact.** These are talks; hearing them is their first form.
**Depends on.** Owner decision (source and rights). Money: an estimated 40–100 GB of storage (an estimate from typical
recording sizes, not a measurement). U1, step 2.

### U8. Other languages

**Problem.** The interface is English. The texts are in Sanskrit and Bengali script, in transliteration and in
English; no published translation in another language is in the source. Some talk files contain Hindi passages that
are printed with raw markers (`A4a-31`).

**Proposal.** Four separate things, in this order.
1. *Finding in any spelling* — the folding of U4; it serves readers of Indian languages at once. S–M.
2. *Language marked on every passage*, so that screen readers pronounce Sanskrit and Bengali as such, and a choice to
   skip the script (`A9b-34`). S.
3. *The interface in other languages*: the visible strings move into one catalogue; the first languages are the
   owner's choice. L, because the strings are written inside some 150 components today.
4. *Published translations of the books* as further layers of the verse page, which already switches layers. They must
   come from the publisher with permission, through the source repository like every other text. A machine
   translation is never shown as a published translation; if one is ever offered as a help, it is labelled, off by
   default, and kept out of copy, share and export.

**Effort.** S, S, L, L.
**Impact.** Opens the library to most of its natural readers.
**Depends on.** Owner decision; data upstream and rights for 4.

### U9. Reading plans, and continuity across devices

**Problem.** My Atlas keeps bookmarks, highlights, notes, reading progress and reading time; a signed-in reader's
data is sent to the account. Whether it comes back on a second device could not be shown in the review: the mock
login stores nothing, and the real service was not used (owner check). By reading the code, highlights and notes left
on a device by one account are shown to, and can be pushed into, the next account that signs in there (`A7b-11`); a
highlight made on AI-extracted text is kept and exported as a quotation (`A7b-01`, `A1b-01`).

**Proposal.** (1) Make it provable: the mock keeps rows per made-up reader (`A15-07`) and the lock suite gains a
two-device flow and a two-accounts-on-one-device flow. Local data is tied to the account that made it. A highlight
remembers whether its text is a passage or an AI note, and the export keeps them apart (`A1b-22`). (2) "Continue where
you stopped" on every device: the last place per book and talk, with when and on which device. (3) Reading plans as
plain data — a list of units and a pace: the Bhagavad-gītā in ninety days, a canto a month, "On this day" through a
year (`A3b-29`); "Next unread" from the progress the reader already has (`A7b-38`). No e-mail reminders unless the
owner wants them. (4) Restore from the export file, for readers without an account (`A7b-37`).

**Effort.** (1) M. (2) S after (1). (3) M. (4) S.
**Impact.** Daily reading becomes a habit the site supports; the reader's own notes become safe.
**Depends on.** A database change applied by the owner; the lock suites.

---

## E. Running it

### U12. Continuous tests on every push

**Problem.** Three workflows exist on GitHub: two verify the mirrors' checksums on every push (they pass), one is the
scheduled sync, which cannot run for lack of its token (owner decision 4). Type check, build, the page test (82
addresses) and the click-through tests (49) run only by hand inside a release. Their verdicts are softer than they
look: a click-through test that fails once and passes on a retry is counted as a plain pass (`A11-01`); the page test
passes a page that has drawn nothing, and its one failure in the review was false (`A11-03`, `A11-04`); 60 of 108
tracker rows have no click-through test; every feature test runs with the lock off (`A11-12`), although both suites
already work through the locked program when a made-up reader's session is planted — 163 of 164 pages and 47 of 49
flows in the review (`A15-06`).

**Proposal.** One workflow on every push: type check → build → page test that knows when a page is drawn → click-through
tests that fail on console errors and report retries → the two lock suites on the built locked copy with made-up
users → the same page and click-through tests signed in through the lock → an accessibility pass in three themes
(`A9b-30`) → the fidelity test of U16 → a documents check that fails on numbers and paths the repository contradicts
(`A10d-27`) → the design-rule check with a baseline (`A9d-27`). The data is too large to check out on every push: a
small fixed corpus of a few hundred files for push runs, the whole corpus nightly. One route registry from which the
route table, the palette, the page-test list and a test are derived, so that a new page cannot be forgotten in any of
them (`A10a-19`).

**Effort.** M for the workflow and the small corpus; S for each check added afterwards.
**Impact.** Faults are found at the push that makes them, not by a reader. The release becomes shorter.
**Depends on.** Owner decision 4 (`main` as default branch). Money: none while the repository is public; once it is
private (U1), GitHub's free allowance of minutes must be checked against a nightly full run.

### U13. Monitoring and back-ups

**Problem.** `verify_live.sh` is run by hand after a release; between releases nothing looks. If the server loses one
of its database settings at run time, the lock switches itself off and serves data (`A8a-01`, reproduced by a second
reviewer in 11 combinations, a blank value included) — and nobody would be told. Readers' data and the access lists live in one database; no back-up is
described in any document. The texts themselves are safe in two Git repositories.

**Proposal.** (1) Fail closed: a server that cannot check a pass refuses data. (2) An outside watch every fifteen
minutes that asks what a stranger would ask — the data folders must answer 401, the page must be the sign-in page,
the public head must not name what is inside (the checks of `verify_live.sh` plus the manifest and robots file,
`O-07`) — and tells the owner when one fails (`A8a-18`, `A8b-23`). The address for the notice is kept in the watch
service's settings, never in the repository. (3) A weekly export of the readers' tables to the private store,
encrypted, and one rehearsal of restoring it. (4) A "Data health" block for administrators: last sync of each stage,
which generated layers are current, what the last check said (`A10c-26`). (5) Errors in readers' browsers counted by
kind on the project's own server, with nothing that identifies a reader.

**Effort.** (1) S. (2) S. (3) M. (4) S. (5) S–M.
**Impact.** The two failures that would hurt most — an open lock and lost notes — stop being silent.
**Depends on.** Money: automatic database back-ups may need a paid plan of the database service (check the plan in
use; the weekly export works without). Owner: who receives the notices.

### U14. Performance budgets

**Problem.** Measured on a quiet machine on the newest build (`AUDIT_REPORT.md`, speed table): on a phone on a slow
connection the first content of every page comes after 2.1 s and the largest content after 4.6 s (home), 6.8 s (a
verse) and 12.9 s (a first search). Twelve of twenty-six routes jump while loading (layout shift 0.26–0.70 at desktop
width, good is under 0.1) — one cause: the footer is drawn under a short loading state and then pushed down
(`A6a-22`, `A3b-05`, `A1a-03`). A first search downloads 3.2 MB, the Question atlas 3.6 MB, a first meaning search
4.2 MB. Every page loads 290–500 KB of fonts. The globe keeps a slow phone's processor busy for 3.7 s. Tracker row
10.2 ("Fast on slow connections") names no figure to hold.

**Proposal.** Write budgets into the design rules and hold them in the release: transfer for a first view — 600 KB
for a reading page, 1 MB for a list, 1.5 MB until the first search result; layout shift at most 0.05 at phone and
desktop width; largest content on a slow phone within 4 s for reading pages; fonts at most 250 KB before the first
text. The measuring script written for this review (`tools/perf_measure.cjs` in this folder) runs its size and
layout-shift parts at every release and its timed parts nightly, against a baseline file, so that a regression fails.
First fixes: reserve the height of the page while it loads (S; removes the jump on twelve routes); split the search
and question data so that the first answer needs one small file (M); fonts for Devanagari and Bengali only on pages
that show them (S–M).

**Effort.** S for budget and measurement; S–M for each fix.
**Impact.** Many readers of this library are on phones and slow connections.
**Depends on.** Nothing.

### U15. Privacy-respecting usage figures

**Problem.** My Atlas tells readers there are "no advertising or analytics trackers". The hosting adds its own
statistics script to every page, with automatic capture of clicks switched on (`A8b-06`; listed by the builders as
still open under decision 8). The project itself has no figures at all: nobody can say which books are read or which
searches find nothing.

**Proposal.** (1) Make the sentence true: switch the hosting's script off, or — until that is possible — say what it
does. (2) The project's own count, without persons: the server already sees every data request that carries a pass;
it adds one to a day's total per kind of page. No reader id, no address, nothing per person. An administrators' page
shows readers active this week (a number), the books most read, and searches that found nothing — a search text is
kept only when it found nothing. (3) The About page says in three lines what is counted. (4) A small form "I could
not find …" for readers who want to tell the administrators.

**Effort.** M.
**Impact.** Decisions about what to build next rest on what readers do, and the privacy statement is true.
**Depends on.** Owner decisions 8 and 11 (the hosting's script and plan); a database change.

### U11. Per-page titles from the server

**Problem.** The server sends the same page head for every address. Since release 14 it reads "Vāṇī Atlas — a private
library, by invitation", by the owner's rule that a visitor learns nothing about the inside. The title of a verse or
a talk is set by the script after sign-in; until then tabs, history and bookmarks all say "Vāṇī Atlas", and a reader
on a slow phone sees a blank heading for seconds. A builder for an open site exists (`scripts/prerender.mjs`, 31,475
pages) and is switched off by the lock (`A8b-20`).

**Proposal.** By audience. *For members:* the server already knows whether a request carries a valid pass; for those
requests only, it writes the page's title and heading from a small id-to-title table kept on the server. Without a
pass the head stays exactly as today. A check in the lock suite proves that a request without a pass never receives a
page-specific title — that would be a leak. *For visitors:* nothing changes while the owner's rule stands; if decision
7 ever allows a small public surface, the same table gives titles and previews for the kinds allowed, and for no
others.

**Effort.** M.
**Impact.** Right titles in tabs, history and bookmarks; a heading before the script runs.
**Depends on.** Nothing for members. Owner decision 7 for anything public.

### U17. Hand-over that proves itself

**Problem.** The documents are the project's memory, and the review found statements in them that are no longer true
(`AUDIT_REPORT.md`, documentation section; reviewer A10d checked 49 statements). They are written by hand at every
release.

**Proposal.** The release writes the state: a record per release and a generated "What is live" block, so that the
hand-over, the tracker's head and the status report cannot drift apart (`A10d-26`). One generated figures file with a
stated meaning for every headline number, used by every screen and checked at release (`A10c-22`) — the About page,
the home page and the Talks page give three different counts of talks today (`A10c-13`, `A10b-30`). A read-only
pre-flight for a new session (`A10d-25`). One page for the owner: the open decisions, what each blocks today, the safe
default (`A10d-28`). Once, a second session on a fresh machine performs a rehearsal from the documents alone
(`A10d-29`) — this review did part of that and could set up and run every suite from the documents.

**Effort.** M.
**Impact.** The next session, on any account, starts from what is true.
**Depends on.** Nothing.

---

## F. Further upgrades proposed by the reviewers, by area

Each line is a finding of kind "idea" in `findings.jsonl`, with the problem it answers and the evidence behind it.


### Reading and language

| Id | Upgrade | Effort |
|---|---|---|
| A1a-25 | A recitation run through a whole chapter, and the chosen mode remembered | M |
| A1a-26 | Choose two talks in the verse hub and compare them directly | S |
| A1a-27 | 'Copy with citation' for any selected passage, with paragraph addresses in prose chapters too | M |
| A1a-28 | Turn references that lead nowhere into a visible work list and an honest message | M |
| A1a-29 | One way of moving through a book — the address follows the place, prose chapters get the same keys | M |
| A1b-18 | A complete word page - every verse of a word, grouped by book, with paging and true counts | M |
| A1b-19 | One forgiving input everywhere - Devanagari and common spellings (Krishna, Chaitanya, shastra) find the word in the dictionary and the śloka index | M |
| A1b-20 | Find a verse by any line, across all letters - and never by its speaker line | M |
| A1b-21 | Highlight and cite without a mouse - 'Mark this paragraph' on every paragraph, and a keyboard route to the toolbar | M |
| A1b-22 | Highlights that know their source - a study sheet export with full references, and AI notes kept apart | M |

### Talks, letters, people

| Id | Upgrade | Effort |
|---|---|---|
| A2a-21 | Rebuild the Q&A index from the same turn repair the talk page uses | M |
| A2a-22 | "Questions in this talk" on the talk page | S |
| A2a-23 | Verse order with headings, and a history entry per filter | M |
| A2a-24 | One doorway for the three question pages | S |
| A2a-25 | Kind of talk from the title where the source gives only the default | S |
| A2b-32 | A reviewed table of who is who — one page per person, other spellings and former names folded in, groups and offices marked as such | M |
| A2b-33 | Every recipient of a letter in the index — right picker counts, a filter 'addressed to several', and 'written to together' as a second kind of tie in the network | M |
| A2b-34 | Recover dates the texts already hold — the month hidden in the place field and the 'your letter dated …' line of undated letters | M |
| A2b-35 | The correspondence as a thread — 'answers your letter of …' read from the first lines, in place of the empty 'Written in reply' chip | M |
| A2b-36 | Join the person page and the network — an address for 'this person in the network', the partners on the person page, and the talks behind a tie | M |
| A2b-37 | Where the letters went — the recipient's town from the address block, as places 'written to' and as arcs on the globe | L |

### Time and place

| Id | Upgrade | Effort |
|---|---|---|
| A3a-19 | Put the lens in the address so that a filtered list can be shared and Back undoes a change of period | M |
| A3a-24 | A page for a period — the lens as a place to arrive at, not only a filter | L |
| A3a-25 | Stays and tours as ready-made periods — choose "Los Angeles, spring 1973" instead of dragging over sub-pixel months | M |
| A3a-26 | Compare two periods side by side (e.g. 1968–69 with 1975–76) | L |
| A3a-27 | Step through the items of the timeline with the keyboard, and save a period as a reading list | M |
| A3b-27 | A speed control, day-by-day travel inside a month and a route drawn in true order with direction on the globe | M |
| A3b-28 | Bookmark a day, show the key dates and lead from a day to its questions and to the AI-extracted layer | M |
| A3b-29 | Offer each journey where its subject is shown, and make “On this day” a year-long journey | M |
| A3b-30 | Place pages that tell each stay — who was written to, what was spoken, where the journey came from and went — and places grouped by country | M |
| A3b-31 | “On this day” as a daily habit — a morning note for approved readers, a calendar of the year, and the day's reading time | L |

### Search and explore

| Id | Upgrade | Effort |
|---|---|---|
| A4a-19 | Verse of the day comes from the 200 most-cited verses only, in a fixed order that repeats every 200 days; no Śrī Īśopaniṣad verse and 7 from Śrī Caitanya-caritāmṛta can ever appear | M |
| A4a-33 | A place filter and place chips — the place is already stored on 30,025 search records | M |
| A4a-34 | One row per talk — group the passages of one talk in the results and in the palette | M |
| A4a-35 | Word search and meaning search in one place — a switch "exact words / close in meaning" on the search page and in the palette | L |
| A4a-36 | Search from where you are — "Search in this book / these talks / letters to this person", and recent or saved searches | M |
| A4b-27 | A map of the corpus by meaning — the data is already generated (map.bin, cluster.bin, clusters.json) and no page shows it | L |
| A4b-28 | One search box with two answers — word search shows 'Close in meaning' under its results, and offers the thought to /meaning when it finds nothing | M |
| A4b-29 | Let every citation picture open the talks behind it and filter by year — 'who quoted this verse, when' | M |
| A4b-30 | Every picture state as a link — zoom, scripture, canto and view in the address, with a 'copy link to this view' button | M |
| A4b-31 | Arrive on the sentence — carry the matched sentence in the link and mark it on the verse, talk, letter and prose page | M |

### Knowledge layer

| Id | Upgrade | Effort |
|---|---|---|
| A5a-27 | A reviewer's tool and a real review record - senior devotees mark a statement 'checked', 'corrected' or 'withdrawn'; the digest carries it and every screen shows it | L |
| A5a-28 | One entry per idea - a reviewed merge table (seeded mechanically) so that Kṛṣṇa is one point with 16,159 mentions, with redirects from the old ids | L |
| A5a-29 | Search that knows every spelling and every name - transliteration-insensitive, with aliases and Sanskrit labels, grouped by idea, and shared with the ⌘K palette | M |
| A5a-30 | Show the source sentence beside each statement - the real words in the passage style with their reference, the summary in the plain style - and land the link on that sentence | L |
| A5a-31 | Tie concepts into the library - 'Elsewhere in the library' on each concept (person, place, dictionary, years, questions, search) and 'Ideas in this passage' that never dead-ends | M |
| A5b-31 | Let the generator compare every extracted line and every quoted span with its source, and show the result on the card — “in the words of the source” (set as a quotation, with its reference) or “summary” (set plainly) | M |
| A5b-32 | “Questions this person asked” on every person page, and from an asker's name in the atlas to the person | S |
| A5b-33 | One switch across the three pages about questions — “In the speakers' words” (/qa) · “Question atlas” (/knowledge/asked) · “Questions the teachings answer” (/knowledge/questions) — each with one sentence on what it holds, carrying the search text over | S |
| A5b-34 | Join Themes over time to the rest — “See over time” on each concept page, and from a year of a curve to that year's talks with the concept and to the questions asked that year | M |
| A5b-35 | A standing review sample — at every release draw 20 entries of each catalogue at random, show each beside its source passage for a reviewer to mark “faithful” or “not faithful”, and publish the figure on Review status | M |

### Coverage and provenance

| Id | Upgrade | Effort |
|---|---|---|
| A6a-31 | What's new as the one record of both mirrors, written for readers: “44 letters received their study notes on 5 December, 21:09 UTC”, each line leading to the texts | M |
| A6a-32 | Let the generators write the catalogue of data files, so the Data files page can never leave a family out and shows a real record of each | M |
| A6a-33 | One “Where this text comes from” panel on every reading page instead of three scattered pieces (authority chip, “View source JSON”, knowledge-file line) | M |
| A6a-34 | A guard at every sync: say in plain words what changed unexpectedly, show it on What's new and on the coverage page, and stop the release when texts disappear | M |
| A6a-35 | Join the two lists of “waiting” texts and say what changed since the last sync: /pipeline/letters?st=waiting and /letters?kl=none show the same 44 letters and do not know of each other | S |
| A6b-13 | Adopt a validator for the coverage tables (tracker row 15.2 asks for one) — a draft that recounts everything from disk exists | M |
| A6b-14 | Say on the coverage page what the source holds that is not mirrored (stage 3: lectures/_archive 1,119 files and _repair_backup 3 files; stage 4: _quarantine 19 files and a README) | S |
| A6b-15 | A 'waiting' watch — tell the maintainers when the source extracts one of the 44 waiting letters or adds a folder for songs, and show when the source was last looked at (near A10c-26 and A6a-35) | M |
| A6b-16 | An errata list for the source — the stage 3 to stage 4 text comparison finds verses whose translation field is damaged; report them upstream and note them in the app without touching the mirror | M |
| A6b-17 | Provenance per file on the knowledge-file page — its SHA-256 and git blob id at the mirrored commit, so that anyone can verify a single file against the source | S |

### Songs and My Atlas

| Id | Upgrade | Effort |
|---|---|---|
| A7a-26 | “Śrīla Prabhupāda explains this song” — join the 40 purport talks to their songs, and the song to the talk | M |
| A7a-27 | A real sing-along — one stanza in focus, the refrain repeated, keys and an optional slow scroll | M |
| A7a-28 | From a verse to the songs that sing it — canon.json already links 1,141 verse units from songs, the verse page shows none | S |
| A7a-29 | Find a song by any line — the first-line index and the stanza texts are there; add “search inside lyrics” to the songs page and a melody/rāga page | M |
| A7a-30 | An authority list for the ācāryas — one checked name with diacritics, dates and line of succession per author, and “the same text as …” for doubled songs | M |
| A7b-36 | Count reading per device and show the sum — two devices then add up, and "Delete my data" can reach every device | M |
| A7b-37 | Restore from the export file, a storage health line and a back-up reminder for readers without an account | M |
| A7b-38 | "Next unread" — turn the per-book progress cards into a reading plan | M |
| A7b-39 | "Your week" and "Your year in reading" made on the device from what is already stored | M |
| A7b-40 | A short page on phones — sections that fold, and a row of jumps under the title | S |

### Lock, security, privacy

| Id | Upgrade | Effort |
|---|---|---|
| A8a-18 | Watch the live lock from outside on a schedule and tell the owner when it is off | S |
| A8a-19 | A block that takes effect at once, and 'sign out everywhere' | M |
| A8a-20 | Show administrators when each reader last entered, and warn on unusual use | M |
| A8a-21 | Invitations and a notice to administrators when a request is waiting | M |
| A8a-22 | Make the database rules a release stage | M |
| A8b-23 | An exposure watch — one outside check that fails loudly when anything of the library becomes reachable without approval | M |
| A8b-24 | A privacy check in the sync, and a raw viewer that hides what the check lists | M |
| A8b-25 | One header layer for pages, data and static files (a tested Content-Security-Policy, frame rules per route, noindex everywhere) | M |
| A8b-26 | Take GitHub out of the read path — keep the published data in a private store that only the proxy can read | L |
| A8b-27 | A public 'Privacy and conditions' page with self-service removal, a retention rule, and a policy for people named in the letters | M |

### Shell, accessibility, speed, design rules

| Id | Upgrade | Effort |
|---|---|---|
| A9a-08 | The phone's Back gesture with the menu open leaves the page instead of closing the menu | M |
| A9a-30 | An offline library worth the name: a list on My Atlas of what is on this device (saved books and the texts kept automatically, by title, with size and a storage meter), 'Save for offline' on any chapter, talk series or journey, and a small 'Offline' sign in the header | L |
| A9a-31 | A fourth theme choice 'Auto' that follows the device (light by day, dark by night) and is the default for new readers | S |
| A9a-32 | Announce page changes: after a menu, tab-bar or link navigation move focus to the new page's h1 (or announce its title in a live region), instead of leaving focus on <body> | S |
| A9a-33 | Two front doors: for a new reader a 'Start here' strip (three guided journeys, how the library is organised); for a returning reader a personal row (continue each kind of reading, today's goal, the next stop of a journey in progress, what is new since the last visit) | M |
| A9b-30 | An accessibility gate in the project's own tests — axe-core in three themes plus a scripted Tab walk — so row 10.3 can be closed on evidence | M |
| A9b-31 | One modal primitive and one route announcer — every overlay on useModal, and a 'page loaded' announcement with focus on the heading | M |
| A9b-32 | A 'Reading and accessibility' panel — shortcuts on/off, text size to 200 %, line spacing, paragraph width, underline links, reduce motion, high-contrast theme | M |
| A9b-33 | Keyboard and screen-reader paths for highlighting and for chart marks (the gaps the tracker already lists) | L |
| A9b-34 | Make Sanskrit and Bengali easier to listen to — lang on every passage, word-for-word as a definition list, and a 'skip the script' choice for screen readers | M |
| A9c-18 | Performance budgets per kind of page, checked at every release | M |
| A9c-19 | One font subset per family for Latin + IAST, two faces preloaded | M |
| A9c-20 | Citation stubs inside the per-verse and per-letter files, so reading pages never need the full lists | M |
| A9c-21 | Keep the search index and the knowledge layer in the service worker (repeat visits and offline reading of what was opened) | S |
| A9c-22 | Start the page's script earlier — on hover or touch of a link, and at boot in parallel with the site chunk | S |
| A9d-27 | A design-rule check with a baseline in the release script, so that the rules hold by themselves | M |
| A9d-28 | One chart frame component that carries title, unit, legend, the five-marks rule and the table of the same numbers | L |
| A9d-29 | On phones fold the footer site map into its five groups and give chips the 44 px touch area — two changes remove about three quarters of the small targets counted | S |
| A9d-30 | A living reference page of the design system — every shared block and every allowed state on one address, in three themes | M |
| A9d-31 | Three small shared pieces that would end most of the R3 / R7 / R10 variants — SectionTitle on .h-section, a compact Stat, and one family of choice controls | M |

### Connections, data, operations

| Id | Upgrade | Effort |
|---|---|---|
| A10a-19 | One route registry from which the route table, the builders, the palette list, the smoke list and a test are derived — so that a new page cannot be forgotten in any of them | M |
| A10a-20 | Make the connection map a product of the release — a links stage that checks every reference in the data and writes the map of what links to what | M |
| A10a-21 | One shared 'Connections' block at the foot of every item page — the same exits for a verse, talk, letter, person, place, song and concept | M |
| A10a-22 | Forgiving addresses — a trimmed address goes up one level, a mistyped id is offered its nearest match, and the not-found page offers the jump palette | S |
| A10a-23 | Carry the reader's list with them — the journey bar generalised to search results, a person's letters, a place, the Q&A list and 'other classes on this verse' | M |
| A10b-13 | Books made from talks could name their talks: 'Life Comes from Life' chapters and the morning walks they were edited from are joined only by 'Close in meaning' | M |
| A10b-35 | One 'Connections' rail in the same place and order on every item page | L |
| A10b-36 | Open every knowledge-layer statement at the exact sentence it rests on (231,579 evidence records with the quoted words are in stage 4 and are not carried) | L |
| A10b-37 | 'Sanskrit words in this talk' — join talks, letters and chapters to the dictionary through the 375,667 extracted terms | M |
| A10b-38 | One doorway to the questions — a shared switch over the three question pages, and 'Questions asked here' on talks and persons | M |
| A10b-39 | When the query is a name, show the thing itself first — person, place, concept, dictionary word, journey — above the text hits, in search and in ⌘K | M |
| A10c-22 | One generated figures file with a stated meaning for every headline number, used by every screen and checked at release | M |
| A10c-23 | Make every generator leave unchanged data byte-identical, and add 'build_all.py --verify' that rebuilds into a scratch folder and compares | M |
| A10c-24 | One way of writing for all generators - build beside the old folder and swap, under one lock, with the scratch folders ignored by git | M |
| A10c-25 | Carry the list of quarantined stage 4 files through the sync, so that the coverage tables can be rebuilt from the repository alone | S |
| A10c-26 | A 'Data health' block on What's new - last sync of each stage, which generated layers are current, and what the last check said | M |
| A10d-25 | `scripts/ops/doctor.sh` — one read-only pre-flight that a new session runs before anything else and that prints, per item, ready / not ready and the exact repair | M |
| A10d-26 | Let the release write the state — a `releases/<n>.json` record and a generated "What is live" block — so that HANDOFF, the tracker's head and the status report cannot drift apart again | M |
| A10d-27 | A documents check in the release (`scripts/qa/doclint.py`) that fails on numbers and paths the repository contradicts | M |
| A10d-28 | One page for the owner — the eleven open decisions with what each one blocks today, what the safe default is, and what happens on the day it is decided | S |
| A10d-29 | Prove the hand-over once — a second session (another account, a fresh machine) performs a `PUSH=0` rehearsal and a source-watch restart from the documents alone and records every stumble | M |
| A10e-14 | Show the human review that already exists — mirror the upstream decision ledger and mark the 137 Bhagavad-gītā items a person has ruled on (approved, approved with a condition, to be repaired, rejected, escalated) | M |
| A10e-15 | Use the concept registry and merge decisions that exist upstream for the Bhagavad-gītā as the first reviewed merge-and-redirect table (one entry per idea, old ids kept as aliases) | M |
| A10e-16 | Build the proposed reviewer's tool on the upstream review rules and ledger format, not as a second review record in the app's database | L |
| A10e-17 | Prepare for the pastime corpus before it arrives — a separate, clearly labelled collection (devotees' memories, tier D2; words attributed to Śrīla Prabhupāda in them tier P0X, never shown as his quotation), after the owner has decided on rights | L |
| A10e-18 | Be ready for the songs' knowledge layer — upstream has specified it (stanza classes, two authority profiles per song), only the prompt and the corpus entry are missing | M |
| A10e-19 | Carry three things the stage 4 files already hold and the digest drops — the passage each key point rests on, the Sanskrit terms, and the tier and review priority per item | M |
| A10e-20 | Decide the data host before the next collections — figures for owner decision 10 (stage 4 tripled in three months; 2.25 GB arrived in one day; pastimes and songs would add roughly 2.7–4.2 GB) | L |

### Test suites

| Id | Upgrade | Effort |
|---|---|---|
| A11-20 | Make the verdicts of the behaviour tests trustworthy — show retries, fail on console errors and failed requests, turn mismatch warnings into failures, loosen the time limits | S |
| A11-21 | A smoke test that knows when a page is drawn — a marker on every page, on the not-found screen and on the error screen, every route pattern, unknown ids, and the phone in light and sepia | M |
| A11-22 | Run the checks on every push — one GitHub workflow for type check, build, smoke test and behaviour tests, plus unit tests for the pure functions and the hook lint rule | M |
| A11-23 | Run a core set of behaviour tests on the locked build with the test reader signed in | M |
| A11-24 | Test what readers really have — a slow phone, Safari and Firefox, and an accessibility pass | M |

### Fidelity of the texts

| Id | Upgrade | Effort |
|---|---|---|
| A12-14 | A release check "words on the page = words of the transcript" for every talk, and print talks from the transcript text | M |
| A12-15 | A release check that no reading page shows mark-up code ("[[", "]]", "##", a lone "*") | S |
| A12-16 | Character-for-character tests of letters, songs and the word-for-word field as a stage of every release | M |
| A12-17 | Show a speaker the source only inferred as uncertain, not as fact | M |
| A12-18 | "report a difference with the source" beside "View source JSON", and a line that says when the text was last checked against its file | M |

### Walkthroughs on phone and tablet

| Id | Upgrade | Effort |
|---|---|---|
| A13-21 | One rule for phones - Back closes whatever is open | M |
| A13-22 | A reading mode on phones - header and tab bar slide away while reading and return on scroll up | M |
| A13-23 | A 'More' sheet in the talk's sticky bar - save, place, day, knowledge layer, verses cited, related talks | M |
| A13-24 | 'Continue where you stopped' that really returns to the paragraph - for letters, book chapters and journey stops as it already does for talks and chapters | M |
| A13-25 | Time lens by two taps, carried in the address, and honoured (or explicitly declined) by Search | M |

### Roles on the locked copy

| Id | Upgrade | Effort |
|---|---|---|
| A14-18 | A sign-out that leaves nothing — one list of device keys for sign-out and 'Delete my data', and a 'shared computer' choice when signing in | M |
| A14-19 | Refusing a request as its own careful action — a dialog with an optional reason, 'Leave waiting', and 'Move back to waiting' for people (the database already accepts it) | S |
| A14-20 | One honest 'cannot reach the library' state for every failure after the gate — time limit, plain cause, last successful check, and what still works offline | M |
| A14-21 | An invitation text ready to send after pre-approving — the sign-in page now says nothing, so the invitation has to carry the explanation | S |
| A14-22 | Let the waiting person add one line ('who invited me') that the administrator sees beside the request | M |

### Signed-in reader on the locked copy

| Id | Upgrade | Effort |
|---|---|---|
| A15-06 | Both test suites already run through the locked program when a made-up reader's session is planted (smoke 163 of 164, flows 47 of 49): make that an option, so every release tests what readers actually get | M |
| A15-07 | The login stand-in stores nothing, so no test proves that a bookmark, note or highlight comes back from the account: let it keep rows per made-up reader | M |
| A15-08 | The smoke script reads the page 600 ms after the network went quiet; behind the lock the page loads in more steps with quiet gaps, so it sometimes reads the splash screen ("heading missing") although the screenshot taken a moment later shows the finished page | S |
| A15-16 | Tell the reader what is waiting to be sent: a small "2 changes not yet in your account" line and a mark on the item, instead of only "Sync paused" | S |
| A15-17 | Record on the published site what the local copy cannot show: compression at the edge, validators (etag → 304), the edge cache and the data pin — and add the four header checks to the release's lock suite | S |
