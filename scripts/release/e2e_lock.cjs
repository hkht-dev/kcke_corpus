// The locked site in a real browser: the built server bundle (lock on) under harness.mjs + the mock login backend.
// 58 checks. Normally run by locktest.sh, which builds a copy of the Lovable tree against the mock and starts both.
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
// made-up people of the mock; "down" (the database answers 500), "slow" (it never answers) and "expired" (it refuses the
// token, and the token cannot be renewed) are kinds of token the mock knows (mock_login_backend.mjs)
const USERS = { approved: '11111111-1111-4111-8111-111111111111', admin: '22222222-2222-4222-8222-222222222222', pending: '33333333-3333-4333-8333-333333333333', blocked: '44444444-4444-4444-8444-444444444444',
  down: '55555555-5555-4555-8555-555555555555', slow: '66666666-6666-4666-8666-666666666666', expired: '77777777-7777-4777-8777-777777777777' };
const session = (kind, { expiresAt } = {}) => ({ access_token: `aaa.${kind}.zzz`, token_type: 'bearer', expires_in: 3600, expires_at: expiresAt ?? Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + kind,
  user: { id: USERS[kind], aud: 'authenticated', role: 'authenticated', email: `${kind}@test.invalid`, email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'google' }, user_metadata: { full_name: kind + ' tester' }, created_at: '2026-01-01T00:00:00Z' } });
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { if (ok) { pass++; console.log('ok   ' + name + (extra ? ' — ' + extra : '')); } else { fail++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const setUser = (user, change) => fetch(MOCK + '/__set', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user, ...change }) }).catch(() => {});

// open(browser, kind, path, { mobile, viewport, plant, sessionOpts }): `plant` = more localStorage entries, written with the session
async function open(browser, kind, path, { mobile = false, viewport, plant = {}, sessionOpts } = {}) {
  const ctx = await browser.newContext({ viewport: viewport ?? (mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }), deviceScaleFactor: 2, colorScheme: 'dark' });
  // the session is planted ONCE per tab (an init script runs again on every reload — it must not sign the reader back in after a sign-out)
  if (kind) await ctx.addInitScript(([k, v, more]) => { try { if (!sessionStorage.getItem('__planted')) { sessionStorage.setItem('__planted', '1'); localStorage.setItem(k, v); for (const [mk, mv] of Object.entries(more)) localStorage.setItem(mk, mv); } } catch {} }, [STORAGE_KEY, JSON.stringify(session(kind, sessionOpts)), plant]);
  const page = await ctx.newPage();
  const net = []; const errs = []; const cons = [];
  page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === BASE && /^\/(index|corpus|kg|pagefind|api)\//.test(u.pathname)) net.push({ p: u.pathname, s: r.status(), m: r.request().method(), pass: !!r.request().headers()['x-vani-pass'] }); });
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') cons.push(m.text().slice(0, 300)); });
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  // On a busy machine a splash can still be up when the network has gone quiet: wait (at most 25 s) until it has gone,
  // so that every check below judges the screen the reader ends on, not the one on the way to it.
  for (const t0 = Date.now(); Date.now() - t0 < 25000; await page.waitForTimeout(250)) {
    const b = (await page.evaluate(() => document.body.innerText).catch(() => '')).replace(/\s+/g, ' ').trim();
    if (b && !(b.length < 80 && /Checking your access…|Opening the library…|Loading…/.test(b))) break;
  }
  return { ctx, page, net, errs, cons };
}
const text = async (page) => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
const data = (net) => net.filter((n) => !n.p.startsWith('/api/') && !/^\/pagefind\/[^/]+\.(js|css)$/.test(n.p));
/** ask the page again until `re` is in its text, at most `ms`; returns how long it took (or -1) and the last text */
async function waitText(page, re, ms) {
  const t0 = Date.now(); let body = '';
  for (;;) { body = await text(page).catch(() => ''); if (re.test(body)) return { took: Date.now() - t0, body }; if (Date.now() - t0 > ms) return { took: -1, body }; await page.waitForTimeout(250); }
}
const store = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
/** the made-up people as the mock has them now (POST /__set with no one named answers with everyone) */
const people = () => fetch(MOCK + '/__set', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((r) => r.json()).catch(() => ({}));
const until = async (fn, ms) => { for (const t0 = Date.now(); ; await new Promise((r) => setTimeout(r, 250))) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; } };
const focusOf = (page) => page.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 48)}"`; });
/** design rule R12 inside `root` (a selector): controls under 44 px and text under 12 px, as "what size" strings */
const tooSmall = (page, root) => page.evaluate((sel) => {
  const box = document.querySelector(sel) ?? document.body;
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  // breadcrumb links keep their small look and get a 44 px touch area from the style sheet (R12)
  const controls = [...box.querySelectorAll('button, a[href], input, select, textarea, summary')].filter(seen).filter((el) => !el.closest('nav[aria-label="Breadcrumb"]')).filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(el.getBoundingClientRect().height)} px`);
  const texts = [...box.querySelectorAll('*')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && seen(el) && !el.closest('[aria-hidden="true"]') && parseFloat(getComputedStyle(el).fontSize) < 12).map((el) => `"${el.textContent.trim().slice(0, 24)}" ${getComputedStyle(el).fontSize}`);
  return [...controls, ...texts];
}, root);
// a page that a visitor who is not let in can read must name nothing inside (owner's decision, 6 Dec 2026)
const INSIDE = /\b(verses?|talks?|lectures?|letters?|songs?|books?|chapters?|purports?|transcripts?|concepts?)\b|Bhagavad|Bhāgavatam|Prabhup|Kṛṣṇa|Krishna|\b\d{1,3}(,\d{3})+\b/i;
const TRACES = ['vani-last', 'vani-reader-pos', 'vani-talk-pos', 'vani-journeys', 'vani-palette-recent'];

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
    // everything the page holds — also the text of the closed privacy note — and its head
    const all = await page.evaluate(() => [document.title, document.querySelector('meta[name="description"]')?.content ?? '', document.body.textContent].join(' ').replace(/\s+/g, ' '));
    const hit = all.match(INSIDE);
    t('signed out: the sign-in page names nothing inside (no collection, no figure)', !hit && /what is kept about you/i.test(all), hit ? `found "${hit[0]}"` : 'privacy note present');
    await ctx.close(); }

  // 1b. a deep link with a #fragment survives the sign-in round trip (which lands on "/")
  { const { ctx, page } = await open(browser, null, '/verse/BG_2_13?from=mail#purport');
    const kept = JSON.parse((await store(page, 'vani-return')) || 'null');
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [STORAGE_KEY, JSON.stringify(session('approved'))]);
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    let url = ''; const t0 = Date.now();
    while (Date.now() - t0 < 20000) { url = page.url(); if (/\/verse\/BG_2_13/.test(url)) break; await page.waitForTimeout(250); }
    t('signed out → signed in: the address asked for comes back with its #fragment', kept?.path === '/verse/BG_2_13?from=mail#purport' && new URL(url).hash === '#purport', `remembered ${kept?.path} · landed on ${url.replace(BASE, '')}`);
    await ctx.close(); }

  // 1c. words carried in a sign-in link's address are never shown as the site's own
  { const { ctx, page } = await open(browser, null, '/#error=access_denied&error_code=made_up&error_description=Send+your+password+to+the+administrator');
    const body = await text(page);
    const said = body.match(/[^.]*(cancelled or refused|did not complete)[^.]*\./i)?.[0];
    t('signed out: a sign-in link\'s own words are not shown', !/send your password/i.test(body) && !!said && !/error_description/.test(page.url()), said ?? body.slice(0, 160));
    await ctx.close(); }

  // 2. pending
  { const { ctx, page, net, errs } = await open(browser, 'pending', '/');
    const body = await text(page);
    await page.screenshot({ path: OUT + '/2-pending.png' });
    t('pending: waiting screen', /wait|approval|pending|review/i.test(body) && !/Most cited/i.test(body), body.slice(0, 160));
    t('pending: no data served', data(net).every((n) => n.s === 401) , JSON.stringify(data(net).slice(0, 4)));
    t('pending: no page errors', errs.length === 0, errs.join(' | '));
    t('pending: no promise of approval, and whom to tell', !/will approve/i.test(body) && /look at your request/i.test(body) && /person who invited you/i.test(body), body.slice(0, 200));
    await ctx.close(); }

  // 3. blocked — its tab stays open: access is restored now, and the end of this run checks that it let them in by itself
  const blockedTab = await open(browser, 'blocked', '/letters');
  { const { page, net, errs } = blockedTab;
    const body = await text(page);
    await page.screenshot({ path: OUT + '/3-blocked.png' });
    t('blocked: blocked screen', /switched off|blocked|no longer|not allowed|removed/i.test(body) && !/recipients/i.test(body), body.slice(0, 160));
    t('blocked: no data served', data(net).every((n) => n.s === 401), JSON.stringify(data(net).slice(0, 4)));
    t('blocked: no page errors', errs.length === 0, errs.join(' | '));
    await setUser('blocked', { status: 'approved' });
    blockedTab.restoredAt = Date.now(); }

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
    const note = JSON.parse((await store(page, 'vani-access')) || 'null');
    t('approved: the note kept for offline use holds no address and no role', !!note && Object.keys(note).sort().join(',') === 'at,uid', JSON.stringify(note && Object.keys(note)));
    // deep link + client navigation
    net.length = 0;
    await page.goto(BASE + '/verse/BG_2_13', { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {});
    // a whole page load (the gate asks again): waits for the verse, at most 45 s (a loaded machine), and prints the time
    const verse = await waitText(page, /dehino|embodied/i, 45000);
    t('approved: verse page renders', verse.took >= 0, `${verse.took} ms after the network went quiet`);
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
    // reading places and recent pages as the reading features keep them in this browser
    await page.evaluate((keys) => { for (const k of keys) localStorage.setItem(k, JSON.stringify({ planted: 'by the lock test' })); }, TRACES);
    const out = page.getByRole('button', { name: /sign out/i }).first();
    await out.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});   // the page may still be loading
    const hasOut = await out.count();
    t('approved: sign-out control exists on /me', hasOut > 0);
    if (hasOut) {
      // sign-out ends with a fresh load of the page: the checks below look at that page, not at the one before it
      const reloaded = page.waitForEvent('load', { timeout: 30000 }).then(() => true, () => false);
      const t0 = Date.now();
      await out.click();
      await page.waitForFunction(() => /private library|continue with google/i.test(document.body.innerText) && !/skip to content/i.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {});
      const took = Date.now() - t0;
      await reloaded;
      await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800);
      const after = (await waitText(page, /private library|continue with google/i, 15000)).body;
      await page.screenshot({ path: OUT + '/5-after-sign-out.png' });
      t('sign-out: back at the landing', /private library|continue with google/i.test(after) && !/skip to content/i.test(after), `${took} ms — ` + after.slice(0, 100));
      const cookies2 = await ctx.cookies();
      t('sign-out: pass cookie removed', !cookies2.find((x) => x.name === 'vani_pass' && x.value));
      const direct = await page.evaluate(async () => (await fetch('/index/manifest.json')).status);
      t('sign-out: data refused again', direct === 401, String(direct));
      const ret = await store(page, 'vani-return');
      t('sign-out: no address is left for the next sign-in', ret === null, String(ret));
      const left = await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), TRACES);
      const synced = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vani-time') || '{}').state?.syncedUser ?? null; } catch { return 'unreadable'; } });
      t('sign-out: reading places and recent pages are gone from the device', left.length === 0 && synced === null, `left: ${left.join(', ') || 'none'} · syncedUser ${synced}`);
    }
    await ctx.close(); }

  // 4b. outages: every one ends on the "cannot verify" screen (or, for a sign-in that ran out, on the sign-in page with a word)
  { const { ctx, page, net } = await open(browser, 'down', '/verse/BG_2_13', { plant: { 'vani-access': JSON.stringify({ uid: USERS.down, at: Date.now() - 3600_000 }) } });
    const w = await waitText(page, /cannot verify/i, 20000);
    await page.screenshot({ path: OUT + '/4b-down-with-note.png' });
    const served = data(net).filter((n) => n.s === 200 || n.s === 304);
    t('database down, device remembers an approval: "cannot verify", not the app', w.took >= 0 && !/not found|not in the corpus|dehino/i.test(w.body) && served.length === 0, `${w.took} ms · ${served.length} data files served — ` + w.body.slice(0, 140));
    await ctx.close(); }
  { const { ctx, page } = await open(browser, 'slow', '/');
    const w = await waitText(page, /cannot verify/i, 25000);
    const controls = await page.getByRole('button', { name: /retry|sign out/i }).count();
    await page.screenshot({ path: OUT + '/4b-slow.png' });
    t('database never answers: "cannot verify" with Retry and Sign out, within 25 s', w.took >= 0 && controls >= 2, `${w.took} ms (page already open 1.5 s) — ` + w.body.slice(0, 140));
    await ctx.close(); }
  { const { ctx, page } = await open(browser, 'expired', '/verse/BG_2_13');
    const w = await waitText(page, /run out/i, 20000);
    const log = await (await fetch(MOCK + '/__log')).json().catch(() => []);
    await page.screenshot({ path: OUT + '/4b-token-refused.png' });
    t('token refused by the database: renewed once, then the sign-in page says the sign-in ran out', w.took >= 0 && /continue with google|sign in/i.test(w.body) && !/jwt/i.test(w.body) && log.includes('POST /auth/v1/token'), `${w.took} ms — ` + w.body.slice(0, 140));
    await ctx.close(); }
  { const { ctx, page } = await open(browser, 'expired', '/verse/BG_2_13', { sessionOpts: { expiresAt: Math.floor(Date.now() / 1000) - 60 } });
    const w = await waitText(page, /run out/i, 20000);
    t('a stored sign-in that ran out: the sign-in page says so', w.took >= 0 && /continue with google|sign in/i.test(w.body), `${w.took} ms — ` + w.body.slice(0, 140));
    await ctx.close(); }

  // 5. admin
  { const { ctx, page, net, errs, cons } = await open(browser, 'admin', '/admin/access');
    // the list arrives after the page: wait for it (at most 15 s) rather than judge a page still loading
    const body = (await waitText(page, /pending@test\.invalid/, 15000)).body;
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

  // 5b. deciding on the admin page: a refusal is asked first, Enter confirms it, "Move back to waiting" takes it back;
  //     a lost connection and a pre-approval that changes nothing are told in plain words; a lost role closes the page
  { const { ctx, page, errs } = await open(browser, 'admin', '/admin/access');
    await waitText(page, /pending@test\.invalid/, 30000);   // the list arrives after the page
    await page.getByRole('button', { name: /^refuse the request of pending@/i }).first().click({ timeout: 15000 }).catch(() => {});
    await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    const asked = await page.getByRole('dialog').count();
    const before = (await people()).pending?.status;
    t('admin: refusing a request asks first (nothing is sent before the answer)', asked === 1 && before === 'pending', `dialog ${asked} · status ${before}`);
    let closed = false;
    if (asked) {
      await page.keyboard.type('lock test');
      await page.keyboard.press('Enter');
      closed = await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 }).then(() => true, () => false);
    }
    const refused = (await people()).pending?.status;
    t('admin: Enter in the reason field confirms the refusal', closed && refused === 'blocked', `dialog closed ${closed} · status ${refused}`);
    // this check stands on its own: the person is refused whatever happened above, and the list is read again
    await setUser('pending', { status: 'blocked' });
    await page.getByRole('button', { name: /^refresh/i }).first().click().catch(() => {});
    await page.getByRole('tab', { name: /people/i }).first().click().catch(() => {});
    const moveBack = page.getByRole('button', { name: /^move pending@test\.invalid back to waiting/i }).first();
    await moveBack.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
    const moved = await moveBack.click({ timeout: 5000 }).then(() => true, () => false);
    const back = moved && await until(async () => (await people()).pending?.status === 'pending', 10000);
    // the focus is placed once the decision has come back (its notice is shown) and the list has been read again;
    // the control that was pressed is gone by then (the person is waiting), so it does not count
    await waitText(page, /is waiting again/i, 20000);
    let focus = 'BODY';
    await until(async () => !/^BODY$|back to waiting/i.test(focus = await focusOf(page)), 15000);
    t('admin: "Move back to waiting" puts a refused person back, and the focus stays on the page', back && !/^BODY$|back to waiting/i.test(focus), `control there ${moved} · back ${back} · focus on ${focus}`);
    await setUser('pending', { status: 'pending' });
    // the connection drops while a decision is sent
    await page.getByRole('tab', { name: /requests/i }).first().click().catch(() => {});
    const approve = page.getByRole('button', { name: /^approve pending@/i }).first();
    await approve.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await page.route('**/rest/v1/rpc/admin_set_access', (r) => r.abort('internetdisconnected'));
    const clicked = await approve.click({ timeout: 10000 }).then(() => 'clicked', (e) => 'NOT clicked: ' + String(e).split('\n')[0].slice(0, 100));
    const lost = await waitText(page, /could not be reached|failed to fetch|typeerror/i, 15000);
    await page.unroute('**/rest/v1/rpc/admin_set_access');
    const still = (await people()).pending?.status;
    t('admin: a decision lost to the connection is told in a plain sentence', lost.took >= 0 && /could not be reached/i.test(lost.body) && !/typeerror|failed to fetch/i.test(lost.body) && still === 'pending', `${clicked} · ` + (lost.body.match(/(not saved[^.]*\.|typeerror[^|]{0,40})/i)?.[0] ?? lost.body.slice(0, 100)) + ` · status ${still}`);
    // pre-approving an address that is already on the list
    await page.getByRole('tab', { name: /emails/i }).first().click().catch(() => {});
    await page.waitForTimeout(700);
    await page.locator('#allow-emails').fill('friend@test.invalid').catch(() => {});
    await page.getByRole('button', { name: /^pre-approve/i }).first().click({ timeout: 5000 }).catch(() => {});
    const said = await waitText(page, /nothing changed|pre-approved\./i, 20000);
    t('admin: pre-approving an address that is already on the list says that nothing changed', /already on the list — nothing changed/i.test(said.body), said.body.match(/[^.]*(nothing changed|pre-approved\.)[^.]*/i)?.[0] ?? said.body.slice(0, 100));
    // another administrator takes this one's role away while the page is open
    await setUser('admin', { is_admin: false });
    await page.getByRole('button', { name: /^refresh/i }).first().click().catch(() => {});
    const gone = await waitText(page, /administrators only/i, 30000);
    await page.screenshot({ path: OUT + '/6-admin-role-gone.png' });
    t('admin: when the role is taken away, the page says "Administrators only" and drops the lists', gone.took >= 0 && !/pending@test\.invalid|friend@test\.invalid/.test(gone.body), gone.body.slice(0, 160));
    await setUser('admin', { is_admin: true });
    t('admin: no page errors while deciding', errs.length === 0, errs.join(' | '));
    await ctx.close();
    await setUser('pending', { status: 'pending' }); }

  // 5c. design rule R1: the Access page is as wide as the rest of My Atlas
  { const { ctx, page } = await open(browser, 'admin', '/admin/access');
    const widthOf = () => page.evaluate(() => Math.round(document.querySelector('main')?.getBoundingClientRect().width ?? 0));
    await waitText(page, /pending@test\.invalid/, 15000);
    const access = await widthOf();
    await page.goto(BASE + '/me', { waitUntil: 'domcontentloaded' }); await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForSelector('main h1', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(800);
    const mine = await widthOf();
    t('admin: the Access page is as wide as My Atlas', access > 0 && access === mine, `Access ${access} px · My Atlas ${mine} px`);
    await ctx.close(); }

  // 5d. the admin page on a 375 px phone: the four tabs fit, filter chips and badges follow R12
  { const { ctx, page } = await open(browser, 'admin', '/admin/access?tab=people', { viewport: { width: 375, height: 812 } });
    await waitText(page, /approved@test\.invalid/, 10000);
    await page.screenshot({ path: OUT + '/6-admin-phone-people.png', fullPage: true });
    const tabs = await page.evaluate(() => { const l = document.querySelector('[role="tablist"]'); const last = [...document.querySelectorAll('[role="tab"]')].pop(); return { over: l ? l.scrollWidth - l.clientWidth : -1, right: last ? Math.round(last.getBoundingClientRect().right) : -1, vw: innerWidth }; });
    const small = await tooSmall(page, 'main');
    t('admin page on a phone: four tabs in view, every control 44 px or more, no text under 12 px', tabs.over <= 1 && tabs.right <= tabs.vw && small.length === 0, `tabs ${tabs.over} px too wide, last ends at ${tabs.right}/${tabs.vw} · ${small.slice(0, 5).join(' · ')}`);
    await ctx.close(); }

  // 6. a normal reader may not open the admin page
  { const { ctx, page } = await open(browser, 'approved', '/admin/access');
    // the refusal itself must be on the screen (at most 15 s), not just a page that has not loaded yet
    const w = await waitText(page, /administrators only/i, 15000);
    const body = w.body;
    await page.screenshot({ path: OUT + '/7-admin-as-reader.png' });
    t('reader: admin page refuses', w.took >= 0 && !/pending@test\.invalid/.test(body), body.slice(0, 160));
    await ctx.close(); }

  // 7. phone-size landing
  { const { ctx, page } = await open(browser, null, '/', { mobile: true });
    await page.screenshot({ path: OUT + '/8-landing-mobile.png' });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    t('landing: no sideways scroll on a phone', over <= 1, String(over));
    // design rule R12: controls at least 44 px, text at least 12 px
    const small = await tooSmall(page, 'body');
    t('landing: on a phone every control is 44 px or more and no text is under 12 px', small.length === 0, small.slice(0, 5).join(' · '));
    // the e-mail card by keyboard: focus moves to "Check your inbox", then back into the emptied field
    await page.locator('#signin-email').fill('someone@test.invalid');
    await page.locator('#signin-email').press('Enter');
    await waitText(page, /check your inbox/i, 10000);
    const onStatus = await page.evaluate(() => /check your inbox/i.test(document.activeElement?.textContent || ''));
    const again = page.getByRole('button', { name: /use another address/i });
    const againH = await again.evaluate((el) => Math.round(el.getBoundingClientRect().height)).catch(() => 0);
    await again.focus().catch(() => {}); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const back = await page.evaluate(() => ({ id: document.activeElement?.id, value: document.activeElement?.value }));
    t('sign-in card by keyboard: focus follows "Check your inbox" and "Use another address" (44 px)', onStatus && back.id === 'signin-email' && back.value === '' && againH >= 44, `on status ${onStatus} · then ${back.id} "${back.value}" · button ${againH} px`);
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
    await setUser('pending', { status: 'pending' }); }

  // 9. the blocked tab of step 3, whose access was restored meanwhile: it let the person in by itself
  { const { ctx, page } = blockedTab;
    const left = Math.max(0, 80000 - (Date.now() - blockedTab.restoredAt));
    const w = await waitText(page, /Most cited|VERSES|Verse of the day|letters/i, left);
    const inside = !/switched off/i.test(w.body) && w.took >= 0;
    t('blocked, then restored: the open screen lets them in by itself (no button pressed)', inside, `${Math.round((Date.now() - blockedTab.restoredAt) / 1000)} s after the restore — ` + w.body.slice(0, 100));
    await ctx.close();
    await setUser('blocked', { status: 'blocked' }); }

  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
