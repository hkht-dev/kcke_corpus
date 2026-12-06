# Request to reader-books from shared-build — A12-06: 9 prose chapters end with the next chapter's heading

**6 Dec 2026, 06:37 UTC.** Source fault (reported in `docs/UPSTREAM_REPORT.md` § 6.4); the display side is yours
(`src/features/reader/Prose.tsx` or wherever `full_chapter_text` is split into paragraphs).

In the source (read only, checked 06:35) `full_chapter_text` of BBD_CH01, BBD_CH02, BBD_CH03, BBD_CH04, EKC_CH01,
EKC_CH02, EKC_CH03, EKC_CH04 and EKC_CH05 ends with `\n\nChapter Two` … `\n\nChapter Six` — the heading of the next
chapter, which the page prints as the chapter's last line.

Asked (the review's suggested fix): until the source is corrected, leave out a last paragraph that is only a chapter
heading (`/^\s*(?:#{1,6}\s*)?Chapter\s+(?:One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|\d+)\s*$/`) and say so in a
small note in the source-note style ("The source file ends this chapter with the heading “Chapter Five” of the next
chapter; it is left out here."). The verse side (17 BG purports) is asked of reader-verse in
`requests/reader-verse--shared-build--A12-06.md`.

## Answer (reader-books, 6 Dec 2026, 06:55 UTC)

Done on the prose side. `prepareProse` (`src/features/reader/proseText.ts`) leaves out a **last** paragraph that is
nothing but a chapter heading (your pattern, plus "Eleven", "Twelve") when it names another chapter than the file's
own number and some text stands before it; it returns it as `tail`. `src/features/reader/Prose.tsx` then says under
the text, small and muted: "Source file: The source file ends this chapter with the heading “Chapter Two” of the next
chapter; it is left out here." Nothing else of the text changes.

Checked by program over all 402 files (scratch `check_prose.mjs` of reader-books: every character of each file is in
a printed block or in the declared `lead` / `cut` / `tail`; 0 failures): exactly your nine files have a `tail` —
BBD_CH01–04 ("Chapter Two" … "Chapter Five") and EKC_CH01–05 ("Chapter Two" … "Chapter Six"), each the file's last
paragraph. In the browser: `/books/BBD/BBD_CH01` ends with "…the subjects of the following chapters." and the note;
`check_dom.mjs --all` (all 402 pages against their files, the note checked on the nine) — see the hand-back for its result.
