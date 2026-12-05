// Which elements stick out past the right edge of a 375 px screen (and are not inside an intended side-scroller)?
//   node scripts/qa/phone_overflow.cjs <base url> <out.json> [route …]   (routes: scripts/qa/design_routes.cjs)
const { chromium } = require('playwright');
const routes = require('./design_routes.cjs');
(async () => {
  const [base, out, ...only] = process.argv.slice(2);
  const list = only.length ? routes.filter(r => only.includes(r.name) || only.includes(r.route)) : routes;
  const b = await chromium.launch();
  const res = {};
  const run = async (r) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    try {
      await p.goto(base + r.route, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
      await p.waitForTimeout(r.wait || 900);
      res[r.name] = await p.evaluate(() => {
        const W = window.innerWidth, bad = [];
        const scroller = (el) => { for (let a = el.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a); if (/(auto|scroll)/.test(s.overflowX) && a.scrollWidth > a.clientWidth) return true; if (s.position === 'fixed') return true; } return false; };
        for (const el of document.querySelectorAll('main *')) {
          const r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || r.right <= W + 1) continue;
          const s = getComputedStyle(el);
          if (s.visibility === 'hidden' || s.position === 'fixed' || el.closest('[aria-hidden="true"]')) continue;
          if (el.parentElement && bad.includes(el.parentElement)) { bad.push(el); continue; }
          if (scroller(el)) continue;
          bad.push(el);
        }
        const top = bad.filter(e => !bad.includes(e.parentElement));
        return { n: top.length, docW: document.documentElement.scrollWidth, first: top.slice(0, 3).map(e => `${e.tagName.toLowerCase()}.${String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).slice(0, 70)} → right ${Math.round(e.getBoundingClientRect().right)}`) };
      });
    } catch (e) { res[r.name] = { n: -1, err: String(e).slice(0, 120) }; }
    await ctx.close();
  };
  const q = [...list]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await run(q.shift()); }));
  await b.close();
  require('fs').writeFileSync(out, JSON.stringify(res, null, 1));
  const badR = Object.entries(res).filter(([, v]) => v.n !== 0);
  console.log(`${list.length} routes; ${badR.length} with something past the right edge`);
  for (const [k, v] of badR) console.log(' ', k, v.n, (v.first || [v.err]).join(' | '));
})();
