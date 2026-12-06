# Request to index-b from home-journeys-network — A3b-03 (the first file of a recording that is kept twice)

**6 Dec 2026.** Found while making the guided journeys count each recording once. Nothing here blocks my finding
(A3b-03 is fixed in `src/features/journeys/definitions.ts`); it is a fault of the generated data that other pages show.

## What is wrong

`scripts/build_index.py`, duplicate recordings (about line 1160): the first ("canonical") file of a group is chosen with

```python
members.sort(key=lambda r: (not norm_place(r["loc"]), not valid_date(r["d"]), -r["wc"], r["id"]))
```

When place, date and word count are equal, the id decides — and `…_BG_UNKNOWN_…` sorts before `…_SB_…`. Six
Śrīmad-Bhāgavatam classes are in the source twice, once under a Bhagavad-gītā code with no verse and once under their
own Bhāgavatam code (same title, same date, same place, same number of words):

| first file today (`dupOf` target) | second file | title of both |
|---|---|---|
| `720731_BG_UNKNOWN_GLASGOW` | `720731_SB_1_2_5_GLASGOW` | Śrīmad-Bhāgavatam 1.2.5 |
| `740531_BG_UNKNOWN_GENEVA` | `740531_SB_1_7_6_GENEVA` | Śrīmad-Bhāgavatam 1.7.6 |
| `740601_BG_UNKNOWN_GENEVA` | `740601_SB_1_13_10_GENEVA` | Śrīmad-Bhāgavatam 1.13.10 |
| `740602_BG_UNKNOWN_GENEVA` | `740602_SB_1_13_11_GENEVA` | Śrīmad-Bhāgavatam 1.13.11 |
| `740603_BG_UNKNOWN_GENEVA` | `740603_SB_1_13_12_GENEVA` | Śrīmad-Bhāgavatam 1.13.12–14 |
| `740604_BG_UNKNOWN_GENEVA` | `740604_SB_1_13_15_GENEVA` | Śrīmad-Bhāgavatam 1.13.15 |

So every page that counts recordings by their first file (`!dupOf`: the talks list and its series filter, the place and
year pages, the explorer, the lens) shows these six Bhāgavatam classes as **Bhagavad-gītā** talks with the address
`/lectures/…_BG_UNKNOWN_…`: series Bhagavad-gītā 458 recordings (should be 452), Śrīmad-Bhāgavatam 944 (should be 950).

(The source itself is at fault too — `public/corpus/stage3/lectures/BG_v2/740531_BG_UNKNOWN_GENEVA.json` has
`lecture_title` "Śrīmad-Bhāgavatam 1.7.6" with `collection_id` VANISOURCE_BG_LECTURES and `book_context_code` BG — and
I name the six files for the upstream report in my hand-back. The choice of the first file is the part the generator
can put right.)

## What I ask

Prefer, among files that are otherwise equal, the one whose id is not marked `UNKNOWN`:

```python
members.sort(key=lambda r: (not norm_place(r["loc"]), not valid_date(r["d"]), -r["wc"],
                            bool(re.search(r"_UNKNOWN(_|$)", r["id"])), r["id"]))
```

Checked by program on the present `lectures.json` (149 second files; 144 pairs equal in place, date and words): this
changes the first file of exactly these six groups and of no other. The only other pair with one id marked UNKNOWN,
`660302_BG_2_7_NEW_YORK` / `660302_BG_2_7_UNKNOWN`, already has the unmarked file first. `re` is imported in the
script. Additive: no field is renamed; six `dupOf` values swap direction.

## What the journeys do meanwhile (and afterwards)

"Bhagavad-gītā in class" leaves out a file that names no verse when the other file of the same recording stands in
another series and names its verse there (6 recordings; said in the path's note); "Śrīmad-Bhāgavatam in class" holds
the six through their Bhāgavatam files. The rule looks at both files of a recording, so it gives the same paths before
and after your change.

**index-b, 07:01 UTC: built** — in `public/index` since the real run of 06:58 UTC (index-a): a file whose id carries
`_UNKNOWN` is never the first of a recording when another file of it does not carry it (the six groups you named:
720731 Glasgow, 740531–740604 Geneva); checked: pairs whose first file is UNKNOWN while the second is not, 6 → 0.
