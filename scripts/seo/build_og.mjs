#!/usr/bin/env node
/* =====================================================================================
   Vāṇī Atlas — social preview images (1200 × 630 PNG) → public/og/*.png

     node scripts/seo/build_og.mjs [--only=default,verse] [--out=public/og] [--keep-html]

   Fills scripts/seo/og-templates/card.html for each card, opens it in headless Chromium
   (Playwright) and takes a screenshot. Fonts are the installed @fontsource files, inlined
   as data: URLs — nothing is fetched from the network. The ornaments (lotus, astrolabe
   rings, constellations) are SVG drawn below from a fixed seed, so the output is stable.

   Playwright is not a dependency of the site: it is taken from the project if present,
   otherwise from the global install (`npm i -g playwright`), using its bundled Chromium
   or the Chrome at $CHROME_PATH / /usr/bin/google-chrome.
   ===================================================================================== */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true]; }));
const OUT = path.resolve(ROOT, typeof args.out === "string" ? args.out : "public/og");
const W = 1200, H = 630;
const SAFFRON = "#f0ab45", INK = "#efe9dc", BG = "#100e19";
const nf = (n) => Number(n).toLocaleString("en-US");

/* ---------- fonts: the installed @fontsource woff2 files, inlined ----------
   Each subset gets its own family name and the "-ext" one is listed first in the font stacks of card.html.
   (With fontsource's unicode-range faces Chromium shapes "ā" with the plain latin subset as a + combining
   macron and misplaces the macron; asking the latin-ext file first avoids that.) */
function face(family, pkg, file, weight) {
  const data = fs.readFileSync(path.join(ROOT, "node_modules", pkg, "files", file)).toString("base64");
  return `@font-face { font-family: "${family}"; font-style: normal; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
}
const FONTS = [
  face("Fraunces Ext", "@fontsource-variable/fraunces", "fraunces-latin-ext-opsz-normal.woff2", "100 900"),
  face("Fraunces", "@fontsource-variable/fraunces", "fraunces-latin-opsz-normal.woff2", "100 900"),
  face("Source Serif Ext", "@fontsource-variable/source-serif-4", "source-serif-4-latin-ext-wght-normal.woff2", "200 900"),
  face("Source Serif", "@fontsource-variable/source-serif-4", "source-serif-4-latin-wght-normal.woff2", "200 900"),
  face("Noto Serif Devanagari", "@fontsource/noto-serif-devanagari", "noto-serif-devanagari-devanagari-400-normal.woff2", "400"),
].join("\n      ");

/* ---------- ornaments ---------- */
function rng(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const f = (n) => Number(n.toFixed(1));

/** One ring of petals: n petals from radius r0 to r1, half-width w, rotated by `turn` degrees. */
function petals(n, r0, r1, w, turn, stroke, opacity, sw = 1.4) {
  const h = r1 - r0;
  const d = `M0 ${-r0}C${f(w)} ${f(-(r0 + h * 0.28))} ${f(w * 0.92)} ${f(-(r0 + h * 0.72))} 0 ${-r1}C${f(-w * 0.92)} ${f(-(r0 + h * 0.72))} ${f(-w)} ${f(-(r0 + h * 0.28))} 0 ${-r0}Z`;
  let out = `<g fill="${BG}" fill-opacity=".55" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="${sw}" stroke-linejoin="round">`;
  for (let i = 0; i < n; i++) out += `<path d="${d}" transform="rotate(${f(turn + (i * 360) / n)})"/>`;
  return out + "</g>";
}
function ticks(r, n, len, stroke, opacity, every = 0, long = 0) {
  let out = `<g stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1">`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, l = every && i % every === 0 ? long : len;
    out += `<path d="M${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}L${f(Math.cos(a) * (r + l))} ${f(Math.sin(a) * (r + l))}"/>`;
  }
  return out + "</g>";
}
const sparkle = (x, y, r, fill, o = 1) =>
  `<path transform="translate(${f(x)} ${f(y)})" fill="${fill}" fill-opacity="${o}" d="M0 ${-r}C${f(r * 0.12)} ${f(-r * 0.12)} ${f(r * 0.12)} ${f(-r * 0.12)} ${r} 0C${f(r * 0.12)} ${f(r * 0.12)} ${f(r * 0.12)} ${f(r * 0.12)} 0 ${r}C${f(-r * 0.12)} ${f(r * 0.12)} ${f(-r * 0.12)} ${f(r * 0.12)} ${-r} 0C${f(-r * 0.12)} ${f(-r * 0.12)} ${f(-r * 0.12)} ${f(-r * 0.12)} 0 ${-r}Z"/>`;

/** A constellation: `n` stars inside a ring (r0…r1), joined into a few chains of neighbours. */
function constellation(seed, n, r0, r1, accent, { chains = 3, len = 5, minX = -1e9 } = {}) {
  const rand = rng(seed), pts = [];
  let guard = 0;
  while (pts.length < n && guard++ < 4000) {
    const a = rand() * Math.PI * 2, r = r0 + Math.sqrt(rand()) * (r1 - r0);
    const p = { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 1.3 + rand() * 2.2 };
    if (p.x < minX) continue; // keep the stars clear of the text column
    if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 46)) pts.push(p);
  }
  let lines = "", used = new Set();
  for (let c = 0; c < chains; c++) {
    let cur = Math.floor(rand() * pts.length), tries = 0;
    while (used.has(cur) && tries++ < 20) cur = Math.floor(rand() * pts.length);
    for (let k = 0; k < len; k++) {
      used.add(cur);
      let best = -1, bd = 1e9;
      pts.forEach((q, i) => { if (!used.has(i)) { const dd = Math.hypot(q.x - pts[cur].x, q.y - pts[cur].y); if (dd < bd) { bd = dd; best = i; } } });
      if (best < 0 || bd > 190) break;
      lines += `<path d="M${f(pts[cur].x)} ${f(pts[cur].y)}L${f(pts[best].x)} ${f(pts[best].y)}"/>`;
      pts[cur].hub = pts[best].hub = true;
      cur = best;
    }
  }
  let out = `<g stroke="${INK}" stroke-opacity=".3" stroke-width="1" fill="none">${lines}</g>`;
  pts.forEach((p, i) => {
    out += p.hub && i % 4 === 0 ? sparkle(p.x, p.y, p.s * 3.4, i % 8 === 0 ? accent : SAFFRON, 0.95)
      : `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(p.hub ? p.s : p.s * 0.7)}" fill="${p.hub ? INK : INK}" fill-opacity="${p.hub ? 0.9 : 0.45}"/>`;
  });
  return out;
}

/** Faint star field across the whole card. */
function starField(seed, n) {
  const rand = rng(seed);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  for (let i = 0; i < n; i++) out += `<circle cx="${f(rand() * W)}" cy="${f(rand() * H)}" r="${f(0.5 + rand() * 1.1)}" fill="${INK}" fill-opacity="${f(0.12 + rand() * 0.38)}"/>`;
  return out + "</svg>";
}

/** The ornament: lotus mandala inside astrolabe rings, with a constellation around it. */
function ornament(card) {
  const a = card.accent, o = card.ornament;
  let g = "";
  // a stepped glow: flat translucent discs instead of a radial gradient, which keeps the PNG small
  for (let r = 300; r >= 60; r -= 30) g += `<circle r="${r}" fill="${SAFFRON}" fill-opacity=".017"/>`;
  // observatory rings
  g += `<circle r="318" fill="none" stroke="${INK}" stroke-opacity=".10" stroke-dasharray="2 9"/>`;
  g += `<circle r="286" fill="none" stroke="${SAFFRON}" stroke-opacity=".34"/>` + ticks(286, 72, 7, SAFFRON, 0.4, 6, 15);
  g += `<circle r="262" fill="none" stroke="${INK}" stroke-opacity=".12"/>`;
  if (o.kind === "constellation") {
    // explore: the network takes the stage, a small lotus at its heart
    g += `<circle r="150" fill="none" stroke="${INK}" stroke-opacity=".10"/><circle r="205" fill="none" stroke="${a}" stroke-opacity=".22" stroke-dasharray="1 7"/>`;
    g += constellation(o.seed, 30, 70, 252, a, { chains: 6, len: 6 });
    g += petals(12, 16, 58, 11, 0, SAFFRON, 0.95, 1.3) + petals(8, 8, 36, 8, 22.5, a, 0.9, 1.2);
  } else {
    if (o.waves) for (let i = 0; i < 4; i++) g += `<circle r="${250 - i * 13}" fill="none" stroke="${a}" stroke-opacity="${f(0.34 - i * 0.07)}" stroke-dasharray="${40 + i * 22} ${14 + i * 6}" transform="rotate(${i * 37})"/>`;
    g += constellation(o.seed, 14, 262, 345, a, { chains: 3, len: 4, minX: -205 });
    const [n1, n2, n3] = o.petals;
    g += petals(n1, 118, 238, 30, 0, SAFFRON, 0.5);
    g += petals(n1, 96, 206, 27, 180 / n1, a === SAFFRON ? SAFFRON : a, a === SAFFRON ? 0.62 : 0.7);
    g += petals(n2, 62, 160, 26, 0, SAFFRON, 0.8);
    g += petals(n3, 30, 112, 24, 180 / n3, SAFFRON, 0.95, 1.6);
    g += petals(n3, 10, 62, 15, 0, SAFFRON, 1, 1.6);
  }
  g += `<circle r="6.5" fill="${SAFFRON}"/>` + ticks(13, 12, 5, SAFFRON, 0.9);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="700" height="700" viewBox="-350 -350 700 700" fill="none">${g}</svg>`;
}
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-17 -17 34 34" fill="none">${petals(8, 3, 15.5, 4.2, 0, SAFFRON, 1, 1.3).replace(`fill="${BG}" fill-opacity=".55"`, 'fill="none"')}<circle r="1.8" fill="${SAFFRON}"/></svg>`;

/* ---------- the cards ---------- */
const manifest = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "public/index/manifest.json"), "utf8")); } catch { return null; } })();
const c = manifest?.counts || {};
const books = manifest?.proseBooks?.length;
const CARDS = [
  { name: "default", accent: SAFFRON, ornament: { seed: 11, petals: [16, 12, 8] }, brand: '<span class="deva">वाणी</span>',
    title: "Vāṇī Atlas", titleSize: 124, tagline: "The complete teachings of Śrīla Prabhupāda",
    foot: "Books · Lectures · Conversations · Letters" },
  { name: "verse", accent: SAFFRON, ornament: { seed: 23, petals: [18, 12, 9] }, kicker: "Verse", deva: "धर्मक्षेत्रे कुरुक्षेत्रे",
    title: "Verse by verse", titleSize: 92, tagline: "Sanskrit · translation · purport",
    foot: "Bhagavad-gītā · Śrīmad-Bhāgavatam · Śrī Caitanya-caritāmṛta" },
  { name: "letter", accent: "#f07a98", ornament: { seed: 37, petals: [12, 10, 6] }, kicker: "Letter",
    title: "The letters of Śrīla Prabhupāda", titleSize: 76, tagline: c.letters ? `${nf(c.letters)} letters, 1947–1977` : "Three decades of correspondence, 1947–1977",
    foot: "By year · by recipient · by place" },
  { name: "talk", accent: "#3fc7c0", ornament: { seed: 41, petals: [14, 10, 7], waves: true }, kicker: "Lecture · Conversation",
    title: "The spoken word of Śrīla Prabhupāda", titleSize: 66, tagline: c.lectures ? `${nf(c.lectures)} talks, 1966–1977` : "Lectures and conversations, 1966–1977",
    foot: "Classes · Morning walks · Room conversations · Interviews" },
  { name: "book", accent: "#8aa2ff", ornament: { seed: 53, petals: [20, 14, 10] }, kicker: "Book",
    title: "The books of Śrīla Prabhupāda", titleSize: 76, tagline: c.bookChapters && books ? `${nf(c.bookChapters)} chapters of ${books} books` : "Chapter by chapter",
    foot: "Kṛṣṇa · The Nectar of Devotion · Teachings of Lord Caitanya" },
  { name: "explore", accent: "#b794f6", ornament: { seed: 67, kind: "constellation" }, kicker: "Explore",
    title: "See the teachings whole", titleSize: 84, tagline: "Timeline, globe, citations and people",
    foot: "Every mark opens the text behind it" },
];

const escT = (s) => String(s).replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[ch]));
function cardHtml(template, card, i) {
  const v = {
    fonts: FONTS, accent: card.accent, name: card.name, ornament: ornament(card), stars: starField(100 + i, 90), mark: MARK,
    brand: card.brand || "<span>Vāṇī Atlas</span>",
    kicker: card.kicker ? `<div class="kicker">${escT(card.kicker)}</div>` : "",
    deva: card.deva ? `<div class="line-deva" lang="sa">${escT(card.deva)}</div>` : "",
    title: escT(card.title), titleSize: card.titleSize, tagline: escT(card.tagline), foot: escT(card.foot),
  };
  return template.replace(/{{(\w+)}}/g, (m, k) => (k in v ? String(v[k]) : m));
}

/* ---------- Playwright ---------- */
async function loadPlaywright() {
  for (const name of ["playwright", "playwright-core"]) { try { return await import(name); } catch { /* try the next one */ } }
  const roots = [process.env.NODE_PATH, (() => { try { return execSync("npm root -g", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } })()]
    .filter(Boolean).flatMap((p) => p.split(path.delimiter));
  for (const r of roots) for (const name of ["playwright", "playwright-core"]) {
    const entry = [path.join(r, name, "index.mjs"), path.join(r, name, "index.js")].find((p) => fs.existsSync(p));
    if (entry) return await import(pathToFileURL(entry).href);
  }
  throw new Error("Playwright not found. Install it once (`npm i -g playwright && npx playwright install chromium`) and run this script again.");
}
async function launch(pw) {
  const chromium = pw.chromium || pw.default?.chromium;
  const candidates = [{}, { channel: "chrome" }, ...[process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter((p) => p && fs.existsSync(p)).map((executablePath) => ({ executablePath }))];
  let last;
  for (const opt of candidates) { try { return await chromium.launch({ headless: true, ...opt }); } catch (e) { last = e; } }
  throw last;
}

const only = typeof args.only === "string" ? new Set(args.only.split(",")) : null;
const template = fs.readFileSync(path.join(HERE, "og-templates", "card.html"), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vani-og-"));
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch(await loadPlaywright());
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (const [i, card] of CARDS.entries()) {
    if (only && !only.has(card.name)) continue;
    const file = path.join(tmp, `${card.name}.html`);
    fs.writeFileSync(file, cardHtml(template, card, i));
    await page.goto(pathToFileURL(file).href, { waitUntil: "load" });
    const fontsOk = await page.evaluate(async () => {
      const need = ['560 80px "Fraunces Ext"', '560 80px "Fraunces"', '400 30px "Source Serif Ext"', '400 30px "Source Serif"', '400 30px "Noto Serif Devanagari"'];
      await Promise.all(need.map((f) => document.fonts.load(f, "Vāṇī धर्म")));
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === "loaded").length >= need.length;
    });
    if (!fontsOk) console.warn(`  warning: fonts did not load for ${card.name} — is node_modules installed?`);
    const png = path.join(OUT, `${card.name}.png`);
    await page.screenshot({ path: png, type: "png", clip: { x: 0, y: 0, width: W, height: H } });
    console.log(`  ${path.relative(ROOT, png)}  ${(fs.statSync(png).size / 1024).toFixed(0)} kB`);
  }
} finally {
  await browser.close();
  if (args["keep-html"]) console.log(`  filled templates kept in ${tmp}`); else fs.rmSync(tmp, { recursive: true, force: true });
}
