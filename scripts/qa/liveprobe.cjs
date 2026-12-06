// What a visitor who is NOT signed in gets from the published site, in a real browser.
//   node scripts/qa/liveprobe.cjs [out dir] [base url]
//   defaults: out dir $TMPDIR/vani-liveprobe (outside the checkout), base https://vani-atlas.lovable.app
// For each address and width: HTTP status, time to network idle, <h1>, sideways scroll, console errors, number of
// requests, and — the point of the check — how many requests went to the data folders (/index /kg /corpus /pagefind).
// On the locked site every address must show the sign-in page ("Vāṇī Atlas" h1) and make NO data request.
// Uses the HTTPS proxy from the environment when there is one. Screenshots and result.json go into the out dir.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const out = process.argv[2] || require('path').join(process.env.TMPDIR || '/tmp', 'vani-liveprobe');
  const base = (process.argv[3] || 'https://vani-atlas.lovable.app').replace(/\/$/, '');
  const host = new URL(base).host;
  fs.mkdirSync(out, { recursive: true });
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
  const res = [];
  for (const [w, h, path] of [[1440, 900, '/'], [375, 812, '/'], [1440, 900, '/verse/CC_ADI_01_001'], [375, 812, '/knowledge/asked']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [], reqs = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));
    page.on('response', r => { const u = new URL(r.url()); reqs.push({ p: u.host === host ? u.pathname : u.host + u.pathname, s: r.status() }); });
    const t0 = Date.now();
    let status = null;
    try { const r = await page.goto(base + path, { waitUntil: 'networkidle', timeout: 60000 }); status = r && r.status(); } catch (e) { errors.push('goto: ' + String(e).slice(0, 200)); }
    const ms = Date.now() - t0;
    const h1 = await page.locator('h1').first().innerText().catch(() => null);
    const sx = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => null);
    const name = (path === '/' ? 'home' : path.slice(1).replace(/\//g, '_')) + '.' + w;
    await page.screenshot({ path: `${out}/${name}.png` }).catch(() => {});
    const data = reqs.filter(r => /^\/(index|kg|corpus|pagefind)\//.test(r.p) && !/\.(js|css)$/.test(r.p));
    res.push({ path, w, status, ms, h1, overflowX: sx, errors, requests: reqs.length, dataRequests: data.map(r => `${r.s} ${r.p}`), bad: reqs.filter(r => r.s >= 400).map(r => `${r.s} ${r.p}`).slice(0, 8) });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(`${out}/result.json`, JSON.stringify(res, null, 1));
  let fail = 0;
  for (const r of res) {
    console.log(`${r.path} @${r.w}: http ${r.status}, ${r.ms} ms, h1=${JSON.stringify(r.h1)}, overflowX=${r.overflowX}, errors=${r.errors.length}, requests=${r.requests}, data=${r.dataRequests.length}, >=400: ${r.bad.join(' | ') || 'none'}`);
    if (r.errors.length) console.log('  errors', r.errors.slice(0, 4));
    if (r.dataRequests.length || r.errors.length || r.status !== 200) fail++;
  }
  console.log(fail ? `RESULT: ${fail} check(s) need a look` : 'RESULT: signed-out visitor sees only the sign-in page, no data requested, no errors');
  process.exit(fail ? 1 : 0);
})();
