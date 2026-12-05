import type { Theme } from "@/lib/store";

export const THEME_ORDER: Theme[] = ["light", "sepia", "dark"];
/** page background per theme — mirrors --bg in index.css; used for the browser UI colour */
const CHROME: Record<Theme, string> = { light: "#fbf8f1", sepia: "#f3e9d2", dark: "#0a0b14" };

/** Put the theme class on <html> and keep the browser chrome colour in step. Safe to call before React mounts. */
export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const c = document.documentElement.classList;
  if (!c.contains(theme) || THEME_ORDER.some((t) => t !== theme && c.contains(t))) { c.remove("light", "sepia", "dark"); c.add(theme); }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", CHROME[theme]);
}
