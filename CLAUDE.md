# Vāṇī Atlas — read this first

This repository is **Vāṇī Atlas**: a private, invitation-only online library of Śrīla Prabhupāda's teachings (verses,
talks, letters, books, songs, and an AI-extracted knowledge layer), published on Lovable behind a sign-in lock.

**Start every session with `HANDOFF.md`** (repository root). It holds the owner's standing instructions, where
everything is, how to release and publish, what is live, what is being built, what is not done, and the session log.
Then `docs/FEATURE_TRACKER.md` (every feature and how far it is built) and `docs/STATUS_REPORT.md` (done / not done /
next). Builders read `docs/BUILD_BRIEF.md` and `docs/DESIGN_RULES.md`.

## Rules that are never broken
1. **Never alter, move or delete anything under `public/corpus/stage3/` or `data/stage4/`.** They are byte-for-byte
   mirrors of `zelarhq/kkce-kg-poc` (`data/stage3`, `data/stage4`). New source content comes in only through
   `scripts/ops/sync_source.sh` (which uses `scripts/sync_corpus.sh` and verifies the mirrors).
2. **Never push to `zelarhq/kkce-kg-poc`** (the source; read only) and never connect it to Lovable. Only this
   repository's app (through `hkht-dev/v-atlas`) is published.
3. **The site stays locked**: only readers an administrator approved may see anything; the server refuses data
   without an access pass. Never weaken the lock, the gate files (`src/features/me/{AccessGate,Landing,access,pass,
   accessAdmin,AdminAccessPage,supabaseClient}`), `lovable/overlay/src/vani/server/**` or `supabase/**` without
   running both lock suites (`scripts/release/`, done by every release). The sign-in page, and everything a visitor
   who is not let in can read (page title, description, link previews, install manifest), say nothing about what is
   inside — no description, figures or lists (owner's decision, 6 Dec 2026; members see all of it once inside).
4. **Privacy and secrets**: never commit or send an e-mail address, key, token or password. Secrets live in Lovable
   (Project Settings → Secrets) and are added by the owner, never pasted into a chat.
5. **Git**: never force-push; never rewrite published history; no pull request unless the owner asks. This
   repository has **one** branch, `claude/compassionate-bohr-3mtvzb` — every earlier branch was merged into it on 7 Dec 2026 (see HANDOFF.md
   §2 if your session is given another branch: merge from this one, push, never force). In `hkht-dev/v-atlas` push only normal commits to `main`; do not add `supabase/migrations/` or `drizzle/`
   there and do not edit files Lovable generates.
6. Generated data (`public/index`, `public/kg`, `public/pagefind`) is changed only by its generator scripts.
7. Wording: sacred literature — plain, respectful, exact; diacritics as in the data; never present AI-extracted text
   as a quotation; knowledge-layer content always carries "AI-extracted, pending review" (`<KgNotice/>`).

## Keep the record
Everything built, released or decided is recorded **in this repository**: the session log in `HANDOFF.md` (append
an entry at every release and whenever work starts or stops), the feature rows in `docs/FEATURE_TRACKER.md`, and the
report in `docs/STATUS_REPORT.md`. A new session — even on another account — must be able to continue from these
files alone.
