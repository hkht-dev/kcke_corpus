/**
 * Personal contact data in the raw stage 4 files — withheld from the raw-file viewer (audit A8b-02).
 *
 * 378 of the 50,933 mirrored stage 4 files name, in `source_record.input_file_trace.input_file_supplied_by`, the e-mail
 * address of the person who supplied the input file (counted over every file, every key and every value, running text
 * included: no other field holds one). The mirror stays byte for byte as the source has it (CLAUDE.md rule 1); what the
 * viewer shows, copies and downloads is the file with every e-mail address withheld:
 *   · a field that names who supplied a file (S4_WITHHELD_KEYS) loses its whole value when that value holds an address;
 *   · any other e-mail-like string, wherever it stands (a key, a value, deep inside, within running text), is replaced.
 * A file with nothing to withhold is handed out untouched, byte for byte.
 *
 * Plain TypeScript without imports: `node scripts/check_stage4_privacy.mjs` loads THIS module as it is, runs it over every
 * stage 4 file and over the generated data, and fails when anything e-mail-like could still reach a page.
 */

/** What the viewer puts in place of a withheld field, and of an address inside running text. */
export const S4_WITHHELD = "[withheld]";
export const S4_EMAIL_WITHHELD = "[e-mail address withheld]";
/** Fields that name the person who supplied a file: the whole value is withheld when it holds an e-mail address. */
export const S4_WITHHELD_KEYS: readonly string[] = ["input_file_supplied_by"];

/**
 * An e-mail-like string, in any script: a local part, an at sign (@, full-width ＠ or small ﹫), a domain with at least one
 * dot, and a last label of two or more letters. Price notes ("12 @ $1.50") and text pointers ("LTR_x@~120-180") do not match.
 */
export const S4_EMAIL_SOURCE =
  "[\\p{L}\\p{N}\\p{M}!#$%&'*+/=?^_`{|}~.\\-]+[@\\uFF20\\uFE6B][\\p{L}\\p{N}\\p{M}\\-]+(?:\\.[\\p{L}\\p{N}\\p{M}\\-]+)*\\.\\p{L}[\\p{L}\\p{M}]+";
const EMAIL_ALL = new RegExp(S4_EMAIL_SOURCE, "gu");
const EMAIL_ONE = new RegExp(S4_EMAIL_SOURCE, "u");
/** An at sign in raw JSON text, written out or as a \u escape. A text without one holds no e-mail-like string. */
const AT_IN_RAW = /[@＠﹫]|\\u(?:0040|ff20|fe6b)/i;
/** One JSON string literal (outside string literals JSON text holds no quotation mark). */
const STRING_LITERAL = /"(?:[^"\\]|\\.)*"/g;

export const s4HasEmail = (s: string): boolean => EMAIL_ONE.test(s);
export const s4MaskEmails = (s: string): string => s.replace(EMAIL_ALL, S4_EMAIL_WITHHELD);

/** One withheld place: its path in the file (array positions as []) and whether the whole value went. */
export interface S4Withheld { path: string; key: string; whole: boolean }
export interface S4Redacted { value: unknown; withheld: S4Withheld[] }

const isWithheldKey = (k: string | null): boolean => k != null && S4_WITHHELD_KEYS.includes(k);

/** The parsed file with every e-mail address withheld (a new value; the input is not changed). */
export function s4RedactValue(input: unknown): S4Redacted {
  const withheld: S4Withheld[] = [];
  const walk = (x: unknown, path: string, key: string | null): unknown => {
    if (typeof x === "string") {
      if (!s4HasEmail(x)) return x;
      const whole = isWithheldKey(key);
      withheld.push({ path, key: key ?? "", whole });
      return whole ? S4_WITHHELD : s4MaskEmails(x);
    }
    if (Array.isArray(x)) return x.map((y) => walk(y, `${path}[]`, null));
    if (x !== null && typeof x === "object") {
      // Object.fromEntries defines every key as an own property (a key "__proto__" stays data, as JSON.parse made it)
      return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k0, y]) => {
        let k = k0;
        if (s4HasEmail(k0)) { k = s4MaskEmails(k0); withheld.push({ path: path ? `${path}.${k}` : k, key: k, whole: false }); }
        return [k, walk(y, path ? `${path}.${k}` : k, k)];
      }));
    }
    return x;
  };
  return { value: walk(input, "", null), withheld };
}

/**
 * The same, on the raw text, keeping its layout: only the string literals that hold an address are rewritten; every
 * other byte stays as the source has it.
 */
export function s4RedactText(text: string): string {
  let key: string | null = null;      // the key just read …
  let valueFrom = -1;                 // … and where its value starts (after the colon)
  return text.replace(STRING_LITERAL, (lit: string, at: number) => {
    const ownerKey = valueFrom >= 0 && text.slice(valueFrom, at).trim() === "" ? key : null;
    key = null; valueFrom = -1;
    let s: string;
    try { s = JSON.parse(lit) as string; } catch { return lit; }
    let j = at + lit.length;
    while (j < text.length && (text[j] === " " || text[j] === "\n" || text[j] === "\r" || text[j] === "\t")) j++;
    if (text[j] === ":") {            // a key
      key = s; valueFrom = j + 1;
      return s4HasEmail(s) ? JSON.stringify(s4MaskEmails(s)) : lit;
    }
    if (!s4HasEmail(s)) return lit;
    return JSON.stringify(isWithheldKey(ownerKey) ? S4_WITHHELD : s4MaskEmails(s));
  });
}

/** Deep equality of two parsed JSON values (key order included). */
export function s4SameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => s4SameJson(x, bb[i]));
  }
  const ka = Object.keys(a), kb = Object.keys(b);
  const ra = a as Record<string, unknown>, rb = b as Record<string, unknown>;
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && s4SameJson(ra[k], rb[k]));
}

export interface S4RedactedFile { value: unknown; text: string; withheld: S4Withheld[] }

/**
 * One raw stage 4 file as the viewer hands it out: the parsed value for the tree, the text for Copy and Download, and
 * what was withheld. Throws when the text is not JSON. Nothing withheld: the text is returned exactly as given.
 */
export function s4Redact(text: string): S4RedactedFile {
  const value: unknown = JSON.parse(text);
  if (!AT_IN_RAW.test(text)) return { value, text, withheld: [] };
  const r = s4RedactValue(value);
  if (!r.withheld.length) return { value, text, withheld: [] };
  let out = s4RedactText(text);
  let same = false;
  try { same = s4SameJson(JSON.parse(out), r.value); } catch { same = false; }
  // the layout-keeping rewrite must give exactly the redacted value; when it cannot (an unusual file), re-write the whole file
  if (!same) out = JSON.stringify(r.value, null, 2) + "\n";
  return { value: r.value, text: out, withheld: r.withheld };
}
