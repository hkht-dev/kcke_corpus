// Screenshots of chosen pages:  node scripts/qa/shots.cjs <base url> <out dir> /route@width …   (width 1440 if omitted; reduced motion)
const { chromium } = require('playwright');
(async () => {
  const [base, out, ...routes] = process.argv.slice(2);
  const b = await chromium.launch();
  for (const spec of routes) {
    const [route, w] = spec.split('@'); const width = Number(w || 1440);
    const ctx = await b.newContext({ viewport: { width, height: width < 500 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
    await p.goto(base + route, { waitUntil: 'networkidle', timeout: 40000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const name = route.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'home';
    await p.screenshot({ path: `${out}/${name}.${width}.png`, fullPage: false });
    console.log(route, width, 'errors', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
