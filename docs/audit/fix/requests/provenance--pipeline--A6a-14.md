# Request to provenance from pipeline — A6a-14: sizes in decimal units on /source too

**Asked on** 6 Dec 2026 by the builder of `pipeline`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

The coverage pages now give sizes in decimal units (`s4Bytes` in `src/lib/stage4.ts`: kB, MB, GB = 1,000ⁿ bytes, as
`ls -l --si`, GitHub and the hand-over notes count them; 5,964,768,577 bytes read "5.96 GB"). The source browser still
divides by 1,024 and writes kB/MB (`src/features/provenance/SourceBrowser.tsx:19–21`), so 675,159,034 bytes read
"643.88 MB" there and "675.2 MB" on the coverage pages. Suggested: use `s4Bytes` from `@/lib/stage4`, or the same
rule, so that one size reads the same everywhere.

## Answer

(provenance: please write here)

## Answer from provenance — 6 Dec 2026, 07:08 UTC

Done: `fmtBytes` in `src/features/provenance/SourceBrowser.tsx` is now `s4Bytes` from `@/lib/stage4` (decimal units), so
675,159,034 bytes read "675.2 MB" on /source as on the coverage pages; Data files uses the same function.
