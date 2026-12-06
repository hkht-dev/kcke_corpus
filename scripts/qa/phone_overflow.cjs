// What sticks out on a 375 px phone screen: past the right edge of the screen (and not inside an intended side-
// scroller), and controls (buttons, links, fields, tabs) that reach past the box they sit in (a card, a toolbar, a
// field group: the nearest parent with a border or a background).
//   node scripts/qa/phone_overflow.cjs <base url> <out.json> [route|name …] [--themes dark,light,sepia] [--concurrency 2]
//   routes: scripts/qa/design_routes.cjs. Each page is judged once it is drawn: its heading (or the not-found screen)
//   is there and no loading sign is left on screen (30 s at most). A page that was not drawn is reported as such,
//   never as "nothing sticks out". Exit code 1 when a page did not load or something sticks out — except what a
//   route's `phoneKnown: { match (a text or a list of texts of the reported line), why }` in design_routes.cjs names (an open finding of another package: reported as
//   known, and reported again when it is no longer seen, so that the note is taken out).
const { chromium } = require('playwright');
const routes = require('./design_routes.cjs');
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 && argv[i + 1] ? argv[i + 1] : d; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const [base, out, ...only] = pos;
if (!base || !out) { console.error('usage: node scripts/qa/phone_overflow.cjs <base url> <out.json> [route|name …] [--themes dark,light,sepia] [--concurrency 2]'); process.exit(2); }
const THEMES = String(flag('themes', 'dark')).split(',').filter(Boolean);
const CONC = Math.max(1, Number(flag('concurrency', 2)));
const READY_MS = Number(flag('ready-ms', 30000));

function measure() {
  const W = window.innerWidth, bad = [], stick = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const scroller = (el, stop) => { for (let a = el.parentElement; a && a !== stop; a = a.parentElement) { const s = getComputedStyle(a); if (/(auto|scroll)/.test(s.overflowX) && a.scrollWidth > a.clientWidth) return true; if (s.position === 'fixed') return true; } return false; };
  const name = (e) => `${e.tagName.toLowerCase()}${e.getAttribute('aria-label') ? `[${e.getAttribute('aria-label').slice(0, 40)}]` : ''}.${String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0, 60)}`;
  // a component's own frame that cuts its content off at the screen's edge (a globe's canvas wider than its stage);
  // main, body and html do not count: content cut off there is lost to the reader
  const framed = (el) => { const main = document.querySelector('main'); for (let a = el.parentElement; a && a !== main && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/(hidden|clip)/.test(s.overflowX) && a.getBoundingClientRect().right <= W + 1) return true; } return false; };
  // 1. past the right edge of the screen
  for (const el of document.querySelectorAll('main *')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right <= W + 1) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.position === 'fixed' || el.closest('[aria-hidden="true"]')) continue;
    if (el.parentElement && bad.includes(el.parentElement)) { bad.push(el); continue; }
    if (scroller(el) || framed(el)) continue;
    bad.push(el);
  }
  const top = bad.filter(e => !bad.includes(e.parentElement));
  // 2. a control past the box it sits in
  const boxOf = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (/(auto|scroll)/.test(s.overflowX)) return null;                    // inside a side-scroller: moved into view, not sticking out
      const border = parseFloat(s.borderRightWidth) > 0 || parseFloat(s.borderLeftWidth) > 0;
      const bg = s.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor);
      if (border || bg || s.boxShadow !== 'none') return a;
    }
    return null;
  };
  for (const el of document.querySelectorAll('main button, main a[href], main input, main select, main textarea, main [role="button"], main [role="tab"]')) {
    if (!vis(el) || el.closest('[aria-hidden="true"]')) continue;
    const s = getComputedStyle(el);
    if (s.position === 'absolute' || s.position === 'fixed') continue;     // placed on purpose (a corner badge, a close button)
    const box = boxOf(el);
    if (!box) continue;
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    const right = Math.round(r.right - b.right), left = Math.round(b.left - r.left);
    if (right > 1 || left > 1) stick.push(`${name(el)} ${right > 1 ? `${right} px past the right` : `${left} px past the left`} of ${name(box)}`);
  }
  return { docW: document.documentElement.scrollWidth,
    edge: top.slice(0, 40).map(e => `${name(e)} → right ${Math.round(e.getBoundingClientRect().right)}`), stickOut: stick.slice(0, 40) };
}
function drawn() {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const on = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const main = document.querySelector('main');
  const h1 = [...document.querySelectorAll(main ? 'main h1' : 'h1')].some(h => vis(h) && h.textContent.trim());
  const nf = !!document.querySelector('[data-page="not-found"]') || /^Page not found\b/.test(document.title);
  const loading = [...document.querySelectorAll('[aria-busy="true"], .skeleton, .animate-spin')].some(el => vis(el) && on(el) && !el.closest('button'));
  return (h1 || nf) && !loading;
}

(async () => {
  const list = only.length ? routes.filter(r => only.includes(r.name) || only.includes(r.route)) : routes;
  const b = await chromium.launch();
  const res = {};
  const run = async ([r, theme]) => {
    const key = THEMES.length > 1 ? `${r.name}.${theme}` : r.name;
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => { try { const k = 'vani-prefs'; const cur = JSON.parse(localStorage.getItem(k) || '{}'); cur.state = { ...(cur.state || {}), theme: t }; cur.version = cur.version ?? 0; localStorage.setItem(k, JSON.stringify(cur)); } catch {} }, theme);
    const p = await ctx.newPage();
    try {
      await p.goto(base + r.route, { waitUntil: 'domcontentloaded', timeout: 60000 });
      const ok = await p.waitForFunction(drawn, null, { timeout: READY_MS, polling: 250 }).then(() => true, () => false);
      await p.waitForTimeout(r.wait ? Math.min(r.wait, 3000) : 600);     // charts and canvases size themselves after the data
      if (!ok) res[key] = { loaded: false, err: `not drawn within ${READY_MS / 1000} s` };
      else {
        const m = await p.evaluate(measure), k = r.phoneKnown;
        const isKnown = (line) => !!k && [].concat(k.match).some((x) => line.includes(x));
        res[key] = { loaded: true, docW: m.docW, edge: m.edge.filter((x) => !isKnown(x)), stickOut: m.stickOut.filter((x) => !isKnown(x)),
          known: k ? [...m.edge, ...m.stickOut].filter(isKnown) : [], knownWhy: k ? k.why : undefined, knownGone: !!k && ![...m.edge, ...m.stickOut].some(isKnown) };
      }
    } catch (e) { res[key] = { loaded: false, err: String(e).slice(0, 160) }; }
    await ctx.close();
  };
  const q = []; for (const t of THEMES) for (const r of list) q.push([r, t]);
  await Promise.all(Array.from({ length: CONC }, async () => { while (q.length) await run(q.shift()); }));
  await b.close();
  require('fs').writeFileSync(out, JSON.stringify(res, null, 1));
  const notLoaded = Object.entries(res).filter(([, v]) => !v.loaded);
  const wide = Object.entries(res).filter(([, v]) => v.loaded && v.edge.length);
  const sticking = Object.entries(res).filter(([, v]) => v.loaded && v.stickOut.length);
  console.log(`${Object.keys(res).length} pages at 375 px (${THEMES.join(', ')}): ${notLoaded.length} not drawn, ${wide.length} with something past the screen's right edge, ${sticking.length} with a control past its box`);
  for (const [k, v] of notLoaded) console.log('  NOT DRAWN', k, v.err);
  for (const [k, v] of wide) console.log('  PAST THE EDGE', k, v.edge.length, v.edge.slice(0, 3).join(' | '));
  for (const [k, v] of sticking) console.log('  PAST ITS BOX', k, v.stickOut.length, v.stickOut.slice(0, 3).join(' | '));
  for (const [k, v] of Object.entries(res).filter(([, v]) => v.loaded && v.known.length)) console.log('  known', k, `(${v.knownWhy}):`, v.known.slice(0, 2).join(' | '));
  for (const [k, v] of Object.entries(res).filter(([, v]) => v.knownGone)) console.log('  note', k, `the known fault (${v.knownWhy}) is no longer seen: take phoneKnown out of scripts/qa/design_routes.cjs`);
  process.exit(notLoaded.length || wide.length || sticking.length ? 1 : 0);
})();
