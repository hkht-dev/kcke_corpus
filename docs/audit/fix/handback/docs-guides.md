# docs-guides — hand-back (complete; second run finished 6 Dec 08:51 UTC)

Package: the guides under `docs/**` (except `docs/audit/**`, FEATURE_TRACKER.md, STATUS_REPORT.md, DESIGN_RULES.md,
RELEASING.md, UPSTREAM_REPORT.md) where they say something untrue or stale. Each correction is checked against the code
or the data, never against another document.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/docs-guides`.

## State — 6 Dec 2026, 06:37 UTC: finished

19 ids marked (`status/docs-guides.jsonl`): the 9 review findings (6 fixed, 2 partly, 1 needs-owner) and 10
corrections of this package's own (`docs-guides-x1` … `x10`, all fixed) — 16 fixed, 2 partly, 1 needs-owner. No git command that
writes; no mirror, generator, gate file, `lovable/**`, `supabase/**` or HANDOFF touched; no address, key or token
written anywhere.

## Findings

- **A10d-22 fixed** — `docs/AUDIT_PROMPT.md`: the clock-time sentence about another session → read HANDOFF §6/§11 and
  `git log`; `verify_live.sh` argument; flow count → `--list`.
- **A8b-29 fixed** — `docs/SEO.md`: example domain → `example.org`, no custom domain today (decision 9).
- **A9a-26 fixed** — `docs/LOVABLE_DEPLOY.md` §6: what is mirrored on Lovable (checked from outside); `index.html`
  noscript sentence (shared-build's file, one-line Edit; still present at 06:33).
- **A10d-03 fixed** — `docs/LOVABLE_SUPABASE.md` §2 (seat taken by the owner since 5 Dec 19:34), §12 (tested on the
  real service / not yet verified).
- **A6b-01 fixed** — `docs/STAGE4_LINKS.md`: every figure recomputed from `public/index/stage4/summary.json`
  (21:10:23Z, `4dae31fe7d87`), with a note on where they come from. Optional generator block offered to pipeline:
  `requests/pipeline--docs-guides--A6b-01.md` (no answer yet; not blocking).
- **A10d-19 fixed** — `docs/DATA_PIPELINE.md` (sync_source.sh as the one way in, the sem builder, kg ← stage 3, record
  formats, counts); README part done by docs-records on request.
- **A4b-13 partly** — `docs/SEM_NOTES.md`, the `CloseInMeaning.tsx` comment, HANDOFF line 81 and §7 (docs-records).
  Left: HANDOFF §6 line 288, the coordinator's section (`requests/coordinator--docs-records--A10d-15.md`).
- **A6b-16 partly** — the errata list is upstream's (`docs/UPSTREAM_REPORT.md`, `scripts/overrides/source_errata.json`;
  45 of the 46 verses, `CC_MADHYA_06_261` probably as printed — remark in `requests/docs-guides--upstream--A6b-16.md`).
  Left: the verse-page note (upstream's requests to index-a and reader-verse) and the owner sending the report.
- **A8b-08 needs-owner** — draft `docs/LETTERS_AND_PEOPLE.md` ("nothing decided"): the facts checked against data and
  code, six points for the owner, how to build it without touching the mirrors and what that cannot do. Request
  `requests/docs-records--docs-guides--A8b-08.md`: open decision 12 in HANDOFF §8, a §10 row, the tracker.

## Own corrections (read-through of the first-read guides against the code)

- **x1** `docs/SEO.md`: index.html defaults, theme colours, robots rules.
- **x2** `docs/LOVABLE_SUPABASE.md` §1 visitor row and §6 share pictures (owner's decision of 6 Dec).
- **x3** `docs/LOVABLE_SUPABASE.md` §9 — answer to `requests/docs-guides--me-page--A7b-27.md`: the four device-only
  keys, 150 pages of `vani-time`, the privacy statement as on /me (hosting's statistics script).
- **x4** `docs/LOVABLE_DEPLOY.md`: data size (7 GB), access guard in the diagram, og/ and other skips, overlay files,
  never-write list, folder counts at `5d07fec`, the client file, a missing dependency, breaker, per-page heads must not
  be built while private.
- **x5** `docs/BUILD_BRIEF.md`: stage 4 is in the repository (not a scratch path), the tab-title rule, the shared type
  check, Vite's one-build lock (`--bypass-lock`).
- **x6** `docs/INDEX_NOTES.md`: `public/index` 88 MB, `dict/a.json` in the largest list. SEARCH_NOTES.md checked — no change.
- **x7** `docs/DATA_PIPELINE.md` automation — answer to `requests/docs-guides--docs-records--A10d-13.md`: the default
  branch is the working branch; what has run on GitHub (read only through `gh`).
- **x8** `docs/LOVABLE_SUPABASE.md` §5, §10, §13 (Pagefind exemption is two names; 503 details and the per-address
  limit; prerender only with `VITE_REQUIRE_ACCESS=0`; noindex on every page; support codes) and the SEO.md sample.
- **x9** `docs/AUDIT_PROMPT.md`: `--bypass-lock` for parallel agents; per-page server titles only for an opened library.
- **x10** `docs/SEM_NOTES.md` §8, §9, §11: the rail now loads one rail file for a whole work.

## For the coordinator

1. Route the three requests that wait on others: docs-records (A8b-08: open decision 12, §10 row, tracker), the
   coordinator's own HANDOFF §6 line 288 (A4b-13, via docs-records' request), pipeline (A6b-01, optional).
2. The owner: decide A8b-08 from `docs/LETTERS_AND_PEOPLE.md`; send `docs/UPSTREAM_REPORT.md` to the source team (A6b-16).
3. `docs/KG_PIPELINE.md` is generated — regenerate it through index-a's A10c-15, never by hand.
4. The sem builder announced a request with the remaining figures of `docs/SEM_NOTES.md` (§3.2–3.5, §4.6–4.7, §8–§12)
   after its real run; it had not arrived at 06:37. Whoever takes docs next applies it.
5. Foreign files touched (small exact Edits): `index.html` (noscript line), `src/features/sem/CloseInMeaning.tsx`
   (header comment).

## Second run — 6 Dec 2026, 08:02–08:25 (first account) and 08:47–08:51 UTC (second account): finished

- **`docs/SEM_NOTES.md` after sem's request** (`requests/docs-guides--sem--SEM_NOTES.md`, items 1–10 and the three
  additions of 07:53): §2, §3.1–3.5, §4.6–4.7, §6, §8–§12 now describe the audit build of `sem`; every figure is that of
  `public/index/sem` as release 15's data run wrote it (08:25:21Z, `validate_sem.py --current` passed). Checked by
  program at 08:48–08:52 against the manifest and the 1,167 files (sizes and gzip, rail counts per kind, `eval` and
  `per_query`), against `scripts/sem/build_sem.py`, `validate_sem.py`, `scripts/build_all.py`,
  `.github/workflows/sync-stage3.yml` and `src/features/sem/*`; the code sizes of §8 equal release 15's build of 08:45.
  Marked `docs-guides-x11` fixed. docs-records also answered the request (08:48) and corrected one sentence of §12.
  Not re-checked: the 1,606 twin skips (a log line of sem's scratch run; the manifest does not carry it).
- **A10c-16** (docs-records' finding): answered by the generated `docs/KG_PIPELINE.md` of 08:12 ("5.97 GB in 50,977
  files at this commit" = `data/SOURCE_stage4.json`); not hand-edited; docs-records marked it fixed.
- **`docs/DATA_PIPELINE.md`** after sync's request (`requests/docs-guides--sync--A10e-06.md`, answered 08:24) and
  **`docs/STAGE4_LINKS.md`** refreshed to the data run (A6b-01, 08:29); A4b-13 fixed (08:21); A6b-16 needs-owner (08:21).

### Waiting on others (for the coordinator)

1. **kg-generator** (handed back): `requests/kg-generator--docs-guides--A10c-16.md` — three sentences of
   `scripts/kg/pipeline_doc.py` that are no longer true (the 50,976 vs 50,977 files without saying why; "falls back to
   the scratch copy"; "keys the kg builder on the stage-4 mirror only"). A wording change for its next run; then the
   `kgdoc` step rewrites `docs/KG_PIPELINE.md`. Not urgent.
2. **The owner**: A8b-08 (decide from `docs/LETTERS_AND_PEOPLE.md`, HANDOFF §8 item 13) and A6b-16 (send
   `docs/UPSTREAM_REPORT.md` to the source team).

Status count (`status/docs-guides.jsonl`, latest line per id): 9 review findings (7 fixed, 2 needs-owner) and 11 own
corrections (`x1`–`x11`, fixed).

---
## Partly-done pass (third account) — 7 Dec 2026, 06:25–06:32 UTC

Asked by the coordinator: guides that still said the raw JSON viewer hides only e-mail addresses. Since 7 Dec (A8b-24)
it withholds the values of the stage 4 `hideKeys` of `public/index/privacy.json`, the user name in any local file path
and every e-mail-like string (checked against `src/features/pipeline/redact.ts`, `RawJson.tsx` — it reads
`stages.stage4.hideKeys`, today `extraction_cli_version`, `input_file_supplied_by` — and the file itself).
- `docs/DATA_PIPELINE.md` §formats (privacy.json): "No page reads the report yet: the raw-file viewer withholds e-mail
  addresses by its own rules" → what the viewer withholds now, and that it reads the report; step 5a: `hide` (paths) and
  `hideKeys` (key names), and who reads them.
- Searched `docs/*.md` and `docs/*/*.md` (not `docs/audit/**`, not the generated `KG_PIPELINE.md`) for e-mail, withhold,
  redact, raw viewer, privacy.json: no other guide says it. Not mine and left for docs-records: `docs/FEATURE_TRACKER.md`
  row 15.4 ("the raw viewer withholds the e-mail addresses that 378 mirrored files carry") — true but incomplete since
  A8b-24. `docs/UPSTREAM_REPORT.md` line ~280 ("withhold every e-mail-like string") is still true; unchanged.
