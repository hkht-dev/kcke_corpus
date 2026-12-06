/**
 * Vāṇī Atlas access guard — SERVER ONLY (never import this from client code; see the note in data-proxy.ts).
 *
 * The site is closed: only people an administrator has approved may read it. Who is approved lives in the database
 * (public.user_access.status = 'approved' — kcke_corpus/supabase/migrations/0003_access.sql). The browser proves it
 * to this server with a short-lived PASS:
 *
 *   POST   /api/access/session    header  Authorization: Bearer <Supabase access token>
 *            The server asks the database who this is — rpc my_access(), run AS THAT USER, so PostgREST verifies the
 *            token and the answer cannot be forged by the browser.
 *            200 { ok: true, enforced: true, pass, exp, status: "approved", is_admin }   + Set-Cookie vani_pass=<pass>
 *            200 { ok: true, enforced: false, pass: null, exp: null }    the guard was switched off ON PURPOSE
 *                 (VANI_REQUIRE_ACCESS=0): no pass is needed
 *            401 { ok: false, reason: "signed_out" }      missing / invalid / expired token
 *            403 { ok: false, reason: "pending" | "blocked" }
 *            503 { ok: false, reason: "unavailable", detail }   the lock is on but could not check this person;
 *                 detail (a code for support, never a secret): not_configured · database_unreachable ·
 *                 database_<http status> · database_answer · server_error · too_many_attempts
 *   GET    /api/access/session    → { ok: true, enforced, ready, valid, exp? }   diagnostics: `enforced` = data needs a
 *            pass on this host, `ready` = the lock has everything it needs to check people, `valid` = this request
 *            carries a good pass (says nothing about why not)
 *   DELETE /api/access/session    → clears the cookie
 *
 * Every data request (/index, /corpus, /kg, /pagefind — data-proxy.ts) must carry a valid pass: in the cookie, or
 * in the header  X-Vani-Pass  (some browsers drop cookies inside an embedded preview). Either one is enough: a broken
 * or empty header does not overrule a good cookie. Without one: 401 — JSON for the page's own requests, a short page
 * in the library's words when a person opened the address itself (a raw-file link, a download).
 * Only the two Pagefind LIBRARY files (/pagefind/pagefind.js and /pagefind/pagefind-worker.js — open-source code, no
 * corpus text) are exempt, because they are loaded with import() and new Worker(), which cannot carry a header.
 * Every other name under /pagefind needs a pass, so a visitor who is not let in cannot make this server ask the data
 * source for anything.
 *
 *   pass = v1.<user id>.<expiry, epoch seconds>.<base64url( HMAC-SHA256(key, "v1.<user id>.<expiry>") )>
 *   key  = HMAC-SHA256(secret, "vani-atlas/access-pass/v1")  — the secret itself never signs anything
 *
 * A pass lives 15 minutes, so blocking somebody takes effect within a quarter of an hour at the latest; the page
 * renews its pass shortly before it expires.
 *
 * Runtime configuration — read INSIDE the request handler, never at module scope (secrets are injected per request):
 *   VANI_REQUIRE_ACCESS         Not set (the normal case), "1" or anything else: the guard is ON. It FAILS CLOSED:
 *                               when a setting below is missing or blank it cannot check anyone, and then every data
 *                               request is refused (503 without a signing secret, otherwise 401) and no session is
 *                               opened (503 not_configured) — data is never served unguarded because a setting got
 *                               lost (a key rotated, Lovable Cloud reconnected, a variable renamed).
 *                               "0" (or false / off / no) switches the guard OFF on purpose — for a local copy
 *                               without a login backend. It is ignored while GITHUB_DATA_TOKEN is set: a host that
 *                               holds the key to a private data repository never serves it unguarded.
 *   VANI_ACCESS_SECRET          optional dedicated signing secret, at least 32 characters. Not set: the key is
 *                               derived from SUPABASE_SERVICE_ROLE_KEY, a server-only secret every Lovable Cloud
 *                               project has — so nothing needs to be configured. A shorter value is not used (the
 *                               derived key signs instead, so changing it signs nobody out): the server log says so
 *                               once per server instance.
 *   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY     provided by Lovable Cloud.
 * GET /api/access/session tells from outside which state a host is in: enforced:true ready:true is the only good one.
 */

import { publicHeadMeta } from "../public-head";

const PASS_TTL_S = 15 * 60;
const COOKIE = "vani_pass";
export const PASS_HEADER = "x-vani-pass";
const VERSION = "v1";
const KEY_LABEL = "vani-atlas/access-pass/v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATABASE_TIMEOUT_MS = 10_000;
/**
 * The Pagefind library files the page loads with import() (pagefind.js, also as pagefind.js?facets / ?kinds) and with
 * new Worker() (pagefind-worker.js): neither can carry a header. Exactly these names — kcke_corpus/src/features/search
 * /pagefind.ts and Pagefind's own pagefind.js are the only loaders.
 */
const PUBLIC_LIBRARY = new Set(["pagefind.js", "pagefind-worker.js"]);
/** Sign-in tokens the database refused for one address within a minute before the next ones are refused without
 *  asking it (per server instance; Cloudflare names the address in cf-connecting-ip; an IPv6 address counts by its
 *  /64 — see attemptKey). Only what the database refused is counted. */
const ATTEMPTS_PER_MINUTE = 30;
const ATTEMPT_WINDOW_MS = 60_000;
const ATTEMPT_TABLE_MAX = 5_000;

type Bag = Record<string, unknown> | undefined;
type RuntimeRequest = Request & { runtime?: { cloudflare?: { env?: Bag } } };

interface AccessConfig {
  /** Data requests need a pass. */
  enforced: boolean;
  /** Everything the lock needs is present: a signing secret and the database address + key. */
  ready: boolean;
  /** Signing secret (prefixed with its origin so the two kinds can never collide), if one is available. */
  secret: string | undefined;
  supabaseUrl: string | undefined;
  supabaseKey: string | undefined;
}

/** A VANI_ACCESS_SECRET too short to be used was reported in the log (once per server instance). */
let shortSecretReported = false;
/** Call per request, inside the handler. Names are spelled out literally: that is what the host guarantees. */
function config(request: Request): AccessConfig {
  const hasProcess = typeof process !== "undefined" && !!process.env;
  const binding: Bag = (request as RuntimeRequest).runtime?.cloudflare?.env ?? (globalThis as unknown as { __env__?: Bag }).__env__;
  // a value that is empty or only spaces counts as missing
  const pick = (fromProcess: unknown, name: string) => {
    for (const v of [fromProcess, binding?.[name]]) if (typeof v === "string" && v.trim()) return v.trim();
    return undefined;
  };
  const flag = pick(hasProcess ? process.env["VANI_REQUIRE_ACCESS"] : undefined, "VANI_REQUIRE_ACCESS")?.toLowerCase();
  const dedicated = pick(hasProcess ? process.env["VANI_ACCESS_SECRET"] : undefined, "VANI_ACCESS_SECRET");
  const serviceKey = pick(hasProcess ? process.env["SUPABASE_SERVICE_ROLE_KEY"] : undefined, "SUPABASE_SERVICE_ROLE_KEY");
  const supabaseUrl = pick(hasProcess ? process.env["SUPABASE_URL"] : undefined, "SUPABASE_URL")?.replace(/\/+$/, "");
  const supabaseKey = pick(hasProcess ? process.env["SUPABASE_PUBLISHABLE_KEY"] : undefined, "SUPABASE_PUBLISHABLE_KEY");
  // a read token for the data repository means that repository is private: its files must not leave unguarded
  const privateData = !!pick(hasProcess ? process.env["GITHUB_DATA_TOKEN"] : undefined, "GITHUB_DATA_TOKEN");
  const secret = dedicated && dedicated.length >= 32 ? `dedicated:${dedicated}` : serviceKey ? `derived:${serviceKey}` : undefined;
  if (dedicated && dedicated.length < 32 && !shortSecretReported) {
    // never the value itself: only that it is too short to be used
    shortSecretReported = true;
    console.error("[access] VANI_ACCESS_SECRET is shorter than 32 characters and is NOT used: passes are signed with the key derived from SUPABASE_SERVICE_ROLE_KEY, so changing it signs nobody out. Set at least 32 random characters, or remove it.");
  }
  const able = !!secret && !!supabaseUrl && !!supabaseKey;
  // Fail closed: ON unless switched off on purpose, and never off while the host holds a private-data token.
  const off = flag === "0" || flag === "false" || flag === "off" || flag === "no";
  return { enforced: !off || privateData, ready: able, secret, supabaseUrl, supabaseKey };
}

/* ---------- the pass ---------- */
const text = new TextEncoder();
let cachedKey: { secret: string; key: Promise<CryptoKey> } | undefined;
function signingKey(secret: string): Promise<CryptoKey> {
  if (cachedKey?.secret !== secret) {
    const key = crypto.subtle
      .importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .then((root) => crypto.subtle.sign("HMAC", root, text.encode(KEY_LABEL)))
      .then((raw) => crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]));
    key.catch(() => { if (cachedKey?.key === key) cachedKey = undefined; }); // never keep a broken key around
    cachedKey = { secret, key };
  }
  return cachedKey.key;
}
function toBase64Url(buf: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(buf)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(s: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4));
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function issuePass(secret: string, userId: string, nowMs = Date.now()): Promise<{ pass: string; exp: number }> {
  const exp = Math.floor(nowMs / 1000) + PASS_TTL_S;
  const body = `${VERSION}.${userId.toLowerCase()}.${exp}`;
  const sig = await crypto.subtle.sign("HMAC", await signingKey(secret), text.encode(body));
  return { pass: `${body}.${toBase64Url(sig)}`, exp };
}

async function verifyPass(secret: string, pass: string | null | undefined, nowMs = Date.now()): Promise<{ userId: string; exp: number } | null> {
  if (!pass || pass.length > 160) return null;
  const parts = pass.split(".");
  if (parts.length !== 4) return null;
  const [version, userId, expText, sigText] = parts as [string, string, string, string];
  if (version !== VERSION || !UUID.test(userId) || !/^[1-9]\d{9,10}$/.test(expText)) return null;
  const exp = Number(expText);
  if (exp * 1000 <= nowMs) return null;
  const sig = fromBase64Url(sigText);
  if (!sig || sig.length !== 32) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await signingKey(secret), sig, text.encode(`${version}.${userId}.${expText}`));
    return ok ? { userId, exp } : null;
  } catch {
    return null;
  }
}

function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}
/** The pass this request carries: the header's when it verifies, otherwise the cookie's (either one is enough). */
async function heldPass(secret: string, request: Request): Promise<{ userId: string; exp: number } | null> {
  return (await verifyPass(secret, request.headers.get(PASS_HEADER))) ?? (await verifyPass(secret, readCookie(request, COOKIE)));
}
/** SameSite=None + Partitioned: the pass must also travel when the site runs inside the editor's preview frame.
 *  It only ever unlocks GET requests for JSON that no other site can read (no CORS headers, nosniff). */
const cookieOn = (pass: string) => `${COOKIE}=${pass}; Path=/; Max-Age=${PASS_TTL_S}; HttpOnly; Secure; SameSite=None; Partitioned`;
const cookieOff = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;

function json(status: number, body: unknown, setCookie?: string, extra?: Record<string, string>) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}

/* ---------- a refusal that a person reads ---------- */
/** The address was opened by a person (a link or a download in the browser), not fetched by the page's own code. */
function isNavigation(request: Request): boolean {
  const mode = request.headers.get("sec-fetch-mode");
  if (mode) return mode === "navigate";
  return /\btext\/html\b/i.test(request.headers.get("accept") ?? "");
}
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"));
/** The head every page of the site carries (../public-head.ts): title, description, the app icon as the preview picture. */
function publicHeadHtml(origin: string): string {
  return publicHeadMeta(origin)
    .map((m) =>
      "title" in m
        ? `<title>${escapeHtml(m.title)}</title>`
        : "name" in m
          ? `<meta name="${escapeHtml(m.name)}" content="${escapeHtml(m.content)}">`
          : `<meta property="${escapeHtml(m.property)}" content="${escapeHtml(m.content)}">`,
    )
    .join("");
}
const originOf = (request: Request) => {
  try {
    return new URL(request.url).origin;
  } catch {
    return "";
  }
};
/**
 * A small page in the library's own words, for a person who opened a data address without a valid pass. Like the
 * sign-in page it says nothing about what is inside (owner's decision, 6 Dec 2026). Self-contained: no script, no
 * outside file, nothing the page itself could load. A raw-file link pasted into a chat is previewed from this page:
 * its head names the same picture as every page (the app icon), so the host has nothing to inject (audit O-03).
 */
function refusalPage(status: 401 | 503, origin: string): Response {
  const lines =
    status === 401
      ? ["This file belongs to a private library.", "Open Vāṇī Atlas, sign in, and follow the link again."]
      : ["The library cannot check access right now.", "Please try again in a minute."];
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><meta name="color-scheme" content="dark light">${publicHeadHtml(origin)}
<style>
:root{color-scheme:dark light;--bg:#0a0b14;--ink:#ece8dd;--muted:#a9a497;--line:#2a2c3a;--accent:#e0b25c}
@media (prefers-color-scheme:light){:root{--bg:#fbf8f1;--ink:#1d1b16;--muted:#5f5a4e;--line:#e2dccd;--accent:#8a5a12}}
html,body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box}
section{max-width:28rem;border:1px solid var(--line);border-radius:16px;padding:28px 24px;text-align:center}
h1{font:600 1.5rem/1.3 Georgia,"Times New Roman",serif;margin:0 0 12px}
p{margin:0 0 8px;color:var(--muted)}
a{display:inline-flex;align-items:center;min-height:44px;margin-top:16px;padding:0 20px;border-radius:999px;background:var(--accent);color:var(--bg);font-weight:600;text-decoration:none}
a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
</style></head>
<body><main><section><h1>Vāṇī Atlas</h1><p>${lines[0]}</p><p>${lines[1]}</p><a href="/">Open Vāṇī Atlas</a></section></main></body></html>
`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      ...(status === 503 ? { "Retry-After": "60" } : {}),
    },
  });
}
function refused(request: Request, status: 401 | 503): Response {
  if (isNavigation(request)) return refusalPage(status, originOf(request));
  return json(status, { error: status === 401 ? "access_required" : "access_unavailable" });
}

/* ---------- used by the data proxy ---------- */
export interface DataAccess {
  /** The guard is active for this request: answers must not be stored by shared caches. */
  guarded: boolean;
  /** Send this instead of the data (401 / 503), or null to let the request through. */
  denied: Response | null;
}

/** Decides whether a data request may be served. `prefix` and `segs` are the validated path parts from the proxy. */
export async function dataAccess(request: Request, prefix: string, segs: readonly string[]): Promise<DataAccess> {
  const cfg = config(request);
  if (!cfg.enforced) return { guarded: false, denied: null };
  // the Pagefind library itself (loaded with import() and new Worker(), which cannot carry a header) is not corpus content
  if (prefix === "pagefind" && segs.length === 1 && PUBLIC_LIBRARY.has(segs[0] ?? "")) return { guarded: false, denied: null };
  if (!cfg.secret) {
    console.error("[access] the lock is on but no signing secret is available (SUPABASE_SERVICE_ROLE_KEY or VANI_ACCESS_SECRET): data is refused");
    return { guarded: true, denied: refused(request, 503) };
  }
  if (await heldPass(cfg.secret, request)) return { guarded: true, denied: null };
  return { guarded: true, denied: refused(request, 401) };
}

/** A data answer for a guarded request: only the reader's own browser may keep it. */
export function privately(res: Response): Response {
  const headers = new Headers(res.headers);
  const cc = headers.get("cache-control");
  if (cc && /\bpublic\b/.test(cc)) {
    headers.set(
      "Cache-Control",
      cc.replace(/\bpublic\b/, "private").replace(/,\s*s-maxage=\d+/i, "").replace(/,\s*stale-while-revalidate=\d+/i, ""),
    );
  }
  headers.append("Vary", "Cookie");
  headers.append("Vary", "X-Vani-Pass");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/* ---------- refused sign-in attempts, per address (per server instance) ---------- */
const attempts = new Map<string, { n: number; since: number }>();
/**
 * The key refused attempts are counted under. An IPv4 address as it is. An IPv6 address by its first 64 bits: that
 * block usually belongs to one subscriber, who can change the rest of the address at will — counted per address, a
 * script could step round the limit. An IPv4 address written as IPv6 (::ffff:a.b.c.d) counts as that IPv4 address;
 * anything that cannot be read is counted as it is written.
 */
function attemptKey(address: string | undefined): string | undefined {
  const a = address?.trim().toLowerCase().replace(/^\[(.*)\]$/, "$1").replace(/%.*$/, "");
  if (!a) return undefined;
  if (!a.includes(":")) return a;
  let text = a;
  const dotted = /(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(a)?.[1];
  if (dotted) text = `${a.slice(0, a.length - dotted.length)}0:0`; // the last 32 bits, written as two groups
  const halves = text.split("::");
  if (halves.length > 2) return a;
  const groupsOf = (s: string | undefined) => (s ? s.split(":") : []);
  const head = groupsOf(halves[0]);
  const tail = groupsOf(halves[1]);
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (halves.length === 2 ? fill < 1 : head.length !== 8) return a;
  const groups = [...head, ...new Array<string>(fill).fill("0"), ...tail];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return a;
  const n = groups.map((g) => parseInt(g, 16));
  if (dotted && n.slice(0, 5).every((x) => x === 0) && (n[5] === 0xffff || n[5] === 0)) return dotted;
  return `${n.slice(0, 4).map((x) => x.toString(16)).join(":")}::/64`;
}
const clientAddress = (request: Request) => attemptKey(request.headers.get("cf-connecting-ip") ?? undefined);
function tooManyAttempts(address: string | undefined, nowMs = Date.now()): boolean {
  if (!address) return false;
  const a = attempts.get(address);
  return !!a && nowMs - a.since < ATTEMPT_WINDOW_MS && a.n >= ATTEMPTS_PER_MINUTE;
}
function countRefusal(address: string | undefined, nowMs = Date.now()) {
  if (!address) return;
  const a = attempts.get(address);
  if (a && nowMs - a.since < ATTEMPT_WINDOW_MS) { a.n++; return; }
  if (attempts.size >= ATTEMPT_TABLE_MAX) for (const [k, v] of attempts) if (nowMs - v.since >= ATTEMPT_WINDOW_MS || attempts.size >= ATTEMPT_TABLE_MAX) attempts.delete(k);
  attempts.set(address, { n: 1, since: nowMs });
}

/* ---------- /api/access/session ---------- */
async function openSession(request: Request): Promise<Response> {
  const cfg = config(request);
  // Guard switched off on purpose: there is nothing to unlock — the page carries on without a pass.
  if (!cfg.enforced) return json(200, { ok: true, enforced: false, pass: null, exp: null });
  if (!cfg.secret || !cfg.supabaseUrl || !cfg.supabaseKey) {
    console.error("[access] cannot open a session: SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / signing secret missing or blank — the lock stays shut");
    return json(503, { ok: false, reason: "unavailable", detail: "not_configured" });
  }
  const address = clientAddress(request);
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  // Not a sign-in token at all: refused here without asking the database, and NOT counted. Only tokens the database
  // refused count towards the limit, so requests that cost nothing (a page without a sign-in, a broken script) never
  // keep the approved readers of a shared address (an office, a carrier's NAT) from a new pass.
  if (!token || token.length > 8_192 || token.split(".").length !== 3) return json(401, { ok: false, reason: "signed_out" }, cookieOff());
  if (tooManyAttempts(address)) return json(503, { ok: false, reason: "unavailable", detail: "too_many_attempts" }, undefined, { "Retry-After": "60" });

  // Ask the database, as this user. PostgREST checks the token's signature and expiry before the function runs.
  let res: Response;
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), DATABASE_TIMEOUT_MS);
  try {
    res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/my_access`, {
      method: "POST",
      headers: { apikey: cfg.supabaseKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: "{}",
      signal: deadline.signal,
    });
  } catch (err) {
    console.error(`[access] database unreachable: ${err instanceof Error ? err.message : String(err)}`);
    return json(503, { ok: false, reason: "unavailable", detail: "database_unreachable" });
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401 || res.status === 403) {
    countRefusal(address);
    return json(401, { ok: false, reason: "signed_out" }, cookieOff());
  }
  if (!res.ok) {
    console.error(`[access] my_access answered ${res.status}`);
    return json(503, { ok: false, reason: "unavailable", detail: `database_${res.status}` });
  }
  const who = (await res.json().catch(() => null)) as { status?: unknown; is_admin?: unknown; user_id?: unknown } | null;
  const userId = typeof who?.user_id === "string" ? who.user_id : "";
  if (!UUID.test(userId)) {
    console.error("[access] my_access returned no user id");
    return json(503, { ok: false, reason: "unavailable", detail: "database_answer" });
  }
  if (who?.status !== "approved") return json(403, { ok: false, reason: who?.status === "blocked" ? "blocked" : "pending" }, cookieOff());

  const { pass, exp } = await issuePass(cfg.secret, userId);
  return json(200, { ok: true, enforced: true, pass, exp, status: "approved", is_admin: who.is_admin === true }, cookieOn(pass));
}

async function describeSession(request: Request): Promise<Response> {
  const cfg = config(request);
  const valid = cfg.secret ? await heldPass(cfg.secret, request) : null;
  return json(200, { ok: true, enforced: cfg.enforced, ready: cfg.ready, valid: !!valid, ...(valid ? { exp: valid.exp } : {}) });
}

/** `server.handlers` for src/routes/api/access/session.ts */
export function sessionHandlers() {
  const guard = (fn: (request: Request) => Promise<Response>) => async ({ request }: { request: Request }) => {
    try {
      return await fn(request);
    } catch (err) {
      console.error(`[access] ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
      return json(503, { ok: false, reason: "unavailable", detail: "server_error" });
    }
  };
  return {
    POST: guard(openSession),
    GET: guard(describeSession),
    DELETE: guard(async () => json(200, { ok: true }, cookieOff())),
    ANY: async () => new Response(JSON.stringify({ ok: false, reason: "method_not_allowed" }), { status: 405, headers: { Allow: "GET, POST, DELETE", "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }),
  };
}
