// The locked site in a real browser: the built server bundle (lock on) under harness.mjs + the mock login backend.
// 35 checks. Normally run by locktest.sh, which builds a copy of the Lovable tree against the mock and starts both.
//
//   node scripts/release/e2e_lock.cjs [base=http://127.0.0.1:4853]
//     MOCK=<address of mock_login_backend.mjs>   default http://127.0.0.1:4852 (the build under test must point at it)
//     SHOTS_DIR=<folder for screenshots>         default <system temp folder>/vani-release/shots — never the repository
//
// Prints one "ok" or "FAIL" line per check, then "RESULT: <n> passed, <m> failed"; exit code 1 when a check failed.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:4853';
const MOCK = process.env.MOCK || 'http://127.0.0.1:4852';
const OUT = process.env.SHOTS_DIR || require('path').join(require('os').tmpdir(), 'vani-release', 'shots');
require('fs').mkdirSync(OUT, { recursive: true });
// where the login library keeps the session: "sb-<first label of the backend's host name>-auth-token" (127.0.0.1 → sb-127-auth-token)
const STORAGE_KEY = `sb-${new URL(MOCK).hostname.split('.')[0]}-auth-token`;
const USERS = { approved: '11111111-1111-4111-8111-111111111111', admin: '22222222-2222-4222-8222-222222222222', pending: '33333333-3333-4333-8333-333333333333', blocked: '44444444-4444-4444-8444-444444444444' };
const session = (kind) => ({ access_token: `aaa.${kind}.zzz`, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + kind,
  user: { id: USERS[kind], aud: 'authenticated', role: 'authenticated', email: `${kind}@test.invalid`, email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'google' }, user_metadata: { full_name: kind + ' tester' }, created_at: '2026-01-01T00:00:00Z' } });
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { if (ok) { pass++; console.log('ok   ' + name + (extra ? ' — ' + extra : '')); } else { fail++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); } };

async function open(browser, kind, path, { mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  // the session is planted ONCE per tab (an init script runs again on every reload — it must not sign the reader back in after a sign-out)
  if (kind) await ctx.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('__planted')) { sessionStorage.setItem('__planted', '1'); localStorage.setItem(k, v); } } catch {} }, [STORAGE_KEY, JSON.stringify(session(kind))]);
  const page = await ctx.newPage();
  const net = []; const errs = []; const cons = [];
  page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === BASE && /^\/(index|corpus|kg|pagefind|api)\//.test(u.pathname)) net.push({ p: u.pathname, s: r.status(), m: r.request().method(), pass: !!r.request().headers()['x-vani-pass'] }); });
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') cons.push(m.text().slice(0, 300)); });
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  return { ctx, page, net, errs, cons };
}
const text = async (page) => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
const data = (net) => net.filter((n) => !n.p.startsWith('/api/') && !/^\/pagefind\/[^/]+\.(js|css)$/.test(n.p));

(async () => {
  const browser = await chromium.launch();

  // 1. signed out
  { const { ctx, page, net, errs, cons } = await open(browser, null, '/verse/BG_2_13');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/1-signed-out.png' });
    t('signed out: landing shown, not the verse', /sign in|continue with|request access|approved/i.test(body) && !/dehino|embodied/i.test(body), body.slice(0, 140));
    t('signed out: no data request leaves the browser', data(net).length === 0, JSON.stringify(data(net).slice(0, 4)));
    t('signed out: no page errors', errs.length === 0, errs.join(' | '));
    t('signed out: console clean', cons.length === 0, cons.slice(0, 3).join(' | '));
    const direct = await page.evaluate(async () => (await fetch('/index/manifest.json')).status);
    t('signed out: a hand-made data request is refused', direct === 401, String(direct));
    await ctx.close(); }

  // 2. pending
  { const { ctx, page, net, errs, cons } = await open(browser, 'pending', '/');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/2-pending.png' });
    t('pending: waiting screen', /wait|approval|pending|review/i.test(body) && !/Most cited/i.test(body), body.slice(0, 160));
    t('pending: no data served', data(net).every((n) => n.s === 401) , JSON.stringify(data(net).slice(0, 4)));
    t('pending: no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close(); }

  // 3. blocked
  { const { ctx, page, net, errs } = await open(browser, 'blocked', '/letters');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/3-blocked.png' });
    t('blocked: blocked screen', /switched off|blocked|no longer|not allowed|removed/i.test(body) && !/recipients/i.test(body), body.slice(0, 160));
    t('blocked: no data served', data(net).every((n) => n.s === 401), JSON.stringify(data(net).slice(0, 4)));
    t('blocked: no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close(); }

  // 4. approved
  { const { ctx, page, net, errs, cons } = await open(browser, 'approved', '/');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/4-approved-home.png' });
    t('approved: the app renders', /Most cited|VERSES|Verse of the day/i.test(body), body.slice(0, 120));
    const d = data(net);
    t('approved: data loads', d.length > 0 && d.every((n) => n.s === 200 || n.s === 304), JSON.stringify(d.filter((n) => n.s !== 200 && n.s !== 304).slice(0, 5)) + ` of ${d.length}`);
    t('approved: requests carry the pass header', d.length > 0 && d.every((n) => n.pass), `${d.filter((n) => n.pass).length}/${d.length}`);
    t('approved: session opened once or twice', net.filter((n) => n.p === '/api/access/session' && n.m === 'POST').length >= 1 && net.filter((n) => n.p === '/api/access/session' && n.m === 'POST').length <= 2, String(net.filter((n) => n.p === '/api/access/session').length));
    t('approved: no page errors', errs.length === 0, errs.join(' | '));
    t('approved: console clean', cons.length === 0, cons.slice(0, 3).join(' | '));
    const cookies = await ctx.cookies();
    const c = cookies.find((x) => x.name === 'vani_pass');
    t('approved: pass cookie set, HttpOnly', !!c && c.httpOnly === true, c ? `secure=${c.secure} sameSite=${c.sameSite}` : 'no cookie');
    // deep link + client navigation
    net.length = 0;
    await page.goto(BASE + '/verse/BG_2_13', { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(1200);
    t('approved: verse page renders', /dehino|embodied/i.test(await text(page)));
    // search (Pagefind: library via import(), index via worker/fetch)
    net.length = 0;
    // The check is that search WORKS under the lock, so wait for the result list instead of a fixed pause: a reader's
    // first search also builds a per-kind index (kept afterwards), which takes a few seconds. The time is reported.
    await page.goto(BASE + '/search?q=surrender', { waitUntil: 'domcontentloaded' });
    const st0 = Date.now(); let sbody = '';
    for (;;) { sbody = await text(page); if ((/results/i.test(sbody) && /surrender/i.test(sbody)) || Date.now() - st0 > 20000) break; await page.waitForTimeout(250); }
    const searchMs = Date.now() - st0;
    await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800);
    await page.screenshot({ path: OUT + '/4-approved-search.png' });
    const pf = net.filter((n) => n.p.startsWith('/pagefind/'));
    t('approved: search returns results', /results/i.test(sbody) && /surrender/i.test(sbody), `${searchMs} ms to the first results${searchMs > 4000 ? ' (SLOW)' : ''} — ` + sbody.slice(0, 120));
    t('approved: search index requests all succeed', pf.length > 0 && pf.every((n) => n.s === 200 || n.s === 304), JSON.stringify(pf.filter((n) => n.s !== 200 && n.s !== 304).slice(0, 5)) + ` of ${pf.length}`);
    // cookie-only route (no header): simulates worker / import() fetches
    const viaCookie = await page.evaluate(async () => { const f = document.createElement('iframe'); document.body.appendChild(f); const r = await f.contentWindow.fetch('/index/manifest.json'); f.remove(); return r.status; });
    t('approved: cookie alone opens data (worker / import path)', viaCookie === 200, String(viaCookie));
    // sign out
    net.length = 0;
    await page.goto(BASE + '/me', { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(1200);
    await page.screenshot({ path: OUT + '/4-approved-me.png' });
    const out = page.getByRole('button', { name: /sign out/i }).first();
    const hasOut = await out.count();
    t('approved: sign-out control exists on /me', hasOut > 0);
    if (hasOut) {
      const t0 = Date.now();
      await out.click();
      await page.waitForFunction(() => /private library|continue with google/i.test(document.body.innerText) && !/skip to content/i.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
      const took = Date.now() - t0;
      await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800);
      const after = await text(page);
      await page.screenshot({ path: OUT + '/5-after-sign-out.png' });
      t('sign-out: back at the landing', /private library|continue with google/i.test(after) && !/skip to content/i.test(after), `${took} ms — ` + after.slice(0, 100));
      const cookies2 = await ctx.cookies();
      t('sign-out: pass cookie removed', !cookies2.find((x) => x.name === 'vani_pass' && x.value));
      const direct = await page.evaluate(async () => (await fetch('/index/manifest.json')).status);
      t('sign-out: data refused again', direct === 401, String(direct));
    }
    await ctx.close(); }

  // 5. admin
  { const { ctx, page, net, errs, cons } = await open(browser, 'admin', '/admin/access');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/6-admin.png', fullPage: true });
    t('admin: waiting request is listed', /pending@test\.invalid/.test(body) && /approve/i.test(body), body.slice(0, 200));
    await page.getByRole('tab', { name: /people/i }).first().click().catch(async () => { await page.getByText(/^People/).first().click(); });
    await page.waitForTimeout(700);
    const people = await text(page);
    await page.screenshot({ path: OUT + '/6-admin-people.png', fullPage: true });
    t('admin: people tab lists everyone', /approved@test\.invalid/.test(people) && /blocked@test\.invalid/.test(people) && /admin@test\.invalid/.test(people), people.slice(300, 520));
    await page.getByRole('tab', { name: /emails/i }).first().click().catch(async () => { await page.getByText(/^Emails/).first().click(); });
    await page.waitForTimeout(700);
    await page.screenshot({ path: OUT + '/6-admin-emails.png', fullPage: true });
    await page.getByRole('tab', { name: /history/i }).first().click().catch(async () => { await page.getByText(/^History/).first().click(); });
    await page.waitForTimeout(700);
    await page.screenshot({ path: OUT + '/6-admin-history.png', fullPage: true });
    t('admin: no page errors', errs.length === 0, errs.join(' | '));
    t('admin: console clean', cons.length === 0, cons.slice(0, 3).join(' | '));
    await ctx.close(); }

  // 6. a normal reader may not open the admin page
  { const { ctx, page } = await open(browser, 'approved', '/admin/access');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/7-admin-as-reader.png' });
    t('reader: admin page refuses', !/pending@test\.invalid/.test(body), body.slice(0, 160));
    await ctx.close(); }

  // 7. phone-size landing
  { const { ctx, page } = await open(browser, null, '/', { mobile: true });
    await page.screenshot({ path: OUT + '/8-landing-mobile.png' });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    t('landing: no sideways scroll on a phone', over <= 1, String(over));
    await ctx.close(); }

  // 8. approve the waiting request from the admin page, then that person gets in
  { const { ctx, page, errs } = await open(browser, 'admin', '/admin/access');
    await page.getByRole('button', { name: /^approve/i }).first().click();
    await page.waitForTimeout(2000);
    const body = await text(page);
    await page.screenshot({ path: OUT + '/9-admin-after-approve.png', fullPage: true });
    t('admin: approving empties the waiting list', !/Asked .* ago/.test(body) || !/pending@test\.invalid/.test(body.split('History')[1] || body), body.slice(300, 480));
    t('admin: no page errors after approving', errs.length === 0, errs.join(' | '));
    await ctx.close();
    const who = await open(browser, 'pending', '/');
    const home = await text(who.page);
    t('approved-just-now: the app opens for them', /Most cited|VERSES|Verse of the day/i.test(home), home.slice(0, 100));
    await who.ctx.close();
    // put the mock back the way it was
    await fetch(MOCK + '/__set', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'pending', status: 'pending' }) }).catch(() => {}); }

  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
