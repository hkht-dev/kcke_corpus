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
 *            200 { ok: true, enforced: false, pass: null, exp: null }    the guard is off: no pass is needed
 *            401 { ok: false, reason: "signed_out" }      missing / invalid / expired token
 *            403 { ok: false, reason: "pending" | "blocked" }
 *            503 { ok: false, reason: "unavailable", detail }   the lock is on but could not check this person;
 *                 detail (a code for support, never a secret): not_configured · database_unreachable ·
 *                 database_<http status> · database_answer · server_error
 *   GET    /api/access/session    → { ok: true, enforced, ready, valid, exp? }   diagnostics: `enforced` = data needs a
 *            pass on this host, `ready` = the lock has everything it needs to check people, `valid` = this request
 *            carries a good pass (says nothing about why not)
 *   DELETE /api/access/session    → clears the cookie
 *
 * Every data request (/index, /corpus, /kg, /pagefind — data-proxy.ts) must carry a valid pass: in the cookie, or
 * in the header  X-Vani-Pass  (some browsers drop cookies inside an embedded preview). Without one: 401.
 * Only the Pagefind LIBRARY files (/pagefind/*.js, *.css — open-source code, no corpus text) are exempt, because
 * they are loaded with import(), which cannot carry a header.
 *
 *   pass = v1.<user id>.<expiry, epoch seconds>.<base64url( HMAC-SHA256(key, "v1.<user id>.<expiry>") )>
 *   key  = HMAC-SHA256(secret, "vani-atlas/access-pass/v1")  — the secret itself never signs anything
 *
 * A pass lives 15 minutes, so blocking somebody takes effect within a quarter of an hour at the latest; the page
 * renews its pass shortly before it expires.
 *
 * Runtime configuration — read INSIDE the request handler, never at module scope (secrets are injected per request):
 *   VANI_REQUIRE_ACCESS         "1" forces the guard on, "0" switches it off. Not set: ON whenever a pass can be
 *                               signed and checked (always the case on Lovable Cloud), and ALSO whenever the data
 *                               comes from a private repository (GITHUB_DATA_TOKEN is set) — private data is never
 *                               served by a host that cannot check who is asking. OFF otherwise (local harness).
 *   VANI_ACCESS_SECRET          optional dedicated signing secret, at least 32 characters. Not set: the key is
 *                               derived from SUPABASE_SERVICE_ROLE_KEY, a server-only secret every Lovable Cloud
 *                               project has — so nothing needs to be configured.
 *   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY     provided by Lovable Cloud.
 * If the guard is forced on but cannot work (no secret / no database address) every data request is refused (503):
 * a lock that cannot check anyone stays shut.
 */

const PASS_TTL_S = 15 * 60;
const COOKIE = "vani_pass";
export const PASS_HEADER = "x-vani-pass";
const VERSION = "v1";
const KEY_LABEL = "vani-atlas/access-pass/v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATABASE_TIMEOUT_MS = 10_000;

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

/** Call per request, inside the handler. Names are spelled out literally: that is what the host guarantees. */
function config(request: Request): AccessConfig {
  const hasProcess = typeof process !== "undefined" && !!process.env;
  const binding: Bag = (request as RuntimeRequest).runtime?.cloudflare?.env ?? (globalThis as unknown as { __env__?: Bag }).__env__;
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
  const able = !!secret && !!supabaseUrl && !!supabaseKey;
  const off = flag === "0" || flag === "false" || flag === "off" || flag === "no";
  const on = flag === "1" || flag === "true" || flag === "on" || flag === "yes";
  return { enforced: off ? false : on ? true : able || privateData, ready: able, secret, supabaseUrl, supabaseKey };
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
/** SameSite=None + Partitioned: the pass must also travel when the site runs inside the editor's preview frame.
 *  It only ever unlocks GET requests for JSON that no other site can read (no CORS headers, nosniff). */
const cookieOn = (pass: string) => `${COOKIE}=${pass}; Path=/; Max-Age=${PASS_TTL_S}; HttpOnly; Secure; SameSite=None; Partitioned`;
const cookieOff = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;

function json(status: number, body: unknown, setCookie?: string) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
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
  // the Pagefind library itself (loaded with import(), which cannot carry a header) is not corpus content
  if (prefix === "pagefind" && segs.length === 1 && /\.(?:js|mjs|css)$/i.test(segs[0] ?? "")) return { guarded: false, denied: null };
  if (!cfg.secret) {
    console.error("[access] the lock is on but no signing secret is available (SUPABASE_SERVICE_ROLE_KEY or VANI_ACCESS_SECRET)");
    return { guarded: true, denied: json(503, { error: "access_unavailable" }) };
  }
  const held = request.headers.get(PASS_HEADER) ?? readCookie(request, COOKIE);
  const valid = await verifyPass(cfg.secret, held);
  if (valid) return { guarded: true, denied: null };
  return { guarded: true, denied: json(401, { error: "access_required" }) };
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

/* ---------- /api/access/session ---------- */
async function openSession(request: Request): Promise<Response> {
  const cfg = config(request);
  // Guard switched off (or a host without a database): there is nothing to unlock — the page carries on without a pass.
  if (!cfg.enforced) return json(200, { ok: true, enforced: false, pass: null, exp: null });
  if (!cfg.secret || !cfg.supabaseUrl || !cfg.supabaseKey) {
    console.error("[access] cannot open a session: SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / signing secret missing");
    return json(503, { ok: false, reason: "unavailable", detail: "not_configured" });
  }
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || token.length > 8_192 || token.split(".").length !== 3) return json(401, { ok: false, reason: "signed_out" }, cookieOff());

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
  if (res.status === 401 || res.status === 403) return json(401, { ok: false, reason: "signed_out" }, cookieOff());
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
  const held = request.headers.get(PASS_HEADER) ?? readCookie(request, COOKIE);
  const valid = cfg.secret ? await verifyPass(cfg.secret, held) : null;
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
