# Optional sign-in and sync — connecting Lovable Cloud / Supabase

Vāṇī Atlas works **fully without login**. Reading time, streaks, bookmarks, notes and reading progress are kept in the
visitor's own browser. Connecting Supabase only adds an *optional* account so the same data follows a reader across devices.

Nothing in the code has to change: as soon as the two environment variables below exist at build time, the header shows
**Sign in**, `/login` offers email magic-link and Google, and the tracker starts syncing. Remove them and the site goes back
to local-only.

| Piece | Where |
|---|---|
| Client (created only when configured) | `src/features/me/supabase.ts` |
| Sync logic | `src/features/me/sync.ts` |
| Database schema, RLS, RPCs | `supabase/migrations/0001_init.sql` |
| Env template | `.env.example` |

> Menu names in Lovable and Supabase change from time to time. The steps below describe *what* to do; if a label has moved,
> look for the nearest equivalent.

---

## 1. Create the backend

**Option A — Lovable Cloud (simplest).** In the Lovable project open the **Cloud** tab and enable Lovable Cloud (or ask in
chat: "enable Lovable Cloud"). Lovable provisions a Supabase-backed database and auth for the project and writes the
connection variables for you (step 3).

**Option B — your own Supabase project.** Create a project at supabase.com, then in Lovable connect it through the
**Supabase** integration (Project settings → Integrations). Use this if BBT wants to own the database and its backups directly.

## 2. Run the migration

Run the whole of `supabase/migrations/0001_init.sql` once. It is idempotent (safe to re-run).

- Lovable Cloud: ask Lovable to "run the SQL migration in `supabase/migrations/0001_init.sql`", or paste the file into the
  Cloud → Database SQL runner.
- Own Supabase project: Supabase dashboard → **SQL Editor** → paste → **Run**; or with the CLI: `supabase link --project-ref <ref>`
  then `supabase db push`.

It creates:

| Table | Columns | Purpose |
|---|---|---|
| `profiles` | `id` (= `auth.users.id`), `display_name`, `daily_goal_minutes`, `created_at` | one row per reader, created automatically on signup by the `on_auth_user_created` trigger |
| `reading_time` | `user_id`, `day`, `section`, `seconds`, `updated_at` — PK `(user_id, day, section)` | seconds of active reading per local day and site section |
| `saved_items` | `user_id`, `kind`, `item_id`, `title`, `href`, `note`, `saved_at` — PK `(user_id, kind, item_id)` | bookmarks and private notes |
| `reading_progress` | `user_id`, `book`, `items` (jsonb array), `updated_at` — PK `(user_id, book)` | ids of verses / chapters / talks / letters opened |

and four functions callable by signed-in users: `upsert_reading_time(p_day, p_section, p_seconds)` and
`upsert_reading_time_batch(p_rows jsonb)` (both keep `greatest(existing, new)`, so two devices can never lower a total),
`merge_reading_progress(p_book, p_items)` (set union) and `delete_my_data()`.

**Row Level Security is enabled on every table.** Each has select / insert / update / delete policies restricted to
`auth.uid() = user_id` (`= id` for `profiles`) for the `authenticated` role; the `anon` role has no access at all.
The functions are `security invoker`, so they are subject to the same policies.

Check afterwards (SQL editor):

```sql
select tablename, rowsecurity from pg_tables where schemaname = 'public'
  and tablename in ('profiles','reading_time','saved_items','reading_progress');   -- rowsecurity must be true on all four
select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;   -- 16 policies
```

## 3. Environment variables

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | the project URL, `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | the **publishable** (formerly "anon") key |
| `VITE_SUPABASE_ANON_KEY` | accepted as a fallback name for the same key |

- Lovable Cloud normally writes `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` into the project's `.env`
  itself — just confirm they are there.
- Own project: Supabase dashboard → **Project Settings → API** (or **API Keys**) → copy the URL and the publishable/anon key.
- Local development: copy `.env.example` to `.env` and fill the two values.

These are `VITE_` variables, so they are baked in **at build time**: rebuild / republish after changing them.
The publishable key is designed to be public — RLS is what protects the data. **Never** put the `service_role` / secret key
in a `VITE_` variable or anywhere in this repository.

## 4. Sign-in methods

**Email magic link** (`signInWithOtp`) — works as soon as the Email provider is on (the default). The built-in mail sender is
rate-limited and meant for testing; for a public launch configure custom SMTP (Supabase → Authentication → Emails / SMTP).

**Google** (`signInWithOAuth({ provider: 'google' })`):

- Lovable Cloud: Cloud → Users → Auth settings → enable **Google**. Lovable's managed Google sign-in needs no keys; you can
  also supply your own OAuth client there so the consent screen shows "Vāṇī Atlas".
- Own project: Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* (type **Web application**).
  - Authorised JavaScript origins: your site origin(s), e.g. `https://<your-domain>`
  - Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`

  Then Supabase → **Authentication → Providers → Google** → enable, paste the Client ID and Client secret.

If Google is not enabled, the Google button simply reports the provider error; email sign-in is unaffected.

## 5. Redirect URLs

The app sends people back to **`<origin>/me`** after either sign-in method. In Supabase → **Authentication → URL
Configuration**:

- **Site URL**: the production origin, e.g. `https://<your-domain>`
- **Redirect URLs** — add every origin the site is served from, each with `/me` (or a `/**` wildcard):
  - `https://<your-domain>/me`
  - `https://<project>.lovable.app/me` (published Lovable URL)
  - the Lovable preview URL of the project, `/me`
  - `http://localhost:8080/me` (local `npm run dev`)

A redirect to an origin that is not listed silently falls back to the Site URL — that is the usual cause of "I clicked the
link and ended up signed out on the wrong site".

## 6. Verify

1. Rebuild; the header shows **Sign in**, and `/login` shows the form instead of "Not configured yet".
2. Sign in by email → you land on `/me`, the account bar says "Synced across your devices".
3. Read for a minute, then look at `reading_time` in the table editor: one row per section for today.
4. Sign in on a second browser → the same history, bookmarks and notes appear (local history made *before* sign-in is merged in).
5. As a second user, confirm you cannot see the first user's rows (RLS).

---

## What is stored

| Data | Local (`localStorage`) | Account (only when signed in) |
|---|---|---|
| Seconds of **active** reading per day and section (scriptures, books, talks, qa, letters, explore, other) | `vani-time` | `reading_time` |
| Daily goal (minutes) | `vani-time` | `profiles.daily_goal_minutes` |
| Time per recently read page (title, href) — "Recently read" | `vani-time` | *not uploaded* |
| Bookmarks and private notes | `vani-saved` | `saved_items` |
| Ids of verses / chapters / talks / letters opened | `vani-progress` | `reading_progress` |
| Last page read ("Continue reading") | `vani-last` | *not uploaded* |
| Which books were saved for offline | `vani-offline` (+ Cache Storage) | *not uploaded* |
| Name / email / avatar | — | Supabase Auth (`auth.users`), `profiles.display_name` |

"Active" means: the tab is visible and there was a scroll, key press, pointer movement or touch in the last 60 seconds.
Time is counted in 5-second steps. The dashboard (`/me`) and `/login` themselves are not counted.

How sync behaves: every ~60 s and when the tab is hidden or closed, the changed days are sent through
`upsert_reading_time_batch`; the account is read on sign-in and about every 10 minutes. Per day and section the larger of
"this device" and "the account" wins, so totals only ever grow and several devices never erase each other. (Reading on two
devices *at the same moment* counts once, not twice.) Bookmarks: local edits and removals are pushed first, then the
account's list is adopted. Progress is merged as a set union.

## Privacy statement (suggested wording for the site)

> Vāṇī Atlas does not require an account and does not use advertising or analytics trackers. To show your reading time,
> streak, progress, bookmarks and notes, the site records them **in your own browser**. Nothing leaves your device unless
> you choose to sign in. If you sign in, a copy of that record — together with your name and email address from the
> sign-in provider — is stored in our database so it can follow you across devices. It is protected by row-level security:
> only your own signed-in session can read or change it. We do not sell or share it, and it is not used for profiling.
> You can erase everything at any time with **Delete my data** on the *My Atlas* page, which clears this device and every
> row of your account (reading time, bookmarks, notes, progress). Each other device keeps its own local copy until you
> delete it there as well or clear that browser's site data.

Notes for the operator:

- **Delete my data** removes the rows but keeps the login. To remove the login itself, delete the user in
  Authentication → Users; the tables cascade (`on delete cascade`).
- Supabase stores sign-in metadata (email, provider id, last sign-in, IP in auth logs) as part of Auth; mention the hosting
  region and retention in the site's formal privacy policy if one is required.

## Offline / PWA (no configuration needed)

`public/sw.js` is registered in production builds only. It never precaches the corpus. It keeps the app code (hashed
assets, fonts), refreshes `/index/**` in the background, and keeps the ~300 most recently opened corpus files so recent
reading works offline. "Save this book for offline" on `/me` stores Bhagavad-gītā, Śrī Īśopaniṣad or The Nectar of
Instruction whole in a separate cache. Supabase requests are never cached. The service worker only handles same-origin
files, so offline reading needs the default `/index` and `/corpus/stage3` locations (not a CDN override).
