# A8b — what is exposed outside the lock; secrets; privacy; headers

Reviewed commit `4274632bd`; statements in the five changed documents and in changed files re-checked at `c2ee82182`
(`S/src-new`). Published site checked signed out only, on release 13 (deployment `1adc8bcd`, 6 Dec 01:32–01:36 UTC).
`E` = `S/agents/A8b`. No e-mail address, key, token or password value is written anywhere in my files; where one was
found, only file, line, kind and count are given.

## (a) What I checked

| # | Task | What was done | Evidence |
|---|---|---|---|
| 1 | GitHub, whatever the site does | Repository records of all three repositories (visibility, size, forks, stars, watchers, Pages, releases, tags, artefacts, deployments, branch protection, events); 12 files — one of every data folder, a migration, HANDOFF.md — fetched from the raw host with plain `curl`, compared byte for byte with the working tree; the same request on both private repositories (404 → the proxy adds no credentials there → an anonymous visitor gets the same, high confidence); 85 Actions runs listed, 2 public logs read; client files of both builds searched for the repository name, raw host, branch and pinned commit | `E/raw/`, `E/gh/` |
| 2 | Secrets and personal data | Own scanner (20 secret patterns; e-mail-like strings counted by class only): full history of the public repository (85 commits, 1,266 text files ever committed under the application paths — fetched into a clone in my scratch folder because the local clone is shallow), its working tree (356 files), the Lovable repository's history and tree, the non-data files of the source repository (930 files), the data folders (counts), the plain build `S/dist` and the Lovable build (client and server). Commit author data counted by class | `E/secscan.py`, `E/meta.py`, `E/scan_*.jsonl`, `E/scan_data_rg.txt`, `E/scan_stage4_rg.txt` |
| 3 | What everyone sees before signing in | `Landing.tsx` (fixed figures compared with `public/index/manifest.json`: equal), head of the server page, robots.txt, manifest, sw.js, og pictures (2 looked at), embed.js; list of everything the Lovable build serves as static files; one browser load of the published sign-in page with every request recorded; what "noindex" is made of (meta + header on pages + robots.txt; none on static files) | `E/live/`, `E/hosts1/`, `E/harness/` |
| 4 | Headers and cookies | The built Lovable server run on a local port with a stand-in sign-in service: headers of pages, session endpoint, data with and without a pass, odd methods; then the published site's headers for a page, the session endpoint, a program file, a picture, robots.txt | `E/harness/headers_signed_out.txt`, `E/live/*.hdr`, `S/shared/live/live_headers.txt` |
| 5 | Third parties at run time | Playwright, one context, 38 routes of the plain build on my port (every main screen, an embed page, an unknown address): 1,580 requests, all to `127.0.0.1:4916`; 0 other hosts, 0 web sockets; external links listed | `E/hosts.cjs`, `E/hosts1/hosts.json`, `E/hosts1.log` |
| 6 | Embeds, previews, search-engine pages | Gate and embed code, the three embed pages on the plain build, the published answers for `/embed*`, the history of both repositories for any pre-rendered page (none, ever) | `E/gh/kc_all_paths_ever.txt`, `S/shared/live/probe_more.txt` |
| 7 | Reader privacy | Browser storage after the 38-route pass; migrations 0001–0004 (tables, who can read, delete function, audit trail); `/me` privacy section, export, delete; the waiting screen; the administrator's functions; documents searched for a policy on people named in letters (none) | `E/policy_grep.txt`, `E/hosts1/hosts.json` (storage) |
| 8 | Published site | First attempt 00:34 UTC: refused by the network policy. After the owner allowed the host: 13 plain requests and one browser load, signed out, nothing typed or clicked. The orchestrator's runs of `verify_live.sh` and `liveprobe.cjs` were read, not repeated | `E/live/requests.log`, `E/live/livehosts.json`, `E/live/signin.1440.png` |

Screens looked at as pictures: the published sign-in page at 1440 px (mine, release 13) and at 375 px (the
orchestrator's, release 12); the raw stage 4 view with the address masked (`E/rawview/_stage4_v_CC_ADI_03_096.1.png`);
`public/og/verse.png` and `default.png`; the two stray screenshots from the public history (`E/hist/`). This area is
about exposure, not layout: the three themes and three widths of the sign-in page, `/me` and the embed pages are
covered by A7b, A9d and the embed reviewer.

## (b) Design rules R1–R12 for this area

| Rule | Result | One line of evidence |
|---|---|---|
| R1 width | n.a. | The sign-in page and the lock notice have no landing/detail pair. |
| R2 colour | fail (small) | Sign-in page: the "Words" total carries the conversations colour (`Landing.tsx:19`, `dot: "bg-convo"`) although it is not that collection (A8b-30). |
| R3/R4 headings and labels | pass | Sign-in page: one h1 "Vāṇī Atlas" (browser load, `E/live/livehosts.json`); section labels in the shared style (`E/live/signin.1440.png`). |
| R5 cards | pass | Sign-in panel and the three "What members find here" cards use the card look (`E/live/signin.1440.png`). |
| R6 buttons | pass | One primary action on the sign-in page ("Continue with Google"); "Email me a sign-in link" is secondary. |
| R7 selected state | n.a. | No option groups on these screens. |
| R8 AI notice | n.a. | No knowledge-layer text is shown before sign-in; the embed lock notice shows no content. The raw stage 4 view was not judged for R8 here (A6a). |
| R9 measure | n.a. | No purport or chapter text outside the lock. |
| R10 stat tiles | pass | The six totals: number in ink, collection by a coloured dot (but see R2). |
| R11 charts | n.a. | None. |
| R12 phones | fail (hosting) | At 375 px the hosting's badge covers part of "Email me a sign-in link" (`S/shared/live/probe/home.375.png`, looked at) — recorded as open decision 8; not a fault of the code. |
| Names | fail | Public title and footer: "Vāṇī Atlas — The Prabhupāda Corpus" — without "Śrīla" (A8b-22). |

## (c) Accessibility notes

- Published sign-in page: title "Vāṇī Atlas — Sign in", one h1, the e-mail field has a visible label. Two of its four
  buttons have no text content (the theme switch, and the close button of the hosting's badge); their accessible
  names were not read on the published site — the theme switch is covered on the plain build by A7b/A9b, the badge
  is the hosting's.
- The lock notice inside an embed frame is one sentence and one link; nothing to operate.
- The raw stage 4 viewer exposes long machine paths and an address as plain text; a screen reader reads them out
  like any other value (A8b-02, A8b-03).
- No keyboard or contrast work was done in this area (see A9b).

## (d) Figures the report can quote

- **GitHub**: `hkht-dev/kcke_corpus` public since 5 Dec 2026 17:03:59 UTC; 1,007,449 KB; 130,611 files at the tip;
  85 commits; 0 forks, 0 stars, 0 watchers; forking allowed; default branch unprotected; 0 releases, tags, artefacts;
  Pages off. `hkht-dev/v-atlas` private (22 commits at review start, 0 workflows). `zelarhq/kkce-kg-poc` private.
  12 of 12 files fetched anonymously, byte-identical; the same on the private repositories: 404.
- **Files on the public branch** (reviewed commit): stage 3 mirror 32,705; index 3,574; knowledge digest 31,490;
  search index 11,530; stage 4 50,933.
- **Actions**: 85 runs — mirror check 47 passed / 31 cancelled / 3 failed; stage 4 check 3 passed; scheduled sync 1
  failed (its token is not set). Logs are public; no value leaked.
- **Secrets**: 0 secret-pattern matches in the full history and tree of the public repository, in the Lovable
  repository (except the publishable key, public by design, in its tracked `.env`: 6 variables, none secret), in the
  source repository's 930 non-data files, in `S/dist` and in the Lovable build (publishable key 3 times in 2 client
  files). No source map in either build nor on the published site. No `.env` with a secret was ever committed.
- **Commit author addresses**: 1 distinct in the public repository, 4 in the Lovable repository — all no-reply.
- **Personal data in the data**: 378 stage 4 files with an e-mail address in `input_file_supplied_by` (2 distinct:
  341 files at an organisation's domain, 37 at a personal mail provider; v9 talks 299, v8 verses 31, v10 prose 30,
  v10 letters 18); 0 in stage 3, index, knowledge digest. 20,301 stage 4 files name a storage bucket (101,082
  occurrences); 7,683 carry a local Windows path.
- **Program files hold no library text**: about 19,200 probes from 1,400 sampled stage 3 files against both builds —
  0 verbatim matches apart from the author's name in the interface.
- **Sign-in page figures** (`LANDING_FIGURES`): 20,301 / 3,854 / 6,582 / 402 / 19.3M / 1947–77 — equal to
  `public/index/manifest.json` (words 19,337,136). Fixed in the code; songs (1,566) not shown.
- **Plain build, 38 routes**: 1,580 requests, 1 host (my local server), 0 web sockets, 0 cookies, no IndexedDB; after
  the pass the browser holds localStorage `vani-last`, `vani-talk-pos`, `vani-reader-pos`, `vani-time`,
  `vani-progress`, sessionStorage `react-router-scroll-positions`, caches `vani-shell-v1` (4), `vani-assets-v1` (134),
  `vani-index-v1` (58), `vani-corpus-v1` (29). The only external link host on any page: `nandgramdham.org` (song
  pages, `rel="noopener noreferrer"`).
- **Published sign-in page, one load (release 13)**: 51 requests, all to `vani-atlas.lovable.app` — 1 page, 47 program
  files, 3 of the hosting's statistics script (the script and 2 POSTs to `/__l5e/trackevents`, 2,705 + 1,203 bytes,
  both 202); statuses 49 × 200, 2 × 202; 0 console errors; nothing written to localStorage or sessionStorage; cookies
  `__dpl` (24 h, not HttpOnly) and Cloudflare's `__cf_bm` (30 min, HttpOnly), both from the hosting.
- **Headers on the published site**: pages — `cache-control: no-cache, must-revalidate, max-age=0`,
  `strict-transport-security: max-age=31536000; includeSubDomains`, `referrer-policy: strict-origin-when-cross-origin`,
  `x-content-type-options: nosniff`, `x-robots-tag: noindex, nofollow`; session endpoint — `cache-control: no-store`;
  program files — `public, max-age=31536000, immutable`; `/sw.js` and the manifest — `no-cache`. Missing everywhere:
  Content-Security-Policy, frame-ancestors / X-Frame-Options, Permissions-Policy, Cross-Origin-Opener-Policy; missing
  on static files: x-robots-tag. From the server code alone (local run): pages send only `content-type` and
  `x-robots-tag`; the pass cookie is `vani_pass; Path=/; Max-Age=900; HttpOnly; Secure; SameSite=None; Partitioned`;
  data without a pass 401 `no-store`; with a pass `private, max-age=300`, `vary: Cookie, X-Vani-Pass`, nosniff.
- **Static files anyone can fetch on the published site**: `/assets/*` (263 scripts, 50 fonts, 2 style sheets in the
  build inspected), `/embed.js` (2,829 bytes), `/favicon.ico`, `/favicon.svg`, 4 icons, `/manifest.webmanifest`
  (1,217), 6 pictures under `/og/` (default.png 282,472 bytes, 1200 × 630), `/robots.txt` (751), `/sw.js` (8,685),
  the Pagefind library files (`pagefind.js`, `pagefind-ui.js`, `-ui.css`, `-highlight.js`, `-modular-ui.js`), and from
  the hosting `/package.json` (53) and `/nitro.json` (471). robots.txt, manifest, sw.js, embed.js and og/default.png
  are byte-identical to the repository. `/server/index.mjs` is not served.
- **The 14 pushes of row 12.9**: all 14 commits exist in the public history at the stated minutes (UTC).

## (e) What I could not check, and why

- **Anything behind the lock on the published site** (what a signed-in reader's browser requests, the profile
  picture request, whether the statistics script reports reading pages as the code says, the theme script with light
  or sepia, an embed frame for a member): signing in was not allowed.
- **The preview picture** every shared link names: it is on a public storage host of the hosting, outside this
  review's network scope (localhost, GitHub, and the published site only). Nobody has looked at it yet.
- **Whether the storage bucket named in 20,301 stage 4 files is readable from outside**: outside the network scope.
- **GitHub**: Pages settings, webhooks, deploy keys and environments (those API paths are refused by this machine's
  proxy; the repository record says Pages are off); traffic and clone figures ("Resource not accessible"); the token
  path of the data proxy against a private repository (needs the owner's token); whether anyone copied the
  repository while it was public.
- **Lovable project settings**: visibility of the project inside Lovable, its preview address, whether the
  statistics and session recording can be switched off, the hourly mail limit (not measured by anyone), the secrets
  themselves (rightly not readable).
- **The cookie attributes of the pass on the published site**: measured on the same server code run locally; on
  the published site only a signed-out GET was made (no cookie is set there), since a POST is the sign-in call.
- **The pre-render** (31,475 pages, 549 validated) and **a locked build of this repository**: generators and builds
  must not be run in this review.
- The local clone of the public repository is shallow (50 of 85 commits); the full history was read from a clone
  without file contents made in my scratch folder — nothing was written in the three repositories.
- **Source repository**: only the local clone (50 of its commits) and its working tree were read; its example
  settings file holds placeholders only (judged by shape, values not printed); its full history was not fetched.
- A Python recount of the stage 4 figures was stopped at its time limit (5.7 GB on a busy machine); the same counts
  were then made with ripgrep (`E/scan_stage4_rg.txt`) and agree with the first measurement (bucket occurrences
  101,082 with the plain pattern `gs://`, 101,076 with the stricter first pattern).
- The local run of the Lovable server (ports 5016/5017) ended by its own time limit; nothing of mine is still running.

### Housekeeping the orchestrator should know
- My saved copies of the published HTML (`E/live/dl/home` and two shells) had the hosting's statistics token in the
  script tag; I blanked it in my copies. `S/shared/live/home.html` (line 185) still holds that token in clear — do
  not quote that line in the report.
- Findings carry `"recheck"` where they rest on one of the five changed documents or on a changed file
  (A8b-01, 06, 08, 10, 11, 12, 16, 28, 29); all are still present at `c2ee82182`. Matrix row 12.6 was judged against
  the new row text and the published release 13.
- Network use: GitHub (repository records, raw files, one clone without file contents, two public Actions logs) and
  the published site signed out (13 plain requests, one page load). The preview picture's host and the storage
  bucket were not contacted.

## (f) Five best upgrade ideas (also as `idea` findings)

1. **A8b-26 — take GitHub out of the read path**: after the repository is private, serve the data from a private
   store that only the proxy can read (no long-lived token, no public history, room for per-reader limits).
2. **A8b-23 — an exposure watch**: one scheduled outside check that fails when the data repository answers an
   anonymous request, a data folder answers without a pass, a header or cookie attribute is missing, or the sign-in
   page talks to an address that is not on its list.
3. **A8b-24 — a privacy check in the sync and a redacting raw viewer**: stop the mirror when e-mail addresses,
   storage addresses or local paths arrive; hide the same fields on screen without touching the files.
4. **A8b-25 — one header layer**: a tested Content-Security-Policy (report-only first), frame rules per route,
   Permissions-Policy and noindex on every response, static files included.
5. **A8b-27 — a public "Privacy and conditions" page**, with "withdraw my request" and "delete my account", a
   retention rule for unanswered requests, a contact and a security.txt, and a short policy for letters that name
   living people.
