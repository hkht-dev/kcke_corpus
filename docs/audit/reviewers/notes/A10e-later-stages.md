# A10e — the source pipeline (`/home/user/kkce-kg-poc`) and what its later stages require of the app

Status: complete (review of 6 Dec 2026, finished ≈ 02:05 UTC). Findings: `S/findings/A10e.jsonl` (A10e-01 … A10e-21).

Paths beginning `kkce-kg-poc/` are in `/home/user/kkce-kg-poc` (read only; HEAD `6559a3b51` of 5 Dec 23:53 UTC =
`main` = `origin/main` in the local clone; shallow clone of 50 commits back to 7 Sep 2026 — nothing was fetched in
this review). All other paths are in `/home/user/kcke_corpus` (the app, reviewed commit `4274632bd`; the files quoted
here are identical at `c2ee82182` except `HANDOFF.md` and `docs/STATUS_REPORT.md`, which are quoted from
`S/src-new/`). "Inference" marks what is concluded rather than read.

## (a) The pipeline as it is

The source repository documents a **16-stage** workflow (`kkce-kg-poc/docs/KCKE_Knowledge_Graph_Creation_Stages.md`,
headings at lines 41–758); its README (`kkce-kg-poc/README.md:9-22`) numbers the same steps differently. The table
follows the docs file, which the session charter calls "the normative pipeline"
(`kkce-kg-poc/docs/KCKE_Source_Preparation_SESSION_CHARTER.md:46`). Stage 16 is a one-off instruction (re-extract
Bhagavad-gītā 1.1–5.17 with the v8.8 prompt); the 211 replaced files are in
`kkce-kg-poc/archive/kg_extracted_v8_legacy_v82_20260703/`.

| Stage | What | State today | Evidence |
|---|---|---|---|
| 1 Source acquisition, inventory | raw material, hashes, classification, quarantine | Done for verses, talks, letters, prose (older, before this convention). **Songs** done (26 books, 1,566 songs). **Pastimes** (books about Śrīla Prabhupāda by others) in progress: 15,810 chapter files in 99 books; 13 works + 70 units held for a decision; 172 quarantine items | `kkce-kg-poc/reports/stage1_songs_*.md`, `reports/stage1_pastime_intake_result.md:190-200`, `reports/stage1_quarantine/{S1,S2,S4}/`, `registry/*.csv`, `data/stage1_2/Raw/songs-export/` |
| 2 Source QA and repair gate | structure, encoding, IAST/citation firewall, reversible repair | Done per corpus; repairs keep backups (`data/stage3/_repair_backup/conv_alias_20261205_201711/`, 3 files) | `kkce-kg-poc/stage1_2/*.py`, charter invariants |
| 3 Extraction-ready JSON | one manifest per source unit, with `authority_profile` | **In git:** verses 20,301 · talks 3,854 (+1,119 in `lectures/_archive`) · letters 6,582 · prose chapters 402 · songs 1,566. **Not in git:** pastimes (planned place `data/stage3/pastimes/<BOOK_ID>/`; the builder `stage3/make_pastimes_v1.py` passes its dry run: 15,810 chapters, 21,195 episodes) | `kkce-kg-poc/data/stage3/*`, `stage3/make_*.py`, intake report line 200, charter line 60 |
| 4 LLM extraction | one KG JSON per unit (verse / talk segment / letter / prose chunk) | verses 20,301/20,301 (prompt v8.8) · talk segments 22,949 files · prose 1,145/1,145 chunks · letters 6,538/6,582 (44 pending) · **songs 0** (prompt and corpus entry "not yet built") · **pastimes 0** (prompt built, corpus entry exists, output folder will be `data/stage4/kg_extracted_v10_pastimes`) | `kkce-kg-poc/data/stage4/*`, `Stage4/extract_*_session.py`, `Stage4/extract_prose_letters_session.py:79-105`, `docs/KCKE_Vaishnava_Song_Source_Model_v1.md:3-4,119-121` |
| 5 Schema / independent validation | structural checks on each output | Verses: an independent validator stamped all 20,301 files on 14 Sep 2026 (PASS 6,573 · PASS_WITH_WARNINGS 13,081 · FAIL 647). Other collections carry only the extraction's self-report | `independent_validation` in each `kg_extracted_v8` file; `kkce-kg-poc/Stage4/validate_corpus.py`; app: `public/index/stage4/summary.json` |
| 6 Staging graph (Neo4j) | load into `bg_v8_8_staging` | **Bhagavad-gītā only** (653 files); a loader for SB and CC exists | `kkce-kg-poc/stage6/load_neo4j_v8.py`, `load_neo4j_sb_cc.py`, `README.md` |
| 7 Registries | concept, source, citation, authority, relationship, domain, Sanskrit | **Bhagavad-gītā only**: 3,082 concepts (3,075 global), 555 relationship types (114 unknown), 4,840 Sanskrit terms; gate WARN | `kkce-kg-poc/data/stage7/*.json` (`concept_registry.json` 2.6 MB), `data/stage7/gate_report.json` |
| 8 Siddhānta and source validation, human review | verdicts, review queues, reviewers' documents, decision ledger | **Bhagavad-gītā only**: 26,696 objects validated (21,845 passed, 3,717 need review, 99 repair, 1 blocked). Open queues: siddhānta 3,260, citation 478, concept merge 305, repair 99, identity 5, blocked 1. Ledger: **227 decisions**, 216 signed by a named person, 11 still by a model. 3,569 items are in five Word volumes for devotee reviewers; 45 ratification answers came back | `kkce-kg-poc/data/stage8/gate_report.json`, `review_decisions.csv`, `review_csv/*.csv`, `devotee_review/*`, `docs/KNOWLEDGE_VALIDATION_SYSTEM.md`, `docs/RATIFICATION_ROUND1_REVIEW_ANALYSIS.md` |
| 9 Promotion to the canonical graph | approved subset → `bg_canonical` | Run once, 8 Jul 2026: 33,604 nodes promoted (Bhagavad-gītā), 0 relationships | `kkce-kg-poc/data/stage8/09_import_log.json` |
| 10–11 Embeddings, vector indexes | Gemini embeddings (3,072 dims), 10 namespaces | Code exists; `data/stage10/embeddings/index_bg_canonical.json` is `[]`; "Full-corpus embedding run" is listed as a remaining action | `kkce-kg-poc/stage10/05_embed_and_index.py`, `docs/KCKE_API_V1_IMPLEMENTATION.md` |
| 12–14 Retrieval API, evidence pack, answer generation | FastAPI on Cloud Run, Custom GPT actions, a review-queue API | Deployed from `main` by `.github/workflows/deploy.yml`; serves the Bhagavad-gītā graph (staging answers are stamped not canonical) | `kkce-kg-poc/kg_api.py`, `kcke_v1/*.py`, `docs/KCKE_API_CustomGPT_Integration.md` |
| 15 Monitoring and review | review queues, batch validation | A standing process; the plan for the rest of the corpus is "proposed plan, not yet adopted" | `kkce-kg-poc/docs/CORPUS_SCALE_VALIDATION_PLAN.md:3` |

**Where review, quarantine and orphans live upstream**
- Review by people: `kkce-kg-poc/data/stage8/review_decisions.csv` (ledger that is only added to; columns
  `queue_item_id, queue, priority, object_type, object_id, file, statement, issue, decision, decided_by, comment`),
  queue files in `data/stage8/review_csv/`, reviewers' documents in `data/stage8/devotee_review/`, eleven
  sentence-by-sentence verification documents for CC Ādi 2 in `manual verification of extraction/`. **None of it is
  under `data/stage3` or `data/stage4`, so none of it reaches the app.**
- Review state written by the machine, per item: every stage 4 node carries `review_status`
  (`AI_EXTRACTED_PENDING_REVIEW` on about 3.02 million nodes; `NEEDS_SENIOR_REVIEW` 154,994;
  `NEEDS_SOURCE_VERIFICATION` 53,801; `REJECTED` 75), `review_priority` (P0_CRITICAL … P3_LOW),
  `senior_review_required`, `confidence_score_percent`, `authority_code`. No file says reviewed or approved;
  `ready_for_canonical_graph_import` is false in all 50,933 (app: `public/index/stage4/summary.json`).
- Quarantine: `data/stage4/_quarantine/conv_id_repair_20261205_202324/` (19 superseded talk outputs + `README.txt`),
  `reports/stage1_quarantine/` (pastime intake), `data/stage3/lectures/_archive/` (1,119 older manifests),
  `data/stage3/_repair_backup/`. The app's sync skips every folder whose name starts with `_`.
- Orphans: `reports/orphan_concepts_report.xlsx` (8.5 MB; sheets Summary, By concept, By file, Detail); the verse
  validator's `orphan_concepts` check warns on 13,173 of 20,301 verse files.

**The mirror is not behind.** `git log b25a86038f61..HEAD -- data/stage3` and `git log 4dae31fe7d87..HEAD --
data/stage4` in the source clone are empty; the tree ids at HEAD (stage 3 `28570ac785d3…`, stage 4 `17246b1cc7f5…`)
equal `tree` in `public/corpus/SOURCE.json` and `data/SOURCE_stage4.json`. The two commits after `4dae31fe7`
(`e08b4597e`, `6559a3b51`) touch only `registry/` and `reports/` (pastime intake). The new `HANDOFF.md` (§5) names
`e08b4597e` as the last move seen; the clone already holds `6559a3b51` — no data change either way.

**Recent history upstream** (commit subjects, newest first): pastime intake of the RTF sources (`6559a3b51`), the
ambiguous-title rule and a pairing block list (`e08b4597e`), 44 letter extractions (`4dae31fe7`, 6 Dec 02:00 IST), a
rule change in the pastime stage 3 builder (`0cf511fd6`), recovery of a Toronto address of 18 Jun 1976 (`4e46cc2a8`:
4 segments + 17 letters), talk extractions in three commits, letters and prose (`eacd82a0a`: 5,814 new letters, 28
prose, 30 letters re-extracted), and `b25a86038` (stage 3 songs, the conversation id repair). Before that: 18–23 Oct
(prose and letters extraction, the review dashboard), 14–24 Sep (talk extraction lanes, the independent validator
applied to all verse files). **Being worked on now (inference from the last commits and documents):** the pastime
intake and its stage 3; the last 44 letters; the Bhagavad-gītā review by devotee reviewers.

## (b) What is planned upstream, with evidence

| What | Evidence | State |
|---|---|---|
| **Songs stage 4** (1,566 songs, 1,731 chunks; unit tier S5, lyric tier separate; 916 stanzas link-only) | `kkce-kg-poc/docs/KCKE_Vaishnava_Song_Source_Model_v1.md:3-4` "Stage 1–3 built and validated. Prompt and corpus entry not yet built", `:63-65`, `:119-121` | specified; two pieces missing |
| **Pastime corpus**, stage 3 then stage 4 (15,810 chapters, 21,195 episodes, 99 books by other authors; narration D2, remembered words P0X) | `docs/KCKE_Pastime_Memoir_Source_Model_v1.md:21-23,29-30,306-312`; `reports/stage1_pastime_intake_result.md:137,190,200`; `Stage4/extract_prose_letters_session.py:79-105` (corpus `pastimes` → `data/stage4/kg_extracted_v10_pastimes`, new array `pastime_events`); charter `:60,64,75` | intake done, stage 3 dry run passes; open: which books, copyright, permission per book (YES 48, NO 30, Interview 5), held works |
| **The remaining 44 letters** | app: `public/index/stage4/summary.json` (letters complete 6,538, none 44), `missing.json` | extraction lane running (44 arrived on 6 Dec) |
| **Human review of the Bhagavad-gītā** (devotee track 3,569 items in five volumes; engineering track 410) | `docs/KNOWLEDGE_VALIDATION_SYSTEM.md`; `data/stage8/devotee_review/` | in progress: 227 decisions in the ledger; first ratification round analysed |
| **Validation of the rest of the corpus** (about 160,000 items by upstream's estimate): carry concept rulings forward by global concept id, corroborate citations against the 20,301 verse texts, a calibration gate with permanent sampling; talks "a separate programme" | `docs/CORPUS_SCALE_VALIDATION_PLAN.md:3` "**Status: proposed plan, not yet adopted.**" | plan only |
| **Stages 6–11 beyond the Bhagavad-gītā** (graph load for SB/CC, registries, embeddings) | `stage6/load_neo4j_sb_cc.py`; `docs/KCKE_API_V1_IMPLEMENTATION.md` ("Full-corpus embedding run … ~30k items") | loader exists; not run (registries and gates hold 653 files) |
| **Concept merges** (non-destructive: the member id becomes an alias) | `docs/CONCEPT_MERGE_REVIEW_PROCESS.md`; 85 merge decisions in the ledger, 305 waiting | Bhagavad-gītā only |
| **Corpus-wide alias sweep, re-ratification of 11 model-signed decisions** | `docs/RATIFICATION_ROUND1_REVIEW_ANALYSIS.md` (follow-ups) | listed |

Not found upstream (searched the docs and code): character-level passage pointers (the files say "only
paragraph-level traceability captured"); a published id map for repairs; a schedule for any of the above.

## (c) What the app drops or does not show today

**From the stage 4 files (the digest, `scripts/build_kg.py` → `public/kg/`)**
- Read: `semantic_chunks, concept_nodes, claim_nodes, relationship_records, scriptural_source_nodes, analogies,
  refuted_views, process_chains, instructions, stories_or_events, siddhanta_validation_flags, validation_warnings,
  question_nodes, answer_nodes` and a few status fields (`docs/KG_PIPELINE.md`).
- Not carried (`docs/KG_PIPELINE.md` "Raw data the digest does not carry", `scripts/kg/raw_census.json`):
  `sanskrit_terms` (verses 258,352; talks 90,953; letters 18,970; prose 7,392 records), `evidence_records` (46,781 /
  132,501 / 40,457 / 11,840), the link candidates between segments, letters and chunks (48,941 / 8,539 / 1,965),
  `source_structure_nodes`, `source_gap_report`, `repair_log`, and the blocks `extraction_metadata`,
  `source_hierarchy`, `emergent_discoveries`, `quality_report`, `postprocessing`, `id_validation`,
  `siddhanta_risk_validation`, `relationship_direction_validation`.
- Dropped per item: **every source id** (claims, catalogue items, questions — `src/lib/kg.ts:49,92-101`;
  `scripts/build_kg.py:1133`), the tier (`authority_code`; used only for ranking, and only P0A–P0D are known:
  `build_kg.py:472-473,631`), `review_status` and `review_priority` (only `senior_review_required` survives as a
  yes/no), the paragraph a point rests on. → A10e-03, A10e-19.
- Trimmed to a size limit (228 + 32 MiB, `build_kg.py:49-53`): of 22,948 talk segments 633 are stored in full and
  20,220 (88 %) keep at most two key points of 150 characters (`public/kg/build_report.json` → `fit_levels`);
  verses: 11,808 of 20,301 in full; catalogues hold a ranked selection (21,010 of 308,060 questions, 11,929 of
  33,929 analogies …). → A10e-10.
- Kept although the extraction marked it rejected or as a placeholder: 1 concept chip and 3 "analogies" (A10e-09).
- Concept ids are not merged (102,170 ids; 870 names under more than one prefix) — by design, see A10e-15.

**From the stage 3 files** — the app shows each file's own `authority_profile`; ten units written by other people
carry Śrīla Prabhupāda's name and tier in the source (A10e-01). Songs: the song page shows both authority profiles
and the linked verse text for stanzas without text (tracker 13.3).

**Upstream folders that are not mirrored at all** (so nothing of them is in the app): `data/stage7` (registries),
`data/stage8` (validation verdicts, queues, the decision ledger, reviewers' documents), `data/stage10`,
`registry/` (pastime book registry 896 rows; song author registry 106 rows with proposed tier and verification
status; song book registry 26 rows), `reports/` (intake reports, orphan concepts), `archive/` (earlier
extractions), `manual verification of extraction/`, every `_*` folder (`lectures/_archive`, `_quarantine`,
`_repair_backup`), `data/stage1_2/Raw/songs-export`. The graph (Neo4j) and the retrieval API are not used by the app.

**Songs stage 4** does not exist; it is planned (section b). The new `HANDOFF.md:231` and `docs/STATUS_REPORT.md:24,99`
say only that none exists (A10e-13).

## (d) Per later stage or upstream change: what the app needs

Effort: S = hours, M = a day or two of one builder, L = several days and a decision. Finding ids in brackets.

| Upstream event | Data contract the app needs | Generator work | Screens | Effort | Depends on | Risk if nothing is done |
|---|---|---|---|---|---|---|
| **Human decisions on Bhagavad-gītā items** (exists now: 227 rows, 137 on single items in 59 verse files) | the ledger mirrored unchanged, or an export { object_id, object_type, file, decision, role, date }; join by id — never by the ledger's `statement` text (22 of 227 cells lost their diacritics); model-signed rows excluded | third mirror in `sync_corpus.sh`; `review.json` gains real counts; unit files gain a mark per item | review page counts real decisions; a mark beside the item; rejected / to-be-repaired items hidden or struck | M | item ids in the digest (A10e-03); the source team's agreement; owner decision 5 | the page keeps saying nothing was reviewed (A10e-02, A10e-14) |
| **Review at corpus scale** (plan not adopted: auto-approval with provenance naming the precedent; sampling) | per item: status, how it was approved (person / carried from a precedent / sampled), the precedent | the same mark with a second value ("approved by rule from …") | wording that distinguishes a person's ruling from a carried one | M after the row above | upstream adopting the plan | readers cannot tell a person's review from a rule's |
| **A reviewer's tool in the app** (recommended in the status report) | upstream's ledger columns and decision words; queue items with `family_id` | — | queue beside the reading page; export as CSV | L | A10e-03, A10e-16; who the reviewers are; lock suites for database changes | a second, diverging review record |
| **Concept registry and merges** (Bhagavad-gītā now; later corpus-wide) | `concept_registry.json` (global id, canonical name, member ids, aliases) + approved merge decisions | apply approved merges only; `redirects.json` | one entry per idea; old addresses redirect | M | third mirror; id forms (the digest normalises ids) | the app builds its own merge table that later contradicts the reviewed one (A10e-15) |
| **Re-extraction of existing files** (happened: 30 letters on 5 Dec; BG 1.1–5.17 in July) or **repairs that re-assign ids** (happened: 3 talk files on 5 Dec) | an id map from the source, or at least the full list of changed files | keep the previous build's id lists; write what disappeared; full changed-path list in the changelog | "this entry was replaced" instead of a silent miss; saved items show their last title and source | M | — | links and saved items break or point elsewhere (A10e-04) |
| **Songs stage 4** (`kg_extracted_v…_songs`) | file suffix; per item the lyric's and the translation's tier; stanza class | kind `s` in the digest and coverage; own size allowance | knowledge panel on the song page; "from a reference translation, translator unnamed" label; linked stanzas lead to the verse's knowledge | M | upstream's prompt; owner decision 6; A10e-05, A10e-10 | the folder is mirrored and ignored without a word (A10e-05, A10e-18) |
| **Pastime corpus** (stage 3 `pastimes/<BOOK_ID>/`, stage 4 `kg_extracted_v10_pastimes`) | manifest fields (book, author, who remembers, time with precision, places, reported speech with its own tier), permission per book | fifth kind in index, coverage, digest, search; sync with a known-folder list and a per-book filter | a collection of its own, tier labels D2 / P0X, remembered words never in quotation style; timeline and map as a separate layer | L | owner decision on rights first; A10e-06, A10e-05, A10e-10 | copyrighted books by other authors appear in a public repository and in the source browser unlabelled (A10e-06, A10e-17) |
| **Graph, embeddings, retrieval API** (stages 6–12; Bhagavad-gītā only today) | none needed for reading; if used: the API's concept, exact-quote and search endpoints behind the app's server | — | optional: "related through the graph" on concept pages; the app's own search by meaning already runs in the browser | L | upstream running stages 6–11 for the whole corpus; a server-side key | none for the library; do not make the site depend on a proof-of-concept service |
| **Growth of the mirrors** (5.96 GB → about 8.6–10.2 GB with songs and pastimes, inference) | checksum lists as the contract | size allowance per collection | — | L | owner decisions 1 and 10 | see (e) and A10e-20 |

## (e) Risks in the sync path

What a sync does (`scripts/sync_corpus.sh`, `scripts/mirror_tool.py`): mirrors `data/stage3` and `data/stage4`
except folders named `_*`; adds new files, **overwrites changed files, deletes files deleted upstream** (if they
were in the published checksum list), refuses unknown local files, an older source, an empty source and deletions
above 25 % of the mirror; re-hashes everything; writes the checksum lists, the source record and one changelog
entry (counts and 20 sample paths). `scripts/ops/sync_source.sh` then rebuilds what is stale, validates the digest
and verifies the mirrors. The scheduled workflow (`.github/workflows/sync-stage3.yml`, every 6 hours) commits the
result itself; it cannot run yet (owner decision 4).

| Upstream change | What happens today | Evidence | Finding |
|---|---|---|---|
| A new top-level folder (e.g. `pastimes`) | copied; listed in the source browser; not parsed by the index or the search; no label | `mirror_tool.py:386-394`; `build_index.py:596-603,1680-1688` | A10e-06 |
| A new stage 4 folder | copied; counted by coverage only if its name contains a known word; never read by the digest | `build_kg.py:1277,1295,1338,1354`; `build_coverage.py:442-458` | A10e-05 |
| A collection deleted or its folder renamed | passes unless more than 25 % of the whole mirror is deleted (letters are 20 %) | `mirror_tool.py:405-407` | A10e-08 |
| A stage 3 file corrected | overwritten (the correction is taken); highlights survive if the quoted words still exist (they are anchored by quote and context, `src/features/highlights/store.ts:13-32`); bookmarks and reading positions are keyed by the page id and survive; the sync command calls the change a fault ("want 0") | `mirror_tool.py:393`; `scripts/ops/sync_source.sh:22-23` | A10e-21 |
| Ids re-assigned inside a stage 3 file | invisible: the changelog says "changed: 3"; segment anchors are positional, question ids too | `public/index/changelog.json`; source commit `b25a86038` | A10e-04 |
| A stage 4 file re-extracted | overwritten; concept ids and claim numbers change; digest rebuilt; no record of what disappeared; saved catalogue items stop resolving without a message | source commit `eacd82a0a`; `src/features/kg/catalogs/lib.ts:78`; `Explorer.tsx:208-212` | A10e-03, A10e-04 |
| A stage 3 file deleted or renamed | deleted from the mirror (rename = delete + add); the page answers "not found"; no redirect table | `mirror_tool.py:394`; no deletion in the source history held (7 Sep – 6 Dec) | A10e-04 |
| All files rewritten in place (validator stamps) | every file overwritten; ids unchanged in the three sweeps seen; history of the data repository grows | source commits `960bd100c`, `93bab6a9c`, `91605b9aa` | A10e-20 |
| Any commit on `main` | the watch ends; the commit subject says "0 new KG outputs" for letters, talks and prose | `scripts/ops/watch_source.sh`; `kkce-kg-poc/Stage4/lane_ops/autocommit.py:118-123` | A10e-12 |
| After any sync | `docs/KG_PIPELINE.md`, `docs/STAGE4_LINKS.md`, `docs/DATA_PIPELINE.md:9`, `scripts/kg/raw_census.json` stay one build behind | `scripts/ops/sync_source.sh` | A10e-11 |
| Personal data or unwanted text inside a mirrored file | copied as it is (no content check) | reported by A8b-02 / A8b-24, A1a-15 | — |

**Measured: files added (A) and modified (M) per source commit under the two mirrored paths** (no deletion in the
history held): stage 3 — `b25a86038` 1,569 A, 3 M. Stage 4 — `4dae31fe7` 44 A · `4e46cc2a8` 21 A · `1bca1210a`
3,990 A · `ab68de505` 3,992 A · `34369b92f` 3,992 A · `eacd82a0a` 5,844 A, 30 M · `b25a86038` 20 A (quarantine) ·
`9ad65737b` 599 A · `1698ba18e` 404 A · `d0915a772` 461 A, 475 M · `f82838465` 435 A · `d844a559b` 224 A ·
`9064b3173` 7,556 A · `070746e9f` 95 A · `d00a6bf3f` 229 A · `808be4f7b` 384 A · `654cc65d9` 291 A · `908938fcd`
104 A · `ecd09d5ef` 93 A · `91605b9aa` 258 A, 19,755 M · `93bab6a9c` 272 A, 20,301 M · `1b0752a0a` 684 A ·
`c8c5ebe3a` 653 A · `960bd100c` 20,301 M · `24504c1fb` 8 A.

**Measured: size of the mirrored set over time** (sum of file bytes, `_*` folders left out):

| Source commit (date) | Stage 3 | Stage 4 |
|---|---|---|
| `267914ba0` (7 Sep 2026) | 31,139 files, 652 MB | 20,293 files, 1.97 GB |
| `1b0752a0a` (14 Sep) | same | 21,638 files, 2.16 GB |
| `070746e9f` (24 Sep) | same | 23,364 files, 2.39 GB |
| `9064b3173` (18 Oct) | same | 30,920 files, 3.38 GB |
| `9ad65737b` (23 Oct) | same | 33,050 files, 3.71 GB |
| `eacd82a0a` (5 Dec) | 32,705 files, 675 MB | 38,894 files, 4.38 GB |
| `1bca1210a` (5 Dec) | same | 50,868 files, 5.96 GB |
| `4dae31fe7` (6 Dec) | same | 50,933 files, 5.96 GB |

Stage 4 tripled in three months; growth comes in bursts (about 170 files a day in September, 430 a day in October,
17,818 files and 2.25 GB within one day in December). Still to come by upstream's figures: 44 letters, songs
(1,731 chunks, about 0.2–0.3 GB), pastimes (21,195 episodes, about 2.4–3.9 GB, plus 15,810 stage 3 files) —
inference from today's average file sizes (letters 115 KB, prose chunks 183 KB). In the app's repository one pack
of 884 MiB holds everything in a shallow clone of 50 commits (about 8 to 1); the last small sync added 70 MB of
files and 2.9 MB to the pack. Largest mirrored file 0.98 MB (stage 3) and 0.52 MB (stage 4); the largest directory
holds 22,949 files. **Inference:** Git hosting stays workable by size through the next two collections (a pack of
roughly 1.3–1.5 GB); the reasons to move the data earlier are the public repository beside a locked site, serving
an application from GitHub's raw file service, and history that only grows (A10e-20).
