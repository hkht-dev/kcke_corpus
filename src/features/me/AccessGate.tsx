/**
 * <AccessGate/> — the lock in front of the whole app. Mount it as the element of a pathless route that wraps
 * EVERY other route (see src/App.tsx); its children render only for a signed-in, approved reader:
 *
 *   checking → signed out (public landing) → pending → approved (the app)        · blocked · error
 *
 * While the gate is closed no app route is mounted, so no corpus, index, knowledge-graph or search request
 * can fire. The gate is on whenever Supabase is configured and VITE_REQUIRE_ACCESS is not "0"; without
 * Supabase (plain local development) it lets everything through.
 * Every failure after sign-in — no connection, a service that answers with an error or not at all, a data pass that
 * cannot be had — ends on the one "Cannot verify your access right now" screen, with the cause in plain words, when
 * the last clear answer came, Retry and Sign out; it asks again by itself.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { Ban, CloudOff, Hourglass, Lock, LogOut, RefreshCw } from "lucide-react";
import { BrandMark } from "@/components/shell/Brand";
import { applyTheme } from "@/components/shell/theme";
import { Spinner } from "@/components/shell/Splash";
import { usePrefs } from "@/lib/store";
import { accessRequired, canLeave, checkAccess, deleteMyAccount, rememberReturnPath, signOut, takeReturnPath, useAccess, watchAccess, type AccessStatus } from "./access";
import { Landing, PrivacyNote, ThemeButton, Wordmark } from "./Landing";

const SITE = "Vāṇī Atlas";
const TITLES: Record<Exclude<AccessStatus, "approved">, string> = {
  checking: SITE,
  "signed-out": `${SITE} — Sign in`,
  pending: `Waiting for approval · ${SITE}`,
  blocked: `Access switched off · ${SITE}`,
  error: `Cannot verify your access · ${SITE}`,
};

export function AccessGate() {
  if (!accessRequired) return <Outlet />;
  return <Gate />;
}

function Gate() {
  const status = useAccess((s) => s.status);
  const theme = usePrefs((s) => s.theme);
  const loc = useLocation();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const embedded = /^\/embed\/./.test(loc.pathname);
  const previous = useRef<AccessStatus>(status);

  useEffect(() => watchAccess(), []);

  // outside the app the layout is not mounted, so the gate keeps the theme and the tab title itself
  useEffect(() => { if (status !== "approved" && !embedded) applyTheme(theme); }, [status, theme, embedded]);
  useEffect(() => { if (status !== "approved") document.title = TITLES[status]; }, [status]);

  useEffect(() => {
    const was = previous.current;
    previous.current = status;
    // the whole address, #fragment included: a shared link to a passage still opens at that passage after sign-in
    if (status === "signed-out" && !embedded) rememberReturnPath(loc.pathname + loc.search + loc.hash);
    if (was === "approved" && status !== "approved") queries.clear(); // nothing that was read stays in memory
    if (status === "approved" && was !== "approved") {
      // back from the sign-in round trip (which always lands on "/"): continue to the page that was asked for
      const back = takeReturnPath();
      if (back && back !== "/" && loc.pathname === "/") navigate(back, { replace: true });
    }
    // deliberately keyed on the status alone: the location is only read at the moment the status changes
  }, [status]);

  if (status === "approved") return <Outlet />;
  if (embedded) return <EmbedLocked />;
  if (status === "signed-out") return <Landing />;
  if (status === "checking") return <Checking />;
  return <Waiting status={status} />;
}

/* ------------------------------------------------------------------ screens */

/**
 * Quiet splash while the server is asked — shown on every page load, so it stays calm and brief. A check has a time
 * limit (then the "cannot verify" screen takes over); until then, after a few seconds, the reader can still leave.
 */
function Checking() {
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => setStage(1), 1500);
    const b = window.setTimeout(() => setStage(2), 5000);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 text-muted">
      <div className="flex flex-col items-center gap-4 text-center">
        <BrandMark className="size-12 rounded-[14px] shadow-e2" />
        <div className="font-display text-2xl font-semibold tracking-tight text-ink">Vāṇī <span className="gradient-text">Atlas</span></div>
        <div role="status" aria-live="polite" className="flex h-5 items-center gap-2 text-sm">
          <Spinner className="size-4" />
          <span className={stage ? undefined : "sr-only"}>{stage === 2 ? "Still checking your access…" : "Checking your access…"}</span>
        </div>
        {stage === 2 && (
          <button type="button" className="btn btn-sm" disabled={leaving} onClick={() => { setLeaving(true); void signOut(); }}>
            <LogOut aria-hidden className="size-4" />{leaving ? "Signing out…" : "Sign out"}
          </button>
        )}
      </div>
    </div>
  );
}

/** An embed frame on someone else's page: no room for the landing page, so a single line that leads to the site. */
function EmbedLocked() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg p-4 text-center text-sm text-muted">
      <div className="max-w-sm">
        <div className="flex items-center justify-center gap-2 font-display text-lg font-semibold text-ink"><Lock aria-hidden className="size-4 text-accent" />Vāṇī Atlas</div>
        <p className="mt-2">This passage belongs to a private library. Members can read it after signing in.</p>
        <a href="/" target="_blank" rel="noopener" className="btn btn-sm mt-3">Open Vāṇī Atlas</a>
      </div>
    </div>
  );
}

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), everyMs); return () => window.clearInterval(t); }, [everyMs]);
  return now;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-bg text-ink">
      <div aria-hidden className="aurora pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]" />
      <div aria-hidden className="grid-bg grid-fade pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]" />
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Wordmark />
        <ThemeButton />
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 pb-20 pt-6 sm:px-6">{children}</main>
    </div>
  );
}

const COPY: Record<"pending" | "blocked" | "error", { icon: ReactNode; tone: string; title: string; again: string }> = {
  pending: { icon: <Hourglass aria-hidden className="size-6" />, tone: "bg-accent-soft text-accent", title: "Your request has been received", again: "Check again" },
  blocked: { icon: <Ban aria-hidden className="size-6" />, tone: "bg-danger/12 text-danger", title: "Access is switched off for this account", again: "Check again" },
  error: { icon: <CloudOff aria-hidden className="size-6" />, tone: "bg-raised text-muted", title: "Cannot verify your access right now", again: "Retry" },
};

const since = (at: number, now: number) => (now - at < 15_000 ? "just now" : `${formatDistanceToNowStrict(at)} ago`);

/** Signed in, but not (or no longer) let in: waiting for approval, blocked, or the question could not be answered. */
function Waiting({ status }: { status: "pending" | "blocked" | "error" }) {
  const email = useAccess((s) => s.email);
  const busy = useAccess((s) => s.busy);
  const checkedAt = useAccess((s) => s.checkedAt);
  const okAt = useAccess((s) => s.okAt);
  const problem = useAccess((s) => s.error);
  const [leaving, setLeaving] = useState(false);
  const now = useNow(10_000);
  const c = COPY[status];
  const ago = checkedAt ? since(checkedAt, now) : null;
  const lastAnswer = status === "error" && okAt ? ` · last answer ${since(okAt, now)}` : "";

  return (
    <Shell>
      <div className="card p-6 text-center shadow-e2 sm:p-8">
        <span className={`mx-auto grid size-14 place-items-center rounded-2xl ${c.tone}`}>{c.icon}</span>
        <h1 className="mt-5 text-balance font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{c.title}</h1>

        {status === "pending" && (
          <p className="mt-3 text-pretty text-muted">
            An administrator will look at your request and decide. This page checks by itself every half minute, so you can leave it open — or close it and sign in again later.
          </p>
        )}
        {status === "blocked" && (
          <p className="mt-3 text-pretty text-muted">
            An administrator has switched off access for this account. This page checks again by itself every minute. If you think this is a mistake, please get in touch with the person who invited you.
          </p>
        )}
        {status === "error" && <p role="alert" className="mt-3 text-pretty text-muted">{problem ?? "Something went wrong. This page tries again by itself."}</p>}

        {email && (
          <p className="mt-5 text-sm text-muted">
            Signed in as <span className="break-all font-medium text-ink">{email}</span>
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" className="btn btn-primary" disabled={busy || leaving} aria-busy={busy || undefined} onClick={() => void checkAccess()}>
            <RefreshCw aria-hidden className={busy ? "size-4 animate-spin motion-reduce:animate-none" : "size-4"} />{c.again}
          </button>
          <button type="button" className="btn" disabled={leaving} onClick={() => { setLeaving(true); void signOut(); }}>
            <LogOut aria-hidden className="size-4" />{leaving ? "Signing out…" : "Sign out"}
          </button>
        </div>

        <p role="status" aria-live="polite" className="mt-4 min-h-4 text-xs text-faint">{busy ? "Checking…" : ago ? `Last checked ${ago}${lastAnswer}` : ""}</p>
        {status !== "error" && <Leave key={status} status={status} />}
      </div>
      {status === "pending" && (
        <div className="mt-4 space-y-1 text-center text-xs text-faint">
          <p>If you were invited, tell the person who invited you that you have signed in.</p>
          <p>Signed in with the wrong address? Sign out and use the one you were invited with.</p>
        </div>
      )}
      <PrivacyNote className="mx-auto mt-6 w-full max-w-sm" />
    </Shell>
  );
}

const LEAVE = {
  pending: {
    open: "Withdraw my request", ask: "Your request and your e-mail address are removed. You can ask again later.", go: "Withdraw the request", keep: "Keep my request",
    done: "Your request has been withdrawn and your e-mail address removed.",
    missing: "Withdrawing a request is not possible here yet. To have it removed, tell the person who invited you.",
  },
  blocked: {
    open: "Delete my account", ask: "Your account and your e-mail address are removed. Signing in again later counts as a new request.", go: "Delete the account", keep: "Keep it",
    done: "Your account has been deleted, with your e-mail address.",
    missing: "Deleting an account is not possible here yet. To have it removed, tell the person who invited you.",
  },
};

/**
 * "Withdraw my request" (waiting) or "Delete my account" (blocked) — finding A8b-13. Asked first, in place; then the
 * account goes and this device is signed out. While the database cannot do it yet (the owner's update 0005 is not
 * applied) it says so quietly, once, and is offered no more on this page — never as an error.
 */
function Leave({ status }: { status: "pending" | "blocked" }) {
  const [stage, setStage] = useState<"idle" | "asking" | "working" | "missing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [offered] = useState(canLeave);
  const openRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  const t = LEAVE[status];
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (stage === "asking") keepRef.current?.focus();
    else if (stage === "idle") openRef.current?.focus();
    else if (stage === "missing") noteRef.current?.focus();
  }, [stage]);
  if (!offered) return null;
  const go = async () => {
    setStage("working"); setError(null);
    const answer = await deleteMyAccount();
    if (answer.result === "done") { await signOut(t.done); return; }
    if (answer.result === "missing") { setStage("missing"); return; }
    setError(answer.error); setStage("asking");
  };
  return (
    <div className="mt-5 border-t border-line pt-4 text-sm">
      {stage === "missing" ? (
        <p ref={noteRef} tabIndex={-1} role="status" className="text-pretty text-muted outline-none">{t.missing}</p>
      ) : stage === "idle" ? (
        <button ref={openRef} type="button" className="btn btn-ghost btn-sm text-muted" onClick={() => setStage("asking")}>{t.open}</button>
      ) : (
        <div role="group" aria-label={t.open}>
          <p className="text-pretty text-muted">{t.ask}</p>
          {error && <p role="alert" className="mt-2 text-pretty text-danger">{error}</p>}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button type="button" className="btn border-danger/40 bg-danger/12 text-danger shadow-none hover:border-danger/70 hover:bg-danger/20" disabled={stage === "working"} aria-busy={stage === "working" || undefined} onClick={() => void go()}>
              {stage === "working" ? "Removing…" : t.go}
            </button>
            <button ref={keepRef} type="button" className="btn" disabled={stage === "working"} onClick={() => { setError(null); setStage("idle"); }}>{t.keep}</button>
          </div>
        </div>
      )}
    </div>
  );
}
