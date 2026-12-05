/**
 * The locked site: who may enter.
 *
 * When Supabase is configured (and VITE_REQUIRE_ACCESS is not "0") nothing of the app is shown until the reader
 * has signed in AND an administrator has approved the account. The decision lives in the database
 * (supabase/migrations/0003_access.sql); this module only asks `my_access()` and remembers the answer:
 *
 *   checking → signed-out → pending → approved        (or blocked; "error" when the question could not be asked)
 *
 * A browser can only hide things — it cannot keep a determined visitor from files a server hands out. The real
 * lock is the server guard in front of the data; ./pass.ts is the client half of it (see docs/LOVABLE_SUPABASE.md).
 *
 * The app is never shown from memory: every page load asks the server first. The one exception is a device
 * without a connection — there, a note that this reader was approved on this device within the last
 * PASS_OFFLINE_MS ({uid, admin, at} in localStorage) still opens what was saved for offline reading.
 */
import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { getSession, onUserChange } from "./supabase";
import { supabase } from "./supabaseClient";
import { closePass, ensurePass, holdsPass, installPassShim, onPassDenied, passProblem } from "./pass";
import { useProgress, useSaved, useTime } from "./store";
import { syncNow } from "./sync";

/** The gate is on whenever sign-in exists, unless it is switched off explicitly (VITE_REQUIRE_ACCESS=0). */
export const accessRequired = supabase !== null && import.meta.env.VITE_REQUIRE_ACCESS !== "0";

const PASS_OFFLINE_MS = 30 * 24 * 3600_000;
/** how often the server is asked again: while waiting for approval / once inside */
const PENDING_POLL_MS = 30_000;
const RECHECK_MS = 5 * 60_000;
const PASS_KEY = "vani-access";
const RETURN_KEY = "vani-return";
/** caches the service worker keeps that hold no corpus text (the app's own code, fonts, icons) */
const KEEP_CACHES = /^vani-(shell|assets)-/;

export type AccessStatus = "checking" | "signed-out" | "pending" | "blocked" | "approved" | "error";
export interface AccessState {
  status: AccessStatus;
  isAdmin: boolean;
  userId: string | null;
  email: string | null;
  /** when the server last answered (or was last tried) */
  checkedAt: number | null;
  /** a check or a sign-out is in flight */
  busy: boolean;
  /** approved from the pass kept on this device because the server could not be reached */
  offline: boolean;
  error: string | null;
}

interface Pass { uid: string; email: string | null; admin: boolean; at: number }
const hasWindow = typeof window !== "undefined";

function readPass(): Pass | null {
  if (!hasWindow) return null;
  try {
    const p = JSON.parse(localStorage.getItem(PASS_KEY) ?? "null") as Partial<Pass> | null;
    if (!p || typeof p.uid !== "string" || typeof p.at !== "number") return null;
    return { uid: p.uid, email: typeof p.email === "string" ? p.email : null, admin: p.admin === true, at: p.at };
  } catch { return null; }
}
function writePass(p: Pass) { try { localStorage.setItem(PASS_KEY, JSON.stringify(p)); } catch { /* storage full or blocked */ } }
function dropPass() { try { localStorage.removeItem(PASS_KEY); } catch { /* ignore */ } }

const base: AccessState = { status: "checking", isAdmin: false, userId: null, email: null, checkedAt: null, busy: false, offline: false, error: null };
export const useAccess = create<AccessState>(() => (accessRequired ? base : { ...base, status: "approved" }));

/* ------------------------------------------------------------------ what stays on the device */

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
 * (sign-out, and an approved reader who is let in no longer).
 */
async function lockDevice(force = false): Promise<void> {
  const hadNote = readPass() !== null;
  dropPass();
  const jobs: Promise<unknown>[] = [];
  // first, because its first step is immediate: from here on no request of this page carries a pass
  if (force || hadNote || holdsPass()) jobs.push(closePass());
  jobs.push(wipeContentCaches());
  await Promise.all(jobs);
}

/* ------------------------------------------------------------------ asking the server */

function networkTrouble(error: unknown, status?: number): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (status === 0 || (typeof status === "number" && status >= 500)) return true;
  const e = error as { name?: string; status?: number; message?: string } | null | undefined;
  if (!e) return false;
  if (e.name === "AuthRetryableFetchError") return true;
  if (typeof e.status === "number" && (e.status === 0 || e.status >= 500)) return true;
  return /failed to fetch|networkerror|load failed|fetch failed/i.test(String(e.message ?? ""));
}
function explain(error: unknown): string {
  const e = error as { code?: string; message?: string } | null | undefined;
  if (e?.code === "PGRST202" || /could not find the function/i.test(String(e?.message ?? ""))) {
    return "Access control is not installed in the database yet (migration 0003_access.sql has to be run).";
  }
  return String(e?.message ?? error ?? "Unknown error");
}

interface AccessRow { status?: string; is_admin?: boolean; user_id?: string; email?: string | null }
const UNVERIFIED = "The library is locked, and the server that checks who may enter is not answering at the moment. This usually passes within a minute.";

async function ask(): Promise<void> {
  const sb = supabase;
  if (!sb) return;
  const at = Date.now();
  let session: Session | null = null; let sessionError: unknown = null;
  try { const r = await sb.auth.getSession(); session = r.data.session; sessionError = r.error; } catch (e) { sessionError = e; }

  const offlinePass = (uid?: string): Pass | null => {
    const pass = readPass();
    return pass && (!uid || pass.uid === uid) && at - pass.at < PASS_OFFLINE_MS ? pass : null;
  };
  const stayOffline = (pass: Pass) => useAccess.setState({ status: "approved", isAdmin: pass.admin, userId: pass.uid, email: pass.email, checkedAt: at, offline: true, error: null });

  if (!session) {
    // no connection and the token could not be renewed: the reader keeps what is saved on this device
    const pass = sessionError && networkTrouble(sessionError) ? offlinePass() : null;
    if (pass) { stayOffline(pass); return; }
    await lockDevice();
    useAccess.setState({ status: "signed-out", isAdmin: false, userId: null, email: null, checkedAt: at, offline: false, error: null });
    return;
  }

  const uid = session.user.id;
  const email = session.user.email ?? null;
  // a reader who was approved on this device last time very likely still is: fetch the data pass alongside the question
  const early = readPass()?.uid === uid ? ensurePass() : null;
  let row: AccessRow | null = null; let rpcError: unknown = null; let httpStatus: number | undefined;
  try { const r = await sb.rpc("my_access"); row = (r.data ?? null) as AccessRow | null; rpcError = r.error; httpStatus = r.status; } catch (e) { rpcError = e; httpStatus = 0; }
  // settled before anything is decided, so a late answer cannot re-open a pass that was just closed
  const earlyPass = early ? await early : null;

  if (rpcError || !row) {
    if (networkTrouble(rpcError, httpStatus)) {
      const pass = offlinePass(uid);
      if (pass) { stayOffline(pass); return; }
      useAccess.setState({ status: "error", isAdmin: false, userId: uid, email, checkedAt: at, offline: false, error: "The server could not be reached. Check your connection — this page tries again by itself." });
      return;
    }
    await lockDevice();
    useAccess.setState({ status: "error", isAdmin: false, userId: uid, email, checkedAt: at, offline: false, error: explain(rpcError ?? "The server sent no answer.") });
    return;
  }

  const status: AccessStatus = row.status === "approved" ? "approved" : row.status === "blocked" ? "blocked" : "pending";
  const isAdmin = status === "approved" && row.is_admin === true;
  const shownEmail = row.email ?? email;
  if (status === "approved") {
    // the app is not shown before the data pass has been asked for (hosts without an access server answer at once)
    const pass = earlyPass ?? await ensurePass();
    if (pass !== "ok" && pass !== "absent") {
      // the lock is on but no pass could be had: every data request would be refused, so wait here instead
      const code = passProblem();
      useAccess.setState({ status: "error", isAdmin: false, userId: uid, email: shownEmail, checkedAt: at, offline: false, error: code ? `${UNVERIFIED} (Code for support: ${code})` : UNVERIFIED });
      return;
    }
    writePass({ uid, email: shownEmail, admin: isAdmin, at });
  } else {
    await lockDevice(useAccess.getState().status === "approved");
  }
  useAccess.setState({ status, isAdmin, userId: uid, email: shownEmail, checkedAt: at, offline: false, error: null });
}

if (accessRequired) {
  installPassShim();
  // a pass renewal was refused: ask the database what changed and let the gate show the matching screen
  onPassDenied(() => void checkAccess());
}

let running = false; let again = false;
let retried = false; let retryTimer: ReturnType<typeof setTimeout> | undefined;
/** Ask the server whether this reader may enter. Calls made while one is in flight are folded into one more round. */
export async function checkAccess(): Promise<void> {
  if (!accessRequired) return;
  if (running) { again = true; return; }
  running = true;
  if (retryTimer !== undefined) { clearTimeout(retryTimer); retryTimer = undefined; }
  useAccess.setState({ busy: true });
  try {
    do {
      again = false;
      try { await ask(); } catch (e) { useAccess.setState({ status: "error", error: explain(e), checkedAt: Date.now() }); }
    } while (again);
  } finally {
    running = false;
    useAccess.setState({ busy: false });
    // a failed check is repeated once by itself after a few seconds; after that the regular half-minute poll takes over
    if (useAccess.getState().status !== "error") retried = false;
    else if (!retried && hasWindow) { retried = true; retryTimer = setTimeout(() => { retryTimer = undefined; void checkAccess(); }, 4_000); }
  }
}

/** Keep the answer current while a gate is mounted: on sign-in / sign-out, on a timer, when the tab or the network comes back. */
export function watchAccess(): () => void {
  if (!accessRequired || !hasWindow) return () => undefined;
  void checkAccess();
  const offUser = onUserChange(() => void checkAccess());
  const due = (floorPending: number, floorOther: number) => {
    const { status, checkedAt } = useAccess.getState();
    if (status === "checking" || status === "signed-out") return false;
    return Date.now() - (checkedAt ?? 0) >= (status === "pending" || status === "error" ? floorPending : floorOther);
  };
  const timer = window.setInterval(() => { if (document.visibilityState === "visible" && due(PENDING_POLL_MS, RECHECK_MS)) void checkAccess(); }, 5_000);
  const onVisible = () => { if (document.visibilityState === "visible" && due(5_000, 60_000)) void checkAccess(); };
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

/** A sign-in link that failed (expired, used twice) comes back as #error=…&error_description=… — read it once and tidy the address. */
function readLinkError(): string | null {
  if (!hasWindow) return null;
  const { hash, search, pathname } = window.location;
  const raw = hash.includes("error") ? hash.slice(1) : search.includes("error_description") ? search.slice(1) : "";
  if (!raw) return null;
  const p = new URLSearchParams(raw);
  const code = p.get("error_code"); const text = p.get("error_description");
  if (!code && !text && !p.get("error")) return null;
  try { window.history.replaceState(window.history.state, "", pathname); } catch { /* ignore */ }
  if (code === "otp_expired") return "That sign-in link has expired or was already used. Ask for a new one below.";
  return text || "The sign-in did not complete. Please try again.";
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

function signInProblem(error: unknown): string {
  const e = error as { status?: number; code?: string; message?: string } | null | undefined;
  const text = String(e?.message ?? error ?? "");
  if (e?.status === 429 || /rate limit/i.test(text) || /rate_limit/.test(String(e?.code ?? ""))) {
    return "The site has sent all the sign-in emails it may send this hour. Use Google if it is offered, or try again in a while.";
  }
  if (networkTrouble(error)) return "The sign-in service could not be reached. Check your connection and try again.";
  return text || "The sign-in did not complete. Please try again.";
}
const origin = () => (hasWindow ? window.location.origin : "");

/** Starts Google sign-in. `redirected` means the page is on its way to Google — keep the button busy. */
export async function signInWithGoogle(): Promise<{ error?: string; redirected?: boolean }> {
  if (!supabase || !googleSignIn) return { error: "Google sign-in is not switched on for this site." };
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
  try {
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: origin() } });
    return error ? { error: signInProblem(error) } : {};
  } catch (e) { return { error: signInProblem(e) }; }
}

/** Where the visitor was heading when the gate stopped them (used once, right after they are let in). */
export function rememberReturnPath(path: string): void {
  if (!hasWindow || path === "/" || path.startsWith("/login")) return;
  try { localStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* ignore */ }
}
export function takeReturnPath(): string | null {
  if (!hasWindow) return null;
  try {
    const v = JSON.parse(localStorage.getItem(RETURN_KEY) ?? "null") as { path?: string; at?: number } | null;
    localStorage.removeItem(RETURN_KEY);
    return v && typeof v.path === "string" && v.path.startsWith("/") && !v.path.startsWith("//") && Date.now() - (v.at ?? 0) < 2 * 3600_000 ? v.path : null;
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
 */
async function clearPersonalData(): Promise<void> {
  if (!personalDirty()) {
    useTime.getState().reset(); useSaved.getState().reset(); useProgress.getState().reset();
    try { localStorage.removeItem("vani-last"); } catch { /* ignore */ }
  }
  try {
    // highlights are another feature's store; emptied the same way, but never through its clear() (that deletes them from the account)
    const { useHighlights } = await import("@/features/highlights/store");
    const h = useHighlights.getState();
    if (!Object.keys(h.dirty).length && !Object.keys(h.removed).length) useHighlights.setState({ items: [], dirty: {}, removed: {}, synced: {}, syncedUser: null });
  } catch { /* the feature is not part of this build */ }
}

/**
 * Sign out of this device. On the locked site this also removes the pass, everything cached for reading
 * (service-worker caches, books saved for offline) and — once synced — the reader's personal data, then
 * reloads so that nothing of the app stays in memory.
 */
export async function signOut(): Promise<void> {
  if (!supabase) return;
  if (!accessRequired) { await supabase.auth.signOut({ scope: "local" }).catch(() => undefined); return; }
  useAccess.setState({ busy: true });
  try {
    if (getSession() && !(typeof navigator !== "undefined" && navigator.onLine === false)) {
      const syncs: Promise<unknown>[] = [syncNow()];
      syncs.push(import("@/features/highlights/sync").then((m) => m.syncHighlights()).catch(() => undefined));
      await Promise.race([Promise.allSettled(syncs), sleep(5_000)]);
    }
    await clearPersonalData();
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    await lockDevice(true);
  } finally {
    useAccess.setState({ ...base, status: "signed-out", checkedAt: Date.now() });
    if (hasWindow) window.location.replace(import.meta.env.BASE_URL || "/");
  }
}
