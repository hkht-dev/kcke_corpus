/**
 * The search shortcut as the reader's own keyboard writes it: "⌘K" on a Mac, an iPhone or an iPad, "Ctrl K" everywhere
 * else (the shortcut itself answers to both; components/Layout). Decided in the browser: a page drawn by a server, and
 * the first paint, show the Apple form, and React puts the right one in at once (useSyncExternalStore).
 */
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

function isApple(): boolean {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent || "");
}
const still = () => () => {};

/** True where ⌘ is the modifier key (Apple devices). */
export function useAppleKeys(): boolean {
  return useSyncExternalStore(still, isApple, () => true);
}

/** `<ShortcutKey/>` → ⌘K or Ctrl K; `<ShortcutKey k="J"/>` for another letter. */
export function ShortcutKey({ k = "K", className }: { k?: string; className?: string }) {
  const apple = useAppleKeys();
  return <kbd className={cn("kbd", className)}>{apple ? `⌘${k}` : `Ctrl ${k}`}</kbd>;
}
