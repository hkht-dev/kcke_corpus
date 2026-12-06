/**
 * The rows of the account's `saved_items` table that carry "where you stopped" and the reading plans (roadmap U9,
 * parts 2 and 3) instead of a bookmark. No database change: the table takes any kind, and these rows are kept out of
 * the bookmarks wherever the bookmarks are read (features/me/sync.ts fetchSaved, features/me/store.ts cleanSaved).
 *
 *   kind "continue", item_id "device:<id>"   one row per device: its name (title), its newest place (href, so that an
 *                                            older copy of the site, which would list the row as a bookmark, at least
 *                                            leads somewhere useful) and its places, as JSON in `note`
 *   kind "continue", item_id "plans"         the reader's reading plans, as JSON in `note`
 *
 * "Delete my data" removes them with every other row of the account (delete_my_data(), migration 0004).
 * Kept free of imports: the stores of features/me read it while they are being created.
 */
export const ACCOUNT_KIND = "continue";
export const PLANS_ROW = "plans";
export const DEVICE_ROW_PREFIX = "device:";
