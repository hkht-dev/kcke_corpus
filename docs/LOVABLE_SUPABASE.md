# The private library — sign-in, approval and the server lock (Lovable Cloud / Supabase)

Vāṇī Atlas on Lovable is a **private library**. Nobody sees any of it until they have signed in **and** an administrator
has approved their account. Signing in is also how a new person asks for access. There is no price list and no
self-service: every reader is let in by a person, or by a list of addresses approved in advance.

This guide has two readers:

- **Owner and administrators** — sections 1–4: what each person sees, who the first administrator is, how to approve and block.
- **Developer** — sections 5–13: the server lock, the settings, the database, what was tested and what was not.

| Piece | Where |
|---|---|
| Browser gate: landing page, waiting / blocked / "cannot verify" screens | `src/features/me/AccessGate.tsx`, `Landing.tsx`, `access.ts` |
| Access page for administrators, `/admin/access` | `src/features/me/AdminAccessPage.tsx`, `accessAdmin.ts` |
| Data pass, browser half | `src/features/me/pass.ts` |
| Server lock (exists only in the Lovable deployment) | `lovable/overlay/src/vani/server/access.ts`, `lovable/overlay/src/routes/api/access/session.ts`, called from `lovable/overlay/src/vani/server/data-proxy.ts` |
| The one database client | `src/features/me/supabaseClient.ts` — on Lovable replaced by `lovable/overlay/src/features/me/supabaseClient.ts`, which hands out Lovable's own client. Nothing else in `src/**` may call `createClient`. |
| Database schema | `supabase/migrations/0001…0004` (section 8) |
| Settings | `.env.example` (browser side), `lovable/overlay/.env.example` (server side) |
| Syncing the app to Lovable and publishing | `docs/LOVABLE_DEPLOY.md` |

> Menu names in Lovable change from time to time. This guide says *what* to do; where a label has moved, look for the
> nearest equivalent. The Lovable paths given here were taken from Lovable's documentation, not clicked through in this project.

---

## 1. What each person sees

| Who | What they see | What they can do |
|---|---|---|
| **Visitor** — not signed in | The sign-in page, on every address of the site: the name of the library, the sign-in card and three steps under "How you get in". By the owner's decision (6 December 2026) it says nothing about what is inside — no description, no figures, no list of what members find; the page title, the description and the link preview are just as plain. Nothing of the library itself is loaded — no page, no text file. | Sign in with **Continue with Google** or **Email me a sign-in link**. That is also the request for access. |
| **Waiting person** — signed in, nobody has decided yet | "**Your request has been received**", the address they signed in with, and when the page last checked. It asks again by itself every half minute and opens the library the moment someone approves. | **Check again**, or **Sign out** to use another address. |
| **Approved reader** | The whole library. *My Atlas* (`/me`) shows "Member" beside the name. | Read. Reading time, bookmarks, notes, highlights and progress follow them across devices. **Sign out** is on `/me`. |
| **Administrator** | Everything a reader sees, plus a shield in the header with the number of people waiting, and the page **Access** (`/admin/access`). `/me` shows "Administrator" and **Manage access**. | Approve, block, pre-approve addresses, appoint other administrators (section 3). |
| **Blocked person** | "**Access is switched off for this account**". | Check again, Sign out. |
| **Anyone, when the check itself fails** | "**Cannot verify your access right now**" — the database or the access server did not answer. The page tries again by itself. | **Retry**, Sign out. |

Good to know:

- A link into the library that a visitor opened (a verse, say) is remembered on that device for two hours and opened once they are in.
- A passage embedded on another website (`/embed/…`) shows a short notice instead: "This passage belongs to a private
  library. Members can read it after signing in."
- The site never opens "from memory": every page load asks the server first. The one exception is a device **without a
  connection**: it opens what is kept on that device — the pages that reader opened recently (about the last 300) and
  the books saved whole from the dashboard — if the last successful check on that device is less than 30 days old.
- The texts kept on a device leave it together with the right to read. Signing out, and every check that finds the
  reader signed out, waiting or blocked, removes them from the device; and while there is a connection, a visitor
  who is not let in is answered by the server (with its refusal), never from those kept texts. A device that has no
  connection cannot be told about a block: it goes on opening what it holds until it connects again — 30 days at
  most — and is cleaned at that first check.
- Signing out is for **that device only**. It sends a last sync, removes from the device the texts kept for faster and
  offline reading and — once it is safely in the account — the device's copy of the personal record, and returns to the
  landing page. Anything that could not be synced stays on the device and is later sent for the same account only.

How quickly a decision takes effect:

| Decision | Takes effect |
|---|---|
| Approve | within half a minute on an open waiting page, or at once with **Check again** |
| Block | an open page closes within about five minutes: it re-checks every five minutes, whenever its tab comes to the front, and whenever a data request is refused. At that moment the texts kept on that device for reading are removed. The data pass that browser already holds (section 5) cannot be called back; it runs out after 15 minutes at most. |
| Make or remove an administrator | at that person's next check — within five minutes, or on reload |
| Sign out | at once, on that device |

---

## 2. The first administrator

**The rule.** While no administrator has *ever* existed, the **first person who signs in with a confirmed email address
becomes administrator and approved reader** — once. After that the rule never fires again by itself, not even if every
administrator is removed later.

- "Confirmed" means: signed in with Google (Google vouches for the address), or opened the sign-in link that was sent to
  the address. Asking for a link is not enough.
- If the list of pre-approved addresses (section 3, **Emails**) is **not empty** at that moment, only an address on that
  list can take the seat. Everybody else waits like any newcomer.
- The History tab records it as "… became the first administrator".

**State since 5 December 2026, 19:34 UTC: the seat is taken by the owner.** The owner signed in on the published site
with Google and became the first administrator and an approved reader. At 20:07 the live database held exactly that one
account (Google sign-in, confirmed, approved, administrator); no request was waiting and the pre-approved list was empty
(the coordinator's reading of the live database, recorded in `HANDOFF.md` §1 and tracker row 16.1 without the address).
The rule has fired and will not fire again by itself. To see the state at any time: `/admin/access` shows the number of
**Administrators**, and the last statement under "Check a database against the files" (section 8) counts them.

**Next:** appoint a second administrator (section 3, **Make admin**). An administrator cannot change their own role or
access, so while there is only one, the role cannot be handed over without the database (blocks B and C below).

**On a database where the seat is free** — a new project, or after block C below has re-armed the rule — one of these two:

1. Sign in on the published site yourself **before** the address is given to anyone else. You should land inside the
   library, see the shield in the header, and `/admin/access` should show *Administrators 1*.
2. Or reserve the seat first, then sign in whenever you like. Run this once in Lovable's database view (Cloud →
   Database, which can run SQL — or ask Lovable in chat to run it), with the exact address you will sign in with:

   ```sql
   insert into public.access_allowlist (email, note)
   values (lower('owner@example.org'), 'owner')
   on conflict (email) do nothing;
   ```

   From then on a stranger who signs in first simply waits.

### If the wrong account got there first

**A. Both people are available — no SQL.**

1. The right person signs in on the site. They see the waiting page.
2. The current administrator opens `/admin/access` → **Requests** → **Approve**, then **People** → that person → **Make admin**.
3. The new administrator opens **People** → the first account → **Remove admin** (and **Block**, if that account should
   not read at all).

**B. The right person has signed in, but the first account is not available or not trusted — SQL.** Run it in Lovable's
database view. (The page's own functions cannot be used there: they ask "who is signed in?", and the database view is
nobody. These statements write the tables directly, which the database view is allowed to do.)

Look first:

```sql
select a.email, a.status,
       exists (select 1 from public.user_roles r where r.user_id = a.user_id and r.role = 'admin') as administrator,
       a.requested_at
from public.user_access a
order by a.requested_at;
```

Then hand the role over — change the two addresses in the first lines, nothing else:

```sql
do $$
declare
  new_admin text := lower('right.person@example.org');   -- the address that should hold the role
  old_admin text := lower('wrong.person@example.org');   -- the address that got there first (write null to leave it alone)
  new_id uuid;
  old_id uuid;
begin
  select user_id into new_id from public.user_access where email = new_admin;
  if new_id is null then
    raise exception 'Nobody has signed in as % yet. Ask them to sign in once, then run this again.', new_admin;
  end if;
  if old_admin is not null then
    select user_id into old_id from public.user_access where email = old_admin;
    if old_id is null then
      raise exception 'There is no account with the address %. Nothing was changed.', old_admin;
    end if;
  end if;

  update public.user_access
     set status = 'approved', decided_by = null, decided_at = now(), note = 'Administrator (set by hand)'
   where user_id = new_id;
  insert into public.user_roles (user_id, role) values (new_id, 'admin') on conflict do nothing;
  if found then
    insert into public.access_audit (action, target_user, target_email, detail) values ('set_admin', new_id, new_admin, 'granted');
  end if;

  if old_id is not null and old_id <> new_id then
    delete from public.user_roles where user_id = old_id and role = 'admin';
    if found then
      insert into public.access_audit (action, target_user, target_email, detail) values ('set_admin', old_id, old_admin, 'removed');
    end if;
  end if;
end $$;
```

It makes the right account approved and administrator, takes the role from the first account (which stays an approved
reader), and leaves two lines in History ("The system made … an administrator", "The system removed the administrator
role from …"). If an address is misspelt it stops with a message and changes nothing. Running it twice does no harm.

To shut the first account out as well:

```sql
update public.user_access
   set status = 'blocked', decided_at = now(), note = 'Blocked by hand'
 where email = lower('wrong.person@example.org');
delete from public.user_roles
 where user_id in (select user_id from public.user_access where email = lower('wrong.person@example.org'));
```

**C. The right person has not signed in yet — free the seat again and reserve it for one address.**

```sql
do $$
declare
  owner_email text := lower('right.person@example.org');   -- the only address that may take the seat
  others int;
begin
  if exists (select 1 from public.user_access where email = owner_email) then
    raise exception '% has already signed in. Use the first block (hand the role over) instead. Nothing was changed.', owner_email;
  end if;
  select count(*) into others from public.access_allowlist where email <> owner_email;
  if others > 0 then
    raise exception 'The pre-approved list holds % other address(es), and any of them could take the seat. Remove them first (they can be added again afterwards). Nothing was changed.', others;
  end if;

  insert into public.access_allowlist (email, note) values (owner_email, 'owner') on conflict (email) do nothing;

  insert into public.access_audit (action, target_user, target_email, detail)
  select 'set_admin', a.user_id, a.email, 'removed'
    from public.user_roles r join public.user_access a on a.user_id = r.user_id
   where r.role = 'admin';
  delete from public.user_roles where role = 'admin';
  delete from public.access_audit where action = 'bootstrap_admin';
end $$;
```

What it does: removes the role from every administrator (they stay approved readers; block the first account with the
statement above if needed), and re-arms the first-administrator rule so that only `owner_email` can take the seat.
Until that person signs in **there is no administrator**: readers who were approved keep reading, newcomers wait.
It refuses to run while other pre-approved addresses exist, because any of them could take the seat.

Every statement in this section was run, exactly as printed here, on a scratch PostgreSQL 16 database carrying the
four migration files (5 December 2026), including the refusals. None of them has been run on the live database.

---

## 3. Approving, blocking, pre-approving, making administrators — `/admin/access`

Administrators reach the page through the shield in the header (it shows how many people are waiting) or **Manage
access** on `/me`. Everybody else who opens the address reads "Administrators only".

At the top: four numbers (**Waiting**, **Approved**, **Blocked**, **Administrators**), the server-lock line (section 5)
and four tabs.

| Tab | What it is for |
|---|---|
| **Requests** | The people who are waiting. **Approve** lets a person in; **Block** refuses them. New requests appear by themselves. |
| **People** | Everybody who has ever signed in. Filter by *All / Approved / Waiting / Blocked / Admins*, search by address or note. For a waiting person: **Approve** / **Block**. For an approved person: **Make admin** / **Remove admin**, **Block** (asks first; a reason can be noted, only administrators see it). For a blocked person: **Restore access**. |
| **Emails** | Addresses approved **in advance**. Paste one or many (commas, spaces or new lines), with an optional note such as "Sunday study group". A listed person is let in the moment they sign in with that address; someone already waiting with it is approved at once. Taking an address off the list later does **not** take away access already given — block the person for that. |
| **History** | Every request and every decision, with who made it and when. It cannot be edited from the site. |

Rules the database enforces, whatever a browser sends:

- Only administrators can use these functions. A reader's browser can read its own status and nothing else, and cannot
  write to the access tables at all.
- An administrator cannot change **their own** access or role. So the page can never leave the library without an
  administrator — the last one cannot remove or block themselves.
- Only approved people can be administrators. Blocking an administrator also removes the role.
- A pre-approved address only counts once the person has proved it is theirs (Google, or the emailed link).
- **Restore access** approves the person again; the reason noted for the block disappears from their row (History keeps it).

---

## 4. Signing in, and four settings that must stay as they are

**Google** is the recommended way and the first button. On Lovable it is Lovable's managed Google sign-in: no keys to
create, switched on for this project on 5 December 2026. The app finds it by itself.

**Email link** needs no password: the site sends one link, and opening it signs the person in and proves the address.

- **The mailer limit.** Lovable's built-in email sends only a limited number of sign-in emails per hour for the whole
  project. Once it is used up nobody gets a link until the hour is over, and the sign-in panel says: "The site has sent
  all the sign-in emails it may send this hour. Use Google if it is offered, or try again in a while." The limit is
  shown — and can be changed — in Lovable's user settings (at the time of writing: Users → Settings → Email → Advanced,
  "Rate limit for sending emails"). It was **not measured** for this project. The sign-in panel warns visitors that only
  a few emails per hour can be sent. **Google does not use email and is the reliable path.**
- A link works once and expires. A mail program that opens links to scan them can use it up; the person then reads
  "That sign-in link has expired or was already used" and asks for a new one, or uses Google.

Four settings in Lovable (Users → Settings; older versions: Cloud → Users → Auth settings) carry the whole model:

1. **Keep email confirmation ON. Never switch on auto-confirm.** The first-administrator rule and the pre-approved list
   both go by address, so an address must be proven. The sign-up door of the login service is public whatever our page
   shows; with auto-confirm anyone could register a pre-approved address that has not signed in yet — or take the
   administrator's seat while it is still free — without owning that address.
2. **Never enable anonymous sign-in** ("anonymous users"). An anonymous account is "signed in" without being anybody.
   The automatic rules would never let one in, but each would add a nameless line to Requests and blur the one thing
   the lock relies on: signed in means a known address.
3. **Leave sign-up open** (do not "disable sign-up"). Signing in is how a new person asks. The lock is the approval,
   not the sign-up.
4. **Allowed redirect addresses.** After signing in, people are sent back to the address of the site they started from
   (its root, e.g. `https://<your-domain>`). Every address the site is served from must be allowed there: the published
   Lovable address, a custom domain, the preview. A missing one shows as "I signed in and ended up signed out, or on
   another address".

Never put the `service_role` / secret key into a `VITE_` variable or anywhere in this repository (section 7).

---

## 5. The server lock

A browser can only hide things. The texts are files under `/index`, `/corpus`, `/kg` and `/pagefind`; if the server
handed them to anyone who knows an address, the sign-in page would be decoration. On Lovable those four folders are
served by the data proxy, and the lock stands in front of it.

How it works:

1. The page of a signed-in reader sends `POST /api/access/session` with `Authorization: Bearer <login token>`.
2. The server asks the database **as that person** (`my_access()`), so the answer cannot be forged by the browser.
3. An approved reader receives a **pass**: a signed string that is valid for **15 minutes**. It comes back in the answer
   and as the cookie `vani_pass` (HttpOnly; Secure; SameSite=None; Partitioned).
4. Every request for a data file must carry a valid pass — in the cookie, or in the header `X-Vani-Pass`, which the page
   adds itself to its own data requests. Without one the answer is `401 {"error":"access_required"}`. Only the two
   Pagefind library files are exempt, by exact name: `/pagefind/pagefind.js` and `/pagefind/pagefind-worker.js`
   (open-source code, no corpus text; the page loads them with `import()` and `new Worker()`, which cannot carry the
   header). Every other file under `/pagefind/`, its styles included, needs the pass.
5. The page renews the pass about two minutes before it runs out. Signing out sends `DELETE /api/access/session`,
   which clears the cookie.
6. Guarded answers are sent with `Cache-Control: private`, so only the reader's own browser keeps them.

In an embedded preview some browsers drop the cookie. The page notices (`passNeedsHeader()` in `pass.ts`), relies on the
header alone, and runs the search on the page instead of in a background worker, because a worker cannot send the header.

`POST /api/access/session` answers:

| Answer | Meaning | What the page does |
|---|---|---|
| `200 {ok:true, enforced:true, pass, exp, status:"approved", is_admin}` + cookie | approved: here is a pass | opens the library |
| `200 {ok:true, enforced:false, pass:null, exp:null}` | the lock is off on this host | carries on without a pass |
| `401 {ok:false, reason:"signed_out"}` | no valid login | landing page |
| `403 {ok:false, reason:"pending"}` or `"blocked"` | signed in, not let in | waiting or blocked screen |
| `503 {ok:false, reason:"unavailable", detail}` | the lock is on but cannot check anyone right now: database unreachable or answering oddly, a setting is missing (`detail:"not_configured"`), or 30 refused attempts from one address within a minute already (counted per server instance; `detail:"too_many_attempts"`, `Retry-After: 60`) | "Cannot verify your access right now", retries by itself |
| `404`, `405` or anything that is not JSON | this host has no access server | carries on without a pass — the database still decides who gets in |

`GET /api/access/session` → `{ok, enforced, ready, valid}` (plus `exp` when valid) is the health check:
`enforced` — data needs a pass on this host; `ready` — the lock has everything it needs to check people (older
deployments leave it out; that counts as true); `valid` — this request carries a good pass.

### When the lock is on

| `VANI_REQUIRE_ACCESS` (server) | The lock is |
|---|---|
| not set — the normal case (also `1` or any other value) | **ON, always — and it fails closed.** To check people it needs a signing secret, the database address and its public key; Lovable Cloud provides all three (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). If one of them is missing or blank (a key rotated, Lovable Cloud reconnected, a variable renamed), the lock stays on: data is refused (503, or 401 while passes can still be checked), nobody can open a session ("Cannot verify your access right now"), and the health check says `"ready":false`. Data is never served unguarded because a setting got lost (since the audit build of 6 Dec 2026; before, a missing setting switched the lock off). |
| `0` (also `false`, `off`, `no`) | **OFF** — for a local copy without a login backend. **Ignored while `GITHUB_DATA_TOKEN` is set:** a host that holds the key to a private data repository never serves it unguarded. Never set it on the published site. |

`VANI_ACCESS_SECRET` (server, secret, optional): at least 32 random characters, e.g. from `openssl rand -base64 48`. It
signs the passes. Without it the signing key is derived from `SUPABASE_SERVICE_ROLE_KEY`, so nothing has to be set. A
value shorter than 32 characters is ignored. Changing it makes every pass invalid at once; open pages fetch a new one
within seconds. The service-role key is used for that derivation only — the lock never reads the database with it.

### The status line on `/admin/access`

The page calls `GET /api/access/session` and shows one line. Five wordings:

| Line | Means | What to do |
|---|---|---|
| Green dot: "Server lock on — data files are refused without a pass" | `enforced` and `ready` | Nothing. This is the intended state. |
| Warning box: "**Server lock is on but not fully configured** — nobody can open the data until this is fixed. Ask the developer." | `enforced`, not `ready`: the server has no signing secret or no database address | Check that Lovable Cloud is enabled for the project (it provides the three `SUPABASE_…` values), re-publish. In this state readers are normally stopped earlier, at "Cannot verify your access right now", so this line is rarely seen. |
| Warning box: "**Server lock OFF on this host** — the pages are hidden but the data files are not protected. Ask the developer." | `enforced` is false: `VANI_REQUIRE_ACCESS=0` (a deployment older than the audit build also showed it when the database settings were missing) | Remove `VANI_REQUIRE_ACCESS=0`, re-publish. |
| Grey dot: "This host has no access server (local or static copy)" | there is no `/api/access/session` here | Normal for `npm run dev`. On a public address it means the data is not protected (section 10). |
| Amber dot: "Server lock: could not be checked" + **Retry** | network error, or the server answered with an error | Retry. If it stays, read the server log (lines starting `[access]`). |

While the answer is on its way the line reads "Checking the server lock…".

From a terminal, without signing in:

```bash
curl -s https://<site>/api/access/session
# {"ok":true,"enforced":true,"ready":true,"valid":false}
curl -s -o /dev/null -w '%{http_code}\n' https://<site>/index/books.json
# 401
```

### The two switches must agree

The browser gate (`VITE_REQUIRE_ACCESS`, build time) and the server lock (`VANI_REQUIRE_ACCESS`, server) are separate.

| Browser gate | Server lock | Result |
|---|---|---|
| on | on | the private library — the intended state |
| on | off | pages are hidden, but the data files are open to anyone who knows an address; the status line warns |
| off (`VITE_REQUIRE_ACCESS=0`) | on | broken: no page asks for a pass, so every page fails to load its data |
| off (`VITE_REQUIRE_ACCESS=0`) | off (`VANI_REQUIRE_ACCESS=0`) | an open site with optional sign-in, as before the lock |

---

## 6. The data repository is public today — what the lock does and does not protect

**Plainly: the lock protects the site, not the files on GitHub.** The site reads its texts from the data repository
(`DATA_REPO`; today `hkht-dev/kcke_corpus`, which is also this repository). That repository is **public**. Anyone who
knows where to look can read or download the same files from GitHub without signing in anywhere. Approval on the site
decides who may use the *site*; it does not make the corpus private.

To close that door — in this order, so the site never goes dark in between:

1. On GitHub create a **fine-grained personal access token**: repository access *only* the data repository, permission
   **Contents: Read-only**, nothing else. Note its expiry date: when it expires the site stops loading data.
2. In Lovable add it as the secret **`GITHUB_DATA_TOKEN`** (project settings → Secrets) and re-publish. This is harmless
   while the repository is still public. From now on the lock is on by default on that host even if another setting
   gets lost.
3. Check `/admin/access`: "Server lock on". Check that reading works.
4. Make the repository **private** (GitHub → Settings → Danger Zone → Change visibility). Everything that reads it
   without a login stops working at that moment — other copies of the site, scripts.
5. Check in a private browser window that
   `https://raw.githubusercontent.com/<owner>/<repo>/<branch>/public/index/books.json` now answers 404, and that the
   site still works for a signed-in reader.

What stays true even then:

- Whatever was copied while the repository was public stays copied: clones, downloads, and public forks (they stay
  public when the original turns private). Look at the fork list before step 4.
- Everyone with access to the repository on GitHub can read the files there; the site's approvals do not apply to GitHub.
- An approved reader can keep what they read. The lock decides who may read, not what a reader does afterwards.
- The app's own code — scripts, styles, icons — is sent to every visitor, because the sign-in page needs it. It
  contains book names and menu labels, not the texts. (The six share pictures of an open build, `public/og/`, name the
  collections and are not copied to the published site: `lovable/apply_overlay.mjs` skips that folder.)
- Any other public copy of the site that was built without the lock (section 10) stays open until it is taken down.
- A person who is waiting or blocked still has a login. They can store their own reading record in their own account
  rows, and read nothing of the library.

---

## 7. Settings in one table

| Name | Side | Secret | Set by | Effect |
|---|---|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | browser, build time | no | Lovable Cloud writes them — do not edit or rename | When both exist the site has sign-in and **is locked**. `VITE_SUPABASE_ANON_KEY` is accepted as an older name for the key. |
| `VITE_REQUIRE_ACCESS` | browser, build time | no | leave unset | `0` switches the browser gate off (sign-in becomes optional). See "The two switches must agree". |
| `VITE_GOOGLE_AUTH` | browser, build time | no | leave unset on Lovable | `1` shows "Continue with Google" on a copy that does not run on Lovable and has a Google provider set up by hand in Supabase. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | server | the last one | Lovable Cloud provides them | Let the lock check people and sign passes. |
| `VANI_REQUIRE_ACCESS` | server | no | leave unset | The lock is on unless this is `0`; `0` switches it off, except while `GITHUB_DATA_TOKEN` is set (section 5). |
| `VANI_ACCESS_SECRET` | server | **yes** | optional | Signs the passes (section 5). |
| `GITHUB_DATA_TOKEN` | server | **yes** | the owner, once the repository is to be private | Reads the data repository; turns the lock on by default (section 6). |
| `DATA_REPO`, `DATA_REF`, `DATA_ORIGIN`, `DATA_ORIGIN_STAGE4` | server | no | see `docs/LOVABLE_DEPLOY.md` | Where the data comes from. |
| `VITE_INDEX_BASE`, `VITE_CORPUS_BASE`, `VITE_KG_BASE`, `VITE_STAGE4_BASE`, `VITE_PAGEFIND_BASE` | browser, build time | no | leave unset on the locked site | Load data from somewhere else. Only requests to the site's own address carry the pass, so data on another address would have to be open to everyone. |

- Server values are Lovable **Secrets**: the preview sees a change at once, the published site after a re-publish.
  `VITE_` values are baked in when the site is built: re-publish after changing them.
- Every `VITE_` value is public — it is inside the scripts every visitor downloads. The publishable key is meant to be
  public; row level security protects the data. **The `service_role` key and the two secrets above must never get a
  `VITE_` name and never be committed.**
- Server code reads its settings inside the request handler as `process.env["NAME"]`, never at module scope: on Lovable's
  runtime secrets are handed over per request.

---

## 8. The database: migrations 0001–0004

| File | What it adds |
|---|---|
| `0001_init.sql` | The personal record: `profiles`, `reading_time`, `saved_items`, `reading_progress`; the functions `upsert_reading_time`, `upsert_reading_time_batch`, `merge_reading_progress`, `delete_my_data`; a trigger that creates the profile at sign-up. |
| `0002_highlights.sql` | `highlights` — highlighted passages and private notes — with a "last write wins" trigger. |
| `0003_access.sql` | The lock: `user_access` (one row per person: pending / approved / blocked), `user_roles` (administrators), `access_allowlist` (pre-approved addresses), `access_audit` (history). `my_access()` answers "what is my status?" for the signed-in person; `admin_list_users`, `admin_set_access`, `admin_allow_email`, `admin_remove_email`, `admin_set_admin` are for administrators only. A sign-up trigger applies the two automatic rules: first administrator, pre-approved address. |
| `0004_delete_my_data_highlights.sql` | "Delete my data" also removes highlights. |

- Row level security is on for all nine tables. The five personal tables allow a signed-in person their **own rows**
  only. The four access tables can only be *read* (own row; everything for administrators) and are never written
  directly: every change goes through the functions of `0003`.
- All four files are safe to run more than once and apply in order on an empty database. Checked on 5 December 2026 on
  a scratch PostgreSQL 16: each file twice in a row without an error.
- **Order rule:** a later file can replace a function of an earlier one, so running an older file again after a newer
  one puts the older function back. After any repair, run every later file again, in order. (`0001` no longer defines
  `delete_my_data`, which only `0004` does, so a re-run of `0001` cannot undo it.) `supabase/tests/test_rules.sh`
  applies every file twice and checks the rules person by person on a throwaway PostgreSQL 16.
- **Prepared, not applied:** `docs/owner/0005_lock_rules.sql` (only approved readers write; size limits; `has_role`
  about oneself only; restoring access keeps the reason; never without an administrator; "delete my account").
  The owner applies it: `docs/OWNER_STEPS_LOCK_SERVER.md` section 2.
- **The live Lovable Cloud database equals these four files** (state of 5 December 2026: all four applied; `0003` was
  compared with the live definitions statement by statement).
- Therefore **never change the behaviour of an applied file**. Anything new goes into a new file (`0005_…`) *and* is
  applied to the live database in the same step. On Lovable, ask Lovable in chat to apply the SQL as its own migration,
  or use the database view; do not add `supabase/migrations/` to the Lovable repository by hand. The database tool of
  Lovable's free plan is rate-limited, so plan changes that need few statements.
- An own Supabase project instead of Lovable Cloud: SQL Editor → paste each file in order → Run, or `supabase db push`.

Check a database against the files:

```sql
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' order by tablename;                     -- nine tables, rowsecurity true on every one
select tablename, count(*) as policies from pg_policies
 where schemaname = 'public' group by tablename order by tablename;  -- 4 on each of the five personal tables, 1 on each of the four access tables
select count(*) as administrators from public.user_roles where role = 'admin';
```

---

## 9. What is stored about a person

| Data | On the device (`localStorage`) | In the account |
|---|---|---|
| Email address, status (waiting / approved / blocked), a note, who decided and when | `vani-access`: a note that this device was approved — the account's id and the time, no address and no role — for offline use (at most 30 days); removed at sign-out | `user_access` — administrators can read it |
| The address asked for before signing in, to continue there afterwards | `vani-return`, for at most two hours; removed at sign-in and at sign-out | *not uploaded* |
| The sentence the sign-in page says once after a person removed their own account ("Your request has been withdrawn …") | `vani-farewell` in this tab's `sessionStorage`, for that one page load; removed when read | *not uploaded* |
| Administrator role | — | `user_roles` |
| Pre-approved addresses, with a note and who added them | — | `access_allowlist` — administrators only |
| History of requests and decisions (addresses, who, when) | — | `access_audit` — administrators only |
| Seconds of **active** reading per day and section | `vani-time` | `reading_time` |
| Daily goal | `vani-time` | `profiles.daily_goal_minutes` |
| Bookmarks and private notes | `vani-saved` | `saved_items` |
| Highlights and their notes | `vani-highlights` | `highlights` |
| Which verses, chapters, talks and letters were opened | `vani-progress` | `reading_progress` |
| Seconds spent on each of the last 150 pages read ("Recently read" on *My Atlas*); the last text opened | `vani-time` (its `items`), `vani-last` | *not uploaded* |
| The verse reached in each chapter | `vani-reader-pos` | *not uploaded* |
| The passage reached in each talk | `vani-talk-pos` | *not uploaded* |
| The stops visited on guided journeys | `vani-journeys` | *not uploaded* |
| The pages last opened from quick search | `vani-palette-recent` | *not uploaded* |
| Which books were saved for offline reading | `vani-offline` | *not uploaded* |
| The texts kept for reading without a connection: pages opened recently (about 300) and books saved whole | the browser's cache storage (not `localStorage`); removed at sign-out and whenever a check finds the reader not let in | *not uploaded* |
| Name and picture from the sign-in provider | — | the login service (`auth.users`), `profiles.display_name` |

The five keys kept in this browser only — `vani-last`, `vani-reader-pos`, `vani-talk-pos`, `vani-journeys`,
`vani-palette-recent` — are listed in `src/features/me/store.ts` (`DEVICE_TRACES`): **Export my data** includes them,
**Delete my data** removes them, and so do signing out and a change of account on the device.

"Active" means the tab is visible and there was a scroll, key press, pointer movement or touch in the last 60 seconds.
The personal record is sent about once a minute and when the tab is hidden; per day and section the larger value wins,
so several devices never erase each other. Administrators cannot read another person's reading record through the site:
those tables allow own rows only. Whoever operates the database itself can read everything, as with any hosted service.

Suggested wording for the site's privacy statement:

> Vāṇī Atlas is a private library. To read it you need an account that one of its administrators has approved. We keep
> your email address (with Google sign-in also your name), whether you were approved or blocked, and a record of those
> decisions; the administrators can see this. To show your reading time, streak, progress, bookmarks, notes and
> highlights, the site records them in your browser and keeps a copy in your account so that they follow you across
> devices. Other readers and the administrators cannot read that copy; the database itself is run by the site's hosting
> service. The site's own code has no advertising or analytics trackers, and we do not sell your data. The hosting
> service, Lovable, runs its own visitor-statistics script on every page: it reports to Lovable the address of each page
> opened, clicks, the time spent on a page and errors, and the site's owner sees them there as visitor statistics.
> **Delete my data** on the *My Atlas* page clears your reading record on this device and in the account (the look of
> the site and books saved for offline reading stay). It does not remove the account itself — ask an administrator for
> that.

The page itself says the same under "Your data, plainly" on *My Atlas* (`src/features/me/MePage.tsx`,
`PrivacySection`); keep the two in step.

Notes for the operator:

- **Delete my data** removes the reading record (time, bookmarks, notes, highlights, progress) and keeps the login and
  the access record. To remove a person entirely, delete the user in Lovable's Users view: all their rows go with it.
  Past lines in History keep the address; remove those by hand in the database view if someone asks to be forgotten.
- The login service keeps sign-in metadata (address, provider, last sign-in). Mention hosting region and retention in a
  formal privacy policy if one is required.

---

## 10. Other copies of the site: local development, static hosting

- **`npm run dev` with no `.env`**: the site is open, no account, personal data stays in the browser.
- **`npm run dev` with the two `VITE_SUPABASE_…` values**: the browser gate is on and asks the real database who may
  enter. There is no access server locally, so the status line reads "This host has no access server (local or static
  copy)" and Vite serves the data files from `public/` to anyone who can reach the dev server.
- **A static build** (`npm run build`) put on plain web hosting together with the data folders has the browser gate but
  **no server lock**: the pages are hidden, the files are not. Do not publish such a copy of a private library.
- A locked build skips prerendering (`vite.config.ts`): prerendered pages would be readable by anyone, past the gate.
  Prerendering runs only for an open build, made on purpose with `VITE_REQUIRE_ACCESS=0`. A build that would copy
  `public/` (the library itself) with neither sign-in values nor `VITE_REQUIRE_ACCESS=0` stops with an error; with
  `BUILD_COPY_PUBLIC=0` (the app alone, for local checks) it has no gate, `noindex` and nothing prerendered.
- On Lovable every page asks search engines not to index the site: the `noindex, nofollow` robots meta of the
  overlay's `__root.tsx`, and the header `X-Robots-Tag: noindex, nofollow` on every page the server renders.

---

## 11. Check after every deploy

1. `/admin/access` (as an administrator) shows "Server lock on — data files are refused without a pass".
2. The two `curl` lines of section 5 answer `enforced: true, ready: true` and `401`.
3. In a private window the site shows the landing page on `/` and on a deep link such as `/verse/BG_2_13`; the
   browser's network tab shows no request to `/index/` or `/corpus/`.
4. A new address signs in → waiting page; it appears under **Requests** and in the header badge within a minute.
5. **Approve** → the waiting page opens the library within half a minute.
6. **Block** → that person's open page closes within about five minutes.
7. Search works for an approved reader (it loads files from `/pagefind/`).
8. Sign out → landing page; signing in again as the same person goes straight in.

---

## 12. What has been tested, and what has not

Tested, all on 5 December 2026:

- The browser gate and the access page in a real browser on a production build, with the login service replaced by a
  stand-in and the server lock running as the real server bundle on a local harness with a stand-in database: 90 of 93
  checks passed. The three failures were one defect — search in a browser that drops the cookie — which was then fixed
  and passed its own run (7 of 7).
- The server lock itself: 54 of 54 checks on the built server bundle; a further end-to-end run 35 of 35.
- Reading without a connection, and the cleaning of a device (Chrome). The service worker alone on a stand-in host:
  54 of 54 checks, 17 of which the earlier worker failed. Inside the app, on the same harness with the server lock
  on: a recently opened verse and index files read after the pass was renewed (by a page load, and by the page's own
  13-minute timer with its clock moved forward) and with no connection at all; a whole book saved from the dashboard;
  sign-out; a reader blocked, or set back to waiting, while reading; two tabs. This passed on the server bundle
  (reading, saved book, sign-out and block also with the pass cookie stripped) and on a plain build of the app
  carrying the final gate code — 265 checks in the last runs, one of them repeated because the test itself had
  looked at the page too early. A site without sign-in behaves as before (7 of 7).
- The database rules of `0003` and the SQL of section 2 on a scratch PostgreSQL 16 database. `0003` was also
  scenario-tested on the live database when it was applied.

Tested on the real service, 5 and 6 December 2026:

- **The published site from outside, signed out** — after every release since the build machines were allowed to
  reach the published address (5 December, 19:56): `scripts/ops/verify_live.sh` (the `noindex, nofollow` header on `/`
  and on a deep link; the health check answering `enforced: true, ready: true, valid: false`; `401` for every data
  folder, the meaning data included; only `/pagefind/pagefind.js` answers, by design) and `scripts/qa/liveprobe.cjs` in
  a real browser (Chromium, 1440 and 375 px: `/`, `/verse/CC_ADI_01_001` and `/knowledge/asked` all show the sign-in
  page, with no data request and no console error). Last run on 6 December at 05:57 and 06:01 UTC: "live and locked",
  0 data requests. Points 2 and 3 of section 11 are therefore checked; the others need a signed-in person.
- **A real sign-in with Google** through Lovable's managed sign-in: the owner's, on 5 December at 19:34 — and with it
  **the first-administrator rule**: the owner's account became administrator and approved reader (section 2).

**Not yet verified against the real backend:**

1. **Section 11 points 1 and 4–8 on the live site**: they need an administrator, or a second person, signed in.
2. **The rest of real sign-in**: the `VITE_GOOGLE_AUTH=1` variant, and a real emailed link from sending to landing
   back on the site (delivery included).
3. **The pre-approved list, and a second real person** waiting, being approved and being blocked.
4. **The Lovable settings of section 4** were not inspected: that email confirmation is on, anonymous users are off,
   sign-up is open, the redirect addresses are complete. The hourly email limit was not measured.
5. **Returning to a deep link** after a sign-in round trip that lands on `/`.
6. **Behaviour over real time.** The page renewing its pass after 13 minutes, and a block closing an open page at the
   five-minute check, were run with the page's clock moved forward, not over real minutes; the server's clock was not
   moved, so a pass actually running out at the server was not waited for. Not run at all: the re-check when a tab
   comes back after the pass has run out.
7. **Signing out with real synced data**, and two accounts using one device one after the other.
8. **Offline reading on the locked site** has been run in Chrome on the local harness only (see above). Not tried:
   Firefox, Safari, a phone, the app installed to the home screen, the published site. Its limits: a device without a
   connection cannot learn of a block (section 1, "Good to know"); the service worker (`public/sw.js`) cannot judge a
   pass — it relies on the page emptying what it keeps and, whenever there is a connection, on the server's own
   answer; and a pass copied out of a browser keeps working at the server until it runs out, 15 minutes at most. One
   wrinkle on the Lovable host: a page loaded without a connection at another address than the last one loaded with
   a connection opens correctly but logs a rendering notice (React error #418) in the browser console, because that
   host sends its first HTML per address.
9. **Lists beyond 1,000 people** on the access page (the paging code exists and has never met that many).
10. **Screens checked by their text only**, not by eye in all three themes: waiting, blocked, "cannot verify", the
    embed notice, the Emails and History tabs, the confirmation dialog.
11. **The SQL of section 2** has run on a scratch database only.
12. **A private data repository with `GITHUB_DATA_TOKEN`** (section 6) has not been set up, so that path has not run
    in production.
13. **Changing `VANI_ACCESS_SECRET`** on a running site.

---

## 13. When something is wrong

| What you see | Likely cause | What to do |
|---|---|---|
| Everyone gets "Cannot verify your access right now" — "(Code for support: …)" with the server's `detail`: `not_configured`, `database_unreachable`, `database_<status>`, `database_answer` or `server_error` (a deployment older than the audit build of 6 Dec 2026 shows `http_503`) | The lock is on but cannot check anyone: a server setting is missing, or the database is unreachable or answers oddly | `curl` the health check (section 5). `ready: false` → Lovable Cloud values missing, re-publish. Otherwise look for `[access]` lines in the server log. |
| One person (one address) gets the same with `too_many_attempts` | 30 refused attempts from that address within a minute | Wait a minute; it clears by itself. |
| The same with "(Code for support: network)" | That browser cannot reach the site's access server | Connection, content blocker, or the site is down. |
| Pages open but stay empty; the network tab shows `401` on `/index/…` | Browser gate off while the server lock is on | Section 5, "The two switches must agree". |
| Data requests answer `503` "Data source refused the request" | `GITHUB_DATA_TOKEN` expired or wrong, a wrong `DATA_REF`, or GitHub's rate limit | `docs/LOVABLE_DEPLOY.md`. |
| The sign-in email does not arrive | The hourly limit is used up, or the mail is in the spam folder | Use Google. Raise the limit or set up an own sender domain in Lovable. |
| "That sign-in link has expired or was already used" | Links work once; a mail scanner may have opened it | Ask for a new link, or use Google. |
| After signing in: another address, or signed out again | That address is not among the allowed redirect addresses | Section 4, point 4. |
| The first person to sign in did not become administrator | Their address was not confirmed; or the pre-approved list is not empty and does not contain it; or the seat was taken before (History has a "became the first administrator" line) | Section 2. |
| There is no administrator any more (the account was deleted in Lovable's Users view) | The first-administrator rule fires once only | Section 2, block B or C. |
| A blocked person could still read for some minutes | The data pass lasts up to 15 minutes | Nothing; it ends by itself. |
| The status line shows a warning | — | The table in section 5. |
