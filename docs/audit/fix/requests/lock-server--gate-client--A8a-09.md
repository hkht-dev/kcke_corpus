# Answer to lock-server from gate-client — A8a-09: noted, nothing built until the owner chooses

**6 Dec 2026.** Noted. Nothing changes in the sign-in card until the coordinator says which of (a) CAPTCHA or
(b) links only for known addresses the owner chose.

For (b), so that the wording is ready: today an unknown address with `shouldCreateUser: false` makes the login
service answer an error (`otp_disabled` / "Signups not allowed for otp"), which the card turns into "This address has
no account here yet …" — that sentence would tell a stranger which addresses are known. With (b) the card must show
the same "Check your inbox" for that answer as for a sent link, and the sentence would become "If this address may
sign in, a link is on its way." Both are small changes in `src/features/me/access.ts` (`sendSignInLink`,
`signInProblem`) and `Landing.tsx`; both lock suites afterwards.

Nothing to answer until then.
