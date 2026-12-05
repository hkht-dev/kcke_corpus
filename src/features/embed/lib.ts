/** Shared helpers of the embed feature: option parsing, URL + snippet builders, reference parsing. No React in here. */
import { fold, to, verseLabel } from "@/lib/refs";
import type { LectureCol, VerseStub } from "@/lib/types";

export type EmbedKind = "verse" | "letter" | "talk" | "today" | "daily-verse";
export type EmbedTheme = "light" | "sepia" | "dark";
export type VerseLayer = "deva" | "iast" | "tr" | "purport";
export interface EmbedTarget { kind: EmbedKind; id?: string; seg?: number | null }
export interface EmbedOpts { theme: EmbedTheme; layers: VerseLayer[]; accent: string | null; compact: boolean }

export const THEMES: EmbedTheme[] = ["light", "sepia", "dark"];
export const LAYER_KEYS: VerseLayer[] = ["deva", "iast", "tr", "purport"];
export const DEFAULT_LAYERS: VerseLayer[] = ["deva", "iast", "tr"];
export const DEFAULT_OPTS: EmbedOpts = { theme: "light", layers: DEFAULT_LAYERS, accent: null, compact: false };
/** postMessage protocol: the embed tells its host how tall it is … */
export const HEIGHT_MSG = "vani-embed-height";
/** … and a same-origin host (the in-site live preview) may push new options without reloading the frame. */
export const OPTS_MSG = "vani-embed-opts";
export const SITE = "Vāṇī Atlas";

export const isVerseKind = (k: EmbedKind) => k === "verse" || k === "daily-verse";
export const targetKey = (t: EmbedTarget) => `${t.kind}:${t.id ?? ""}:${t.seg ?? ""}`;

/* ---------- options <-> query string ---------- */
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
/** `full` always spells out the layers (used for the live-preview message, where "absent" must not mean "default"). */
export function optsQuery(o: EmbedOpts, kind: EmbedKind, extra: Record<string, string | number | null | undefined> = {}, full = false): string {
  const q: string[] = [`theme=${o.theme}`];
  if (full || (isVerseKind(kind) && o.layers.join() !== DEFAULT_LAYERS.join())) q.push(`layers=${o.layers.join(",")}`);
  if (o.accent) q.push(`accent=${o.accent}`);
  if (o.compact) q.push("compact=1");
  for (const [k, v] of Object.entries(extra)) if (v != null && v !== "") q.push(`${k}=${encodeURIComponent(String(v))}`);
  return q.join("&");
}

/* ---------- URLs ---------- */
export function embedPath(t: EmbedTarget): string {
  if (t.kind === "today") return "/embed/today";
  if (t.kind === "daily-verse") return "/embed/daily-verse";
  return `/embed/${t.kind}/${encodeURIComponent(t.id ?? "")}`;
}
export function embedSrc(t: EmbedTarget, o: EmbedOpts, extra: Record<string, string | number | null | undefined> = {}): string {
  return `${embedPath(t)}?${optsQuery(o, t.kind, { seg: t.kind === "talk" ? t.seg : null, ...extra })}`;
}
/** The full page on the site that an embed points back to. */
export function sitePath(t: EmbedTarget): string {
  switch (t.kind) {
    case "verse": return to.verse(t.id ?? "");
    case "letter": return to.letter(t.id ?? "");
    case "talk": return to.lecture(t.id ?? "", t.seg);
    case "today": return to.today();
    case "daily-verse": return to.library();
  }
}

/* ---------- copy-paste snippets ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const EMBED_MAX_WIDTH = 640;

export function iframeSnippet(origin: string, t: EmbedTarget, o: EmbedOpts, height: number, title: string): string {
  // color-scheme:light keeps the frame's canvas transparent even on host pages that declare a dark colour scheme.
  return `<iframe src="${esc(origin + embedSrc(t, o))}" title="${esc(title)}" loading="lazy"\n  style="width:100%;max-width:${EMBED_MAX_WIDTH}px;height:${Math.max(120, Math.round(height))}px;border:0;display:block;color-scheme:light"></iframe>`;
}
export function scriptSnippet(origin: string, t: EmbedTarget, o: EmbedOpts, fallback: { text?: string; label: string }): string {
  const attrs = [`class="vani-embed"`];
  if (t.kind === "today" || t.kind === "daily-verse") attrs.push(`data-widget="${t.kind}"`);
  else attrs.push(`data-${t.kind}="${esc(t.id ?? "")}"`);
  if (t.kind === "talk" && t.seg) attrs.push(`data-seg="${t.seg}"`);
  attrs.push(`data-theme="${o.theme}"`);
  if (isVerseKind(t.kind) && o.layers.join() !== DEFAULT_LAYERS.join()) attrs.push(`data-layers="${o.layers.join(",")}"`);
  if (o.accent) attrs.push(`data-accent="${o.accent}"`);
  if (o.compact) attrs.push(`data-compact="1"`);
  const body = (fallback.text ? `  <p>${esc(fallback.text)}</p>\n` : "") + `  <a href="${esc(origin + sitePath(t))}">${esc(fallback.label)}</a>\n`;
  return `<blockquote ${attrs.join(" ")}>\n${body}</blockquote>\n<script async src="${esc(origin)}/embed.js" charset="utf-8"></script>`;
}

/* ---------- text ---------- */
/** Strip the light corpus markdown (for plain-text contexts such as the no-JS fallback). */
export const plain = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*\n]+)\*/g, "$1");
/** Remove a dangling `*` / `**` left behind when an excerpt is cut inside emphasised text. */
function balance(s: string): string {
  let out = s;
  if ((out.match(/\*\*/g)?.length ?? 0) % 2) { const i = out.lastIndexOf("**"); out = out.slice(0, i) + out.slice(i + 2); }
  const single = out.replace(/\*\*/g, "");
  if ((single.match(/\*/g)?.length ?? 0) % 2) { const i = out.search(/(?<!\*)\*(?!\*)(?![\s\S]*(?<!\*)\*(?!\*))/); if (i >= 0) out = out.slice(0, i) + out.slice(i + 1); }
  return out;
}
/** Cut near `max` characters: at a sentence end when one is close, otherwise at a word boundary with an ellipsis. */
export function excerpt(s: string, max: number): { text: string; cut: boolean } {
  const t = s.replace(/\r/g, "").trim();
  if (t.length <= max) return { text: t, cut: false };
  const head = t.slice(0, max + 1);
  const sent = Math.max(head.lastIndexOf(". "), head.lastIndexOf("? "), head.lastIndexOf("! "), head.lastIndexOf(".\n"));
  if (sent > max * 0.72) return { text: balance(t.slice(0, sent + 1)), cut: true };
  let at = head.lastIndexOf(" ");
  if (at < max * 0.6) at = max;
  return { text: balance(t.slice(0, at).replace(/[\s,;:—–-]+$/, "")) + "…", cut: true };
}
/** A full ISO day ("1973-01-09"), as opposed to null / partial dates. */
export const isFullDate = (d: string | null | undefined): boolean => !!d && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);

/* ---------- ids ---------- */
const LILAS: Record<string, string> = { adi: "ADI", madhya: "MADHYA", antya: "ANTYA" };
const p2 = (n: number) => String(n).padStart(2, "0");
const p3 = (n: number) => String(n).padStart(3, "0");
function buildVerseId(book: string, lila: string | undefined, n: number[]): string | null {
  const ok = (...v: number[]) => v.every((x) => Number.isInteger(x) && x >= 0 && x < 1000);
  switch (book) {
    case "BG": return n.length >= 2 && ok(n[0], n[1]) && n[0] > 0 ? `BG_${n[0]}_${p2(n[1])}` : null;
    case "SB": return n.length >= 3 && ok(n[0], n[1], n[2]) && n[0] > 0 ? `SB_${n[0]}_${p2(n[1])}_${p3(n[2])}` : null;
    case "CC": return lila && n.length >= 2 && ok(n[0], n[1]) ? `CC_${lila}_${p2(n[0])}_${p3(n[1])}` : null;
    case "ISO": case "NOI": return n.length >= 1 && ok(n[0]) ? `${book}_${p2(n[0])}` : null;
    default: return null;
  }
}
/** Normalise any spelling of a verse id (BG_02_13, bg-2-13, BG_2_13) to the file-stem form used on disk:
 *  BG_2_13 · SB_1_02_006 · CC_MADHYA_20_108 · ISO_02 · NOI_05. Returns null when it is not a verse id. */
export function canonVerseId(raw: string): string | null {
  const p = raw.trim().toUpperCase().split(/[_\-.:\s]+/).filter(Boolean);
  const book = p[0];
  if (!book || !["BG", "SB", "CC", "ISO", "NOI"].includes(book)) return null;
  const lila = book === "CC" ? LILAS[(p[1] ?? "").toLowerCase()] : undefined;
  const rest = p.slice(book === "CC" ? 2 : 1);
  if (!rest.length || !rest.every((s) => /^\d+$/.test(s))) return null;
  return buildVerseId(book, lila, rest.map((s) => parseInt(s, 10)));
}
/** A file may cover a verse range (BG 1.16–18 lives in BG_1_16): find the file that contains `id` in its chapter list. */
export function coveringId(stubs: VerseStub[], id: string): string | null {
  if (stubs.some((s) => s.id === id)) return id;
  const n = parseInt(id.split("_").pop() ?? "", 10);
  if (!Number.isFinite(n)) return null;
  for (const s of stubs) {
    const m = s.label.match(/(\d+)\s*[–—-]\s*(\d+)$/);
    if (m && n >= parseInt(m[1], 10) && n <= parseInt(m[2], 10)) return s.id;
  }
  return null;
}
/** "Īśo Invocation" for ISO_00, otherwise the shared verseLabel. */
export const refLabel = (id: string) => (id === "ISO_00" ? "Īśo Invocation" : verseLabel(id));
/** The folder a talk lives in can be read off its id (660302_BG_… → BG; walks, room conversations … → CONV). */
export function guessCol(id: string): LectureCol {
  const c = id.match(/^\d{6}_?([A-Z]+)/)?.[1];
  return c === "BG" || c === "SB" || c === "CC" ? c : "CONV";
}

/** Free text → embed target: "bg 2.13", "SB 1.2.6", "cc madhya 20.108", "īśo 1", canonical ids, letter / talk ids, or a page URL of this site. */
export function parseRef(input: string): EmbedTarget | null {
  const s = input.trim();
  if (!s) return null;
  const url = s.match(/\/(embed\/verse|embed\/letter|embed\/talk|verse|compare|letters|lectures)\/([^?#\s/]+)([?#]\S*)?/);
  if (url) {
    let id = url[2];
    try { id = decodeURIComponent(id); } catch { /* keep as typed */ }
    const tail = url[3] ?? "";
    if (/verse|compare/.test(url[1])) { const c = canonVerseId(id); return c ? { kind: "verse", id: c } : null; }
    if (/letter/.test(url[1])) return { kind: "letter", id };
    const seg = tail.match(/#S0*(\d+)/i)?.[1] ?? tail.match(/[?&]seg=(\d+)/)?.[1];
    return { kind: "talk", id, seg: seg ? parseInt(seg, 10) : null };
  }
  if (/^LTR_\w+$/i.test(s)) return { kind: "letter", id: s.toUpperCase() };
  const talk = s.match(/^(\d{6}_?[^\s#]+)(?:#S0*(\d+))?$/);
  if (talk) return { kind: "talk", id: talk[1], seg: talk[2] ? parseInt(talk[2], 10) : null };
  const f = fold(s).replace(/[()[\]"“”]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(on this day|this day|today)$/.test(f)) return { kind: "today" };
  if (/^(daily[ -]?verse|verse of the day)$/.test(f)) return { kind: "daily-verse" };
  const word = f.match(/^[a-z][a-z.\s_-]*/)?.[0].replace(/[.\s_-]+/g, " ").trim() ?? "";
  const nums = (f.slice(f.search(/\d/) < 0 ? f.length : f.search(/\d/)).match(/\d+/g) ?? []).map((x) => parseInt(x, 10));
  let book: string | null = null;
  if (/^(bg|b g|gita|bhagavad)/.test(word)) book = "BG";
  else if (/^(sb|s b|bhag|srimad)/.test(word)) book = "SB";
  else if (/^(cc|c c|caitanya)/.test(word)) book = "CC";
  else if (/^(iso|isopanisad|sri iso)/.test(word)) book = "ISO";
  else if (/^(noi|nectar|upadesamrta)/.test(word)) book = "NOI";
  if (!book) return null;
  if (book === "ISO" && !nums.length && /invocation/.test(word)) nums.push(0);
  const id = buildVerseId(book, book === "CC" ? LILAS[word.match(/adi|madhya|antya/)?.[0] ?? ""] : undefined, nums);
  return id ? { kind: "verse", id } : null;
}

/* ---------- dates for the two calendar widgets ---------- */
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "MM-DD" of the viewer's local day, or of an explicit ?date= (MM-DD or YYYY-MM-DD). */
export function monthDay(param?: string | null, now = new Date()): string {
  const m = (param ?? "").match(/(?:^|-)(\d{2})-(\d{2})$/);
  if (m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) return `${m[1]}-${m[2]}`;
  return `${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
}
export const monthDayLabel = (md: string) => `${parseInt(md.slice(3), 10)} ${MONTHS[parseInt(md.slice(0, 2), 10) - 1]}`;
/** Days since the epoch for the viewer's local calendar day: the seed of the verse of the day. */
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
/** Walks the whole list in a scrambled but fixed order (7919 is prime), so consecutive days feel unrelated. */
export function pickDaily<T>(list: T[], day: number): T | undefined {
  return list.length ? list[(((day * 7919) % list.length) + list.length) % list.length] : undefined;
}

/** The in-site gallery / how-to page of this feature. */
export const EMBED_PAGE = "/embed";
