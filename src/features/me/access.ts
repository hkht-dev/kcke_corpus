/**
 * The locked site: who may enter.
 *
 * When Supabase is configured (and VITE_REQUIRE_ACCESS is not "0") nothing of the app is shown until the reader
 * has signed in AND an administrator has approved the account. The decision lives in the database
 * (supabase/migrations/0003_access.sql); this module only asks `my_access()` and remembers the answer:
 *
 *   checking → signed-out → pending → approved        (or blocked; "error" when the question could not be answered)
 *
 * A browser can only hide things — it cannot keep a determined visitor from files a server hands out. The real
 * lock is the server guard in front of the data; ./pass.ts is the client half of it (see docs/LOVABLE_SUPABASE.md).
 *
 * The app is never shown from memory: every page load asks the server first. The one exception is a device
 * without a connection — there, a note that this account was approved on this device within the last
 * PASS_OFFLINE_MS ({uid, at} in localStorage: the account's id and the time, nothing else) still opens what was
 * saved for offline reading. A device that IS connected while the service cannot answer gets the "cannot verify"
 * screen instead: the note never opens the app there, because every data request would be refused.
 * Every question has a time limit (ASK_TIMEOUT_MS), so the gate never waits on "Checking…" for ever.
 */
import { create } from "zustand";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getSession, onUserChange } from "./supabase";
import { supabase } from "./supabaseClient";
import { closePass, ensurePass, holdsPass, installPassShim, onPassDenied, passAdmin, passProblem } from "./pass";
import { DEVICE_TRACES, useProgress, useSaved, useTime } from "./store";
import { syncNow } from "./sync";

/** The gate is on whenever sign-in exists, unless it is switched off explicitly (VITE_REQUIRE_ACCESS=0). */
export const accessRequired = supabase !== null && import.meta.env.VITE_REQUIRE_ACCESS !== "0";

const PASS_OFFLINE_MS = 30 * 24 * 3600_000;
/** how often the server is asked again: while waiting for approval (or after a failed check) / while blocked / once inside */
const PENDING_POLL_MS = 30_000;
const BLOCKED_POLL_MS = 60_000;
const RECHECK_MS = 5 * 60_000;
/** the access question (and the renewal of a sign-in) may take this long; then the gate says it cannot verify */
const ASK_TIMEOUT_MS = 10_000;
const PASS_KEY = "vani-access";
const RETURN_KEY = "vani-return";
const RETURN_MAX_AGE_MS = 2 * 3600_000;
/** caches the service worker keeps that hold no corpus text (the app's own code, fonts, icons) */
const KEEP_CACHES = /^vani-(shell|assets)-/;

export type AccessStatus = "checking" | "signed-out" | "pending" | "blocked" | "approved" | "error";
/** Why a check ended in "error": no connection · the service answered with an error · it did not answer in time · the database is not set up. */
export type AccessProblem = "offline" | "unavailable" | "timeout" | "setup";
export interface AccessState {
  status: AccessStatus;
  isAdmin: boolean;
  userId: string | null;
  email: string | null;
  /** when the server last answered (or was last tried) */
  checkedAt: number | null;
  /** when a check last got a clear answer */
  okAt: number | null;
  /** a check or a sign-out is in flight */
  busy: boolean;
  /** approved from the note kept on this device because the server could not be reached */
  offline: boolean;
  /** what the "cannot verify" screen says — the site's own words, never the service's */
  error: string | null;
  problem: AccessProblem | null;
  /** for the sign-in page: why this reader is signed out (their sign-in ran out) */
  notice: string | null;
}

interface Pass { uid: string; at: number }
const hasWindow = typeof window !== "undefined";

function readPass(): Pass | null {
  if (!hasWindow) return null;
  try {
    const p = JSON.parse(localStorage.getItem(PASS_KEY) ?? "null") as Partial<Pass> | null;
    return p && typeof p.uid === "string" && typeof p.at === "number" ? { uid: p.uid, at: p.at } : null;
  } catch { return null; }
}
/** Any script on the page can read localStorage: the note holds the account's id and the time, no address and no role. */
function writePass(p: Pass) { try { localStorage.setItem(PASS_KEY, JSON.stringify({ uid: p.uid, at: p.at })); } catch { /* storage full or blocked */ } }
function dropPass() { try { localStorage.removeItem(PASS_KEY); } catch { /* ignore */ } }

const base: AccessState = { status: "checking", isAdmin: false, userId: null, email: null, checkedAt: null, okAt: null, busy: false, offline: false, error: null, problem: null, notice: null };
/**
 * A sentence for the sign-in page after a sign-out that reloads the page ("Your request has been withdrawn"): kept in
 * this tab's sessionStorage for that one load and read once. Only this site's code writes it — never an address.
 */
const FAREWELL_KEY = "vani-farewell";
const farewell: string | null = (() => {
  if (!hasWindow) return null;
  try { const v = sessionStorage.getItem(FAREWELL_KEY); sessionStorage.removeItem(FAREWELL_KEY); return v && v.length <= 200 ? v : null; } catch { return null; }
})();
export const useAccess = create<AccessState>(() => (accessRequired ? { ...base, notice: farewell } : { ...base, status: "approved" }));

/** The sign-in page has shown the notice (or the visitor started to sign in again): it goes. */
export function dismissNotice(): void { if (useAccess.getState().notice) useAccess.setState({ notice: null }); }

const TEXT = {
  offline: "This device seems to have no connection. Check it — this page tries again by itself.",
  unavailable: "The service that checks who may enter is not answering properly at the moment. This usually passes within a minute; this page tries again by itself.",
  timeout: "The service that checks who may enter did not answer in time. This page tries again by itself.",
  unverified: "The library is locked, and the server that checks who may enter is not answering at the moment. This usually passes within a minute; this page tries again by itself.",
  setup: "Access control is not set up in the database yet (migration 0003_access.sql has to be run).",
  refused: "The access check did not complete. Please try again in a moment.",
  ranOut: "Your sign-in has run out. Please sign in again.",
};
const withCode = (text: string, code: string | null) => (code ? `${text} (Code for support: ${code})` : text);

/** Whether this browser held a sign-in when the page loaded — read before the sign-in library can renew or drop it. */
const signedInAtLoad: boolean = (() => {
  if (!hasWindow || !supabase) return false;
  const key = (supabase.auth as unknown as { storageKey?: unknown }).storageKey;
  try { return typeof key === "string" && localStorage.getItem(key) !== null; } catch { return false; }
})();

/* ------------------------------------------------------------------ what stays on the device */

/** Reading places and recently opened pages that the site keeps in this browser only (the list "Delete my data" uses). */
function clearDeviceTraces(): void {
  if (!hasWindow) return;
  for (const { key } of DEVICE_TRACES) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
}
/** Everything this site cached that holds corpus text: the service worker's runtime caches and books saved for offline. */
async function wipeContentCaches(): Promise<void> {
  try { localStorage.removeItem("vani-offline"); } catch { /* ignore */ }
  if (!hasWindow || !("caches" in window)) return;
  try {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("vani-") && !KEEP_CACHES.test(n)).map((n) => caches.delete(n)));
  } catch { /* private mode, or the browser refused */ }
}
/**
 * Access ended (signed out, not approved, blocked): forget that this device was let in, give the data pass
 * back and remove what was cached for reading.
 *
 * The caches are emptied on EVERY call, not once: the service worker hands a kept file to any request that
 * carries a pass, whichever pass it is (public/sw.js looks files up by address alone), so nothing may stay
 * behind — neither what was read before, nor an answer that was still on its way when access ended. Whatever
 * slipped in after one check is swept out by the next one. It costs one look at the list of caches.
 *
 * The pass is given back when this page holds one, when this device held a note of approval, or with `force`
 * (sign-out, and an approved reader who is let in no longer). In those cases the reader's reading places go too:
 * the next person to sign in on this device does not find them.
 */
async function lockDevice(force = false): Promise<void> {
  const hadNote = readPass() !== null;
  dropPass();
  if (force || hadNote) clearDeviceTraces();
  const jobs: Promise<unknown>[] = [];
  // first, because its first step is immediate: from here on no request of this page carries a pass
  if (force || hadNote || holdsPass()) jobs.push(closePass());
  // the service worker empties its data caches too and keeps no answer that was still on its way (public/sw.js
  // "vani-lock"); all tabs share one worker, so one message covers them
  if (hasWindow) { try { navigator.serviceWorker?.controller?.postMessage({ type: "vani-lock" }); } catch { /* no worker: nothing kept by it */ } }
  jobs.push(wipeContentCaches());
  await Promise.all(jobs);
}

/* ------------------------------------------------------------------ asking the server */

const TIMED_OUT = Symbol("timed out");
function within<T>(job: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<typeof TIMED_OUT>((resolve) => { timer = setTimeout(() => resolve(TIMED_OUT), ms); });
  return Promise.race([job, limit]).finally(() => clearTimeout(timer));
}

/** No connection at all: the browser says it is offline, or the request never reached a server. */
function deviceOffline(error: unknown, status?: number): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const e = error as { name?: string; status?: number; message?: string } | null | undefined;
  if (!e) return false;
  if (typeof status === "number" && status > 0) return false;
  if (e.name === "AuthRetryableFetchError") return !e.status;
  if (typeof e.status === "number" && e.status > 0) return false;
  return /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(String(e.message ?? ""));
}
/** A server answered, with an error of its own (5xx). */
function serverTrouble(error: unknown, status?: number): boolean {
  if (typeof status === "number" && status >= 500) return true;
  const e = error as { status?: number } | null | undefined;
  return typeof e?.status === "number" && e.status >= 500;
}
/** The database refused the sign-in token (expired or no longer valid). */
function tokenRefused(error: unknown, status?: number): boolean {
  const e = error as { code?: string; message?: string } | null | undefined;
  return status === 401 || /^PGRST30[0-3]$/.test(String(e?.code ?? "")) || /\bjwt\b/i.test(String(e?.message ?? ""));
}
function setupMissing(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null | undefined;
  return e?.code === "PGRST202" || /could not find the function/i.test(String(e?.message ?? ""));
}

interface AccessRow { status?: string; is_admin?: boolean; user_id?: string; email?: string | null }
interface Answer { row: AccessRow | null; error: unknown; status: number | undefined; timedOut: boolean }
async function askDatabase(sb: SupabaseClient): Promise<Answer> {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), ASK_TIMEOUT_MS);
  try {
    const r = await sb.rpc("my_access").abortSignal(deadline.signal);
    return { row: (r.data ?? null) as AccessRow | null, error: r.error, status: r.status, timedOut: deadline.signal.aborted };
  } catch (e) {
    return { row: null, error: e, status: 0, timedOut: deadline.signal.aborted };
  } finally { clearTimeout(timer); }
}
/** A short code for the "Code for support" line: the database's own code, or the HTTP status. Never its sentence. */
function codeOf(a: Answer): string | null {
  if (a.timedOut) return "timeout";
  const code = String((a.error as { code?: unknown } | null | undefined)?.code ?? "");
  if (/^[A-Za-z0-9_]{1,16}$/.test(code)) return code;
  return a.status ? `http_${a.status}` : null;
}
/** The database refused the token: renew the sign-in once. */
async function renewSignIn(sb: SupabaseClient): Promise<"ok" | "gone" | "offline" | "unavailable"> {
  let r: Awaited<ReturnType<SupabaseClient["auth"]["refreshSession"]>> | typeof TIMED_OUT;
  try { r = await within(sb.auth.refreshSession(), ASK_TIMEOUT_MS); } catch (e) { return deviceOffline(e) ? "offline" : "unavailable"; }
  if (r === TIMED_OUT) return "unavailable";
  if (r.data.session) return "ok";
  if (deviceOffline(r.error)) return "offline";
  if (serverTrouble(r.error)) return "unavailable";
  return "gone";
}

let asked = false;
async function ask(): Promise<void> {
  const sb = supabase;
  if (!sb) return;
  const at = Date.now();
  const first = !asked; // the first check of this page load
  asked = true;

  const note = (uid?: string): Pass | null => {
    const pass = readPass();
    return pass && (!uid || pass.uid === uid) && at - pass.at < PASS_OFFLINE_MS ? pass : null;
  };
  const openOffline = (uid: string, email: string | null) => useAccess.setState({ status: "approved", isAdmin: false, userId: uid, email, checkedAt: at, offline: true, error: null, problem: null, notice: null });
  const fail = (problem: AccessProblem, error: string, uid: string | null, email: string | null) => useAccess.setState({ status: "error", isAdmin: false, userId: uid, email, checkedAt: at, offline: false, error, problem, notice: null });
  const signedOut = (notice?: string) => useAccess.setState({ status: "signed-out", isAdmin: false, userId: null, email: null, checkedAt: at, offline: false, error: null, problem: null, ...(notice ? { notice } : {}) });

  let session: Session | null = null; let sessionError: unknown = null;
  askedFor = undefined;
  const got = await within(sb.auth.getSession(), ASK_TIMEOUT_MS).catch((e: unknown) => { sessionError = e; return null; });
  if (got === TIMED_OUT) { fail("timeout", withCode(TEXT.timeout, "session_timeout"), null, null); return; }
  if (got) { session = got.data.session; sessionError = got.error; }
  askedFor = session?.user.id ?? null;

  if (!session) {
    if (sessionError && deviceOffline(sessionError)) {
      // no connection and the sign-in could not be renewed: the reader keeps what is saved on this device
      const pass = note();
      if (pass) { openOffline(pass.uid, null); return; }
      fail("offline", TEXT.offline, null, null);
      return;
    }
    if (sessionError && serverTrouble(sessionError)) { fail("unavailable", withCode(TEXT.unavailable, "auth_unavailable"), null, null); return; }
    await lockDevice();
    // a sign-in that was here when the page loaded and could not be renewed: tell the reader why they see the sign-in page
    signedOut(first && signedInAtLoad ? TEXT.ranOut : undefined);
    return;
  }

  const uid = session.user.id;
  const email = session.user.email ?? null;
  // The data pass is asked for alongside the question on the first check of a page load and whenever this account was
  // approved here before: an approved reader then waits for one round trip, not two. The server hands a pass to no one
  // it has not checked itself, so asking early gives nothing away.
  const early = first || note(uid) ? ensurePass() : null;
  let answer = await askDatabase(sb);
  if (answer.error && !answer.timedOut && tokenRefused(answer.error, answer.status)) {
    const renewed = await renewSignIn(sb);
    if (renewed === "ok") answer = await askDatabase(sb);
    else if (renewed === "gone") {
      if (early) await early;
      await sb.auth.signOut({ scope: "local" }).catch(() => undefined);
      await lockDevice(true);
      signedOut(TEXT.ranOut);
      return;
    }
    // "offline" / "unavailable": the failed answer is judged below
  }
  // settled before anything is decided, so a late answer cannot re-open a pass that was just closed
  const earlyPass = early ? await early : null;
  const wasApproved = () => useAccess.getState().status === "approved";

  if (answer.error || !answer.row) {
    const kind: AccessProblem | "refused" = answer.timedOut ? "timeout"
      : deviceOffline(answer.error, answer.status) ? "offline"
      : serverTrouble(answer.error, answer.status) ? "unavailable"
      : setupMissing(answer.error) ? "setup" : "refused";
    if (kind === "offline") {
      if (note(uid)) { openOffline(uid, email); return; }
      fail("offline", TEXT.offline, uid, email);
      return;
    }
    if (kind === "timeout" || kind === "unavailable") {
      // Connected, but the database did not answer. The server may still know: it asks on its own path before it
      // hands out a pass. The note alone never opens the app here — every data request would be refused (A14-14).
      // (asked once per check: when the early request already has the server's answer, it is not asked again)
      const pass = earlyPass ?? await ensurePass();
      if (pass === "ok") {
        const isAdmin = passAdmin() === true;
        writePass({ uid, at });
        useAccess.setState({ status: "approved", isAdmin, userId: uid, email, checkedAt: at, okAt: at, offline: false, error: null, problem: null, notice: null });
        return;
      }
      if (pass === "pending" || pass === "blocked") {
        await lockDevice(wasApproved());
        useAccess.setState({ status: pass, isAdmin: false, userId: uid, email, checkedAt: at, okAt: at, offline: false, error: null, problem: null, notice: null });
        return;
      }
      // a host without a guard (nothing to unlock), or the pass request itself found no connection: the note may open
      if ((pass === "absent" || (pass === "unavailable" && passProblem() === "network")) && note(uid)) { openOffline(uid, email); return; }
      fail(kind, withCode(kind === "timeout" ? TEXT.timeout : TEXT.unavailable, codeOf(answer)), uid, email);
      return;
    }
    await lockDevice();
    if (kind === "setup") fail("setup", TEXT.setup, uid, email);
    else fail("unavailable", withCode(TEXT.refused, codeOf(answer)), uid, email);
    return;
  }

  const row = answer.row;
  const status: AccessStatus = row.status === "approved" ? "approved" : row.status === "blocked" ? "blocked" : "pending";
  const isAdmin = status === "approved" && row.is_admin === true;
  const shownEmail = row.email ?? email;
  if (status === "approved") {
    // the app is not shown before the data pass has been asked for (hosts without an access server answer at once)
    const pass = earlyPass === "ok" || earlyPass === "absent" ? earlyPass : await ensurePass();
    if (pass !== "ok" && pass !== "absent") {
      // the lock is on but no pass could be had: every data request would be refused, so wait here instead
      const code = passProblem();
      fail(code === "timeout" ? "timeout" : "unavailable", withCode(TEXT.unverified, code), uid, shownEmail);
      return;
    }
    // another account was let in on this device before: its reading places do not stay for this one
    const before = readPass();
    if (before && before.uid !== uid) clearDeviceTraces();
    writePass({ uid, at });
  } else {
    await lockDevice(wasApproved());
  }
  useAccess.setState({ status, isAdmin, userId: uid, email: shownEmail, checkedAt: at, okAt: at, offline: false, error: null, problem: null, notice: null });
}

if (accessRequired) {
  installPassShim();
  // a pass renewal was refused: ask the database what changed and let the gate show the matching screen
  onPassDenied(() => void checkAccess());
}

let running = false; let again = false;
/** accounts a sign-in event asked about while a round ran (`forUser`), and the account that round looked at */
const againFor = new Set<string | null>();
let askedFor: string | null | undefined;
let retried = false; let retryTimer: ReturnType<typeof setTimeout> | undefined;
/**
 * Ask the server whether this reader may enter. Calls made while one is in flight are folded into one more round —
 * except a sign-in event (`forUser`) about the very account the running round has just looked at: a page load
 * restores the stored sign-in while its first check runs, and that check already answers it (finding A15-02).
 */
export async function checkAccess(forUser?: string | null): Promise<void> {
  if (!accessRequired) return;
  if (running) { if (forUser === undefined) again = true; else againFor.add(forUser); return; }
  running = true;
  if (retryTimer !== undefined) { clearTimeout(retryTimer); retryTimer = undefined; }
  useAccess.setState({ busy: true });
  try {
    for (;;) {
      again = false; againFor.clear();
      try { await ask(); } catch (e) {
        console.warn("access check:", e);
        useAccess.setState({ status: "error", error: TEXT.refused, problem: "unavailable", checkedAt: Date.now() });
      }
      if (!again && ![...againFor].some((u) => askedFor === undefined || u !== askedFor)) break;
    }
  } finally {
    running = false;
    useAccess.setState({ busy: false });
    // a failed check is repeated once by itself after a few seconds; after that the regular half-minute poll takes over
    if (useAccess.getState().status !== "error") retried = false;
    else if (!retried && hasWindow) { retried = true; retryTimer = setTimeout(() => { retryTimer = undefined; void checkAccess(); }, 4_000); }
  }
}

/** How long a screen waits before it asks again by itself (`soon`: the tab has just come back into view). */
function pollAfter(status: AccessStatus, soon: boolean): number {
  if (status === "pending" || status === "error") return soon ? 5_000 : PENDING_POLL_MS;
  if (status === "blocked") return soon ? 5_000 : BLOCKED_POLL_MS;
  return soon ? 60_000 : RECHECK_MS;
}

/** Keep the answer current while a gate is mounted: on sign-in / sign-out, on a timer, when the tab or the network comes back. */
export function watchAccess(): () => void {
  if (!accessRequired || !hasWindow) return () => undefined;
  void checkAccess();
  const offUser = onUserChange((id) => void checkAccess(id));
  const due = (soon: boolean) => {
    const { status, checkedAt } = useAccess.getState();
    if (status === "checking" || status === "signed-out") return false;
    return Date.now() - (checkedAt ?? 0) >= pollAfter(status, soon);
  };
  const timer = window.setInterval(() => { if (document.visibilityState === "visible" && due(false)) void checkAccess(); }, 5_000);
  const onVisible = () => { if (document.visibilityState === "visible" && due(true)) void checkAccess(); };
  const onOnline = () => void checkAccess();
  // another tab signed out, or was let in
  const onStorage = (e: StorageEvent) => { if (e.key === PASS_KEY && (e.newValue === null) !== (useAccess.getState().status !== "approved")) void checkAccess(); };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  window.addEventListener("storage", onStorage);
  return () => {
    offUser();
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("storage", onStorage);
  };
}

/* ------------------------------------------------------------------ signing in */

/**
 * A sign-in link that failed (expired, used twice) comes back as #error=…&error_code=…&error_description=… — read it
 * once and tidy the address. Only the site's own sentences are shown: the words in the address could have been
 * written by anyone who sent the link (finding A8a-08), so error_description is never displayed.
 */
const LINK_ERRORS: Record<string, string> = {
  otp_expired: "That sign-in link has expired or was already used. Ask for a new one below.",
  flow_state_expired: "The sign-in took too long. Please start it again.",
  flow_state_not_found: "The sign-in took too long or was started in another browser. Please start it again here.",
  bad_oauth_state: "The sign-in was interrupted. Please start it again.",
  bad_oauth_callback: "The sign-in was interrupted. Please start it again.",
  provider_disabled: "Google sign-in is not available at the moment. Use the e-mail link instead.",
  signup_disabled: "This address has no account here yet, and new requests are switched off at the moment. If you were invited, use the address the invitation was sent to.",
  access_denied: "The sign-in was cancelled or refused. Please try again.",
};
function readLinkError(): string | null {
  if (!hasWindow) return null;
  const { hash, search, pathname } = window.location;
  const raw = hash.includes("error") ? hash.slice(1) : search.includes("error") ? search.slice(1) : "";
  if (!raw) return null;
  const p = new URLSearchParams(raw);
  const code = p.get("error_code"); const kind = p.get("error");
  if (!code && !kind && !p.get("error_description")) return null;
  try { window.history.replaceState(window.history.state, "", pathname); } catch { /* ignore */ }
  return (code && LINK_ERRORS[code]) || (kind && LINK_ERRORS[kind]) || "The sign-in did not complete. Please try again.";
}
export const signInLinkError: string | null = readLinkError();

// Lovable's managed Google sign-in exists only inside the Lovable deployment; everywhere else this map is empty.
interface LovableAuthModule {
  lovable: { auth: { signInWithOAuth: (provider: "google", opts?: { redirect_uri?: string }) => Promise<{ error?: unknown; redirected?: boolean; tokens?: unknown }> } };
}
const lovableModules = import.meta.glob("/src/integrations/lovable/index.ts");
const loadLovable = lovableModules["/src/integrations/lovable/index.ts"] as (() => Promise<LovableAuthModule>) | undefined;

/** "managed" = Lovable's built-in Google sign-in; "supabase" = a Google provider configured by hand (VITE_GOOGLE_AUTH=1). */
export const googleSignIn: "managed" | "supabase" | null = !supabase ? null : loadLovable ? "managed" : import.meta.env.VITE_GOOGLE_AUTH === "1" ? "supabase" : null;

/**
 * The sign-in service said no: one plain sentence of the site. No connection and a failing service are told apart;
 * the service's own words go to the console only (finding A14-10).
 */
function signInProblem(error: unknown): string {
  const e = error as { status?: number; code?: string; message?: string } | null | undefined;
  const text = String(e?.message ?? error ?? "");
  const code = String(e?.code ?? "");
  if (text) console.warn("sign-in:", text);
  if (e?.status === 429 || /rate limit/i.test(text) || /rate_limit/.test(code)) {
    return "The site has sent all the sign-in emails it may send this hour. Use Google if it is offered, or try again in a while.";
  }
  if (deviceOffline(error)) return "The sign-in service could not be reached. Check your connection and try again.";
  if (serverTrouble(error) || code === "unexpected_failure") return "The sign-in service is not answering properly right now. Please try again in a few minutes.";
  if (code === "provider_disabled" || /provider is not enabled|unsupported provider/i.test(text)) return "Google sign-in is not available at the moment. Use the e-mail link instead.";
  if (code === "signup_disabled" || code === "otp_disabled" || /signups? not allowed|sign-?ups? (are )?disabled/i.test(text)) {
    return "This address has no account here yet, and new requests are switched off at the moment. If you were invited, use the address the invitation was sent to.";
  }
  if (code === "email_address_invalid" || (/e-?mail/i.test(text) && /invalid|validate|format/i.test(text))) return "That does not look like a complete email address. Please check it and try again.";
  if (code === "email_address_not_authorized") return "The site cannot send email to this address at the moment. Use Google if it is offered, or ask the person who invited you.";
  return "The sign-in did not complete. Please try again.";
}
const origin = () => (hasWindow ? window.location.origin : "");

/** Starts Google sign-in. `redirected` means the page is on its way to Google — keep the button busy. */
export async function signInWithGoogle(): Promise<{ error?: string; redirected?: boolean }> {
  if (!supabase || !googleSignIn) return { error: "Google sign-in is not switched on for this site." };
  dismissNotice();
  try {
    if (loadLovable) {
      const { lovable } = await loadLovable();
      const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: origin() });
      if (res.redirected) return { redirected: true };
      if (res.error) return { error: signInProblem(res.error) };
      void checkAccess(); // the session was set on the shared client; the auth listener follows, this is the belt to its braces
      return {};
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: origin() } });
    return error ? { error: signInProblem(error) } : { redirected: true };
  } catch (e) { return { error: signInProblem(e) }; }
}

/** Emails a one-time sign-in link. A new address is registered by the same step (that is the access request). */
export async function sendSignInLink(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: "Sign-in is not switched on for this site." };
  dismissNotice();
  try {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: origin() } });
    return error ? { error: signInProblem(error) } : {};
  } catch (e) { return { error: signInProblem(e) }; }
}

/* ------------------------------------------------------------------ where to go after signing in */

/** set by signOut(): a deliberate sign-out never leaves an address behind for the next person (finding A14-02) */
let leaving = false;
function forgetReturnPath(): void { try { localStorage.removeItem(RETURN_KEY); } catch { /* ignore */ } }

/** Where the visitor was heading when the gate stopped them — path, query and #fragment (used once, right after they are let in). */
export function rememberReturnPath(path: string): void {
  if (!hasWindow || leaving) return;
  const bare = path.split(/[?#]/)[0];
  if (bare === "/" || bare === "" || bare.startsWith("/login")) return;
  try { localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* ignore */ }
}
export function takeReturnPath(): string | null {
  if (!hasWindow) return null;
  try {
    const v = JSON.parse(localStorage.getItem(RETURN_KEY) ?? "null") as { path?: string; at?: number } | null;
    forgetReturnPath();
    return v && typeof v.path === "string" && v.path.startsWith("/") && !v.path.startsWith("//") && !v.path.startsWith("/\\") && Date.now() - (v.at ?? 0) < RETURN_MAX_AGE_MS ? v.path : null;
  } catch { return null; }
}

/* ------------------------------------------------------------------ signing out */

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const personalDirty = () => {
  const t = useTime.getState(); const s = useSaved.getState(); const p = useProgress.getState();
  return t.dirtyDays.length > 0 || t.goalDirty || s.dirty.length > 0 || s.removed.length > 0 || p.dirty.length > 0;
};

/**
 * Reading time, bookmarks, notes and highlights belong to the account. Once they are safely in it, they leave
 * this device with the reader, so the next person to sign in here neither sees them nor has them merged into
 * their own account. Anything that could not be synced stays (and is only ever pushed for the same account).
 * The reading places and recent pages that are never synced (DEVICE_TRACES) always go.
 */
async function clearPersonalData(all = false): Promise<void> {
  clearDeviceTraces();
  // `all`: the account itself is gone, so nothing could ever be pushed to it — what is left here goes as well
  if (all || !personalDirty()) {
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    useTime.setState({ syncedUser: null }); // nothing of this account is left here to keep apart from the next one
  }
  try {
    // highlights are another feature's store; emptied the same way, but never through its clear() (that deletes them from the account)
    const { useHighlights } = await import("@/features/highlights/store");
    const h = useHighlights.getState();
    if (all || (!Object.keys(h.dirty).length && !Object.keys(h.removed).length)) useHighlights.setState({ items: [], dirty: {}, removed: {}, synced: {}, syncedUser: null });
  } catch { /* the feature is not part of this build */ }
}

/**
 * Sign out of this device. On the locked site this also removes the pass, everything cached for reading
 * (service-worker caches, books saved for offline), the reading places and recent pages, the address the gate
 * remembered and — once synced — the reader's personal data, then reloads so that nothing of the app stays in memory.
 * `farewell`: the account has just been removed — nothing is synced to it, nothing of it stays, and the sign-in page
 * says this sentence once.
 */
export async function signOut(farewell?: string): Promise<void> {
  if (!supabase) return;
  leaving = true;
  forgetReturnPath();
  if (!accessRequired) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    leaving = false;
    return;
  }
  useAccess.setState({ busy: true });
  try {
    if (!farewell && getSession() && !(typeof navigator !== "undefined" && navigator.onLine === false)) {
      const syncs: Promise<unknown>[] = [syncNow()];
      syncs.push(import("@/features/highlights/sync").then((m) => m.syncHighlights()).catch(() => undefined));
      await Promise.race([Promise.allSettled(syncs), sleep(5_000)]);
    }
    await clearPersonalData(!!farewell);
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    await lockDevice(true);
  } finally {
    useAccess.setState({ ...base, status: "signed-out", checkedAt: Date.now() });
    forgetReturnPath();
    if (farewell && hasWindow) { try { sessionStorage.setItem(FAREWELL_KEY, farewell); } catch { /* the page simply says nothing */ } }
    if (hasWindow) window.location.replace(import.meta.env.BASE_URL || "/");
  }
}

/* ------------------------------------------------------------------ leaving for good */

/**
 * The person removes their own account (finding A8b-13) — while waiting this withdraws the request: the sign-in, the
 * access record, the e-mail address and every row of theirs go (delete_my_account in docs/owner/0005_lock_rules.sql).
 * Until the owner has applied that update the database does not know the function: "missing", and the screens then
 * offer it no more on this page — that is not an error of the person's.
 */
export type LeaveAnswer = { result: "done" } | { result: "missing" } | { result: "failed"; error: string };
let leaveMissing = false;
/** False once the database has answered that it cannot remove an account yet. */
export const canLeave = (): boolean => accessRequired && !leaveMissing;
export async function deleteMyAccount(): Promise<LeaveAnswer> {
  if (!supabase) return { result: "failed", error: "Sign-in is not switched on for this site." };
  let r: Awaited<ReturnType<typeof callLeave>> | typeof TIMED_OUT;
  try { r = await within(callLeave(supabase), ASK_TIMEOUT_MS); } catch (e) { r = { error: { message: String(e) }, status: 0 }; }
  if (r === TIMED_OUT) return { result: "failed", error: "Not done — the service did not answer in time. Please try again." };
  if (!r.error) return { result: "done" };
  const code = String((r.error as { code?: string }).code ?? "");
  if (r.status === 404 || code === "PGRST202") { leaveMissing = true; return { result: "missing" }; }
  console.warn("delete_my_account:", r.error.message);
  if (deviceOffline(r.error, r.status)) return { result: "failed", error: "Not done — the service could not be reached. Check the connection and try again." };
  if (r.status === 401 || /^PGRST30[0-3]$/.test(code)) return { result: "failed", error: "Not done — your sign-in is no longer accepted. Sign out, sign in again and try once more." };
  // the last administrator (docs/owner/0005_lock_rules.sql, delete_my_account): a retry can never succeed, so say why
  if (/without an administrator/i.test(r.error.message)) return { result: "failed", error: "Not done — the library would be left without an administrator. Make someone else an administrator first (Manage access)." };
  return { result: "failed", error: "Not done — the service could not do it just now. Please try again in a moment." };
}
async function callLeave(sb: SupabaseClient): Promise<{ error: { message: string; code?: string } | null; status: number }> {
  const { error, status } = await sb.rpc("delete_my_account");
  return { error, status };
}
