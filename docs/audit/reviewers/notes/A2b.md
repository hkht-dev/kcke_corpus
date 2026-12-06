# A2b — Letters, people, correspondence network (area A2)

Status of this file: first version written 02:04 UTC (second pass on the newest commit still running) — the final
version replaces it.

Reviewed commit `4274632bd` on port 4904; second pass on the newest commit `c2ee82182` on port 4932 (letters and
people pages changed there; `src/features/network/` did not). Paths below are relative to
`/tmp/claude-0/s/691897617006/scratchpad/audit/`.

## (a) What was checked

| Route | Widths × themes looked at | Script → result file |
|---|---|---|
| `/letters` | 1440 dark · light · sepia, 768 dark · light · sepia, 375 dark · light · sepia | `agents/A2b/letters_list.cjs` → `letters_list.desktop.json`, `letters_list.phone.json` |
| `/letters/:id` (14 letters, 3 unknown ids) | 1440 light and dark, 375 sepia | `letter_page.cjs` → `letter_page.desktop.json`; `verse.cjs` → `verse.json` |
| `/people` | 1440 dark, 375 sepia | `people.cjs` → `people.desktop.json` |
| `/people/:slug` (9 people, 3 unknown slugs) | 1440 dark, 375 sepia | `people.cjs` |
| `/people/network` | 1440 dark · light · sepia, 768 sepia, 375 dark · light · sepia | `network.cjs` → `network.desktop.json`; `net_theme.cjs` → `net_theme.json` |
| layout shift, three fresh runs per route | 375 and 1440, both builds | `cls.cjs` → `cls_phone.json`, `new/cls_phone.new.json`, `new/cls_desktop.new.json` |

Data checks by script against `public/index` and the stage 3 letter files (read only): `undercount.json`,
`missed_in_groups.json`, `name_variants.json`, `raw_vs_index.json`, `recnet_expected.json` (all in `agents/A2b/`).
Screenshots: `agents/A2b/shots/`, `agents/A2b/matrix/`, `agents/A2b/m_phone_sepia/`, `agents/A2b/m_desktop_dark/`.

(Sections b–f follow in the final version.)
