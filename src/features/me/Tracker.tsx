/**
 * Reading-time tracker (owned by the "me" feature).
 *  <Tracker/>  mounted once in the layout, renders nothing: counts ACTIVE reading time, records progress,
 *              remembers the last item for "Continue reading", syncs to the account when signed in and
 *              registers the service worker in production.
 *  <HeaderMe/> small header widget, the way to /me ("My Atlas"): today's reading time as a goal ring + sign-in state, and for
 *              administrators of the locked site a shield that leads to /admin/access (with the number waiting).
 */
import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { accessRequired, useAccess } from "./access";
import { ADMIN_KEYS, countWaiting } from "./accessAdmin";
import { Ring } from "./Ring";
import { classify, titleFor, type PathInfo } from "./paths";
import { dayKey, fmtDur, useProgress, useSaved, useTime } from "./store";
import { displayName, useSession } from "./supabase";
import { flushBeacon, syncNow } from "./sync";

const TICK_MS = 5_000;
/** the reader counts as active for this long after the last scroll / key / pointer / touch */
const ACTIVE_MS = 60_000;
const ACTIVITY = ["scroll", "keydown", "pointerdown", "pointermove", "touchstart", "wheel"] as const;

function rememberLast(info: PathInfo) {
  if (!info.item) return;
  try { localStorage.setItem("vani-last", JSON.stringify({ title: titleFor(info.item), href: info.item.href, kind: info.item.kind, at: Date.now() })); } catch { /* storage full or blocked */ }
}

export function Tracker() {
  const { pathname } = useLocation();
  const info = useRef<PathInfo>(classify(pathname));
  const { user } = useSession();
  const uid = user?.id ?? null;

  // current section / item; remember it for "Continue reading" once the page has had a moment to set its title
  useEffect(() => {
    info.current = classify(pathname);
    const t = window.setTimeout(() => rememberLast(info.current), 1500);
    return () => window.clearTimeout(t);
  }, [pathname]);

  // the ticker: every 5 s credit the elapsed seconds if the tab is visible and the reader was recently active
  useEffect(() => {
    let lastActive = Date.now(); let lastTick = Date.now(); let carry = 0;
    const mark = () => { lastActive = Date.now(); };
    const opts: AddEventListenerOptions = { passive: true, capture: true };
    ACTIVITY.forEach((e) => window.addEventListener(e, mark, opts));
    const onVisible = () => { lastTick = Date.now(); if (document.visibilityState === "visible") mark(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(now - lastTick, 2 * TICK_MS); // never credit a sleep / throttled gap
      lastTick = now;
      const cur = info.current;
      if (!cur.track || document.visibilityState !== "visible" || now - lastActive > ACTIVE_MS) { carry = 0; return; }
      carry += elapsed;
      const secs = Math.floor(carry / 1000);
      if (secs <= 0) return;
      carry -= secs * 1000;
      const item = cur.item;
      useTime.getState().add(cur.section, secs, item ? { href: item.href, kind: item.kind, title: titleFor(item) } : undefined);
      if (item) { useProgress.getState().add(item.book, item.entry); rememberLast(cur); }
    }, TICK_MS);
    // another tab wrote newer data: adopt it instead of overwriting it on our next tick
    const onStorage = (e: StorageEvent) => {
      if (e.key === "vani-time") void useTime.persist.rehydrate();
      else if (e.key === "vani-saved") void useSaved.persist.rehydrate();
      else if (e.key === "vani-progress") void useProgress.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(timer);
      ACTIVITY.forEach((e) => window.removeEventListener(e, mark, opts));
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // account sync: on sign-in (merges local history), every ~60 s, and when the tab is hidden or closed
  useEffect(() => {
    if (!uid) return;
    void syncNow({ pull: true });
    const timer = window.setInterval(() => void syncNow(), 60_000);
    let lastFlush = 0;
    const flush = () => { const now = Date.now(); if (now - lastFlush < 5_000) return; lastFlush = now; flushBeacon(); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); else void syncNow(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", onVis);
    };
  }, [uid]);

  // offline support: a small hand-written service worker (public/sw.js), production builds only
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    // then hand the worker the files this page loaded before it was in control: it keeps their code (/assets/**, fonts;
    // never data), so after a single visit the app starts offline too (public/sw.js, message "vani-keep-code")
    const register = () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => reg.active?.postMessage({ type: "vani-keep-code", urls: performance.getEntriesByType("resource").map((e) => e.name) }))
        .catch(() => undefined);
    };
    if (document.readyState === "complete") register();
    else { window.addEventListener("load", register, { once: true }); return () => window.removeEventListener("load", register); }
  }, []);

  return null;
}

/** Administrators only: the way to /admin/access, with a badge when requests are waiting (asked once a minute). */
function AdminLink() {
  const { data: waiting = 0 } = useQuery({ queryKey: ADMIN_KEYS.waiting, queryFn: countWaiting, refetchInterval: 60_000, staleTime: 30_000, retry: false });
  const label = waiting > 0 ? `Access: ${waiting} ${waiting === 1 ? "request is" : "requests are"} waiting` : "Access: decide who may read the atlas";
  return (
    <Link to="/admin/access" aria-label={label} title={label}
      className="relative grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-ink">
      <ShieldCheck aria-hidden className="size-4" />
      {waiting > 0 && (
        <span aria-hidden className="absolute -right-1 -top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-bold leading-none text-accent-ink">{waiting > 99 ? "99+" : waiting}</span>
      )}
    </Link>
  );
}

export function HeaderMe() {
  const today = useTime((s) => s.days[dayKey()]?.total ?? 0);
  const goal = useTime((s) => s.goalMinutes);
  const isAdmin = useAccess((s) => s.isAdmin);
  const { user, configured } = useSession();
  const name = displayName(user);
  const avatar = (user?.user_metadata as { avatar_url?: string } | undefined)?.avatar_url;
  // the same whole minutes as the figure beside the ring and on /me (see fmtDur in ./store)
  const label = `Today's reading: ${Math.floor(today / 60)} of ${goal} minutes. Open My Atlas`;
  return (
    <>
      {accessRequired && isAdmin && <AdminLink />}
      <Link to="/me" aria-label={label} title={label}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-1.5 text-sm tabular-nums text-muted transition-colors hover:text-ink min-[420px]:pr-3">
        <Ring value={today / (goal * 60)} size={24} stroke={3} />
        <span className="hidden min-[420px]:inline">{fmtDur(today)}</span>
      </Link>
      {configured && (user ? (
        <Link to="/me" aria-label={`Signed in as ${name}. Open My Atlas`} title={name}
          className="hidden size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-accent-soft text-sm font-semibold text-accent sm:grid">
          {avatar ? <img src={avatar} alt="" className="size-full object-cover" referrerPolicy="no-referrer" /> : name.slice(0, 1).toUpperCase()}
        </Link>
      ) : (
        <Link to="/login" className="hidden h-9 shrink-0 items-center rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:text-ink sm:flex">Sign in</Link>
      ))}
    </>
  );
}
