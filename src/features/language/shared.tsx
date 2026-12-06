import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Search, X } from "lucide-react";
import { fold } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { compact, nf } from "@/components/ui";
import { devanagariToIast, hasDevanagari, looseKey, spellingsOf } from "@/features/search/deva";

export const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
/** Shard key for a word / first line: a–z of the diacritic-folded text, "_" otherwise (same rule as the index builder). */
export const shardOf = (s: string): string => { const c = fold(s.trim())[0]; return c && c >= "a" && c <= "z" ? c : "_"; };
/** Search key: diacritics folded, punctuation and spaces removed — so "dharmaksetre" finds "dharma-kṣetre". */
export const squash = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "");
/* Every book of scripture is of the one collection "verses" and takes its colour. (The other collection colours mean
   talks, letters, prose books and songs — and nothing else — so the books are told apart by their names, not by hue.) */
export const BOOK_TEXT: Record<string, string> = { BG: "text-verses", SB: "text-verses", CC: "text-verses", ISO: "text-verses", NOI: "text-verses" };
export const BOOK_BG: Record<string, string> = { BG: "bg-verses", SB: "bg-verses", CC: "bg-verses", ISO: "bg-verses", NOI: "bg-verses" };

/* ───────────────────────────── which letters have entries ───────────────────────────── */

/** The letters a Sanskrit or Bengali text in Roman transliteration can begin with once its diacritics are folded: the
 *  scheme has no f, q, w, x or z. It decides while (or where) the per-letter counts of an index are not known. */
export const ROMAN_INITIALS = "abcdeghijklmnoprstuvy";
/** Can this letter have entries? By the counts of the index when they are known, else by the alphabet. A page asks for
 *  the file of a letter only when this says yes, so that no request is made for a file that does not exist. */
export const hasEntries = (letter: string, counts?: Record<string, number>): boolean =>
  counts ? Object.prototype.hasOwnProperty.call(counts, letter) && counts[letter] > 0 : letter.length === 1 && ROMAN_INITIALS.includes(letter);
/** The first letter with entries: what an unknown letter in the address falls back to. */
export const firstLetter = (counts?: Record<string, number>): string => [...LETTERS, "_"].find((l) => hasEntries(l, counts)) ?? "a";
/** A letter as the reader sees it: "A" … "Z", and "#" for everything that does not begin with a Latin letter. */
export const letterName = (l: string) => (l === "_" ? "#" : l.toUpperCase());
export const letterTabId = (panelId: string, letter: string) => `${panelId}-tab-${letter}`;

/* ───────────────────────────── what was typed ───────────────────────────── */

/** A query as it is searched: Devanagari is read as IAST (कृष्ण → kṛṣṇa), the way the search page does. */
export interface Typed {
  /** what the reader typed, trimmed */
  typed: string;
  /** what is searched: `typed`, with every run of Devanagari transliterated */
  text: string;
  /** `text` as the lists are keyed: diacritics folded, only letters and digits (see squash) */
  key: string;
  /** `text` is a transliteration of what was typed */
  transliterated: boolean;
  /** something was typed, but nothing of it is a Roman letter, a digit or Devanagari (another script, signs only) */
  unreadable: boolean;
}
export function readQuery(q: string): Typed {
  const typed = q.trim();
  const text = hasDevanagari(typed) ? devanagariToIast(typed) : typed;
  const key = squash(text);
  return { typed, text, key, transliterated: text !== typed && key !== "", unreadable: typed !== "" && key === "" };
}
/** Under a search box: what a Devanagari query was read as (the words of the search page). */
export function TranslitNote({ query, className }: { query: Typed; className?: string }) {
  if (!query.transliterated) return null;
  return (
    <p role="status" data-translit className={cn("mt-2 text-xs text-muted", className)}>
      Searched as <b lang="sa-Latn" className="font-semibold text-ink">{query.text}</b> <span className="text-faint">— transliterated from Devanagari</span>
    </p>
  );
}

/* ───────────────────────────── everyday spellings (A1b-19) ───────────────────────────── */

/** The letter a typed text is looked up under: its own first letter — or, for an everyday spelling of a name that the
 *  texts begin with another letter ("Brindavan", "Braj" → vṛndāvana, vraja), the first letter of the texts' spelling
 *  (search's list of everyday spellings, features/search/deva.ts). */
export const shardOfTyped = (text: string): string => shardOf(spellingsOf(text) ?? text);
/** The forgiving key of search (`looseKey`, features/search/deva.ts) of a head-word or a first line read as ONE word —
 *  hyphens and spaces go first, so that "dharma kshetre" meets dharma-kṣetre: sh/ṣ/ś → s, ch → c, w → v, ee → i,
 *  oo → u, "ri" for ṛ → r, a final a dropped. "Krishna" meets kṛṣṇa, "shastra" śāstra, "Vrindavan" vṛndāvana. */
const looseOf = (s: string) => looseKey(s.replace(/[^\p{L}\p{M}]+/gu, ""));
/** The keys a typed text is compared with: the text read as one word, and read word by word (each word through the list
 *  of everyday spellings: "Shrimad Bhagwatam" → śrīmad-bhāgavatam). A key of fewer than two letters finds nothing. */
export const looseTyped = (s: string): string[] => [...new Set([looseOf(s), looseKey(s).replace(/\s+/g, "")])].filter((k) => k.length >= 2);
const looseCache = new WeakMap<object, string[]>();
/** The forgiving keys of a list, in its order: made once per list, and only when asked for — some ten thousand
 *  head-words take a few tenths of a second, so the pages ask only when the letters as typed match nothing. */
export function looseKeys<X>(rows: X[], text: (r: X) => string): string[] {
  let keys = looseCache.get(rows);
  if (!keys) { keys = rows.map((r) => looseOf(text(r))); looseCache.set(rows, keys); }
  return keys;
}
/** Under a search box, when the list shows what the typed text reads like in the spelling of the texts. */
export function LooseNote({ typed, className }: { typed: string; className?: string }) {
  return (
    <p role="status" data-loose className={cn("mt-2 text-xs text-muted", className)}>
      Nothing here is written “<span className="text-ink">{typed}</span>”: shown is what reads like it in the spelling of the
      texts <span className="text-faint">(ś or ṣ for sh, c for ch, ṛ for ri, diacritics added)</span>.
    </p>
  );
}

/* ───────────────────────────── meanings ───────────────────────────── */

/** A meaning without the emphasis markers of the source ("the word *ca*" → "the word ca"): for titles and for matching. */
export const plainGloss = (s: string) => (s.includes("*") ? s.replace(/\*/g, "") : s);
/** A meaning as the word-for-word gives it. The source marks a Sanskrit word inside a meaning with asterisks ("the word
 *  *ca*"): it is drawn in italics, as on the verse page, and the markers are never shown. No links — a meaning often
 *  stands inside one. */
export function Gloss({ text }: { text: string }) {
  if (!text.includes("*")) return <>{text}</>;
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of text.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*/g)) {
    if (m.index > last) out.push(plainGloss(text.slice(last, m.index)));
    out.push(<em key={i++}>{m[1] ?? m[2]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(plainGloss(text.slice(last)));
  return <>{out}</>;
}

/* ───────────────────────────── letters ───────────────────────────── */

/** A–Z tab strip (plus "#" for everything that does not start with a Latin letter). Scrolls sideways on phones.
 *  Keyboard: the strip is ONE Tab stop; ← → Home End move along the letters that have entries, and the list follows
 *  after a short rest (every letter is a file of its own: a run along the row must not fetch each of them).
 *  The element that shows the chosen letter carries role="tabpanel", id={panelId} and
 *  aria-labelledby={letterTabId(panelId, letter)}. */
export function LetterTabs({ value, onChange, counts, counting, label, noun, panelId }: {
  value: string; onChange: (l: string) => void;
  /** entries per letter, once known: shown under the letters; a letter without entries cannot be chosen */
  counts?: Record<string, number>;
  /** the counts are known or on their way: keep their line under the letters, so the row does not grow when they arrive */
  counting?: boolean;
  label: string;
  /** what the counts count, singular and plural: ["word", "words"] */
  noun: [string, string];
  panelId: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const latest = useRef(onChange);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => { latest.current = onChange; });
  useEffect(() => () => window.clearTimeout(pending.current), []);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest", inline: "center" }); }, [value]);

  const letters = [...LETTERS, ...(counts && hasEntries("_", counts) ? ["_"] : [])];
  const can = (l: string) => hasEntries(l, counts);
  // the one Tab stop: the chosen letter — or the first that can be chosen, when the chosen one has no entries
  const stop = can(value) && letters.includes(value) ? value : letters.find(can);
  const pick = (l: string) => { window.clearTimeout(pending.current); pending.current = undefined; latest.current(l); };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tabs = Array.from(strip.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)') ?? []);
    if (!tabs.length) return;
    e.preventDefault();
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : ((i < 0 ? 0 : i + (e.key === "ArrowLeft" ? -1 : 1)) + tabs.length) % tabs.length;
    const el = tabs[next];
    el.focus();
    window.clearTimeout(pending.current);
    pending.current = window.setTimeout(() => { pending.current = undefined; if (el.dataset.letter) latest.current(el.dataset.letter); }, 180);
  };

  return (
    <div ref={strip} role="tablist" aria-label={label} aria-orientation="horizontal" onKeyDown={onKeyDown}
      className="scrollbar-thin -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 pt-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {letters.map((l) => {
        const n = counts?.[l];
        const on = l === value;
        const none = !can(l);
        const name = letterName(l);
        return (
          <button key={l} ref={on ? active : undefined} role="tab" type="button" id={letterTabId(panelId, l)} data-letter={l}
            aria-selected={on} aria-controls={panelId} tabIndex={l === stop ? 0 : -1} disabled={none} onClick={() => pick(l)}
            title={none ? `No ${noun[0]} begins with ${l === "_" ? "another sign" : name}` : n != null ? `${nf(n)} ${noun[n === 1 ? 0 : 1]} ${l === "_" ? "that begin with another sign" : `under ${name}`}` : undefined}
            // px-1: a count of five signs ("10.3K") fits the 44 px every letter has, so the row does not re-flow when the counts arrive
            className={cn("flex min-w-11 shrink-0 flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-colors max-sm:min-h-11",
              on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent/50 hover:text-ink",
              none && "cursor-not-allowed opacity-40 hover:border-line hover:text-muted")}>
            <span className="font-display text-lg font-semibold leading-none">{name}{l === "_" && <span className="sr-only"> (other signs)</span>}</span>
            {(counts || counting) && (
              <span className={cn("mt-1 block min-h-3 text-xs tabular-nums leading-none", on ? "text-muted" : "text-faint")}>
                {counts ? <>{compact(n ?? 0)}<span className="sr-only"> {noun[n === 1 ? 0 : 1]}</span></> : null}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; autoFocus?: boolean }) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-accent" />
      {/* no outline-none here: the box shows the site's focus ring (index.css :focus-visible), not only another border colour */}
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}
        autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        className="w-full rounded-2xl border border-line bg-surface py-3.5 pl-12 pr-11 font-serif text-lg text-ink transition-colors placeholder:font-sans placeholder:text-base placeholder:text-faint focus:border-accent [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink max-sm:right-0.5 max-sm:size-11">
          <X aria-hidden className="size-4" />
        </button>
      )}
    </label>
  );
}

/** Fixed-row-height virtual list inside its own scroll box (no taller than its rows); jumps back to the top whenever the item set changes. */
export function VirtualList<X>({ items, row, rowHeight = 60, className, label }: { items: X[]; row: (x: X, i: number) => ReactNode; rowHeight?: number; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: items.length, getScrollElement: () => ref.current, estimateSize: () => rowHeight, overscan: 12 });
  useEffect(() => { ref.current?.scrollTo({ top: 0 }); }, [items]);
  return (
    <div ref={ref} role="list" aria-label={label} tabIndex={0} style={{ height: items.length * rowHeight + 2 }}
      className={cn("card scrollbar-thin max-h-[min(70vh,44rem)] overflow-y-auto overscroll-contain", className)}>
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((it) => (
          <div key={it.key} role="listitem" style={{ position: "absolute", top: 0, left: 0, right: 0, height: rowHeight, transform: `translateY(${it.start}px)` }}>
            {row(items[it.index], it.index)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Highlight the part of an IAST string that matches a squashed (folded, punctuation-free) query. */
export function Hit({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  // map squashed positions back to original string indices
  const map: number[] = []; let sq = "";
  for (let i = 0; i < text.length; i++) {
    const f = squash(text[i]);
    for (let k = 0; k < f.length; k++) { map.push(i); sq += f[k]; }
  }
  const at = sq.indexOf(q);
  if (at < 0) return <>{text}</>;
  const start = map[at]; let end = map[at + q.length - 1] + 1;
  while (end < text.length && squash(text[end]) === "" && /\p{M}/u.test(text[end])) end++; // keep combining marks with their base letter
  return <>{text.slice(0, start)}<mark className="rounded bg-accent-soft px-0.5 text-accent">{text.slice(start, end)}</mark>{text.slice(end)}</>;
}
