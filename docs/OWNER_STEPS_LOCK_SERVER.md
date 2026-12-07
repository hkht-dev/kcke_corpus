# Owner steps — the server lock, the data and the database (audit, December 2026)

What only the owner can do, prepared by the audit package *lock-server*. Each section says what to do, in order, and
how to check it. **Nothing in this file has been done on the live site yet.** Secrets go into Lovable (Project
Settings → Secrets) only — never into a chat, a file or a message.

| § | What | Findings | Needs |
|---|---|---|---|
| 1 | Make the data repository private | A8b-01 (critical) | GitHub + Lovable |
| 2 | Apply the database update 0005 | A7b-14, A8a-07, A8a-12, A8a-13, A8b-13 | Lovable (database) |
| 3 | Decide how long unanswered requests are kept | A8b-13 | a decision |
| 4 | Protect the e-mail sign-in form | A8a-09 | a decision, then Lovable |
| 5 | Look at the link-preview picture | O-03 | a browser |
| 6 | Two things only the host can change | O-04, A15-15 | Lovable chat |

Release note for the next release (already in the code, nothing to do): **the server lock now fails closed.** It is on
unless `VANI_REQUIRE_ACCESS=0` is set on purpose (and stays on even then while `GITHUB_DATA_TOKEN` is set); a missing
or blank database setting no longer opens the data. On Lovable all three settings come from Lovable Cloud, so nothing
changes for readers. `GET /api/access/session` must keep answering `"enforced":true,"ready":true`.
Also in the next release (nothing to do but the look in §5): every page, not only the home page, names its own
neutral preview picture (§5); the attempt limit counts only tokens the login service refused, and an IPv6 network
(/64) as one address; a `VANI_ACCESS_SECRET` shorter than 32 characters is ignored and the server log says so once
(never the value); kept copies of data files from earlier releases are no longer used (the first requests after the
release fetch the data afresh — a moment slower, once).

---

## 1. Make the data repository private (owner decision 1) — A8b-01

Today the whole library (about 130,000 files, 1 GB) can be read by anyone on GitHub, whatever the site's lock says.

1. GitHub → Settings → Developer settings → Fine-grained personal access token: resource owner **hkht-dev**,
   repository access **only hkht-dev/kcke_corpus**, permission **Contents: Read-only**, nothing else. Note its expiry
   date (a reminder before it expires: the site stops loading data on that day).
2. Lovable → Project Settings → Secrets: add `GITHUB_DATA_TOKEN` = that token. Re-publish. While it is set the lock
   cannot be switched off.
3. While the repository is still public: sign in as an approved reader, open a verse with a hard reload, run a search.
   `https://<site>/api/access/session` must say `"enforced":true,"ready":true`. If pages stop loading, remove the
   secret again and look at the Lovable server log (lines starting `[data-proxy]`).
4. Look at the repository's fork list (public forks stay public). Then GitHub → hkht-dev/kcke_corpus → Settings →
   Change visibility → **Private**.
5. From a private browser window:
   `https://raw.githubusercontent.com/hkht-dev/kcke_corpus/claude/kind-dirac-nvp8a3/public/index/manifest.json`
   must answer **404**, and the signed-in check of step 3 must still work. If it does not: make the repository public
   again at once and check the token (the log then says `[data-proxy] the data repository answered 404 … token set: yes`).
6. Treat what was public since 5 December 2026 as already copied.

Prepared and tested: the data proxy sends the token only to `raw.githubusercontent.com` (`Authorization: Bearer …`),
never to the browser; tested end to end against a stand-in of GitHub that answers 404 without the right token
(`scripts/release/test_server_lock.sh`, group "a private data repository"). Not tested: the real GitHub with a real
token — step 3 is that test.

## 2. Apply the database update 0005 — A7b-14, A8a-07, A8a-12, A8a-13, A8b-13

The file: **`docs/owner/0005_lock_rules.sql`**. What it changes:

- only **approved** readers can add or change reading time, bookmarks, reading progress and highlights (a waiting or
  blocked account could fill the database before); everyone can still read and delete their own rows;
- size limits on those rows (text lengths, at most 10,000 bookmarks, 20,000 highlights and 1,000 progress lists per
  account, reading days from 2020 to tomorrow); rows already stored are not touched;
- reading time on songs and knowledge pages is accepted (the site already sends it; until now it waited on the device);
- `has_role()` no longer tells a signed-in person whether *someone else* is an administrator;
- restoring access keeps the reason written when the person was blocked;
- two administrators acting at the same moment can no longer leave the library without an administrator, and the
  last administrator cannot be removed or leave;
- new: `delete_my_account()` (a person removes their own account, request and every row — also while waiting, which
  withdraws the request), `admin_remove_person(user)`, `admin_remove_old_requests(days)`; the address of a removed
  person is blanked in the history and taken off the allow-list;
- "Delete my data" also clears the name the sign-up stored in the profile.

Tested: `bash supabase/tests/test_rules.sh` — every migration twice, made-up people, 119 checks on a throwaway
PostgreSQL 16, **119 passed** (6 Dec, 08:52 UTC); the same checks on 0001–0004 alone fail 61 times (the faults the audit found,
among them "two administrators remove each other → 0 administrators").

Order rule: the files apply in order, 0001 to the newest. If an older file is ever run again (0001–0004), run every
later file again, in order, 0005 last: 0003 run again on its own puts back its older `has_role` (any signed-in person
could again ask who is an administrator) and its older administrator functions (the test shows both, and that 0004
and 0005 run again restore everything exactly). The files in `supabase/tests/` are never run on the database: they
are for a throwaway test server and stop at once anywhere else.

Steps:

1. Lovable → the project → chat: *"Apply the following SQL unchanged as a new database migration."* and paste the
   whole file. (Or the database view's SQL editor: paste, run.) It must finish without an error.
2. In the database view's SQL editor, check:
   ```sql
   select count(*) from pg_policies where schemaname = 'public' and permissive = 'RESTRICTIVE';   -- 8
   select pg_get_constraintdef(oid) from pg_constraint where conname = 'reading_time_section_check'; -- names songs, knowledge
   select count(*) as administrators from public.user_roles where role = 'admin';                 -- as before, at least 1
   select has_table_privilege(pg_get_userbyid(p.proowner), 'auth.users', 'DELETE') as may_remove
     from pg_proc p where p.proname = 'access_forget';                                             -- true
   ```
   If `may_remove` is false, "Delete my account" and "Remove this person" will answer an error (nothing else is
   affected): tell the coordinator.
3. Sign in as an approved reader: save a bookmark, reload — it is still there. Sign in as administrator:
   `/admin/access` lists the people as before.
4. Then the coordinator moves the file to `supabase/migrations/0005_lock_rules.sql`, updates
   `docs/LOVABLE_SUPABASE.md` §8 (five files; six policies on four personal tables) and §9 (waiting and blocked
   people can no longer store reading data; delete my account), and tells the packages *gate-client* and *me-page*
   that the new buttons may be shown (requests `gate-client--lock-server--A8b-13`, `me-page--lock-server--A8b-13`).

If something goes wrong after applying, the approval rule alone can be taken back without touching anything else:
`drop policy "<table>: approved readers add" on public.<table>;` and the same for `"<table>: approved readers change"`,
for the tables reading_time, saved_items, reading_progress and highlights.

## 3. Decide how long unanswered requests are kept — A8b-13

A request nobody answers stays for ever today, with the e-mail address. Decide a period (for example 90 days). With
§2 applied an administrator can remove them (`admin_remove_old_requests(90)`, at least 30 days; a button on
`/admin/access` is requested from gate-client). Then the period should be stated where people read about their data
(the waiting screen and `/me`; docs/LOVABLE_SUPABASE.md §9) — tell the coordinator the number of days.

## 4. Protect the e-mail sign-in form — A8a-09

Anyone can make the sign-in form send e-mails to any address and use up the login service's hourly e-mail allowance.
The server now slows down made-up sign-in tokens (30 refused by the login service a minute per address; an IPv6
network counts as one address), but only the login service can protect the e-mail form itself. Choose one:

- **(a) CAPTCHA** in the Lovable Cloud authentication settings. Careful: once it is on, every e-mail sign-in without a
  CAPTCHA answer fails, so the sign-in page must show the CAPTCHA first (a gate-client change). Order: the change is
  built and released, then the setting is switched on.
- **(b) Sign-in links only for people who already have an account**: no new accounts by e-mail; Google sign-in is
  unaffected. A gate-client change only (`shouldCreateUser: false`, with the same neutral message whatever the
  address), no setting. Know what it costs: a stranger can then ask for access only with Google, and so can a person
  you pre-approved who has never signed in (the login service knows only accounts, not the allow-list) — they sign in
  with Google the first time, or you send the e-mail invitation from the Lovable Cloud user list.

To choose: tell the next session "A8a-09: (a)" or "A8a-09: (b)". (a) also needs the CAPTCHA provider's site key (not a
secret) from you; the session then builds the sign-in change, both lock suites run, and you switch the setting on after
that release. Checked 7 Dec 2026: nothing else is left in the code — the server's attempt limit is in place and tested.

Also look at the e-mail rate limit in the authentication settings and keep it low.

## 5. Look at the link-preview picture — O-03

The live home page carries a preview picture that the host injects: the project's latest screenshot, stored on a
public address. Open the page source of the site, find `og:image`, open that address once and look at it. If it
shows a page of the library, treat that picture as public (link previews in chats have shown it). If Lovable's
project settings offer a social preview / share image, set a neutral one or remove it.

Prepared in the code: from the next release **every** page names its own preview picture — the app icon, which every
visitor already receives — by its full address, with `twitter:card` = `summary`, so the host has nothing to inject.
That matters most for deep links (members paste links to verses and talks), and it holds for the page a raw data link
answers without a pass too. Nothing else is said: title "Vāṇī Atlas", description "A private library, by invitation."
(`lovable/overlay/src/vani/public-head.ts`, used by `src/routes/__root.tsx`, `src/routes/index.tsx` and the server
lock's refusal page; the server lock suite checks `/`, a verse, a letter that does not exist and an unknown address.)

After the release, open the page source of the home page **and** of a deep link, for example
`view-source:https://vani-atlas.lovable.app/verse/BG_2_13`. Each must show exactly one `og:image`, =
`https://vani-atlas.lovable.app/icons/icon-512.png`, `twitter:card` = `summary`, the title and description above,
and nothing about what is inside. (A chat may keep showing an old preview of a link it has seen before for a while.)

## 6. Two things only the host can change — O-04, A15-15

Both are small and harmless to the lock; they need Lovable because the files involved are written by Lovable.

- The host serves three build files the browser never needs: `/package.json`, `/package-lock.json`, `/nitro.json`
  (build date, framework version; no secrets). Ask in Lovable's chat whether they can be left out of the published
  files. (The Pagefind files the site does not use already need a pass since this audit.)
- An address with a damaged percent sign (`/verse/%E0%A4%A`, a link cut inside a diacritic) is answered with a bare
  `400 {"error":true,…}` instead of the library's not-found page (reproduced on a local build). The fix belongs in the
  Lovable project's own `src/server.ts`. Ask Lovable in chat: *"In src/server.ts, when the server answers 400 to a
  request that accepts text/html and whose path cannot be percent-decoded, answer instead with the app's page for
  `/not-found` and status 404."*
