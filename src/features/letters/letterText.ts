import type { RawLetter } from "@/lib/types";

/* =====================================================================================
   The text of a letter as the page prints it: the parts of the letter, and its paragraphs.
   Nothing here changes corpus text. The parser only separates the parts that the raw file marks or repeats (salutation,
   closing, signature, typist's reference, postscript) and re-flows hard line breaks: every character of `body_text` and
   `postscript` lands in exactly one part, in the order of the file, and the page prints every part.

   This file runs no import (its one import is a type), so that the release check can load this very code in Node and
   compare what it yields with the stage 3 file of every letter, character for character
   (scripts/qa/flows/audit-letters-people.mjs). Keep it that way: no React, no "@/…" import that is not a type.
   ===================================================================================== */

export interface ParsedLetter {
  /** lines that precede the salutation inside body_text (formal address blocks in early letters) */
  address: string[];
  salutation: string | null;
  body: string;
  closing: string | null;
  /** "A.C. Bhaktivedanta Swami" (and any line that introduces it, e.g. "For the League of Devotees") */
  signature: string[];
  /** typist reference, e.g. "ACBS/sda" */
  typist: string | null;
  /** lines after the signature that are still part of body_text (enclosures, N.B., designations, "p.t.o.") */
  after: string | null;
  /** label the source put in front of the postscript, with its own punctuation: "P.S.", "NB:", "cc:" … */
  psLabel: string | null;
  postscript: string | null;
  /** the file's `postscript` goes on with the letter (postscriptGoesOn): it is read here as part of the body */
  joined: boolean;
}

const SIG_RE = /^(?:A\.?\s?C\.?\s?B(?:haktivedanta|\.)|Abhay\b|Goswami Abhay|Tridandi)/;
const TYPIST_RE = /^ACBS?\s*[/:]/;
/** A word glued to the typist's reference that is the label of the note which follows ("N.B.", "cc:", "Encs.", "p.t.o."). */
const PS_LABEL_RE = /^(?:P\.?\s?S\.?|N\.?\s?B\.?|n\.?b\.?|p\.s\.|c\.c\.|cc|CC|[Pp]\.[Tt]\.[Oo]\.|E[Nn][Cc][Ll]?[Ss]?|encl?s?|Enclosures?)[.:]*$/;

/** "ACBS/adbP.S." → ["ACBS/adb", "P.S."]. The reference is "ACBS" and the initials of secretary and typist; whatever the
 *  file glued on behind them belongs to the note that follows and goes back to it: a label ("N.B.", "cc:", "Encs.",
 *  "p.t.o."), a word or place in capitals ("GAYA", "L.A."), the first word of the postscript ("Please", "I"). */
function splitTypist(line: string): [string, string] {
  const m = /^(ACBS?\s*[/:]\s*)(.*)$/.exec(line);
  if (!m) return [line, ""];
  const tail = m[2];
  // a note begins at: a known label · a digit · a capitalised word · capitals after small letters ("dbL.A.", "adbGAYA", "pksI")
  const re = /P\.?S\.?|N\.?B\.?|n\.?b\.|c\.c\.|cc[.:]|cc$|CC:?|[Pp]\.[Tt]\.[Oo]\.|E[Nn][Cc]|encl?s?\b|copy\b|reply\b|c\/o|\d|[A-Z][a-z]|[a-z](?:[A-Z][A-Z.]|I$)/g;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(tail))) {
    const at = /^[a-z][A-Z]/.test(hit[0]) ? hit.index + 1 : hit.index;      // the last alternative starts one letter early
    if (at >= 2) return [m[1] + tail.slice(0, at), tail.slice(at).trim()];
    re.lastIndex = hit.index + 1;
  }
  return [line, ""];
}

/** The longest real closings run to some 115 characters ("Hoping this will meet you and your good wife … Your ever well-wisher,"). */
const CLOSING_MAX = 120;
const CLOSING_SHORT = 40;
const CLOSING_FORMULA = /\b(?:yours?|well[- ]?wisher)\b/i;
/** A whole line that is a closing formula: "Yours ever well wisher," · "I am your obediently," · "Yours affly.," */
const CLOSING_LINE = /^(?:I am,?\s+)?(?:ever\s+)?yours?\b[^!?]{0,36}[^.!?]$/i;
/** Where the closing begins in `body`, given the place [i, end) at which the file's `closing_signature` stands.
 *  The file's mark is taken as it is when it is a short phrase that starts a sentence, a line, or with a capital letter.
 *  In some sixty files it starts in the middle of a sentence instead ("… those who are engaged | in the service of the
 *  Lord. There are four things …") and often runs on to the end of the letter. Then the closing is the last sentence
 *  before the signature when that is a closing formula ("Your ever well wisher,"); otherwise there is no closing to set
 *  apart (null) and the text stays whole. Either way no sentence is cut in two. */
function closingStart(body: string, i: number, end: number): number | null {
  const startsSentence = i === 0 || /(?:[.!?:;"”’')\]]\s*|\n\s*)$/.test(body.slice(Math.max(0, i - 40), i));
  const formula = end - i <= CLOSING_SHORT && CLOSING_FORMULA.test(body.slice(i, end));      // "… I am,yours sincerely,"
  if (end - i <= CLOSING_MAX && (startsSentence || formula || !/[a-z]/.test(body[i]))) return i;
  const marked = body.slice(0, end);
  const re = /[.!?]["”’']?\s+|\n\s*/g;
  let s = -1; let m: RegExpExecArray | null;
  while ((m = re.exec(marked))) s = m.index + m[0].length;
  if (s < 0) return null;
  const last = marked.slice(s);
  return last.length <= CLOSING_SHORT && CLOSING_FORMULA.test(last) ? s : null;
}

/** A label that opens a real postscript or note: "P.S.", "N.B.", "Encl.", "cc:", "copy to …", "p.t.o.". */
const PS_HEAD_RE = /^(?:P\.?\s?S\b|N\.?\s?B\b|n\.?\s?b\b|p\.\s?s\b|c\.\s?c\b|cc\b|CC\b|[Pp]\.\s?[Tt]\.\s?[Oo]\b|E[Nn][Cc]|encl|Enclosure|[Cc]opy\b|Post\s?script)/;
/** body_text ending in the line "A.C. Bhaktivedanta Swami" (and a typist's reference): where the source cut the letter. */
const SIGNED_END = /(?:^|\n)[ \t]*A\.?\s?C\.?\s?Bhaktivedanta Swami[ \t]*(?:\n[ \t]*ACBS?\s*[/:][^\n]*)?$/;
const SIGN_OFF = /\b(?:yours?|well[- ]?wisher|sincerely|affectionately|faithfully|obediently|respectfully|thanking you)\b[^.!?]{0,40}$/i;

/** Does the file's `postscript` go on with the letter? The source ends body_text at the line "A.C. Bhaktivedanta Swami"
 *  and files the rest as the postscript — also where the name stands inside the text: in a sentence ("He is | A.C.
 *  Bhaktivedanta Swami | , a messenger from India …"), in a form ("in the name of", "Signed:"), or as the letterhead
 *  above a letter that then stands whole in `postscript` ("A.C. Bhaktivedanta Swami | Camp Bombay July 28, 1965 My dear
 *  Buro, …"): 78 files. That is no postscript. A real one follows a sign-off ("Your ever well-wisher,") or a finished
 *  sentence, or opens with its label. */
export function postscriptGoesOn(raw: RawLetter): boolean {
  const ps = raw.postscript?.trim();
  if (!ps || PS_HEAD_RE.test(ps)) return false;
  const body = (raw.body_text ?? "").replace(/\r/g, "").trim();
  const m = SIGNED_END.exec(body);
  if (!m) return false;
  const head = body.slice(0, m.index).trim();
  if (!head) return true;                                                         // nothing but the letterhead
  // the postscript closes a quotation that the body left open (a telegram quoted: "… Letter follows. | " The idea is …")
  if (/^["”]/.test(ps) && (head.match(/["“”]/g) ?? []).length % 2 === 1) return true;
  const last = head.slice(head.lastIndexOf("\n") + 1).trim();
  return !(SIGN_OFF.test(last) || CLOSING_LINE.test(last) || /[.!?]["”’')\]]*$/.test(head));
}

export function parseLetter(raw: RawLetter): ParsedLetter {
  const meta = raw.metadata ?? ({} as RawLetter["metadata"]);
  let body = (raw.body_text ?? "").replace(/\r/g, "").trim();
  // A postscript that goes on with the letter is read with it, in the file's order: on the same line where it begins
  // inside a sentence (", a messenger …", "and the Zonal Secretary …"), else after a paragraph break.
  const joined = postscriptGoesOn(raw);
  if (joined) {
    const ps = raw.postscript!.replace(/\r/g, "").trim();
    body = `${body}${/^[,;:)\]]|^[a-z]/.test(ps) ? " " : "\n\n"}${ps}`;
  }
  let address: string[] = [];
  let salutation = meta.salutation?.trim() || null;
  // A few files captured the whole letter as the "salutation" — then there is nothing to separate.
  if (salutation && salutation.length > 90) salutation = null;
  if (salutation) {
    if (body.startsWith(salutation)) body = body.slice(salutation.length).trim();
    else {
      const i = body.indexOf(salutation);
      if (i > 0 && i < 500 && body[i - 1] === "\n") {
        address = body.slice(0, i).split("\n").map((l) => l.trim()).filter(Boolean);
        body = body.slice(i + salutation.length).trim();
      } else salutation = null;     // not where a salutation stands (or not in the text at all): the text stays as it is
    }
  }

  let closing = meta.closing_signature?.trim() || null;
  let signature: string[] = []; let typist: string | null = null; let after: string | null = null; let glued = "";
  const takeTail = (tail: string): boolean => {
    const lines = tail.split("\n").map((l) => l.trim()).filter(Boolean);
    const si = lines.slice(0, 3).findIndex((l) => SIG_RE.test(l));
    if (lines.length && si < 0 && !TYPIST_RE.test(lines[0])) return false; // not a sign-off block
    let rest = lines;
    if (si >= 0) { signature = lines.slice(0, si + 1); rest = lines.slice(si + 1); }
    if (rest.length && TYPIST_RE.test(rest[0])) { [typist, glued] = splitTypist(rest[0]); rest = rest.slice(1); }
    after = rest.join("\n") || null;
    return true;
  };
  let split = false;
  if (closing) {
    const found = body.lastIndexOf(closing);
    if (found < 0) closing = null;    // the page prints only what the text holds: a closing that is not in it is not shown
    else {
      const end = found + closing.length;
      const i = closingStart(body, found, end);
      if (i !== null && takeTail(body.slice(end))) { closing = body.slice(i, end).trim(); body = body.slice(0, i).trim(); split = true; }
      else closing = null; // the phrase occurs mid-letter, or is not a closing; leave the body alone
    }
  }
  if (!split) {
    // No recognisable closing: still lift a trailing signature block out of the body.
    const m = /\n\s*((?:A\.?\s?C\.?\s?Bhaktivedanta|Abhay Charan)[^\n]{0,40})(?:\n(ACBS?\s*[/:][^\n]*))?\s*$/.exec(body);
    if (m) {
      signature = [m[1].trim()];
      if (m[2]) [typist, glued] = splitTypist(m[2].trim());
      body = body.slice(0, m.index).trim();
      // … and the line before it, when the file marks no closing and that whole line is a closing formula
      const c = closing === null ? /(?:^|\n)[ \t]*([^\n]{1,40})$/.exec(body) : null;
      if (c && CLOSING_LINE.test(c[1].trim())) { closing = c[1].trim(); body = body.slice(0, c.index).trim(); }
    }
  }

  let postscript = joined ? null : raw.postscript?.trim() || null;
  let psLabel: string | null = null;
  if (glued) {
    if (PS_LABEL_RE.test(glued)) psLabel = glued;
    else if (postscript) postscript = `${glued} ${postscript}`;
    else after = after ? `${glued}\n${after}` : glued;
  }
  if (postscript && !psLabel) {
    // the label keeps the punctuation the file gives it: "NB:", "P.S.", "N.B.:"
    const m = /^((?:P\.?\s?S\.?|N\.?\s?B\.?|n\.b\.|p\.s\.)[:.]?)\s+/.exec(postscript);
    if (m) { psLabel = m[1]; postscript = postscript.slice(m[0].length); }
  }
  // A label with no postscript behind it ("p.t.o.", "Encs.") is a line of its own after the signature — never dropped.
  if (psLabel && !postscript) { after = after ? `${psLabel} ${after}` : psLabel; psLabel = null; }

  return { address, salutation, body, closing, signature, typist, after, psLabel, postscript, joined };
}

/* ---------- re-flow ----------
   Older letters arrive with one line break per paragraph and with italic phrases broken out onto
   their own lines ("called the\nmaya.\nBy this falsity"). This rebuilds paragraphs — whitespace only.
   A "verse" keeps its lines (quoted śloka), "lines" keeps them too (address blocks), "p" is a paragraph. */
export interface Block { kind: "p" | "verse" | "lines"; lines: string[] }
const TERMINAL = /[.!?:;"”’)\]]$/;
const SHORT = 64;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const glue = (a: string, b: string) => (/[([“]$/.test(a) || /^[.,;:!?)\]”]/.test(b) ? a + b : `${a} ${b}`);
const continues = (s: string) => /^[a-z.,;:!?)\]”]/.test(s);
/** a line that stops on a function word is mid-sentence, however short it is */
const dangling = (s: string) => /\b(?:of|the|a|an|to|in|and|or|as|is|are|was|by|for|with|from|that|this|these|those|my|our|your|his|her|their|on|at|called|named|like|than|into|upon|about|be|been|not)$/i.test(s);

/** Indices of lines that belong to a quoted verse: a run of short multi-word lines, introduced by punctuation and not continued in lower case. */
function verseLines(lines: string[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length >= SHORT) continue;
    let j = i; while (j < lines.length && lines[j].length < SHORT) j++;
    let end = j;
    // a short closing sentence after the verse is prose, not part of it
    while (end - i > 2 && /^[A-Z"“].*[.!?]["”]?$/.test(lines[end - 1])) end--;
    const run = lines.slice(i, end);
    const before = lines[i - 1]; const after = lines[end];
    const ok = run.length >= 2 && run.length <= 14
      && (before === undefined ? false : /[.!?:;,—–-]["”]?$/.test(before))
      && run.every((l) => words(l) >= 2)
      && run.slice(0, -1).every((l) => !/[.!?]$/.test(l))
      && !(after !== undefined && continues(after));
    if (ok) for (let k = i; k < end; k++) out.add(k);
    i = j;
  }
  return out;
}

export function reflow(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const rawLines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!rawLines.length) continue;
    // a citation the source spread over three lines: "[" / "Bg. 7.19" / "]"
    const lines: string[] = [];
    for (let i = 0; i < rawLines.length; i++) {
      if ((rawLines[i] === "[" || rawLines[i] === "(") && rawLines[i + 2] && /^[\])]/.test(rawLines[i + 2])) { lines.push(rawLines[i] + rawLines[i + 1] + rawLines[i + 2]); i += 2; }
      else lines.push(rawLines[i]);
    }
    const verse = verseLines(lines);
    let pending: string[] = [];                         // short, untouched lines waiting to become an address block or paragraphs
    const flushPending = () => {
      if (!pending.length) return;
      const addressLike = pending.length > 1 && (pending.some((l) => /\d/.test(l)) || pending.slice(0, -1).every((l) => /[,;:]$/.test(l)));
      if (addressLike) blocks.push({ kind: "lines", lines: pending });
      else for (const l of pending) blocks.push({ kind: "p", lines: [l] });
      pending = [];
    };
    const emit = (textOut: string, joined: boolean) => {
      if (!joined && textOut.length < SHORT) pending.push(textOut);
      else { flushPending(); blocks.push({ kind: "p", lines: [textOut] }); }
    };
    let cur: string | null = null; let joined = false; let afterFragment = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (verse.has(i)) {
        if (cur !== null) { emit(cur, joined); cur = null; }
        flushPending();
        const last = blocks[blocks.length - 1];
        if (verse.has(i - 1) && last?.kind === "verse") last.lines.push(line); else blocks.push({ kind: "verse", lines: [line] });
        joined = false; afterFragment = false;
        continue;
      }
      if (cur === null) { cur = line; joined = false; afterFragment = false; continue; }
      const prev = lines[i - 1];
      const open = !TERMINAL.test(prev) && (prev.length >= SHORT || joined || continues(line) || dangling(prev));
      if (afterFragment || open) {
        cur = glue(cur, line); joined = true;
        afterFragment = line.length < 40 && words(line) <= 4;
      } else { emit(cur, joined); cur = line; joined = false; afterFragment = false; }
    }
    if (cur !== null) emit(cur, joined);
    flushPending();
  }
  return blocks;
}

/* ---------- a passage named by the knowledge layer ----------
   The knowledge layer names the place of a passage in a letter by the file's own paragraphs (scripts/build_kg.py,
   source_passages): "b3" is the 3rd piece of `body_text` cut at its blank lines, "ps" the `postscript`. The page prints
   every character of both in the file's order (see the head of this file), so a place is found by counting: the letters
   and digits of the file before the passage and to its end, and the same count over the parts of the page in reading
   order. A paragraph of the file can be several on the page (an older letter typed as one block): all are given. */
export type LetterPart = "address" | "salutation" | "closing" | "after";
/** p<n>: the page's paragraph n (LetterBody's ids, numbered on through the postscript); else a part of the letter. */
export type LetterPlace = { block: number } | { part: LetterPart };
const countable = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "").length;
/** The parts of the page that hold the passage named `where` ("b3", "ps"), in reading order; [] when it names nothing. */
export function passagePlaces(raw: RawLetter, p: ParsedLetter, where: string): LetterPlace[] {
  const bodyText = (raw.body_text ?? "").replace(/\r/g, "");
  let from: number, size: number;
  const m = /^b(\d+)$/.exec(where);
  if (m) {
    const paras = bodyText.split(/\n\s*\n/);
    const n = Number(m[1]);
    if (n < 1 || n > paras.length) return [];
    from = countable(paras.slice(0, n - 1).join("")); size = countable(paras[n - 1]);
  } else if (where === "ps") {
    from = countable(bodyText); size = countable(raw.postscript ?? "");
  } else return [];
  if (!size) return [];
  const body = reflow(p.body);
  const slots: [LetterPlace, string][] = [
    ...p.address.map((l): [LetterPlace, string] => [{ part: "address" }, l]),
    [{ part: "salutation" }, p.salutation ?? ""],
    ...body.map((b, i): [LetterPlace, string] => [{ block: i + 1 }, b.lines.join(" ")]),
    [{ part: "closing" }, [p.closing ?? "", ...p.signature, p.typist ?? ""].join(" ")],
    [{ part: "after" }, p.after ?? ""],
    ...(p.postscript ? reflow(p.postscript) : []).map((b, i): [LetterPlace, string] => [{ block: body.length + i + 1 }, `${i === 0 ? p.psLabel ?? "" : ""} ${b.lines.join(" ")}`]),
  ];
  const out: LetterPlace[] = [];
  let start = 0;
  for (const [place, text] of slots) {
    const n = countable(text);
    if (n && start < from + size && from < start + n && !(out.length && "part" in place && out.some((x) => "part" in x && x.part === place.part))) out.push(place);
    start += n;
  }
  return out;
}
