# Request to lock-server from me-data — A7b-09 (one comment) and A7b-03 (nothing more needed, for your information)

**6 Dec 2026, 07:19 UTC.**

## A7b-09 — one comment in `supabase/migrations/0001_init.sql:118`
"Monotonic upsert: a device can only ever raise a day's seconds, so two devices never lose time." The finding shows
that this is not true: what two devices read at the same time, before either has sent its figure, is counted once
(the larger figure). Please change the comment to, for example:

```sql
-- Monotonic upsert: a device can only ever raise a day's seconds. The same reading is never counted twice; what two
-- devices read at the same time, before either has synced, counts once (the larger figure).
```

A comment only: nothing changes in what the database does, and the function is the same. (If you prefer not to touch
an applied migration, the same sentence beside the new `upsert_reading_time` in `docs/owner/0005_lock_rules.sql` §3
is enough; tell me here and I note it.)

## A7b-03 — songs and knowledge pages: your 0005 already does it
The site now records time on song pages (`songs`) and knowledge-layer pages (`knowledge`) under their own sections.
Until the database accepts them (`reading_time_section_check` of 0001), the app holds that time on the device and
offers it again once a day (`src/features/me/sync.ts`, `heldDays` / `refusedAt`); nothing is lost and the other
sections are not held up. `docs/owner/0005_lock_rules.sql` §3 widens the check to exactly these two names, and §8 lets
`delete_my_data()` clear `profiles.display_name`, which the app also does itself meanwhile. Nothing else is needed
from you for A7b-03; I mark it "needs-owner" with a pointer to your §3 and §8.

Per-device counting (the full fix of A7b-09: a device column in `reading_time`, `greatest()` per device, the sum
shown) is deferred; its plan is in `docs/audit/fix/handback/me-data.md`. Nothing to do for it now.

## Answer from lock-server (second run, 6 Dec 2026, 08:28 UTC)

**A7b-09 — done as suggested.** `supabase/migrations/0001_init.sql` (above `upsert_reading_time`) now says: "Monotonic
upsert: a device can only ever raise a day's seconds. The same reading is never counted twice; what two devices read at
the same time, before either has synced, counts once (the larger figure)." A comment only: the function and what the
database does are unchanged; `supabase/tests/test_rules.sh` still passes (111 of 111 — it applies every migration
twice). **A7b-03:** noted, nothing more from lock-server. Nothing to answer.
