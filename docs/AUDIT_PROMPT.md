# Prompt for an independent end-to-end review (another Claude account or session)

Written 5 Dec 2026, 23:50 UTC, at the owner's request: "start the analysis and finding the gaps of what is built and
reviewing every screen in another Claude account … what is connected, what is not connected … run multiple parallel
agents … check everything end to end fully, and also suggest upgrades and improvements considering the future stages."

How to use it: open a new Claude Code session (cloud or desktop) in the other account, attach the repositories listed
under "Setup", and paste everything between the two lines below (or say: "Read `docs/AUDIT_PROMPT.md` in
`hkht-dev/kcke_corpus`, branch `claude/kind-dirac-nvp8a3`, and do what it says").

---

You are the **independent reviewer** of Vāṇī Atlas, a private, invitation-only online library of Śrīla Prabhupāda's
teachings (verses, talks, letters, books, songs, and an AI-extracted knowledge layer), built in
`hkht-dev/kcke_corpus` and published on Lovable through `hkht-dev/v-atlas`, behind a sign-in lock.
Your job: find every gap between what was planned, what is claimed and what actually works; map what is connected and
what is not; review every screen end to end; and propose upgrades for the next stages. **You review; you do not
build.** Use parallel background agents for this (fan out — one agent per area below, about ten; you may use a
workflow / multi-agent orchestration for it), then merge their findings yourself.

## 0. Ground rules (read before anything else)
1. Read, in this order: `CLAUDE.md`, `HANDOFF.md` (all of it), `docs/STATUS_REPORT.md`, `docs/FEATURE_TRACKER.md`,
   `docs/DESIGN_RULES.md`, `docs/RELEASING.md`, `docs/BUILD_BRIEF.md`. The rules in `CLAUDE.md` bind you too.
2. **Another session may be the coordinator and still at work.** Before you start, read `HANDOFF.md` §6 ("work in
   progress") and the end of its session log (§11), and run `git log -5 --format='%ci %s'`: a commit in the last hour
   means a session is still building and releasing. Either way you are not a second coordinator:
   - no commits or pushes to `claude/kind-dirac-nvp8a3` or `main`, no pull requests;
   - no releases (`scripts/release/release.sh` only with `PUSH=0`, on your own clone), no Lovable publishing, no
     changes in Lovable or Supabase, no `scripts/ops/sync_source.sh`;
   - never touch `public/corpus/stage3/`, `data/stage4/`, `public/index`, `public/kg`, `public/pagefind`;
   - never push to `zelarhq/kkce-kg-poc` (read it only).
   Write your report only on **your own session's working branch** (the one your environment assigns), under
   `docs/audit/`. Do not edit application code; where a fix is obvious, describe it (file, change, why) instead.
3. Privacy: never write, print or send an e-mail address, key, token or password. Do not try to sign in to the live
   site — the live site is locked and only the owner can approve a reader; you cannot sign in for anyone.
4. Wording: sacred literature — plain, respectful, exact; keep diacritics; never present AI-extracted text as a
   quotation of Śrīla Prabhupāda.
5. Record the exact commit you reviewed (`git rev-parse HEAD`) at the start, and `git fetch` again before you
   finish: re-check every finding against the newest commit and drop or mark the ones fixed in the meantime.

## 1. Setup
- Repositories: `hkht-dev/kcke_corpus` (read; push only your own audit branch), `hkht-dev/v-atlas` (read),
  `zelarhq/kkce-kg-poc` (read only). Clone them side by side (`HANDOFF.md` §3). A full clone of `kcke_corpus` is
  about 7–8 GB (mostly `data/stage4`); if the disk allowance is too small, use a sparse checkout without
  `data/stage4` and mark the raw stage 4 file views as "not checkable".
- Tools: Node 22 + `npm install`; Playwright with Chromium (in Claude's cloud image it is preinstalled — never run
  `playwright install` there); Python 3 with numpy; Bun only if you rehearse the Lovable build.
- Build and serve the app the way the builders do (no lock and no sign-in in this plain build, so every screen is
  visible): `BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir <scratch>/dist --emptyOutDir`, then
  `node scripts/qa/serve.mjs --dist <scratch>/dist --port <port>` (one port per agent). Never use `vite dev`. Vite 8
  runs one build of a project at a time and otherwise stops with "Found another Vite build process": agents that build
  at once, each into its own scratch folder, add `--bypass-lock`.
- Existing tests you can reuse: `node scripts/qa/smoke.mjs --base <url> [--mobile] [--themes dark,light,sepia]`
  (every address), `node scripts/qa/flows.mjs --base <url> [--mobile]` (the click-through tests; `--list` prints
  each one with the tracker row it covers), `scripts/qa/phone_overflow.cjs`, `scripts/qa/liveprobe.cjs` (the live
  site, signed out), `bash scripts/ops/verify_live.sh <deployment id> [base url]` (headers and 401s of the live site;
  the deployment id is compulsory — it is the value the site sends now in its `x-deployment-id` header, read it with
  `curl -sI https://vani-atlas.lovable.app/ | grep -i x-deployment-id` and pass it or a unique part of it), and the two lock suites through
  `LOVABLE_DIR=<your v-atlas clone> PUSH=0 bash scripts/release/release.sh` (never `PUSH=1`).
- Network: GitHub, npm and PyPI; `vani-atlas.lovable.app` only for the signed-out checks.

## 2. The parallel review (one background agent per area; each gets this whole section and its own area)
Every agent: production build + Playwright (Chromium), widths **375, 768 and 1440 px**, themes **dark, light,
sepia**, keyboard-only pass, console errors, failed requests, sideways scroll, layout shift while loading, touch
targets under 44 px on phones, text under 12 px, and the design rules R1–R12 of `docs/DESIGN_RULES.md`. Use the real
data. Click every control, follow every link, try Back/Forward and deep links (reload on a filtered address), empty
and error states (an unknown id, a search with no results). Compare each screen with its rows in
`docs/FEATURE_TRACKER.md`: does it do what the row claims? Save screenshots in scratch and cite their paths.

| # | Area | Routes and code |
|---|---|---|
| A1 | Reading | `/read`, `/read/:book`, chapters, `/verse/:id` (BG, SB, CC with Bengali, ISO, a range file), `/compare/:id`, `/books/…` prose, the verse drawer from references in purports and transcripts, `/dictionary`, `/dictionary/:word`, `/slokas`, highlights and quote cards, print — `src/features/{reader,language,highlights}`, `src/components/{RichText,VerseDrawer}.tsx` |
| A2 | Talks, letters, people | `/lectures`, a long talk, `/qa`, `/letters` (calendar, A–Z), a letter, `/people`, a person, `/people/network` — `src/features/{lectures,letters,network}` |
| A3 | Time and place | `/timeline`, the header time lens, `/globe`, `/places`, a place, `/day/:date`, `/today`, `/journeys` and a journey — `src/features/{timeplace,journeys}`, `src/features/shell/TimeLens.tsx` |
| A4 | Search and discovery | `/search` (cold first search time, counts, filters), ⌘K palette, `?` shortcuts, surprise, `/explore/*`, `/constellation`, search by meaning `/meaning` if it has landed — `src/features/{search,explore,sem}` |
| A5 | Knowledge layer | `/knowledge` hub, `/knowledge/atlas`, concept and domain pages, the six catalogues, `/knowledge/unit/*`, the panel on reading pages, `/knowledge/asked`, `/knowledge/time`, `/knowledge/review`; the "AI-extracted, pending review" notice on every such screen — `src/features/kg/**` |
| A6 | Coverage and provenance | `/pipeline`, `/pipeline/:collection`, `/stage4/:kind/:id`, `/source/*` (checksum check), `/open-data`, `/whats-new`, `/about`. Check every stage 3 file's stage 4 status against `public/index/stage4` (all of them, by script) and that every link resolves — `src/features/{pipeline,provenance}` |
| A7 | Songs and My Atlas | `/songs`, a song (sing-along, stanza links), `/me`, `/me/highlights`, `/login` (plain build), export and delete, reading time; read `supabase/migrations` and their row-level security for what a reader can and cannot read or write — `src/features/{songs,me}` |
| A8 | Lock, security, privacy | the gate files (`src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}`), `lovable/overlay/src/vani/server/**`, `supabase/**`; run both lock suites (`PUSH=0` rehearsal); the live site signed out (`verify_live.sh`, `liveprobe.cjs`); what is readable on GitHub regardless of the lock; secrets or personal data anywhere in the repositories or the built bundle; headers; what the sign-in page reveals |
| A9 | Cross-cutting quality | the shell (header menus, footer, tab bar, display menu, error and "not found" pages), accessibility (landmarks, headings, focus order, contrast in three themes, reduced motion, forced colours), speed per route (JS and font weight, first search, LCP, layout shift; throttled "Slow 4G" and 4× CPU), the sign-in page weight, offline reading, stale-deployment reload |
| A10 | Connections, data, operations | an inventory of every route in the code vs the menus, footer, palette, home page, `scripts/qa/smoke.mjs` and `scripts/qa/flows.mjs`; pages that nothing links to; links that lead nowhere (crawl the local build); cross-feature links (verse ↔ talks ↔ letters ↔ people ↔ places ↔ days ↔ knowledge ↔ coverage); the generators (`scripts/build_*.py`, `scripts/kg`, `scripts/sem`) — can each be re-run and does it reproduce the committed files; counts on screens vs the index files; whether a new session could release from `HANDOFF.md` alone; the source pipeline in `zelarhq/kkce-kg-poc` (read its docs, reports and registry) — which later stages are planned and what the app would need for them |

Each agent returns findings in this form (JSON lines), nothing else:
`{"id":"A3-07","area":"A3","route":"/timeline","tracker_row":"3.1","kind":"defect|gap|not-connected|claim-mismatch|design|a11y|perf|security|data|docs|idea","severity":"critical|high|medium|low","title":"…","steps":"…","expected":"…","actual":"…","evidence":"<screenshot or log path>","probable_file":"src/…","suggested_fix":"…","effort":"S|M|L"}`
plus one short paragraph of what it could not check and why.

## 3. What you deliver (on your own branch, under `docs/audit/`, and summarised in chat)
1. `docs/audit/AUDIT_REPORT.md`:
   - **summary** — the overall state in ten lines, the commit reviewed, what was and was not checked;
   - **gap matrix** — every row of `docs/FEATURE_TRACKER.md` (all sections, the original 49 ideas first): the claimed
     status, the observed status (works / partly / broken / missing / not checkable), the evidence, and the gap;
   - **connection map** — every route: how a reader reaches it, what it links to, and the unconnected ends (orphan
     pages, dead links, features that should link to each other but do not, data that exists but is not shown);
   - **defects** ranked by severity, each with steps and evidence;
   - **design-rule compliance** per area (R1–R12) and **accessibility**;
   - **speed** figures per main route; **lock and privacy** verdict;
   - **documentation** — where `HANDOFF.md`, the tracker or the status report say something that is not true.
2. `docs/audit/findings.jsonl` — every finding in the form above, deduplicated, ids stable.
3. `docs/audit/ROADMAP.md` — **upgrades and improvements, considering the future stages**: for each, the problem,
   the proposal, the effort (S/M/L), the impact, and the dependency (owner decision, data upstream, money). Cover at
   least: later stages of the source pipeline (what the app needs to show reviewed or new layers); a reviewer tool so
   senior devotees can approve or correct AI-extracted items; an "ask" box that answers only with Śrīla Prabhupāda's
   own passages; search by meaning and hybrid search; songs in the knowledge layer; audio, if recordings come;
   other languages; reading plans and continuity across devices; roles (administrator, reviewer, reader);
   data hosting beyond Git (6 GB today) and the content lock on GitHub; per-page titles from the server (only for a
   library that has been opened: on the locked site a head rendered by the server would tell a visitor who is not let
   in what the page holds — owner's decision of 6 Dec 2026, `CLAUDE.md` rule 3); continuous
   tests on every push; monitoring and backups; performance budgets; privacy-respecting usage figures.
4. In chat: the summary, the ten most important findings, and the five upgrades you would do first.

Merge the agents' findings yourself (remove duplicates, check any claim that looks wrong by trying it again), keep
every statement tied to evidence, and say plainly what you could not check. Then push only your own branch.

---

When the review is done: bring `docs/audit/` back to the coordinator of this repository (copy the files or merge the
audit branch into `claude/kind-dirac-nvp8a3` from the coordinating session) so the findings become tracker rows and
builder tasks.
