// The locked site in a browser that drops the pass cookie: only the X-Vani-Pass header can open the data. 9 checks.
// Normally run by locktest.sh. The harness behind <base> must have been started with STRIP_COOKIES=1.
//
//   node scripts/release/e2e_lock_nocookie.cjs [base=http://127.0.0.1:4854]
//     MOCK=<address of mock_login_backend.mjs>   default http://127.0.0.1:4852 (the build under test must point at it)
//     SHOTS_DIR=<folder for screenshots>         default <system temp folder>/vani-release/shots — never the repository
//
// Prints one "ok" or "FAIL" line per check, then "RESULT: <n> passed, <m> failed"; exit code 1 when a check failed.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:4854';
const MOCK = process.env.MOCK || 'http://127.0.0.1:4852';
const OUT = process.env.SHOTS_DIR || require('path').join(require('os').tmpdir(), 'vani-release', 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
// screenshots are for looking at, not checks: one that a busy machine cannot take in time is skipped (.catch)
// where the login library keeps the session: "sb-<first label of the backend's host name>-auth-token" (127.0.0.1 → sb-127-auth-token)
const STORAGE_KEY = `sb-${new URL(MOCK).hostname.split('.')[0]}-auth-token`;
const session = (kind, id) => ({ access_token: `aaa.${kind}.zzz`, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + kind,
  user: { id, aud: 'authenticated', role: 'authenticated', email: `${kind}@test.invalid`, email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'google' }, user_metadata: { full_name: kind + ' tester' }, created_at: '2026-01-01T00:00:00Z' } });
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { if (ok) { pass++; console.log('ok   ' + name + (extra ? ' — ' + extra : '')); } else { fail++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); } };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  await ctx.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('__planted')) { sessionStorage.setItem('__planted', '1'); localStorage.setItem(k, v); } } catch {} }, [STORAGE_KEY, JSON.stringify(session('approved', '11111111-1111-4111-8111-111111111111'))]);
  const page = await ctx.newPage();
  const net = []; const errs = []; const cons = []; const workers = [];
  page.on('worker', (w) => workers.push(w.url()));
  page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === BASE && /^\/(index|corpus|kg|pagefind|api)\//.test(u.pathname)) net.push({ p: u.pathname, s: r.status(), pass: !!r.request().headers()['x-vani-pass'] }); });
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') cons.push({ text: m.text().slice(0, 200), url: m.location()?.url ?? '' }); });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(1500);
  const home = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  t('no cookie: the app renders', /Most cited|VERSES|Verse of the day/i.test(home), home.slice(0, 80));
  const probe = await page.evaluate(async () => { const f = document.createElement('iframe'); document.body.appendChild(f); const r = await f.contentWindow.fetch('/index/manifest.json'); f.remove(); return r.status; });
  t('no cookie: a request without the header is refused (the cookie really is gone)', probe === 401, String(probe));
  net.length = 0;
  // As in e2e_lock.cjs: wait for the result list instead of a fixed pause — a reader's first search also builds a
  // per-kind index, and without a worker it runs on the page, so it can take a few seconds. The time is reported.
  await page.goto(BASE + '/search?q=surrender', { waitUntil: 'domcontentloaded' });
  const readBody = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  const st0 = Date.now();
  for (;;) { const now = await readBody(); if ((/results/i.test(now) && /surrender/i.test(now)) || Date.now() - st0 > 90000) break; /* 90 s: a first search builds an index, which took 50 s at load ~85 (the time is printed; above 4 s it says SLOW) */ await page.waitForTimeout(250); }
  const searchMs = Date.now() - st0;
  await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800);
  const body = await readBody();
  await page.screenshot({ path: OUT + '/nocookie-search.png' }).catch(() => {});
  const pf = net.filter((n) => n.p.startsWith('/pagefind/') && !/^\/pagefind\/[^/]+\.(js|css)$/.test(n.p));
  t('no cookie: search returns results', /results/i.test(body) && /surrender/i.test(body) && !/not available|failed/i.test(body), `${searchMs} ms to the first results${searchMs > 4000 ? ' (SLOW)' : ''} — ` + body.slice(0, 160));
  t('no cookie: every index request carries the header and succeeds', pf.length > 0 && pf.every((n) => n.pass && (n.s === 200 || n.s === 304)), JSON.stringify(pf.filter((n) => !n.pass || (n.s !== 200 && n.s !== 304)).slice(0, 4)) + ` of ${pf.length}`);
  t('no cookie: Pagefind did not start a worker', !workers.some((u) => /pagefind-worker/.test(u)), workers.join(', '));
  // The two Download buttons (A15-13) save what the page itself fetched — through the header — so they work without the
  // cookie: a plain <a href download> would be cancelled without a word here (the harness drops the cookie).
  const crypto = require('crypto');
  const saved = async (click) => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), click()]);
    const file = await dl.path().catch(() => null); const failure = await dl.failure().catch(() => 'no answer');
    const buf = file ? require('fs').readFileSync(file) : Buffer.alloc(0);
    return { name: dl.suggestedFilename(), bytes: buf.length, sha: crypto.createHash('sha256').update(buf).digest('hex'), json: (() => { try { JSON.parse(buf.toString('utf8')); return true; } catch { return false; } })(), failure };
  };
  { await page.goto(BASE + '/source/verses/BG/BG_2_13.json', { waitUntil: 'domcontentloaded' });
    const btn = page.getByRole('link', { name: /^download original$/i }).first();
    const ready = await btn.waitFor({ state: 'visible', timeout: 45000 }).then(() => true, () => false);
    const got = ready ? await saved(() => btn.click()).catch((e) => ({ error: String(e).slice(0, 120) })) : { error: 'no "Download original" button' };
    const shown = (await page.evaluate(() => document.body.innerText).catch(() => '')).match(/\b[0-9a-f]{64}\b/g) ?? [];
    t('no cookie: "Download original" of a source file saves the file whose SHA-256 the page shows', !got.error && !got.failure && got.json && got.name === 'BG_2_13.json' && shown.includes(got.sha),
      got.error ?? `${got.name} · ${got.bytes} bytes · sha256 ${String(got.sha).slice(0, 12)}… shown ${shown.includes(got.sha)}${got.failure ? ' · ' + got.failure : ''}`); }
  { await page.goto(BASE + '/stage4/v/BG_2_13', { waitUntil: 'domcontentloaded' });
    const view = page.getByRole('button', { name: /^view raw json$/i }).first();
    const opened = await view.click({ timeout: 45000 }).then(() => true, () => false);
    const btn = page.getByRole('button', { name: /^download$/i }).first();
    const ready = opened && await btn.waitFor({ state: 'visible', timeout: 30000 }).then(() => true, () => false);
    const got = ready ? await saved(() => btn.click()).catch((e) => ({ error: String(e).slice(0, 120) })) : { error: opened ? 'no "Download" button after opening the raw JSON' : 'no "View raw JSON" button' };
    t('no cookie: "Download" of a stage 4 file saves the file', !got.error && !got.failure && got.json && /\.json$/.test(got.name) && got.bytes > 100,
      got.error ?? `${got.name} · ${got.bytes} bytes${got.failure ? ' · ' + got.failure : ''}`); }
  t('no cookie: no page errors', errs.length === 0, errs.join(' | '));
  // the one refusal this suite causes on purpose — the probe above asks for /index/manifest.json without the header —
  // is allowed by its address; any other error line fails the check
  const path = (u) => { try { return new URL(u).pathname; } catch { return ''; } };
  const expected = cons.filter((c) => /\b401\b/.test(c.text) && path(c.url) === '/index/manifest.json');
  const other = cons.filter((c) => !expected.includes(c));
  t('no cookie: console clean (only the refusal of the probe without the header)', other.length === 0, other.length ? other.slice(0, 3).map((c) => `${c.text} @ ${path(c.url) || c.url}`).join(' | ') : `${expected.length} expected refusal${expected.length === 1 ? '' : 's'} of the probe`);
  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
