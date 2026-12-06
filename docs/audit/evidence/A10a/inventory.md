| route pattern | menu | footer | tab bar | palette | shortcut | home body | linked from the page body of (crawl + captures) | clicks from / (any link / page content only) | smoke | flows | design routes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | — | — | yes | yes | g h | — | /admin/access, /books, /embed/letter/:id, /embed/talk/:id, /embed/today, /read | 0 / 0 | yes | 1.3-jump, 1.3-command, 1.6-display, 3.6-today, 6.2-surprise, 8.4-bookmark | yes |
| `/read` | yes | yes | yes | yes | g r | yes | /books, /compare/:id, /me, /me/highlights, /read/:book, /read/:book/:divKey, /verse/:id | 1 / 1 | yes | 11.7-library | yes |
| `/read/:book` | — | — | — | yes | — | — | /about, /dictionary/:word, /knowledge/concept/:id, /me, /read, /read/:book/:divKey, /verse/:id | 2 / 2 | yes | 11.7-library | yes |
| `/read/:book/:divKey` | — | — | — | yes | — | — | /explore/heat, /read/:book, /read/:book/:divKey, /verse/:id | 2 / 2 | yes | 1.4-position, 11.7-library | yes |
| `/verse/:id` | — | — | — | yes | r (random) | yes | /books/:code/:stem, /compare/:id, /constellation, /constellation/:kind/:id, /dictionary/:word, /embed/daily-verse, /embed/verse/:id, /explore/constellation, /explore/constellation/:id, /explore/heat, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/questions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard, /knowledge/unit/:kind/:id, /lectures/:id, /meaning, /pipeline/:collection, /read/:book, /read/:book/:divKey, /search, /slokas, /songs/:id, /source/*, /stage4/:kind/:id, /verse/:id | 1 / 1 | yes | 1.1-layers, 1.1-modes, 1.1-arrows, 1.2-word, 1.5-share, 2.1-hub, 2.3-drawer-purport, 9.1-source, 9.3-permalinks, 15.5-marker, 7.2-heat | yes |
| `/compare/:id` | — | — | — | — | — | — | /verse/:id | 2 / 2 | yes | 2.2-compare | yes |
| `/books` | yes | yes | — | yes | g b | yes | /books/:code, /books/:code/:stem, /me, /read | 1 / 1 | yes | 11.7-library | yes |
| `/books/:code` | — | — | — | yes | — | — | /about, /books, /books/:code/:stem, /knowledge/concept/:id | 2 / 2 | yes | 11.7-library | yes |
| `/books/:code/:stem` | — | — | — | yes | — | — | /books/:code, /books/:code/:stem, /constellation, /constellation/:kind/:id, /explore/constellation, /explore/constellation/:id, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard, /knowledge/unit/:kind/:id, /meaning, /pipeline/:collection, /search, /stage4/:kind/:id, /verse/:id | 2 / 2 | yes | 11.7-library, 2.3-drawer-elsewhere | yes |
| `/lectures` | yes | yes | yes | yes | g t | yes | /about, /explore/trends, /lectures/:id, /me, /places/:slug | 1 / 1 | yes | 3.2-lens, 11.5-talks, 3.4-place | yes |
| `/lectures/:id` | — | — | — | yes | r (random) | — | /books/:code/:stem, /compare/:id, /day/:date, /embed/talk/:id, /globe, /journeys/:slug, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/asked, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/questions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard, /knowledge/unit/:kind/:id, /lectures, /lectures/:id, /letters/:id, /meaning, /people/:slug, /pipeline/:collection, /places/:slug, /qa, /search, /source/*, /stage4/:kind/:id, /timeline, /today, /verse/:id, /whats-new | 2 / 2 | yes | 2.1-hub, 2.3-drawer-elsewhere, 9.3-permalinks, 6.2-surprise | yes |
| `/qa` | yes | yes | — | yes | g q | yes | /knowledge/asked, /lectures | 1 / 1 | yes | 4.2-qa | yes |
| `/letters` | yes | yes | — | yes | g l | yes | /about, /explore/trends, /letters/:id, /me, /people, /people/:slug, /places/:slug, /timeline | 1 / 1 | yes | 3.2-lens, 11.6-letters, 3.4-place | yes |
| `/letters/:id` | — | — | — | yes | r (random) | — | /books/:code/:stem, /day/:date, /embed/letter/:id, /globe, /journeys/:slug, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard, /knowledge/unit/:kind/:id, /lectures/:id, /letters, /letters/:id, /meaning, /people/:slug, /pipeline/:collection, /places/:slug, /search, /source/*, /timeline, /today, /verse/:id | 2 / 2 | yes | 2.3-drawer-elsewhere, 8.1-time, 8.4-bookmark, 8.5-highlight | yes |
| `/people` | yes | yes | — | yes | g p | yes | /letters, /people/:slug, /people/network | 1 / 1 | yes | — | yes |
| `/people/:slug` | — | — | — | yes | — | — | /constellation/:kind/:id, /day/:date, /knowledge/asked, /lectures/:id, /letters, /letters/:id, /people, /people/network, /qa | 2 / 2 | yes | 4.1-person | yes |
| `/people/network` | yes | yes | — | yes | — | — | /constellation, /constellation/:kind/:id, /explore/constellation, /explore/constellation/:id | 1 / 3 | yes | — | yes |
| `/constellation` | yes | yes | — | yes | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words, /people/network | 1 / 2 | yes | — | yes |
| `/constellation/:kind/:id` | — | — | — | — | — | — | /constellation, /explore/constellation, /verse/:id | 2 / 2 | yes | — | yes |
| `/timeline` | yes | yes | — | yes | g i | yes | /day/:date, /explore/trends, /globe, /places/:slug | 1 / 1 | yes | 3.1-timeline | yes |
| `/globe` | yes | yes | — | yes | g g | yes | /day/:date, /lectures, /places, /places/:slug | 1 / 1 | yes | — | yes |
| `/places` | yes | yes | — | yes | — | — | /globe, /places/:slug | 1 / 2 | yes | 3.4-place | yes |
| `/places/:slug` | — | — | — | yes | — | — | /constellation/:kind/:id, /day/:date, /globe, /journeys/:slug, /knowledge/asked, /lectures/:id, /letters, /letters/:id, /people/:slug, /places, /places/:slug, /today | 2 / 2 | yes | 3.4-place | yes |
| `/day/:date` | — | — | — | yes | — | yes | /day/:date, /embed/today, /globe, /lectures/:id, /letters, /letters/:id, /people/:slug, /places/:slug, /today | 2 / 1 | yes | 3.5-day, 1.3-jump, 3.6-today | yes |
| `/today` | yes | yes | — | yes | g o | yes | /day/:date, /embed/today | 1 / 1 | yes | 3.6-today | yes |
| `/explore` | yes | yes | — | yes | g e | yes | /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words | 1 / 1 | yes | — | yes |
| `/explore/atlas` | — | — | — | — | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words | 2 / 2 | yes | 7.1-atlas | yes |
| `/explore/heat` | — | — | — | — | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words | 2 / 2 | yes | 7.2-heat | yes |
| `/explore/trends` | — | — | — | — | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words, /knowledge/time | 2 / 2 | yes | — | yes |
| `/explore/flows` | — | — | — | — | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words | 2 / 2 | yes | — | yes |
| `/explore/words` | — | — | — | — | — | — | /explore, /explore/atlas, /explore/flows, /explore/heat, /explore/trends, /explore/words | 2 / 2 | yes | 7.4-words | yes |
| `/explore/constellation` | — | — | — | — | — | — | — | (typed address only) / — | yes | — | yes |
| `/explore/constellation/:id` | — | — | — | — | — | — | — | (typed address only) / — | — | — | — |
| `/dictionary` | yes | yes | — | yes | g d | yes | /dictionary/:word, /explore/words, /slokas | 1 / 1 | yes | 5.1-dictionary | yes |
| `/dictionary/:word` | — | — | — | — | — | — | /dictionary, /dictionary/:word, /explore/words, /verse/:id | 2 / 2 | yes | 1.2-word, 5.1-dictionary, 5.3-forgiving, 7.4-words | yes |
| `/slokas` | yes | yes | — | yes | g s | — | /dictionary | 1 / 2 | yes | 5.2-sloka | yes |
| `/search` | — | — | yes | yes | — | — | /meaning | 1 / 3 | yes | 5.3-forgiving, 6.1-search | yes |
| `/meaning` | yes | yes | — | — | — | — | /books/:code/:stem, /verse/:id | 1 / 2 | yes | 6.4-meaning | — |
| `/source` | yes | yes | — | yes | — | — | /about, /open-data, /source/*, /whats-new | 1 / 2 | yes | — | yes |
| `/source/*` | — | — | — | — | — | — | /about, /books/:code/:stem, /compare/:id, /day/:date, /lectures/:id, /letters/:id, /songs/:id, /source, /source/*, /stage4/:kind/:id, /verse/:id, /whats-new | 2 / 2 | yes | 9.1-source | yes |
| `/whats-new` | yes | yes | — | yes | — | yes | /about, /open-data | 1 / 1 | yes | — | yes |
| `/open-data` | yes | yes | — | yes | — | — | /about, /dictionary/:word, /explore/trends | 1 / 3 | yes | — | yes |
| `/about` | yes | yes | — | yes | — | — | /books/:code/:stem, /explore/trends, /lectures/:id, /letters/:id, /verse/:id | 1 / 2 | yes | — | yes |
| `/me` | yes | yes | yes | yes | g m | — | /login | 1 / — | yes | 8.2-dashboard, 8.4-bookmark | yes |
| `/me/highlights` | yes | yes | — | yes | — | — | — | 1 / — | yes | 8.5-highlight | yes |
| `/login` | — | — | — | — | — | — | — | (typed address only) / — | yes | — | yes |
| `/admin/access` | — | — | — | — | — | — | — | (not reachable in the plain build; 1–2 clicks for an administrator) / — | — | — | yes |
| `/journeys` | yes | yes | — | yes | g j | — | /journeys/:slug | 1 / — | yes | 6.3-journey | yes |
| `/journeys/:slug` | — | — | — | — | — | — | /journeys, /journeys/:slug | 2 / — | — | 6.3-journey | yes |
| `/embed` | yes | yes | — | yes | — | — | — | 1 / — | yes | — | yes |
| `/embed/verse/:id` | — | — | — | — | — | — | — | (frame only (2 clicks to see it)) / — | yes | — | yes |
| `/embed/letter/:id` | — | — | — | — | — | — | — | (frame only (2 clicks to see it)) / — | — | — | — |
| `/embed/talk/:id` | — | — | — | — | — | — | — | (frame only (2 clicks to see it)) / — | — | — | — |
| `/embed/today` | — | — | — | — | — | — | — | (frame only (2 clicks to see it)) / — | yes | — | yes |
| `/embed/daily-verse` | — | — | — | — | — | — | — | (frame only (2 clicks to see it)) / — | yes | — | yes |
| `/knowledge` | yes | yes | — | yes | — | yes | /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/asked, /knowledge/atlas, /knowledge/browse, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/questions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/review, /knowledge/stories, /knowledge/stories/:shard, /knowledge/time, /knowledge/unit/:kind/:id | 1 / 1 | yes | 14.4-concept | yes |
| `/knowledge/atlas` | yes | yes | — | yes | — | yes | /knowledge, /knowledge/concept/:id | 1 / 1 | yes | — | yes |
| `/knowledge/concept/:id` | — | — | — | — | — | — | /knowledge, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/asked, /knowledge/atlas, /knowledge/chains, /knowledge/chains/:shard, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/questions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard, /knowledge/time, /knowledge/unit/:kind/:id | 2 / 2 | yes | 14.4-concept | yes |
| `/knowledge/domain/:slug` | — | — | — | — | — | — | /knowledge, /knowledge/atlas, /knowledge/concept/:id, /knowledge/domain/:slug, /knowledge/time, /knowledge/unit/:kind/:id, /letters/:id | 2 / 2 | yes | — | yes |
| `/knowledge/review` | yes | yes | — | yes | — | — | /knowledge, /pipeline, /pipeline/:collection | 1 / 2 | yes | — | yes |
| `/knowledge/browse` | yes | yes | — | yes | — | — | /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/chains, /knowledge/chains/:shard, /knowledge/instructions, /knowledge/instructions/:shard, /knowledge/questions, /knowledge/questions/:shard, /knowledge/refuted, /knowledge/refuted/:shard, /knowledge/stories, /knowledge/stories/:shard | 1 / 3 | yes | — | yes |
| `/knowledge/asked` | yes | yes | — | — | — | — | /knowledge | 1 / 2 | yes | 14.10-asked | — |
| `/knowledge/time` | yes | yes | — | — | — | — | /knowledge | 1 / 2 | yes | — | — |
| `/knowledge/unit/:kind/:id` | — | — | — | — | — | — | /letters/:id, /stage4/:kind/:id | 3 / 3 | yes | — | yes |
| `/knowledge/questions` | yes | yes | — | yes | — | — | /knowledge, /knowledge/browse, /knowledge/questions, /knowledge/questions/:shard, /knowledge/unit/:kind/:id | 1 / 2 | yes | — | yes |
| `/knowledge/questions/:shard` | — | — | — | — | — | — | /knowledge/browse, /knowledge/domain/:slug, /knowledge/questions, /knowledge/questions/:shard | 2 / 3 | — | — | — |
| `/knowledge/analogies` | yes | yes | — | yes | — | — | /knowledge, /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/browse | 1 / 2 | yes | 14.5-catalogue | yes |
| `/knowledge/analogies/:shard` | — | — | — | — | — | — | /knowledge/analogies, /knowledge/analogies/:shard, /knowledge/browse, /knowledge/domain/:slug | 2 / 3 | — | 14.5-catalogue | — |
| `/knowledge/refuted` | yes | yes | — | yes | — | — | /knowledge, /knowledge/browse, /knowledge/refuted, /knowledge/refuted/:shard | 1 / 2 | yes | — | yes |
| `/knowledge/refuted/:shard` | — | — | — | — | — | — | /knowledge/browse, /knowledge/domain/:slug, /knowledge/refuted, /knowledge/refuted/:shard | 2 / 3 | — | — | — |
| `/knowledge/chains` | yes | yes | — | yes | — | — | /knowledge, /knowledge/browse, /knowledge/chains, /knowledge/chains/:shard | 1 / 2 | yes | — | yes |
| `/knowledge/chains/:shard` | — | — | — | — | — | — | /knowledge/browse, /knowledge/chains, /knowledge/chains/:shard, /knowledge/domain/:slug | 2 / 3 | — | — | — |
| `/knowledge/instructions` | yes | yes | — | yes | — | — | /knowledge, /knowledge/browse, /knowledge/instructions, /knowledge/instructions/:shard | 1 / 2 | yes | — | yes |
| `/knowledge/instructions/:shard` | — | — | — | — | — | — | /knowledge/browse, /knowledge/domain/:slug, /knowledge/instructions, /knowledge/instructions/:shard | 2 / 3 | — | — | — |
| `/knowledge/stories` | yes | yes | — | yes | — | — | /knowledge, /knowledge/browse, /knowledge/stories, /knowledge/stories/:shard | 1 / 2 | yes | — | yes |
| `/knowledge/stories/:shard` | — | — | — | — | — | — | /knowledge/browse, /knowledge/domain/:slug, /knowledge/stories, /knowledge/stories/:shard | 2 / 3 | — | — | — |
| `/songs` | yes | yes | — | yes | — | yes | /songs/:id, /songs/authors/:id, /songs/books/:id | 1 / 1 | yes | 13.2-browse | yes |
| `/songs/books/:id` | — | — | — | — | — | — | /songs, /songs/:id | 2 / 2 | — | 13.2-browse | yes |
| `/songs/authors/:id` | — | — | — | — | — | — | /songs, /songs/:id | (2) / 2 | — | 13.2-browse | yes |
| `/songs/:id` | — | — | — | yes | — | yes | /pipeline/:collection, /search, /songs, /songs/:id, /songs/authors/:id, /songs/books/:id, /stage4/:kind/:id | 3 / 1 | yes | 13.3-singalong, 13.3-stanza, 13.5-palette-song | yes |
| `/pipeline` | yes | yes | — | yes | — | yes | /knowledge/review, /pipeline/:collection, /stage4/:kind/:id | 1 / 1 | yes | 15.3-coverage | yes |
| `/pipeline/:collection` | — | — | — | — | — | — | /lectures, /letters, /people/:slug, /pipeline, /pipeline/:collection, /stage4/:kind/:id | 2 / 2 | yes | 15.3-coverage | yes |
| `/stage4/:kind/:id` | — | — | — | — | — | — | /books/:code/:stem, /knowledge/unit/:kind/:id, /lectures/:id, /letters/:id, /pipeline, /pipeline/:collection, /songs/:id, /source/*, /verse/:id | 2 / 2 | yes | 15.5-marker | yes |
