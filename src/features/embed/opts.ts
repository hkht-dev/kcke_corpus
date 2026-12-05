/**
 * Embed options from a frame's query string (theme, layers, accent, compact). A file of its own, free of other imports,
 * because the app's first, small part reads the theme from it (embed/prime.ts) before the site itself has loaded.
 * Re-exported by ./lib, where the rest of the embed helpers live.
 */
export type EmbedTheme = "light" | "sepia" | "dark";
export type VerseLayer = "deva" | "iast" | "tr" | "purport";
export interface EmbedOpts { theme: EmbedTheme; layers: VerseLayer[]; accent: string | null; compact: boolean }

export const THEMES: EmbedTheme[] = ["light", "sepia", "dark"];
export const LAYER_KEYS: VerseLayer[] = ["deva", "iast", "tr", "purport"];
export const DEFAULT_LAYERS: VerseLayer[] = ["deva", "iast", "tr"];
export const DEFAULT_OPTS: EmbedOpts = { theme: "light", layers: DEFAULT_LAYERS, accent: null, compact: false };

const LAYER_ALIAS: Record<string, VerseLayer> = {
  deva: "deva", devanagari: "deva", sanskrit: "deva", script: "deva", iast: "iast", translit: "iast", transliteration: "iast",
  tr: "tr", translation: "tr", purport: "purport",
};
export function parseOpts(sp: URLSearchParams): EmbedOpts {
  const th = (sp.get("theme") ?? "").toLowerCase();
  const theme: EmbedTheme = th === "auto"
    ? (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : (THEMES as string[]).includes(th) ? (th as EmbedTheme) : DEFAULT_OPTS.theme;
  let layers = DEFAULT_LAYERS;
  const lp = sp.get("layers");
  if (lp != null) {
    const want = new Set(lp.split(/[,\s|]+/).map((s) => LAYER_ALIAS[s.trim().toLowerCase()]).filter(Boolean));
    const got = LAYER_KEYS.filter((k) => want.has(k));
    if (got.length) layers = got;
  }
  const a = (sp.get("accent") ?? "").trim().replace(/^#/, "");
  const accent = /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(a) ? a.toLowerCase() : null;
  const c = (sp.get("compact") ?? "").toLowerCase();
  return { theme, layers, accent, compact: c === "1" || c === "true" || c === "yes" };
}
