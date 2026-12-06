/**
 * Keys that one page handles itself (← → on a verse, f on a talk, j / k in the search results …), so that the "?" overlay
 * (Shortcuts.tsx) can list them under "On this page". The page names them next to its own key handler:
 *
 *   import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
 *   const PAGE_KEYS: PageKey[] = [{ keys: ["←"], label: "Previous verse" }, { keys: ["f"], label: "Focus view on or off" }];
 *   …  usePageKeys(PAGE_KEYS);      // inside the component
 *
 * Pass a constant (module level, or made with useMemo): a new array on every render registers it again.
 */
import { useEffect } from "react";
import { create } from "zustand";

/** One key of a page: `keys` is the sequence (["f"], ["←"], ["g", "h"]), `also` other sequences that do the same. */
export interface PageKey { keys: readonly string[]; also?: readonly (readonly string[])[]; label: string }

/** Every list of the pages that are mounted now, in the order they were mounted. */
export const usePageKeyLists = create<{ lists: (readonly PageKey[])[] }>(() => ({ lists: [] }));

/** List these keys in the "?" overlay for as long as the calling page is mounted. */
export function usePageKeys(keys: readonly PageKey[] | null | undefined) {
  useEffect(() => {
    if (!keys?.length) return;
    usePageKeyLists.setState((s) => ({ lists: [...s.lists, keys] }));
    return () => usePageKeyLists.setState((s) => ({ lists: s.lists.filter((l) => l !== keys) }));
  }, [keys]);
}
