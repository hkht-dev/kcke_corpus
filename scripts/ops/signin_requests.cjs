// What a stranger's browser asks for on the published site (audit A8b-23, the exposure watch): every request of the
// sign-in page at desktop and phone width, signed out, on the home page and two deep links. It fails when
//   - a request goes to a host outside the allow-list: the site itself and the login service (*.supabase.co), plus
//     SIGNIN_HOSTS (space-separated host names) when the owner adds a service on purpose;
//   - a request other than GET/HEAD/OPTIONS goes anywhere but the site's own /api/access/ endpoints, the login
//     service's /auth/, or /__l5e/ (the hosting's own visit counter, which Lovable adds to every published page: it
//     POSTs /__l5e/trackevents; counted and printed, seen 7 Dec 2026) — a signed-out page has nothing else to send;
//   - a request reaches a data folder (/index /kg /corpus /pagefind, apart from the public pagefind.js library code).
//   node scripts/ops/signin_requests.cjs [base url, default https://vani-atlas.lovable.app] [out dir]
// Prints every host with its count and methods; last line "RESULT: …"; exit 0 = as allowed, 1 = not, 2 = could not run.
// Uses the HTTPS proxy from the environment when there is one. Needs Playwright (not a dependency of the site).
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.log('RESULT: COULD NOT RUN — Playwright is not installed'); process.exit(2); }
(async () => {
  const base = (process.argv[2] || 'https://vani-atlas.lovable.app').replace(/\/$/, '');
  const out = process.argv[3] || path.join(process.env.TMPDIR || '/tmp', 'vani-signin-requests');
  fs.mkdirSync(out, { recursive: true });
  const site = new URL(base).host;
  const extra = (process.env.SIGNIN_HOSTS || '').split(/\s+/).filter(Boolean);
  const allowedHost = (h) => h === site || /(^|\.)supabase\.co$/.test(h) || extra.includes(h);
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  let browser;
  try { browser = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined }); } catch (e) { console.log(`RESULT: COULD NOT RUN — the browser did not start: ${e.message}`); process.exit(2); }
  const reqs = [];
  for (const [w, h, p] of [[1440, 900, '/'], [375, 812, '/'], [1440, 900, '/verse/BG_2_13'], [375, 812, '/letters']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('request', (r) => { let u; try { u = new URL(r.url()); } catch { return; } if (!/^https?:$/.test(u.protocol)) return; reqs.push({ at: `${p}@${w}`, method: r.method(), host: u.host, path: u.pathname }); });
    try { await page.goto(base + p, { waitUntil: 'networkidle', timeout: 60000 }); } catch (e) { reqs.push({ at: `${p}@${w}`, method: 'GOTO', host: site, path: p, error: String(e.message || e).slice(0, 160) }); }
    await page.waitForTimeout(1500);
    await ctx.close();
  }
  await browser.close();
  const bad = [];
  const hosts = new Map();
  for (const r of reqs) {
    const k = hosts.get(r.host) || { n: 0, methods: new Set() }; k.n++; k.methods.add(r.method); hosts.set(r.host, k);
    if (r.error) bad.push(`${r.at}: the page did not load (${r.error})`);
    else if (!allowedHost(r.host)) bad.push(`${r.at}: ${r.method} to ${r.host}${r.path} — a host outside the allow-list`);
    else if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method) && !(r.host === site && r.path.startsWith('/api/access/')) && !(r.host === site && r.path.startsWith('/__l5e/')) && !(r.host !== site && r.path.startsWith('/auth/')))
      bad.push(`${r.at}: ${r.method} ${r.host}${r.path} — a signed-out page sends nothing`);
    else if (r.host === site && /^\/(index|kg|corpus|pagefind)\//.test(r.path) && !/^\/pagefind\/pagefind(-worker)?\.js$/.test(r.path))
      bad.push(`${r.at}: ${r.method} ${r.path} — a data request from a signed-out page`);
  }
  for (const [h, k] of [...hosts].sort()) console.log(`${allowedHost(h) ? 'ok  ' : 'BAD '} ${h}: ${k.n} request(s), ${[...k.methods].join('/')}`);
  const counter = reqs.filter((r) => r.host === site && r.path.startsWith('/__l5e/')).length;
  if (counter) console.log(`note: ${counter} request(s) to the hosting's visit counter /__l5e/ (Lovable's, on every published page)`);
  for (const b of [...new Set(bad)].slice(0, 20)) console.log(`  !! ${b}`);
  fs.writeFileSync(path.join(out, 'requests.json'), JSON.stringify({ base, at: new Date().toISOString(), requests: reqs, problems: bad }, null, 1));
  console.log(bad.length ? `RESULT: ${new Set(bad).size} request(s) outside what a signed-out page may ask for` : `RESULT: ${reqs.length} requests of a signed-out visitor, all to ${[...hosts.keys()].join(', ')}, none to the data, nothing sent`);
  process.exit(bad.length ? 1 : 0);
})();
