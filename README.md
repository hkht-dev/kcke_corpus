# Vāṇī Atlas — the KCKE corpus website

A private, invitation-only library of Śrīla Prabhupāda's teachings — verses, lectures, conversations, letters, books
and songs — connected, searchable and visualised, with an AI-extracted knowledge layer beside the texts.

Two rules hold everywhere:

- **The source texts are never altered.** `public/corpus/stage3/` and `data/stage4/` are byte-for-byte mirrors of the
  source repository; everything the site adds is generated beside them.
- **The library is locked.** Every page shows a sign-in page until an administrator has approved the reader, and the
  server refuses the data files without an access pass (`docs/LOVABLE_SUPABASE.md`). Note that this lock is the
  site's: while this repository is public, its files can still be read on GitHub.

**Start with `HANDOFF.md`**: the owner's standing instructions, where everything is, how to release and publish,
what is live, what is being built and the session log. `docs/FEATURE_TRACKER.md` lists every feature, how far it is
built and how it was checked; `docs/STATUS_REPORT.md` says what is done, what is not and what to do next.

## How it is organised

| Path | What it is |
|---|---|
| `public/corpus/stage3/` | **Untouched mirror** of `data/stage3` from `zelarhq/kkce-kg-poc` (the texts). `public/corpus/SOURCE.json` records the source commit. |
| `data/stage4/` | **Untouched mirror** of `data/stage4` (machine-made knowledge-graph extractions of the stage 3 texts, pending human review). `data/SOURCE_stage4.json` records the source commit. Served at `/corpus/stage4/…`. |
| `public/index/` | Generated indexes: tables of contents, cross-references, places, people, questions and answers, dictionary, songs, statistics, and `stage4/` — which stage 3 file has which stage 4 files (`docs/STAGE4_LINKS.md`). |
| `public/kg/` | Generated digest of stage 4 for the knowledge pages (`docs/KG_PIPELINE.md`). |
| `public/pagefind/` | Generated full-text search index (`docs/SEARCH_NOTES.md`). |
| `scripts/` | Sync from the source repository, the generators (`build_all.py` runs the stale ones in order), QA tools (`scripts/qa/`), release tools (`scripts/release/`), day-to-day operations (`scripts/ops/`: savepoint, wait-and-release, verify the live site, watch and sync the source). |
| `src/` | The website: React + TypeScript + Vite + Tailwind. One folder per feature under `src/features/`. |
| `lovable/` | What turns this app into the published site: `apply_overlay.sh` puts it on top of the Lovable repository, `overlay/` holds the server side (data proxy, access lock). |
| `supabase/migrations/` | Database tables and rules: readers' own data (reading time, bookmarks, notes, highlights) and access control (approval, administrators). |
| `.github/workflows/` | Scheduled sync from the source repository and mirror verification. |
| `docs/` | Guides — see below. |

## Run it locally

```bash
npm install
```

```bash
npm run dev
```

Without a sign-in backend configured (no `VITE_SUPABASE_URL`), the lock is open: that is intended for development.

To test a production build without copying the data into it:

```bash
BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir /tmp/vani-dist --emptyOutDir
```

```bash
node scripts/qa/serve.mjs --dist /tmp/vani-dist --port 4780
```

```bash
node scripts/qa/smoke.mjs --base http://127.0.0.1:4780
```

## Refresh the data

```bash
npm run sync
```

The sync copies stage 3 and stage 4 unchanged (it refuses unknown files, mass deletions and an older source), records
what was added or changed, and the generators rebuild what became stale (`npm run index:status` shows which).
Details: `docs/DATA_PIPELINE.md`.

## Publish

The published site runs on Lovable from a second repository; the data stays here and is read by commit, so the app
and its data always change together. Push this repository first, then follow `docs/RELEASING.md` (the tested release
procedure) and `docs/LOVABLE_DEPLOY.md` (how the pieces fit).

## Guides

| Guide | For |
|---|---|
| `HANDOFF.md` · `CLAUDE.md` | start here: state, procedures, session log · rules for every session |
| `docs/FEATURE_TRACKER.md` · `docs/STATUS_REPORT.md` | every feature: status, where it lives, how it was verified, open decisions · done / not done / next |
| `docs/LOVABLE_SUPABASE.md` | the lock: approving readers, administrators, sign-in settings, troubleshooting |
| `docs/LOVABLE_DEPLOY.md` · `docs/RELEASING.md` | hosting on Lovable · making a release |
| `docs/DATA_PIPELINE.md` · `docs/INDEX_NOTES.md` | syncing the mirrors · what the indexes contain |
| `docs/STAGE4_LINKS.md` · `docs/KG_PIPELINE.md` | stage 3 ↔ stage 4 links and coverage · the knowledge digest |
| `docs/SEARCH_NOTES.md` · `docs/SEO.md` | search · link previews and search engines (only for an open build) |

Texts © The Bhaktivedanta Book Trust International, Inc.
