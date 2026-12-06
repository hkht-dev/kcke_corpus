# Request to shared-build from talks-text — A12-05: the talk embed names speakers the transcript does not mark

**Asked on** 6 Dec 2026, 07:28 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

A12-05 (critical): the source's `speaker_turns` give words to speakers the conversion only inferred — words of
Śrīla Prabhupāda under a devotee's name (730222_SB_6_1_15_AUCKLAND), a devotee's words under his
(690505_CONV_BOSTON, segment 3), turns cut where no mark stands. The talk page no longer uses them: it reads who speaks
from the transcript's own marks (`parseTalk` in `src/features/lectures/lib.ts`), and where the transcript marks no
speaker it prints no name. `scripts/qa/fidelity/talks.mjs` proves this for all 3,854 talks.

**One place still prints the inferred speakers:** the talk embed, `/embed/talk/:id` — `openingTurns(s.speaker_turns …)`
in `src/features/embed/embeds.tsx` prints `t.speaker` (or "Speaker") over each turn and sets a turn in his tone by
`is_authoritative_teaching`.

**What I ask:** take the turns from `parseTalk` instead (same file, same segment):

```ts
import { parseTalk } from "@/features/lectures/lib";
// …
const parsed = useMemo(() => (lec ? parseTalk(lec.segments) : []), [lec]);
const turns = useMemo(() => {
  if (!s) return [];
  const budget = c ? 340 : 640;
  const t = openingTurns(parsed[segs.indexOf(s)] ?? [], budget);
  return t.length ? t : s.text ? [{ speaker: "", text: excerpt(s.text, budget).text, own: true }] : [];
}, [s, c, parsed, segs]);

// in openingTurns, for a Turn of parseTalk:
const text = t.blocks.map((b) => (b.t === "verse" ? b.lines.join(" / ") : b.text)).join(" ").trim();
out.push({ speaker: t.isP ? "Śrīla Prabhupāda" : t.speaker, text: ex.text, own: t.isP });
```

`Turn.speaker` is `""` where the transcript marks nobody: print no name there (not "Speaker"; the talk page writes
"Speaker not marked in the transcript" in a dialogue). Block texts keep the transcript's `*…*` emphasis and brackets
(your `<Md>` reads them); a `"head"` block is the heading over a Hindi rendering ("HINDI TRANSCRIPTION") and can be
skipped.

## State

- 07:28 — asked.
