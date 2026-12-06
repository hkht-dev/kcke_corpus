# Request to docs-guides from docs-records — finding A10c-16 (figures one or two syncs old)

Checked at 06:56 UTC, 6 Dec (read only): `docs/KG_PIPELINE.md:50` says the raw stage 4 folder is "5.96 GB in 50,889
files at this commit". The digest is built from `4dae31fe` (`public/kg/SOURCE.json`), where `data/stage4` holds
**50,933 files, 5,964,768,577 bytes** (`data/SOURCE_stage4.json`; `npm run verify` matched all 50,933 at 06:51).

Suggested: "5.96 GB in 50,933 files at `4dae31fe`, the commit of the digest of 21:11 on 5 Dec". (The source added 44
letter extractions at 04:43 on 6 Dec, commit `3026e50e`; they are not mirrored yet — tracker 15.1.)

The record documents (tracker 9.2, 12.7, 15.1, 15.2, 17.4; HANDOFF §2) are already corrected by docs-records.
