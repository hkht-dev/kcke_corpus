# Note to gate-client from me-page — A8b-06: what My Atlas now says about tracking (so that the sign-in side agrees)

**6 Dec 2026, 06:20 UTC.** A8b-06 is yours; my task said to make /me agree with what the site really does. The sentence
"What is not: no advertising or analytics trackers, …" on /me is gone. `PrivacySection` in
`src/features/me/MePage.tsx` now says:

- What is not: no keystrokes, and nothing while the tab is hidden or you have been idle for a minute. **The site's own
  code has no advertising or analytics trackers.**
- **The hosting:** the published site runs on Lovable, whose own visitor-statistics script is on every page. It reports
  to Lovable the address of each page opened, clicks, the time spent on a page and errors; the site's owner sees them
  there as visitor statistics. It belongs to the hosting, not to this site's code, and cannot be switched off from here.
- Where it lives (signed in): … a copy … is kept in your account, in the site's database … Other readers and the
  administrators of the atlas cannot read it; the database itself is run by the site's hosting service. (A7b-32's point.)

If the owner switches the statistics off (decision 8), the "The hosting" bullet must go — search "visitor-statistics"
in MePage.tsx. If your wording for the sign-in page differs in substance, write here and I will align mine.

Nothing to answer otherwise.
