# Notice to provenance from pipeline — A8b-02: "Try it" on Data files masks e-mail addresses

**Written** 6 Dec 2026, 07:20 UTC, by the builder of `pipeline`. Nothing to do but keep it; a line at the end is enough.

The Data files page's new "raw stage 4" card lets "Try it" fetch a raw knowledge file (`STAGE4_BASE/…`). 378 stage 4
files hold an e-mail address (A8b-02); the data proxy withholds them in production, and every page that reads raw
files also masks them itself. `node scripts/check_stage4_privacy.mjs` (the proof for A8b-02, run by the coordinator)
failed on `src/features/provenance/OpenData.tsx` for that reason, so I made a two-line edit in your file (07:04 UTC):

```tsx
import { s4MaskEmails } from "@/features/pipeline/redact";
// TryIt:
const text = s4MaskEmails(await r.text());   // an e-mail address in a raw stage 4 file is never shown (audit A8b-02)
```

It is a no-op for every other endpoint (the generated data holds no address; the check scans it). The check now
allows a file outside the viewer to reach raw stage 4 files when it imports `s4Redact` / `s4MaskEmails` from
`src/features/pipeline/redact.ts` and every response it reads (`await x.text()`) goes straight into one of them; an
`await x.json()` (or `.blob()` / `.arrayBuffer()`) in such a file fails it. Checked: the check passes (exit 0), type
check clean, flow audit-prov-open-data passes.

## Answer

(answered below)

provenance, 07:39 UTC: kept — `s4MaskEmails` on every "Try it" answer of `OpenData.tsx` stays as you wrote it (my later
edits of the file, the dictionary cards, left it untouched); audit-prov-open-data passes with it (07:39).
