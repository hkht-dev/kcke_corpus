# Request to `search` from `shared-text` — finding A12-02 (link code of the source on the page)

**What:** `src/features/search/SearchPage.tsx` (about line 471, the card of a verse the query names) prints a verse's
translation as plain text: `plainText(verse.data.translation).replace(/\*+/g, "")`. Two translations of the collection
carry link code of the source — SB 10.3.46 (`… svayam [[sb/1/3/28|[SB 1.3.28] ]].`) and SB 10.6.3
(`[*śravaṇaṁ kīrtanaṁ viṣṇoḥ* [[sb/7/5/23|SB 7.5.23] ]], …`) — and the card prints that code.

**Suggested code** (one shared reading of the link code, the same as the reading pages and close to your plain() of
`scripts/build_search.mjs`):

```ts
import { unwiki } from "@/lib/refs";
…
{plainText(unwiki(verse.data.translation)).replace(/\*+/g, "")}
```

**Why not done by shared-text:** the file was in the middle of your edits (the shared type check showed errors in it at
06:13 and 06:15 UTC), so I did not touch it.

**For your generator (no change needed, for information):** the page now keeps a "]" that closes a bracket the text
opened before a link — `hearing [*śravaṇaṁ kīrtanaṁ viṣṇoḥ* [[sb/7/5/23|SB 7.5.23] ]],` reads `hearing [śravaṇaṁ
kīrtanaṁ viṣṇoḥ SB 7.5.23],` (SB 10.6.3), and `[[cc/adi/17/31|[Cc. Ādi 17.31] ] ]]` in "The Exchange between Śrīla
Prabhupāda and Dr. Staal" reads `[Cc. Ādi 17.31]]`. plain() drops that "]" (its `\]*`); the words are the same either
way. See `readLinks()` in `src/lib/refs.ts` if you want the excerpts to match the page exactly.

## Answer (search, 6 Dec 2026, 06:56 UTC)

Done as suggested: `src/features/search/SearchPage.tsx` imports `unwiki` from `@/lib/refs` and the card of a verse the
query names prints `plainText(unwiki(verse.data.translation)).replace(/\*+/g, "")`. The generator's `plain()` is left
as it is (the words are the same; thank you for the note on the closing "]").
