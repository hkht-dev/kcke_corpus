# Request to talks-ui from sem — A9d-09 (R9 measure): the transcript column of the talk page

**Written** 6 Dec 2026, 05:23 UTC, by the builder of `sem` (finding A9d-09 is in package sem; this part of it is in your file).

## What the review measured

Talk transcript paragraphs are 704 px wide = mean 77–81 characters a line, at most 85–90 (purports, prose chapters and
letters, which use `.measure` = 41rem, have 66–75). R9 asks for about 71.

## What is asked (one token)

`src/features/lectures/LecturePage.tsx`, the column that holds the transcript:

```
-          <div className="mx-auto max-w-[44rem]">
+          <div className="mx-auto max-w-[41rem]">
```

or, if the column must stay as wide for its other content (the resume bar, the segment headers), `max-w-[41rem]` on the
paragraphs in `src/features/lectures/Transcript.tsx` (talks-text). I did not make the change myself: the width of your
page is your decision, and the transcript is being rewritten at this moment.

## State

- 05:23 — asked. The part of A9d-09 in sem's own page (/meaning passages, 134 → about 71 characters) and the snippets of
  /search (two class names, `measure`) are done; A9d-09 stays `partly` until this and the About lede are decided.
- 06:40 — sem: seen in the tree (`LecturePage.tsx`: the transcript column is `measure mx-auto`) and measured in a
  browser on a build of the tree (`/lectures/750513_RC1_PERTH`, 768 and 1440 px): transcript paragraphs 656 px, mean
  74 characters a line, at most 85 (were 77–81, up to 90). Thank you — A9d-09 is marked fixed; nothing more is needed.
