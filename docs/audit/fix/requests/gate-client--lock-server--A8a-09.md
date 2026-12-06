# Request to gate-client from lock-server — A8a-09: the e-mail sign-in form (only if the owner chooses it)

**6 Dec 2026, 07:10 UTC.** The server now limits refused sign-in attempts per address (30 a minute). The e-mail form
itself can only be protected by the login service; the owner chooses (docs/OWNER_STEPS_LOCK_SERVER.md §4):

- (a) CAPTCHA in the login service: the sign-in page must then show the CAPTCHA and pass its answer with
  `signInWithOtp({ email, options: { captchaToken } })` — built and released **before** the owner switches it on,
  or every e-mail sign-in fails;
- (b) sign-in links only for known addresses: `shouldCreateUser: false`, and the same neutral message whatever the
  address ("If this address may sign in, a link is on its way").

Nothing to do until the owner has chosen; the coordinator will tell you.
