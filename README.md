# Vāṇī Atlas — the KCKE corpus website

A public website that showcases the complete stage-3 corpus of Śrīla Prabhupāda's teachings — verses, lectures,
conversations, letters and books — connected, searchable and visualised.

## How it is organised

| Path | What it is |
|---|---|
| `public/corpus/stage3/` | **Untouched mirror** of `data/stage3` from `zelarhq/kkce-kg-poc`. Never edited by hand or by the build. |
| `public/corpus/SOURCE.json` | Which source commit the mirror came from. |
| `public/index/` | Generated indexes (tables of contents, cross-references, places, people, Q&A, dictionary, stats, checksums). |
| `public/pagefind/` | Generated static full-text search index. |
| `scripts/` | `sync_stage3.sh` (pull new data), `build_index.py` (indexes), `build_search.mjs` (search). |
| `src/` | The website (React + TypeScript + Vite + Tailwind). One folder per feature under `src/features/`. |
| `supabase/` | Database tables for the optional login (reading time, bookmarks, progress). |
| `.github/workflows/` | Scheduled sync from the POC repo, and mirror verification. |
| `docs/` | Pipeline, search, and Lovable/Supabase setup notes. |

## Run it

```bash
npm install
```

```bash
npm run dev
```

## Refresh the data

```bash
npm run sync
```

The sync copies stage 3 unchanged, records what was added or changed, and rebuilds the indexes and search.
It also runs automatically on a schedule (see `docs/DATA_PIPELINE.md`).

## Login (optional)

The site works fully without an account. When Supabase is connected (through Lovable), readers can sign in to keep
their reading time, bookmarks and progress across devices. See `docs/LOVABLE_SUPABASE.md`.

Texts © The Bhaktivedanta Book Trust International, Inc.
