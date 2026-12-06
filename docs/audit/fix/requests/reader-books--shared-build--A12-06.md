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
