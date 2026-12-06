/**
 * The client half of the data pass.
 *
 * On the Lovable host the data files (/index/**, /corpus/**, /kg/**, /pagefind/**) are served by a guard that
 * answers 401 without a valid pass. The pass is a short-lived (15 minutes) signed string the server hands out to
 * an approved, signed-in reader:
 *
 *   POST   /api/access/session   Authorization: Bearer <supabase access token>
 *            200 { ok: true, enforced: true, pass, exp, status: "approved", is_admin }   (also sets an HttpOnly cookie)
 *            200 { ok: true, enforced: false, pass: null, exp: null }                    the guard is off on this host: carry on without a pass
 *            401 { ok: false, reason: "signed_out" } · 403 { ok: false, reason: "pending" | "blocked" }
 *            503 { ok: false, reason: "unavailable" }   the lock is ON but nobody can be checked right now: do not carry on, ask again
 *            404, 405 or anything that is not JSON = this host has no access server (local dev, static hosting): carry on without a pass
 *   DELETE /api/access/session   clears the cookie (sign-out)
 *
 * This module keeps the pass in memory only, renews it about two minutes before it runs out, and — through a
 * small wrapper around window.fetch — adds it as `X-Vani-Pass` to same-origin requests for those four folders.
 * A 401 on such a request renews the pass once and repeats the request once. Every other request is untouched,
 * and with no pass held the wrapper does nothing at all.
 *
 * Who may enter is still decided by the database (my_access() in ./access.ts); the pass only opens the data.
 */
import { supabase } from "./supabaseClient";

/**
 * "ok" a pass is held · "absent" no guard on this host, nothing needed · "signed_out" | "pending" | "blocked" the
 * server refused · "unavailable" the guard is on but could not answer (data requests would be refused)
 */
export type PassResult = "ok" | "absent" | "signed_out" | "pending" | "blocked" | "unavailable";

const ENDPOINT = "/api/access/session";
const HEADER = "X-Vani-Pass";
const DATA_PATH = /^\/(?:index|corpus|kg|pagefind)\//;
/** renew this long before the pass runs out */
const RENEW_BEFORE_MS = 2 * 60_000;
const DEFAULT_LIFE_MS = 15 * 60_000;
/** after a refused data request could not be repaired, do not ask again for this long (a page fires many at once) */
const RETRY_PAUSE_MS = 5_000;
/** a request for a pass is given up after this long (the server allows the database 10 s, then answers 503 itself) */
const REQUEST_TIMEOUT_MS = 12_000;

const hasWindow = typeof window !== "undefined";
/** the fetch that was in place before the wrapper (so the wrapper never calls itself) */
let nativeFetch: typeof fetch | null = hasWindow ? window.fetch.bind(window) : null;

let held: { pass: string; expiresAt: number } | null = null;
let server: "unknown" | "present" | "absent" = "unknown";
let inflight: Promise<PassResult> | null = null;
let lastFailure: { result: PassResult; at: number } | null = null;
let renewTimer: ReturnType<typeof setTimeout> | undefined;
let onDenied: ((reason: PassResult) => void) | null = null;
/** why the last request for a pass ended in "unavailable": a short code from the server, for support; "network" when
 *  the request never reached a server (no connection), "timeout" when it got no answer in time */
let problem: string | null = null;
export const passProblem = (): string | null => problem;
/** the server's own answer with the pass held now: is this reader an administrator (null while no pass is held) */
let serverAdmin: boolean | null = null;
export const passAdmin = (): boolean | null => serverAdmin;

/**
 * Called when a renewal learns that this reader may no longer enter, or when a data request was refused and no
 * new pass could be had — the gate then asks the database again and shows the matching screen.
 */
export function onPassDenied(fn: (reason: PassResult) => void): void { onDenied = fn; }
/** True while a pass is held that has not run out. */
export const hasPass = (): boolean => held !== null && Date.now() < held.expiresAt;
/** True while a pass is in memory at all — run out or not, it is still sent along with data requests. */
export const holdsPass = (): boolean => held !== null;

function drop(): void {
  held = null;
  serverAdmin = null;
  if (renewTimer !== undefined) { clearTimeout(renewTimer); renewTimer = undefined; }
}
function hold(pass: string, exp: number): void {
  // `exp` is the server's clock (epoch seconds); a device with a wrong clock falls back to the nominal lifetime
  const left = exp * 1000 - Date.now();
  const life = Number.isFinite(left) && left > 30_000 && left < 24 * 3600_000 ? left : DEFAULT_LIFE_MS;
  held = { pass, expiresAt: Date.now() + life };
  if (renewTimer !== undefined) clearTimeout(renewTimer);
  renewTimer = setTimeout(() => void renew(), Math.max(5_000, life - RENEW_BEFORE_MS));
}
/** Background renewal: tells the gate when the answer is "no longer allowed". */
async function renew(): Promise<void> {
  const result = await ensurePass(true);
  if (result === "signed_out" || result === "pending" || result === "blocked") onDenied?.(result);
  else if (result === "unavailable" && held) {
    // keep the pass we have until it runs out, and try again shortly
    if (renewTimer !== undefined) clearTimeout(renewTimer);
    renewTimer = setTimeout(() => void renew(), 30_000);
  }
}

interface SessionAnswer { ok?: unknown; enforced?: unknown; ready?: unknown; pass?: unknown; exp?: unknown; reason?: unknown; valid?: unknown; detail?: unknown; is_admin?: unknown }
async function readJson(res: Response): Promise<SessionAnswer | null> {
  if (!/json/i.test(res.headers.get("content-type") ?? "")) return null;
  try { const v: unknown = await res.json(); return v && typeof v === "object" ? (v as SessionAnswer) : null; } catch { return null; }
}

async function request(): Promise<PassResult> {
  const send = nativeFetch;
  if (!supabase || !send) return "absent";
  let token: string | undefined;
  try { token = (await supabase.auth.getSession()).data.session?.access_token; } catch { /* treated as signed out */ }
  if (!token) { drop(); return "signed_out"; }
  let res: Response;
  let body: SessionAnswer | null;
  problem = null;
  // a server that never answers must not hold the gate on "Checking…" for ever (finding A14-15)
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), REQUEST_TIMEOUT_MS);
  try {
    res = await send(ENDPOINT, { method: "POST", headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, credentials: "same-origin", cache: "no-store", signal: deadline.signal });
    body = await readJson(res);
  } catch { problem = deadline.signal.aborted ? "timeout" : "network"; return "unavailable"; }
  finally { clearTimeout(timer); }
  if (deadline.signal.aborted) { problem = "timeout"; return "unavailable"; } // cut off while the answer was being read
  if (res.status === 404 || res.status === 405 || !body || typeof body.ok !== "boolean") { server = "absent"; drop(); return "absent"; }
  if (res.ok && body.ok && body.enforced === false) { server = "absent"; drop(); return "absent"; } // the guard is switched off here
  server = "present";
  if (res.ok && body.ok && typeof body.pass === "string" && body.pass) { hold(body.pass, Number(body.exp)); serverAdmin = body.is_admin === true; return "ok"; }
  const reason = String(body.reason ?? "");
  if (reason === "pending" || reason === "blocked") { drop(); return reason; }
  if (reason === "signed_out" || res.status === 401) { drop(); return "signed_out"; }
  if (res.status === 403) { drop(); return "pending"; }
  // 503: the lock is on but cannot check anyone right now — a pass still held stays until it runs out
  problem = typeof body.detail === "string" && /^[a-z0-9_]{1,40}$/.test(body.detail) ? body.detail : `http_${res.status}`;
  return "unavailable";
}

/**
 * Make sure a pass is held (asks the server unless a good one is in memory; `force` always asks). Concurrent
 * calls share one request. Never throws. "absent" = this host has no access server, nothing to do.
 */
export function ensurePass(force = false): Promise<PassResult> {
  if (!force && held && Date.now() < held.expiresAt - 30_000) return Promise.resolve("ok");
  if (inflight) return inflight;
  inflight = request()
    .catch((): PassResult => "unavailable")
    .then((result) => { lastFailure = result === "ok" ? null : { result, at: Date.now() }; return result; })
    .finally(() => { inflight = null; });
  return inflight;
}
/** A data request was refused with the pass `used`: get a new one — once, however many requests failed together. */
function repair(used: string | null): Promise<PassResult> {
  if (held && held.pass !== used) return Promise.resolve("ok"); // a parallel request already renewed it
  if (lastFailure && Date.now() - lastFailure.at < RETRY_PAUSE_MS) return Promise.resolve(lastFailure.result);
  return ensurePass(true);
}

/** Sign-out, or access withdrawn: forget the pass and have the server clear its cookie. Failures are ignored. */
export async function closePass(): Promise<void> {
  const had = held !== null;
  drop();
  lastFailure = null;
  if (!nativeFetch || server === "absent" || (!had && server === "unknown")) return;
  try { await nativeFetch(ENDPOINT, { method: "DELETE", credentials: "same-origin", keepalive: true, cache: "no-store" }); } catch { /* ignore */ }
}

export type ServerLock = "on" | "unready" | "off" | "none" | "unknown";
/**
 * Whether the SERVER enforces the lock on this host — the administrators' status line on /admin/access.
 *   GET /api/access/session → 200 { ok: true, enforced, ready, valid, exp? }
 *     enforced and ready → "on" · enforced but not ready (no signing secret or database address: it cannot check
 *     anyone) → "unready" · not enforced → "off". Older deployments send no `ready`: that counts as ready.
 *   404 / not JSON → "none" (no access server: local or static copy) · network error, 503 or any other 5xx → "unknown"
 */
export async function serverLock(): Promise<ServerLock> {
  const send = nativeFetch;
  if (!send) return "unknown";
  let res: Response;
  try { res = await send(ENDPOINT, { method: "GET", headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store" }); } catch { return "unknown"; }
  const body = await readJson(res);
  if (res.status >= 500) return "unknown";
  if (res.status === 404 || res.status === 405 || !body || typeof body.ok !== "boolean") return "none";
  if (!res.ok || !body.ok || typeof body.enforced !== "boolean") return "unknown";
  if (!body.enforced) return "off";
  return body.ready === false ? "unready" : "on";
}

let cookieProbe: Promise<boolean> | null = null;
/**
 * True when the lock is on here and the pass COOKIE does not reach the server from this page — an embedded preview
 * in a browser that drops third-party cookies. Code that fetches outside window.fetch (a web worker) cannot be
 * given the X-Vani-Pass header, so it then has to run on the page instead (see features/search/pagefind.ts).
 * Asked once per page load; "no pass held" and "no access server" both answer false.
 */
export function passNeedsHeader(): Promise<boolean> {
  const send = nativeFetch;
  if (!send || !hasPass()) return Promise.resolve(false);
  cookieProbe ??= (async () => {
    try {
      // deliberately WITHOUT the header: the server then judges by the cookie alone
      const res = await send(ENDPOINT, { method: "GET", headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store" });
      const body = await readJson(res);
      return res.ok && !!body && body.enforced === true && body.valid !== true;
    } catch { return false; }
  })();
  return cookieProbe;
}

/** The same-origin data request this is, or null for everything else. */
function dataUrl(input: RequestInfo | URL): boolean {
  try {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const u = new URL(raw, document.baseURI);
    return u.origin === window.location.origin && DATA_PATH.test(u.pathname);
  } catch { return false; }
}
function withPass(input: RequestInfo | URL, init: RequestInit | undefined, pass: string): RequestInit {
  const headers = new Headers(init?.headers ?? (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined));
  headers.set(HEADER, pass);
  return { ...init, headers };
}

let installed = false;
/**
 * Wrap window.fetch once (call before the app renders). Pagefind and every loader in the app go through
 * window.fetch at call time, so they are covered without knowing about the pass.
 */
export function installPassShim(): void {
  if (!hasWindow || installed) return;
  const w = window as Window & { __vaniPassShim?: boolean };
  if (w.__vaniPassShim) { installed = true; return; }
  installed = true; w.__vaniPassShim = true;
  const inner = window.fetch.bind(window);
  nativeFetch = inner;
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!dataUrl(input)) return inner(input, init);
    const used = held?.pass ?? null;
    // a Request can be sent only once: keep a copy for the second attempt
    const spare = typeof input !== "string" && !(input instanceof URL) ? input.clone() : input;
    const first = await inner(input, used ? withPass(input, init, used) : init);
    if (first.status !== 401) return first;
    // the pass ran out (or was never fetched): get one and send the request once more
    const result = await repair(used);
    if (result === "ok" && held) return inner(spare, withPass(spare, init, held.pass));
    if (result !== "ok" && result !== "absent") onDenied?.(result); // refused for good, or the guard cannot answer: the gate takes over
    return first;
  }) as typeof window.fetch;

  // timers sleep with the tab: when it comes back with a pass that has (nearly) run out, renew at once
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && held && Date.now() >= held.expiresAt - RENEW_BEFORE_MS) void renew();
  });
}
