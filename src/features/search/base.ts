/**
 * What every part of the search code shares: where the search bundle is served from, and the five kinds of text in it.
 * (A module of its own, so that the record table and the Pagefind loader can both read it.)
 */

/** Where the bundle is served from, always with a trailing slash. Override with VITE_PAGEFIND_BASE. */
export const PAGEFIND_BASE = ((import.meta.env.VITE_PAGEFIND_BASE as string | undefined)?.trim() || "/pagefind/").replace(/\/*$/, "/");

export type Kind = "Verse" | "Talk" | "Letter" | "Book" | "Song";
/** Reading order: scripture first, then what was spoken, written, published and sung. The "All" tab deals results in this order. */
export const KINDS: Kind[] = ["Verse", "Talk", "Letter", "Book", "Song"];
