#!/usr/bin/env node
/* =====================================================================================
   Vāṇī Atlas — static prerender for link previews and search engines.

   Runs AFTER `vite build`. Uses <out>/index.html as the template and writes one static
   HTML file per item at the item's route, so static hosts serve it directly:

     <out>/verse/{id}/index.html            20k verses
     <out>/lectures/{id}/index.html         lectures & conversations
     <out>/letters/{id}/index.html          letters
     <out>/books/{code}/{stem}/index.html   prose book chapters
     <out>/read/**, /books/{code}, /lectures, /letters, /qa, … section pages
     <out>/sitemap.xml + <out>/sitemaps/*.xml + <out>/robots.txt

   Every file is the template plus: <title>, description, canonical, Open Graph + Twitter
   card tags, JSON-LD and a readable excerpt inside <div id="root"> (React's createRoot
   replaces it on mount, so there is no hydration mismatch).

   Usage:  node scripts/prerender.mjs [--out=dist] [--only=verses,letters,lectures,books,sections]
                                      [--limit=N] [--site=https://…] [--workers=N] [--quiet]
   Env:    SITE_URL (default https://vani-atlas.lovable.app), PRERENDER_WORKERS
   No dependencies. See docs/SEO.md.
   ===================================================================================== */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(SELF), "..");

const SITE_NAME = "Vāṇī Atlas";
const SITE_TAGLINE = "The complete teachings of Śrīla Prabhupāda";
const DEFAULT_SITE = "https://vani-atlas.lovable.app";
const AUTHOR = "A. C. Bhaktivedanta Swami Prabhupāda";
const COPYRIGHT = "The Bhaktivedanta Book Trust International, Inc.";
const EXCERPT_CHARS = 1500;
const DESC_CHARS = 155;
const SITEMAP_MAX = 20000;
const KINDS = ["verses", "lectures", "letters", "books", "sections"];

const BOOK_TITLES = { BG: "Bhagavad-gītā As It Is", SB: "Śrīmad-Bhāgavatam", CC: "Śrī Caitanya-caritāmṛta", ISO: "Śrī Īśopaniṣad", NOI: "The Nectar of Instruction" };
const BOOK_SHORT = { BG: "Bg.", SB: "SB", CC: "Cc.", ISO: "Īśo", NOI: "NoI" };
const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"];
const LILA = { ADI: "Ādi", MADHYA: "Madhya", ANTYA: "Antya" };
const CAT_LABEL = {
  regular_class: "Class", room_conversation: "Room conversation", morning_walk: "Morning walk", initiation: "Initiation",
  interview: "Interview", arrival_address: "Arrival address", festival: "Festival", university_talk: "University talk",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* ---------------------------------- text helpers ---------------------------------- */
const ATTR = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Escape for attribute values (and anywhere else). */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ATTR[c]);
/** Escape for text nodes. */
const escT = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ATTR[c]);
/** URL path segment (ids may contain diacritics, e.g. …_VṚNDĀVANA). */
const seg = (s) => encodeURIComponent(s);
const num = (s) => String(parseInt(s, 10));
const nf = (n) => Number(n || 0).toLocaleString("en-US");
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const cap = (s) => (s && s === s.toLowerCase() ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Corpus text → plain single-line text (markdown, segment markers and line breaks removed). */
function plain(s) {
  return String(s ?? "")
    .replace(/<<<[^>]*>>>/g, " ")
    .replace(/\[([^\]]+)\]\((?:https?:|\/)[^)]*\)/g, "$1")
    .replace(/[*`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
/** Cut at a word boundary and add an ellipsis. */
function clip(s, n) {
  if (s.length <= n) return s;
  let cut = s.lastIndexOf(" ", n - 1);
  if (cut < n * 0.6) cut = n - 1;
  return s.slice(0, cut).replace(/[\s,;:.!?—–-]+$/, "") + "…";
}
const describe = (s) => clip(plain(s), DESC_CHARS);
/** Light markdown (**bold**, *italic*) → safe inline HTML. */
function inline(s) {
  return escT(s)
    .replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+?)\*/g, "<em>$1</em>")
    .replace(/\*+/g, "");
}
/** Paragraphs of corpus text → <p> elements, at most `budget` characters of source text. */
function paragraphs(text, budget) {
  let html = "", used = 0, truncated = false;
  for (const raw of String(text ?? "").replace(/<<<[^>]*>>>/g, "").split(/\n\s*\n/)) {
    let p = raw.trim();
    if (!p) continue;
    const left = budget - used;
    if (left < 40) { truncated = true; break; }
    if (p.length > left) { p = clip(p, left); truncated = true; }
    used += p.length;
    html += `<p>${inline(p).replace(/\n/g, "<br>")}</p>`;
    if (truncated) break;
  }
  return { html, used, truncated };
}
/** "1973-01-09" | "1966-00-00" | null → { iso (valid ISO 8601 or null), label } */
function dateInfo(d, fallbackYear) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d || "");
  if (!m) return fallbackYear ? { iso: String(fallbackYear), label: String(fallbackYear) } : { iso: null, label: "Undated" };
  const y = m[1], mo = parseInt(m[2] || "0", 10), day = parseInt(m[3] || "0", 10);
  if (mo < 1 || mo > 12) return { iso: y, label: y };
  if (day < 1 || day > 31) return { iso: `${y}-${m[2]}`, label: `${MONTHS[mo - 1]} ${y}` };
  return { iso: `${y}-${m[2]}-${m[3]}`, label: `${day} ${MONTHS[mo - 1]} ${y}` };
}
const catLabel = (c) => CAT_LABEL[c] ?? String(c || "talk").replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

/* ---------------------------------- verse ids ---------------------------------- */
const verseBook = (id) => id.split("_")[0];
function divisionKey(id) {
  const p = id.split("_");
  return p[0] === "ISO" || p[0] === "NOI" ? p[0] : p.slice(0, -1).join("_");
}
function divisionLabel(key) {
  const p = key.split("_");
  if (p[0] === "BG") return `Chapter ${num(p[1])}`;
  if (p[0] === "SB") return `Canto ${num(p[1])} · Chapter ${num(p[2])}`;
  if (p[0] === "CC") return `${LILA[p[1]] ?? p[1]}-līlā · Chapter ${num(p[2])}`;
  return BOOK_TITLES[p[0]] ?? key;
}
/** { short: "Bg. 2.13", long: "Bhagavad-gītā As It Is 2.13" } — `range` overrides the verse number ("16–18"). */
function verseLabels(id, range) {
  const p = id.split("_"), book = p[0], title = BOOK_TITLES[book] ?? book, short = BOOK_SHORT[book] ?? book;
  const v = range || num(p[p.length - 1]);
  switch (book) {
    case "BG": return { short: `${short} ${num(p[1])}.${v}`, long: `${title} ${num(p[1])}.${v}` };
    case "SB": return { short: `${short} ${num(p[1])}.${num(p[2])}.${v}`, long: `${title} ${num(p[1])}.${num(p[2])}.${v}` };
    case "CC": return { short: `${short} ${LILA[p[1]] ?? p[1]} ${num(p[2])}.${v}`, long: `${title}, ${LILA[p[1]] ?? p[1]}-līlā ${num(p[2])}.${v}` };
    case "ISO": return v === "0" ? { short: `${short} Invocation`, long: `${title}, Invocation` } : { short: `${short} ${v}`, long: `${title}, Mantra ${v}` };
    case "NOI": return { short: `${short} ${v}`, long: `${title}, Text ${v}` };
    default: return { short: id, long: id };
  }
}

/* ---------------------------------- routes ---------------------------------- */
const to = {
  home: () => "/",
  library: () => "/read",
  book: (b) => `/read/${seg(b)}`,
  chapter: (k) => `/read/${seg(verseBook(k))}/${seg(k)}`,
  verse: (id) => `/verse/${seg(id)}`,
  proseBooks: () => "/books",
  proseBook: (c) => `/books/${seg(c)}`,
  proseChapter: (c, s) => `/books/${seg(c)}/${seg(s)}`,
  lectures: () => "/lectures",
  lecture: (id) => `/lectures/${seg(id)}`,
  letters: () => "/letters",
  letter: (id) => `/letters/${seg(id)}`,
};

/* ---------------------------------- page template ---------------------------------- */
const PR_STYLE =
  ".pr{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 4rem;font:1.0625rem/1.7 var(--font-serif,Georgia,serif)}" +
  ".pr h1{font:600 clamp(1.6rem,5vw,2.3rem)/1.2 var(--font-display,Georgia,serif);margin:.5rem 0 .75rem}" +
  ".pr h2{font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;margin:1.75rem 0 .5rem}" +
  ".pr p,.pr ul{margin:0 0 1em}.pr ul{padding-left:1.2rem}.pr a{color:var(--accent,#b9650a)}" +
  ".pr nav,.pr h2,.pr-meta{font-size:.875rem;color:var(--muted,#6b6b6b)}.pr-verse{font-style:italic}";

/** Split the built index.html into the three constant parts around the SEO block and the root content. */
function prepareTemplate(html) {
  let h = html
    .replace(/[ \t]*<!--seo-->[\s\S]*?<!--\/seo-->\n?/g, "")                       // a previous run of this script
    .replace(/(<div id="root">)<!--prerender-->[\s\S]*?<!--\/prerender-->(<\/div>)/, "$1$2")
    .replace(/[ \t]*<!--(?!\[if)[\s\S]*?-->[ \t]*\n?/g, "");                    // comments would be copied 31,000 times
  const headEnd = h.search(/<\/head>/i);
  if (headEnd < 0) throw new Error("template has no </head>");
  let head = h.slice(0, headEnd);
  const rest = h.slice(headEnd);
  const MARK = "\u0000SEO\u0000";
  let marked = false;
  head = head.replace(/[ \t]*<title>[\s\S]*?<\/title>[ \t]*\n?/i, () => { marked = true; return MARK; });
  head = head.replace(/[ \t]*<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>[ \t]*\n?/gi, "");
  head = head.replace(/[ \t]*<(?:meta|link)\b[^>]*>[ \t]*\n?/gi, (tag) =>
    /\bname\s*=\s*["']?(?:description|twitter:)/i.test(tag) || /\bproperty\s*=\s*["']?(?:og:|article:)/i.test(tag) || /\brel\s*=\s*["']?canonical\b/i.test(tag) ? "" : tag);
  if (!marked) head += MARK;
  const [a, b0] = head.split(MARK);
  const tail = b0 + rest;
  const m = /<div id="root">\s*<\/div>/.exec(tail);
  if (!m) throw new Error('template has no empty <div id="root"></div>');
  return { a, b: tail.slice(0, m.index) + '<div id="root">', c: "</div>" + tail.slice(m.index + m[0].length) };
}

const jsonLd = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const person = () => ({ "@type": "Person", name: AUTHOR });
const holder = () => ({ "@type": "Organization", name: COPYRIGHT });
const crumbsLd = (site, crumbs) => ({
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map(([name, href], i) => ({ "@type": "ListItem", position: i + 1, name, item: site + (href === "/" ? "/" : href) })),
});
const crumbsHtml = (crumbs) =>
  `<nav aria-label="Breadcrumb">${crumbs.slice(0, -1).map(([n, h]) => `<a href="${esc(h)}">${escT(n)}</a>`).join(" › ")}</nav>`;

/**
 * p = { path, title, ogTitle?, desc, type: "article"|"website"|"book", image, imageAlt?, published?, ld: object[], body, canonical? (false = omit) }
 */
function renderPage(tpl, site, p) {
  const url = site + (p.path === "/" ? "/" : p.path);
  const img = `${site}/og/${p.image}.png`;
  const ogTitle = p.ogTitle || p.title;
  const I = "\n    ";
  let h = `    <!--seo-->${I}<title>${escT(p.title)}</title>${I}<meta name="description" content="${esc(p.desc)}">`;
  if (p.canonical !== false) h += `${I}<link rel="canonical" href="${esc(url)}">`;
  h += `${I}<meta property="og:site_name" content="${esc(SITE_NAME)}">${I}<meta property="og:type" content="${p.type}">` +
    `${I}<meta property="og:title" content="${esc(ogTitle)}">${I}<meta property="og:description" content="${esc(p.desc)}">`;
  if (p.canonical !== false) h += `${I}<meta property="og:url" content="${esc(url)}">`;
  h += `${I}<meta property="og:image" content="${esc(img)}">` +
    `${I}<meta property="og:image:width" content="1200">${I}<meta property="og:image:height" content="630">` +
    `${I}<meta property="og:image:alt" content="${esc(p.imageAlt || `${SITE_NAME} — ${SITE_TAGLINE}`)}">`;
  if (p.published) h += `${I}<meta property="article:published_time" content="${esc(p.published)}">`;
  if (p.type === "article") h += `${I}<meta property="article:author" content="${esc(AUTHOR)}">`;
  // X/Twitter falls back to og:title / og:description; only the card type and image are repeated
  h += `${I}<meta name="twitter:card" content="summary_large_image">${I}<meta name="twitter:image" content="${esc(img)}">`;
  if (p.ld?.length) h += `${I}<script type="application/ld+json">${jsonLd({ "@context": "https://schema.org", "@graph": p.ld })}</script>`;
  h += `${I}<style>${PR_STYLE}</style>${I}<!--/seo-->\n`;
  return tpl.a + h + tpl.b + `<!--prerender--><article class="pr">${p.body}</article><!--/prerender-->` + tpl.c;
}

/* ---------------------------------- item pages ---------------------------------- */
function versePage(site, id, d) {
  const book = verseBook(id), div = divisionKey(id);
  const s = d.verse_num_start, e = d.verse_num_end;
  const range = s != null && e != null && String(s) !== String(e) ? `${s}–${e}` : null;
  const L = verseLabels(id, range);
  const iast = String(d.verse_text_iast || d.verse_text || "").trim();
  const deva = String(d.verse_text_devanagari || "").trim();
  const tr = String(d.translation || "").trim();
  const purport = Array.isArray(d.purport_paragraphs) && d.purport_paragraphs.length
    ? d.purport_paragraphs.map((x) => x?.text || "").join("\n\n")
    : String(d.purport_full || "");
  const chTitle = String(d.chapter_title || "").trim();
  const firstLine = clip(plain(iast.split("\n")[0] || ""), 48);
  const bookTitle = BOOK_TITLES[book] ?? book;
  const divName = div === book ? bookTitle : divisionLabel(div) + (chTitle ? `: ${chTitle}` : "");
  const crumbs = [[SITE_NAME, "/"], ["Scriptures", to.library()], [bookTitle, to.book(book)]];
  if (div !== book) crumbs.push([divisionLabel(div), to.chapter(div)]);
  crumbs.push([L.short, to.verse(id)]);
  const desc = describe(tr || purport || iast) || `${L.long} — Sanskrit, word-for-word synonyms, translation and purport by ${AUTHOR}.`;
  const title = `${L.long}${firstLine ? ` — ${firstLine}` : ""} | ${SITE_NAME}`;

  let budget = EXCERPT_CHARS, body = crumbsHtml(crumbs) + `<h1>${escT(L.long)}</h1>`;
  if (chTitle || div !== book) body += `<p class="pr-meta">${escT(div === book ? chTitle : divName)}</p>`;
  if (deva) {
    const lang = /[\u0980-\u09FF]/.test(deva) ? "bn" : "sa";
    body += `<p lang="${lang}">${escT(deva).replace(/\n/g, "<br>")}</p>`;
  }
  if (iast) { body += `<p class="pr-verse" lang="sa-Latn">${escT(iast).replace(/\n/g, "<br>")}</p>`; budget -= Math.min(iast.length, 400); }
  if (tr) { const t = paragraphs(tr, Math.max(budget, 300)); body += `<h2>Translation</h2>${t.html}`; budget -= t.used; }
  if (purport.trim() && budget > 120) { const t = paragraphs(purport, budget); if (t.html) body += `<h2>Purport</h2>${t.html}`; }

  const partOf = div === book
    ? { "@type": "Book", name: bookTitle, url: site + to.book(book) }
    : { "@type": "Chapter", name: divName, url: site + to.chapter(div), isPartOf: { "@type": "Book", name: bookTitle, url: site + to.book(book) } };
  const ld = [{
    "@type": "CreativeWork", url: site + to.verse(id), name: L.long, alternateName: L.short,
    headline: clip(`${L.long}${firstLine ? ` — ${firstLine}` : ""}`, 110), description: desc,
    author: person(), translator: person(), inLanguage: ["en", /[\u0980-\u09FF]/.test(deva) ? "bn" : "sa"],
    isPartOf: partOf, copyrightHolder: holder(), publisher: holder(), image: `${site}/og/verse.png`,
  }, crumbsLd(site, crumbs)];
  return {
    page: { path: to.verse(id), title, ogTitle: `${L.long}${firstLine ? ` — ${firstLine}` : ""}`, desc, type: "article", image: "verse", imageAlt: `${L.long} — ${SITE_NAME}`, ld, body },
    meta: [id, chTitle, clip(plain(tr), 90)],
  };
}

function letterPage(site, id, d) {
  const m = d.metadata || {};
  const yearFromId = /^LTR_(\d{4})/.exec(id)?.[1];
  const date = dateInfo(m.date_written, yearFromId);
  const toName = plain(m.recipient_name) || "an unnamed recipient";
  const place = plain(m.place_written);
  const bodyText = String(d.body_text || "");
  const sal = plain(m.salutation);
  // description: skip the salutation line
  const paras = bodyText.split(/\n\s*\n/).map((x) => plain(x)).filter(Boolean);
  let i = 0;
  while (i < paras.length - 1 && (paras[i] === sal || (paras[i].length < 60 && /[,:;]$/.test(paras[i])))) i++;
  const head = `Letter to ${toName}`;
  const when = [date.label, place].filter(Boolean).join(", ");
  const desc = describe(paras.slice(i).join(" ")) || `${head} — ${when}. From the collected letters of ${AUTHOR}.`;
  const crumbs = [[SITE_NAME, "/"], ["Letters", to.letters()], [head, to.letter(id)]];
  let body = crumbsHtml(crumbs) + `<h1>${escT(head)}</h1><p class="pr-meta">${escT([date.label, place, `by ${AUTHOR}`].filter(Boolean).join(" · "))}</p>`;
  body += paragraphs(bodyText, EXCERPT_CHARS).html;
  const ld = [{
    "@type": "Article", url: site + to.letter(id), name: `${head} — ${when}`, headline: clip(`${head} — ${when}`, 110),
    description: desc, author: person(), ...(date.iso ? { datePublished: date.iso, dateCreated: date.iso } : {}), inLanguage: "en",
    ...(place ? { locationCreated: { "@type": "Place", name: place } } : {}),
    isPartOf: { "@type": "Collection", name: "Letters of Śrīla Prabhupāda", url: site + to.letters() },
    copyrightHolder: holder(), publisher: holder(), image: `${site}/og/letter.png`,
    ...(typeof d.word_count === "number" ? { wordCount: d.word_count } : {}),
  }, crumbsLd(site, crumbs)];
  return {
    page: { path: to.letter(id), title: `${head} — ${when} | ${SITE_NAME}`, ogTitle: `${head} — ${when}`, desc, type: "article", image: "letter",
      imageAlt: `${head} — ${SITE_NAME}`, published: date.iso && date.iso.length === 10 ? date.iso : null, ld, body },
  };
}

function lecturePage(site, id, d) {
  const yy = /^(\d{2})\d{4}/.exec(id)?.[1];
  const date = dateInfo(d.date_iso, yy ? 1900 + parseInt(yy, 10) : null);
  const titleText = plain(d.lecture_title) || id.replace(/_/g, " ");
  const place = plain(d.location);
  const cat = catLabel(d.lecture_category_type);
  let segs = d.segments;
  if (typeof segs === "string") { try { segs = JSON.parse(segs); } catch { segs = []; } }
  let text = "";
  if (Array.isArray(segs)) for (const s of segs) { text += (text ? "\n\n" : "") + String(s?.text || ""); if (text.length > EXCERPT_CHARS + 200) break; }
  if (!text) text = String(d.full_lecture_context?.full_lecture_text || "").slice(0, EXCERPT_CHARS * 3);
  const when = [date.label, place].filter(Boolean).join(", ");
  const opening = plain(text.slice(0, 900)).replace(/^[^:]{1,60}:\s*/, (m0) => (/^(Prabhup|Śrīla|Srila)/.test(m0) ? "" : m0));
  const desc = describe(opening) || `${cat} by ${AUTHOR} — ${when}.`;
  const isConv = /_CONV_v2$|^CONV/.test(d.__col || "");
  const crumbs = [[SITE_NAME, "/"], ["Lectures & conversations", to.lectures()], [titleText, to.lecture(id)]];
  let body = crumbsHtml(crumbs) + `<h1>${escT(titleText)}</h1><p class="pr-meta">${escT([cat, date.label, place, `by ${AUTHOR}`].filter(Boolean).join(" · "))}</p>`;
  body += paragraphs(text, EXCERPT_CHARS).html;
  const full = `${titleText} — ${when}`;
  const ld = [{
    "@type": "Article", url: site + to.lecture(id), name: full, headline: clip(full, 110), description: desc,
    author: person(), ...(date.iso ? { datePublished: date.iso, dateCreated: date.iso } : {}), inLanguage: "en", genre: cat,
    ...(place ? { locationCreated: { "@type": "Place", name: place } } : {}),
    isPartOf: { "@type": "Collection", name: isConv ? "Conversations with Śrīla Prabhupāda" : "Lectures of Śrīla Prabhupāda", url: site + to.lectures() },
    copyrightHolder: holder(), publisher: holder(), image: `${site}/og/talk.png`,
  }, crumbsLd(site, crumbs)];
  return {
    page: { path: to.lecture(id), title: `${full} | ${SITE_NAME}`, ogTitle: full, desc, type: "article", image: "talk", imageAlt: `${titleText} — ${SITE_NAME}`,
      published: date.iso && date.iso.length === 10 ? date.iso : null, ld, body },
  };
}

/** "5. Yoga as Freedom…" → "Yoga as Freedom…"; "foreword" → "Foreword" */
const cleanChapterTitle = (t) => cap(plain(t).replace(/^\d+\.\s+/, ""));
function chapterPage(site, code, stem, d) {
  const bookTitle = plain(d.book_title) || code;
  const rawTitle = plain(d.chapter_title || d.section); // front matter files carry `section` + `full_text`
  const chTitle = cleanChapterTitle(rawTitle) || stem.replace(/_/g, " ");
  const n = typeof d.chapter_number === "number" && d.chapter_number > 0 ? d.chapter_number : null;
  // drop the leading "5" / "5. Title" lines that repeat the heading
  const source = d.full_chapter_text || d.full_text || (Array.isArray(d.chunks) ? d.chunks.map((c) => c?.text || "").join("\n\n") : "");
  const paras = String(source).split(/\n\s*\n/);
  while (paras.length > 1) {
    const p0 = plain(paras[0]);
    if (!p0 || /^\d+\.?$/.test(p0) || p0 === rawTitle || p0 === chTitle || p0 === bookTitle || p0.toLowerCase() === chTitle.toLowerCase()) paras.shift(); else break;
  }
  const text = paras.join("\n\n");
  const sub = [bookTitle, n ? `Chapter ${n}` : null].filter(Boolean).join(" · ");
  const desc = describe(text) || `${chTitle} — from ${bookTitle} by ${AUTHOR}.`;
  const crumbs = [[SITE_NAME, "/"], ["Books", to.proseBooks()], [bookTitle, to.proseBook(code)], [chTitle, to.proseChapter(code, stem)]];
  const body = crumbsHtml(crumbs) + `<h1>${escT(chTitle)}</h1><p class="pr-meta">${escT(`${sub} · by ${AUTHOR}`)}</p>` + paragraphs(text, EXCERPT_CHARS).html;
  const full = chTitle === bookTitle ? bookTitle : `${chTitle} — ${bookTitle}`;
  const ld = [{
    "@type": "Chapter", url: site + to.proseChapter(code, stem), name: chTitle, headline: clip(full, 110), description: desc,
    author: person(), inLanguage: "en", ...(n ? { position: n } : {}),
    isPartOf: { "@type": "Book", name: bookTitle, url: site + to.proseBook(code), author: person() },
    copyrightHolder: holder(), publisher: holder(), image: `${site}/og/book.png`,
    ...(typeof d.word_count === "number" ? { wordCount: d.word_count } : {}),
  }, crumbsLd(site, crumbs)];
  return {
    page: { path: to.proseChapter(code, stem), title: `${full} | ${SITE_NAME}`, ogTitle: full, desc, type: "article", image: "book", imageAlt: `${full} — ${SITE_NAME}`, ld, body },
    meta: [code, stem, bookTitle, chTitle, n],
  };
}

/* ---------------------------------- worker ---------------------------------- */
function writePage(out, routePath, html) {
  const dir = path.join(out, ...routePath.split("/").filter(Boolean).map(decodeURIComponent));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
  return Buffer.byteLength(html);
}

function runWorker({ tasks, cfg }) {
  const { out, corpus, site, tpl } = cfg;
  const res = { counts: { verses: 0, lectures: 0, letters: 0, books: 0 }, bytes: 0, errors: [], nErrors: 0, verses: [], books: [] };
  for (const [kind, sub, id] of tasks) {
    try {
      let r;
      if (kind === "verses") r = versePage(site, id, JSON.parse(fs.readFileSync(path.join(corpus, "verses", sub, id + ".json"), "utf8")));
      else if (kind === "letters") r = letterPage(site, id, JSON.parse(fs.readFileSync(path.join(corpus, "letters", id + ".json"), "utf8")));
      else if (kind === "lectures") {
        const d = JSON.parse(fs.readFileSync(path.join(corpus, "lectures", sub, id + ".json"), "utf8"));
        d.__col = sub;
        r = lecturePage(site, id, d);
      } else r = chapterPage(site, sub, id, JSON.parse(fs.readFileSync(path.join(corpus, "other_texts", sub, id + ".json"), "utf8")));
      res.bytes += writePage(out, r.page.path, renderPage(tpl, site, r.page));
      res.counts[kind]++;
      if (kind === "verses") res.verses.push(r.meta);
      else if (kind === "books") res.books.push(r.meta);
    } catch (err) {
      res.nErrors++;
      if (res.errors.length < 10) res.errors.push(`${kind}/${id}: ${err?.message || err}`);
    }
  }
  return res;
}

if (!isMainThread && workerData?.__vaniPrerender) parentPort.postMessage(runWorker(workerData));

/* ---------------------------------- main thread ---------------------------------- */
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } };
const firstDir = (...dirs) => dirs.find((d) => d && fs.existsSync(d)) || null;
const stems = (dir) => { try { return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort(natural.compare); } catch { return []; } };
const subdirs = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(natural.compare); } catch { return []; } };

function parseArgs(argv) {
  const o = {};
  for (const a of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a);
    if (m) o[m[1]] = m[2] ?? true;
  }
  return o;
}

const SECTION_DEFS = (c) => [
  { path: "/read", h1: "Scriptures", image: "verse",
    desc: `Read Bhagavad-gītā As It Is, Śrīmad-Bhāgavatam, Śrī Caitanya-caritāmṛta, Śrī Īśopaniṣad and The Nectar of Instruction verse by verse, with synonyms, translation and purport.` },
  { path: "/books", h1: "Books", image: "book",
    desc: `${nf(c.bookChapters)} chapters from ${nf(c.proseBooks)} books by Śrīla Prabhupāda — Kṛṣṇa, The Nectar of Devotion, Teachings of Lord Caitanya, The Science of Self-Realization and more.` },
  { path: "/lectures", h1: "Lectures & conversations", image: "talk",
    desc: `${nf(c.lectures)} classes, morning walks, room conversations and interviews with Śrīla Prabhupāda, 1966–1977 — browse by date, place, kind and the verses discussed.` },
  { path: "/letters", h1: "Letters", image: "letter",
    desc: `${nf(c.letters)} letters written by Śrīla Prabhupāda between 1947 and 1977 — browse by year, recipient and place, and follow the verses they cite.` },
  { path: "/qa", h1: "Questions people asked Prabhupāda", image: "talk",
    desc: `Thousands of questions put to Śrīla Prabhupāda in classes, on morning walks and in conversations — each with the start of his answer and a link to the full talk.` },
  { path: "/timeline", h1: "Master timeline", image: "explore",
    desc: `Thirty-one years of letters, classes, morning walks and conversations on one axis — zoom from decades down to single days and see where Śrīla Prabhupāda was.` },
  { path: "/globe", h1: "The journey on a globe", image: "explore",
    desc: `Follow Śrīla Prabhupāda's travels around the world month by month, and open any place to see what was spoken and written there.` },
  { path: "/people", h1: "People", image: "explore",
    desc: `The people in the record — the recipients of Śrīla Prabhupāda's letters and the voices heard in his conversations, each linked to their letters and talks.` },
  { path: "/dictionary", h1: "Sanskrit dictionary", image: "explore",
    desc: `A Sanskrit dictionary built from the word-for-word synonyms of every verse: each word with its meanings and the verses where it appears.` },
  { path: "/slokas", h1: "Śloka index", image: "verse",
    desc: `Remember how a verse begins? Type its first words — diacritics, hyphens and spaces are optional — and go straight to the verse.` },
  { path: "/explore", h1: "The corpus in pictures", image: "explore",
    desc: `Ways of seeing the teachings whole: their size, their rhythm in time, and the threads of citation that bind every talk and letter back to the verses.` },
  { path: "/journeys", h1: "Journeys", image: "explore",
    desc: `Guided paths through the teachings of Śrīla Prabhupāda — step by step through verses, talks, letters and book chapters.` },
  { path: "/today", h1: "On this day", image: "explore",
    desc: `What Śrīla Prabhupāda spoke and wrote on this day of the year — the lectures, conversations and letters from today's date, 1947–1977.` },
  { path: "/about", h1: `About ${SITE_NAME}`, image: "default",
    desc: `About ${SITE_NAME}: how the books, lectures, conversations and letters of Śrīla Prabhupāda are mirrored, indexed, connected and presented.` },
  { path: "/open-data", h1: "Open data", image: "default",
    desc: `Every file behind ${SITE_NAME} — the untouched source mirror and the generated indexes — with paths, formats and checksums.` },
  { path: "/whats-new", h1: "What’s new", image: "default",
    desc: `The sync log of ${SITE_NAME}: which source files were added, changed or removed each time the site was synced with the corpus repository.` },
];

function sectionPages(site, ctx) {
  const { counts, verseIds, proseBooks, toc, verseMeta, indexDir } = ctx;
  const pages = [];
  const webPage = (p, crumbs, type = "CollectionPage", extra = {}) => [{
    "@type": type, url: site + p.path, name: p.h1, description: p.desc, inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: site + "/" }, author: person(), copyrightHolder: holder(), ...extra,
  }, crumbsLd(site, crumbs)];

  // verse books → divisions → verses
  const byBook = new Map();
  for (const id of verseIds) {
    const b = verseBook(id), k = divisionKey(id);
    if (!byBook.has(b)) byBook.set(b, new Map());
    const divs = byBook.get(b);
    if (!divs.has(k)) divs.set(k, []);
    divs.get(k).push(id);
  }
  const divTitle = new Map();
  for (const t of Object.values(toc)) for (const g of t?.groups || []) for (const dv of g.divisions || []) if (dv.title) divTitle.set(dv.key, dv.title);
  for (const [id, chTitle] of verseMeta.values()) { const k = divisionKey(id); if (chTitle && !divTitle.has(k)) divTitle.set(k, chTitle); }
  const books = [...byBook.keys()].sort((a, b) => (BOOK_ORDER.indexOf(a) + 99) % 99 - (BOOK_ORDER.indexOf(b) + 99) % 99);

  for (const def of SECTION_DEFS(counts)) {
    const crumbs = [[SITE_NAME, "/"], [def.h1, def.path]];
    let body = crumbsHtml(crumbs) + `<h1>${escT(def.h1)}</h1><p>${escT(def.desc)}</p>`;
    if (def.path === "/read" && books.length) {
      body += "<ul>" + books.map((b) => `<li><a href="${to.book(b)}">${escT(BOOK_TITLES[b] ?? b)}</a> — ${nf([...byBook.get(b).values()].reduce((n, v) => n + v.length, 0))} verses</li>`).join("") + "</ul>";
    } else if (def.path === "/books" && proseBooks.length) {
      body += "<ul>" + proseBooks.map((b) => `<li><a href="${to.proseBook(b.code)}">${escT(b.title)}</a> — ${nf(b.chapters.length)} ${b.chapters.length === 1 ? "section" : "sections"}</li>`).join("") + "</ul>";
    }
    pages.push({ path: def.path, title: `${def.h1} | ${SITE_NAME}`, ogTitle: `${def.h1} — ${SITE_NAME}`, desc: clip(def.desc, 200), type: "website", image: def.image, ld: webPage(def, crumbs), body });
  }

  for (const b of books) {
    const divs = byBook.get(b), title = BOOK_TITLES[b] ?? b, keys = [...divs.keys()].sort(natural.compare);
    const total = [...divs.values()].reduce((n, v) => n + v.length, 0);
    const single = keys.length === 1 && keys[0] === b;
    const desc = clip(`${title} by ${AUTHOR}: ${single ? "" : `${nf(keys.length)} chapters, `}${nf(total)} verses with Sanskrit, word-for-word synonyms, translation and purport.`, 200);
    const crumbs = [[SITE_NAME, "/"], ["Scriptures", to.library()], [title, to.book(b)]];
    const p = { path: to.book(b), h1: title, desc };
    const body = crumbsHtml(crumbs) + `<h1>${escT(title)}</h1><p>${escT(desc)}</p><ul>` +
      keys.map((k) => `<li><a href="${to.chapter(k)}">${escT(single ? title : divisionLabel(k))}</a>${divTitle.get(k) && !single ? ` — ${escT(divTitle.get(k))}` : ""} (${nf(divs.get(k).length)})</li>`).join("") + "</ul>";
    pages.push({ path: p.path, title: `${title} | ${SITE_NAME}`, ogTitle: title, desc, type: "book", image: "verse", ld: webPage(p, crumbs, "Book", { translator: person() }), body });

    for (const k of keys) {
      const ids = divs.get(k), dl = single ? title : `${title} — ${divisionLabel(k)}`, ct = divTitle.get(k) || "";
      const h1 = ct && !single ? `${dl}: ${ct}` : dl;
      const cdesc = clip(`${h1}. ${nf(ids.length)} verses with Sanskrit, synonyms, translation and purport by ${AUTHOR}.`, 200);
      const ccrumbs = [...crumbs, [single ? "All verses" : divisionLabel(k), to.chapter(k)]];
      let snip = null; // translations: from this run's workers, else from the generated index
      if (indexDir && ids.some((id) => !verseMeta.has(id))) { const ch = readJson(path.join(indexDir, "verses", "ch", `${k}.json`)); if (ch?.verses) snip = new Map(ch.verses.map((v) => [v.id, clip(plain(v.tr), 90)])); }
      const cbody = crumbsHtml(ccrumbs) + `<h1>${escT(h1)}</h1><p class="pr-meta">${escT(`${nf(ids.length)} verses · by ${AUTHOR}`)}</p><ul>` +
        ids.map((id) => { const t = verseMeta.get(id)?.[2] ?? snip?.get(id) ?? ""; return `<li><a href="${to.verse(id)}">${escT(verseLabels(id).short)}</a>${t ? ` — ${escT(t)}` : ""}</li>`; }).join("") + "</ul>";
      pages.push({ path: to.chapter(k), title: `${h1} | ${SITE_NAME}`, ogTitle: h1, desc: cdesc, type: "book", image: "verse",
        ld: webPage({ path: to.chapter(k), h1, desc: cdesc }, ccrumbs, "Chapter", { isPartOf: { "@type": "Book", name: title, url: site + to.book(b) } }), body: cbody });
    }
  }

  for (const b of proseBooks) {
    const desc = clip(`${b.title} by ${AUTHOR} — ${nf(b.chapters.length)} ${b.chapters.length === 1 ? "section" : "sections"}${b.words ? `, ${nf(b.words)} words` : ""}. Read it chapter by chapter.`, 200);
    const crumbs = [[SITE_NAME, "/"], ["Books", to.proseBooks()], [b.title, to.proseBook(b.code)]];
    const body = crumbsHtml(crumbs) + `<h1>${escT(b.title)}</h1><p>${escT(desc)}</p><ul>` +
      b.chapters.map((ch) => `<li><a href="${to.proseChapter(b.code, ch.id)}">${escT(ch.n ? `${ch.n}. ${ch.title}` : ch.title)}</a></li>`).join("") + "</ul>";
    pages.push({ path: to.proseBook(b.code), title: `${b.title} | ${SITE_NAME}`, ogTitle: b.title, desc, type: "book", image: "book",
      ld: webPage({ path: to.proseBook(b.code), h1: b.title, desc }, crumbs, "Book"), body });
  }
  return pages;
}

/** The SPA shell (<out>/index.html): site-wide defaults. It is also what hosts serve for routes that are not
    prerendered, so it carries NO static canonical / og:url (index.html adds a self-referencing canonical at runtime). */
function shellPage(site, counts) {
  const desc = `${SITE_TAGLINE} — ${nf(counts.verses)} verses, ${nf(counts.lectures)} lectures and conversations, ${nf(counts.letters)} letters and ${nf(counts.bookChapters)} book chapters — connected, searchable and visualised.`;
  const links = [["Scriptures", "/read"], ["Books", "/books"], ["Lectures & conversations", "/lectures"], ["Letters", "/letters"], ["Questions & answers", "/qa"],
    ["Timeline", "/timeline"], ["Globe", "/globe"], ["People", "/people"], ["Sanskrit dictionary", "/dictionary"], ["Śloka index", "/slokas"], ["Explore", "/explore"],
    ["Journeys", "/journeys"], ["On this day", "/today"], ["About", "/about"], ["Open data", "/open-data"], ["What’s new", "/whats-new"]];
  const body = `<h1>${escT(SITE_NAME)}</h1><p>${escT(desc)}</p><ul>${links.map(([n, h]) => `<li><a href="${h}">${escT(n)}</a></li>`).join("")}</ul>`;
  const ld = [{
    "@type": "WebSite", "@id": site + "/#website", url: site + "/", name: SITE_NAME, description: desc, inLanguage: "en",
    author: person(), copyrightHolder: holder(),
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${site}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
  }];
  return { path: "/", title: `${SITE_NAME} — ${SITE_TAGLINE}`, ogTitle: `${SITE_NAME} — ${SITE_TAGLINE}`, desc: clip(desc, 200), type: "website", image: "default", ld, body, canonical: false };
}

const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
function writeSitemaps(out, site, lastmod, groups) {
  const dir = path.join(out, "sitemaps");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  let urls = 0, bytes = 0;
  for (const [name, paths] of groups) {
    if (!paths.length) continue;
    const parts = Math.ceil(paths.length / SITEMAP_MAX);
    for (let i = 0; i < parts; i++) {
      const file = `${name}${parts > 1 ? `-${i + 1}` : ""}.xml`;
      const chunk = paths.slice(i * SITEMAP_MAX, (i + 1) * SITEMAP_MAX);
      const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        chunk.map((p) => `<url><loc>${xml(site + p)}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n") + "\n</urlset>\n";
      fs.writeFileSync(path.join(dir, file), body);
      files.push(file); urls += chunk.length; bytes += Buffer.byteLength(body);
    }
  }
  const index = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    files.map((f) => `<sitemap><loc>${xml(`${site}/sitemaps/${f}`)}</loc><lastmod>${lastmod}</lastmod></sitemap>`).join("\n") + "\n</sitemapindex>\n";
  fs.writeFileSync(path.join(out, "sitemap.xml"), index);
  return { files: files.length, urls, bytes: bytes + Buffer.byteLength(index) };
}

function writeRobots(out, site, root) {
  const src = [path.join(root, "public", "robots.txt"), path.join(out, "robots.txt")].find((f) => fs.existsSync(f));
  let txt = src ? fs.readFileSync(src, "utf8") : "User-agent: *\nAllow: /\n";
  txt = txt.split(/\r?\n/).filter((l) => !/^\s*sitemap\s*:/i.test(l)).join("\n").replace(/\s+$/, "") + `\n\nSitemap: ${site}/sitemap.xml\n`;
  fs.writeFileSync(path.join(out, "robots.txt"), txt);
}

/**
 * @param {{ out?: string, root?: string, site?: string, only?: string|string[], limit?: number, workers?: number, quiet?: boolean, corpus?: string, index?: string }} opts
 */
export async function prerender(opts = {}) {
  const t0 = Date.now();
  const root = path.resolve(opts.root || ROOT);
  const out = path.resolve(opts.out ? opts.out : path.join(root, "dist"));
  const site = String(opts.site || process.env.SITE_URL || DEFAULT_SITE).trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/]+/.test(site)) throw new Error(`SITE_URL must be an absolute http(s) URL, got "${site}"`);
  const only = new Set((Array.isArray(opts.only) ? opts.only : String(opts.only || "").split(",")).map((s) => s.trim()).filter(Boolean));
  for (const k of only) if (!KINDS.includes(k)) throw new Error(`--only: unknown kind "${k}" (use ${KINDS.join("|")})`);
  const want = (k) => !only.size || only.has(k);
  const limit = opts.limit ? Math.max(0, parseInt(opts.limit, 10) || 0) : 0;
  const log = opts.quiet ? () => {} : (s) => console.log(s);

  const tplFile = path.join(out, "index.html");
  if (!fs.existsSync(tplFile)) throw new Error(`${tplFile} not found — run \`vite build\` first (or pass --out=<dir with index.html>)`);
  const tpl = prepareTemplate(fs.readFileSync(tplFile, "utf8"));
  const corpus = firstDir(opts.corpus, path.join(root, "public", "corpus", "stage3"), path.join(out, "corpus", "stage3"));
  if (!corpus) throw new Error("corpus mirror not found (public/corpus/stage3 or <out>/corpus/stage3)");
  const indexDir = firstDir(opts.index, path.join(root, "public", "index"), path.join(out, "index"));

  // enumerate every item straight from the mirror (the indexes are optional extras)
  const manifest = (indexDir && readJson(path.join(indexDir, "manifest.json"))) || {};
  const all = { verses: [], lectures: [], letters: [], books: [] };
  for (const b of subdirs(path.join(corpus, "verses"))) for (const id of stems(path.join(corpus, "verses", b))) all.verses.push(["verses", b, id]);
  for (const c of subdirs(path.join(corpus, "lectures"))) for (const id of stems(path.join(corpus, "lectures", c))) all.lectures.push(["lectures", c, id]);
  for (const id of stems(path.join(corpus, "letters"))) all.letters.push(["letters", "", id]);
  for (const c of subdirs(path.join(corpus, "other_texts"))) for (const id of stems(path.join(corpus, "other_texts", c))) all.books.push(["books", c, id]);

  const d = String(manifest.source?.commitDate || manifest.generatedAt || "").slice(0, 10);
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toISOString().slice(0, 10);

  // item pages, in worker threads
  const tasks = [];
  for (const k of ["verses", "lectures", "letters", "books"]) if (want(k)) tasks.push(...(limit ? all[k].slice(0, limit) : all[k]));
  const cpu = typeof os.availableParallelism === "function" ? os.availableParallelism() : os.cpus().length;
  const nWorkers = Math.max(1, Math.min(parseInt(opts.workers || process.env.PRERENDER_WORKERS || "", 10) || Math.min(cpu, 4), Math.ceil(tasks.length / 200) || 1));
  const total = { counts: { verses: 0, lectures: 0, letters: 0, books: 0, sections: 0 }, bytes: 0, errors: [], nErrors: 0 };
  const verseMeta = new Map(), bookMeta = [];
  if (tasks.length) {
    const cfg = { out, corpus, site, tpl };
    const slices = Array.from({ length: nWorkers }, () => []);
    tasks.forEach((t, i) => slices[i % nWorkers].push(t)); // round-robin: the big lecture files are spread evenly
    const results = await Promise.all(slices.map((slice) => new Promise((resolve, reject) => {
      const w = new Worker(SELF, { workerData: { __vaniPrerender: true, tasks: slice, cfg } });
      let done = false;
      w.once("message", (r) => { done = true; resolve(r); });
      w.once("error", reject);
      w.once("exit", (code) => { if (!done) reject(new Error(`prerender worker exited with code ${code}`)); });
    })));
    for (const r of results) {
      for (const k of Object.keys(r.counts)) total.counts[k] += r.counts[k];
      total.bytes += r.bytes; total.nErrors += r.nErrors; total.errors.push(...r.errors);
      for (const m of r.verses) verseMeta.set(m[0], m);
      bookMeta.push(...r.books);
    }
  }

  // section pages + the shell, in this thread
  let writtenSections = null;
  if (want("sections")) {
    const idx = (indexDir && readJson(path.join(indexDir, "books.json"))) || [];
    const byCode = new Map(idx.map((b) => [b.code, b]));
    const metaByStem = new Map(bookMeta.map((m) => [`${m[0]}/${m[1]}`, m]));
    const stemsByCode = new Map();
    for (const [, code, stem] of all.books) { if (!stemsByCode.has(code)) stemsByCode.set(code, []); stemsByCode.get(code).push(stem); }
    const proseBooks = [...stemsByCode.entries()].map(([code, list]) => {
      const ix = byCode.get(code), ixCh = new Map((ix?.chapters || []).map((c) => [c.id, c]));
      const ordered = ix ? [...list].sort((a, b) => (ixCh.has(a) ? ix.chapters.indexOf(ixCh.get(a)) : 1e6) - (ixCh.has(b) ? ix.chapters.indexOf(ixCh.get(b)) : 1e6)) : list;
      const anyMeta = list.map((s) => metaByStem.get(`${code}/${s}`)).find(Boolean);
      return {
        code, title: ix?.title || anyMeta?.[2] || (manifest.proseBooks || []).find((b) => b.code === code)?.title || code, words: ix?.words || 0,
        chapters: ordered.map((s) => { const m = metaByStem.get(`${code}/${s}`), c = ixCh.get(s); return { id: s, n: m ? m[4] : c?.n ?? null, title: m?.[3] || cleanChapterTitle(c?.title) || s.replace(/_/g, " ") }; }),
      };
    }).sort((a, b) => natural.compare(a.title, b.title));
    const toc = {};
    if (indexDir) for (const b of BOOK_ORDER) { const t = readJson(path.join(indexDir, "verses", "toc", `${b}.json`)); if (t) toc[b] = t; }
    const counts = { verses: all.verses.length, lectures: all.lectures.length, letters: all.letters.length, bookChapters: all.books.length, proseBooks: stemsByCode.size };
    const pages = sectionPages(site, { counts, verseIds: all.verses.map((t) => t[2]), proseBooks, toc, verseMeta, indexDir });
    for (const p of pages) { total.bytes += writePage(out, p.path, renderPage(tpl, site, p)); total.counts.sections++; }
    const shell = renderPage(tpl, site, shellPage(site, counts));
    fs.writeFileSync(tplFile, shell); total.bytes += Buffer.byteLength(shell); total.counts.sections++;
    writtenSections = ["/", ...pages.map((p) => p.path)];
  }

  // sitemaps always list every route of the corpus (they are valid app routes whether or not this run wrote them)
  const sectionPaths = writtenSections || ["/", ...SECTION_DEFS({}).map((s) => s.path)];
  const sm = writeSitemaps(out, site, lastmod, [
    ["sections", sectionPaths],
    ["verses", all.verses.map((t) => to.verse(t[2]))],
    ["lectures", all.lectures.map((t) => to.lecture(t[2]))],
    ["letters", all.letters.map((t) => to.letter(t[2]))],
    ["books", all.books.map((t) => to.proseChapter(t[1], t[2]))],
  ]);
  writeRobots(out, site, root);
  const ogOk = fs.existsSync(path.join(out, "og", "default.png")) || fs.existsSync(path.join(root, "public", "og", "default.png"));

  const pages = Object.values(total.counts).reduce((a, b) => a + b, 0);
  const secs = (Date.now() - t0) / 1000;
  const summary = { ...total, pages, mb: total.bytes / 1048576, seconds: secs, sitemap: sm, site, out, workers: nWorkers, lastmod };
  log(`\nprerender → ${path.relative(process.cwd(), out) || "."}  (site ${site}, ${nWorkers} worker${nWorkers > 1 ? "s" : ""})`);
  for (const k of KINDS) if (total.counts[k]) log(`  ${k.padEnd(9)} ${nf(total.counts[k]).padStart(7)} pages`);
  log(`  ${"total".padEnd(9)} ${nf(pages).padStart(7)} pages, ${summary.mb.toFixed(1)} MB of HTML in ${secs.toFixed(1)}s`);
  log(`  sitemap   ${nf(sm.urls).padStart(7)} URLs in ${sm.files} files (+ sitemap.xml index, lastmod ${lastmod}), robots.txt`);
  if (!ogOk) log("  warning: og/default.png not found — run `node scripts/seo/build_og.mjs` to generate the preview images");
  if (total.nErrors) { log(`  ${total.nErrors} item(s) failed:`); for (const e of total.errors.slice(0, 10)) log(`    - ${e}`); }
  return summary;
}

if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const a = parseArgs(process.argv.slice(2));
  if (a.help || a.h) {
    console.log("node scripts/prerender.mjs [--out=dist] [--only=verses,letters,lectures,books,sections] [--limit=N] [--site=URL] [--workers=N] [--quiet]");
  } else {
    prerender({ out: a.out === true ? undefined : a.out && path.resolve(process.cwd(), a.out), only: a.only === true ? "" : a.only, limit: a.limit, site: a.site === true ? undefined : a.site, workers: a.workers, quiet: !!a.quiet })
      .then((s) => { if (s.nErrors && s.nErrors > s.pages / 2) process.exitCode = 1; })
      .catch((err) => { console.error(`prerender failed: ${err?.message || err}`); process.exitCode = 1; });
  }
}
