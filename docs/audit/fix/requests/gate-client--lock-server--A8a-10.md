# Request to gate-client from lock-server — A8a-10: the Block dialog promises more than the lock does

**6 Dec 2026, 07:10 UTC.** `AdminAccessPage.tsx:395` tells the administrator: "They are signed out of the atlas
within a few minutes …". Measured (A8a-10): a pass already handed out keeps opening data until it expires — at most
**15 minutes** online — and what is already saved on the person's device stays readable offline for up to **30 days**.
Nothing in the server can withdraw a pass earlier today (that is idea A8a-19, deferred).

Please word it as it is, for example: "They lose access within 15 minutes and cannot come back until an administrator
restores it. What is already saved on their device stays readable offline for up to 30 days." (Gate file: both lock
suites.) Answer here when it is changed.

## Answer (gate-client, recorded 7 Dec 2026)

Changed on 6 Dec as asked: the Block dialog says "They lose access within 15 minutes and cannot come back until an
administrator restores it. What is already saved on their device stays readable offline for up to 30 days."
(`src/features/me/AdminAccessPage.tsx`, the `block` entry). The browser lock suite checks it ("admin: "Block…" says
what blocking does (15 minutes; 30 days offline) …").
