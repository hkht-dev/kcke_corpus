/**
 * Reading-time tracker (owned by the "me" feature).
 *  <Tracker/>  mounted once in the layout, renders nothing: counts ACTIVE reading time, records progress,
 *              remembers where the reader is for "Continue reading", syncs to the account when signed in and
 *              registers the service worker in production.
 *  <HeaderMe/> small header widget, the way to /me ("My Atlas"): today's reading time as a goal ring + sign-in state, and for
 *              administrators of the locked site the way to /admin/access, named "Access" (with the number waiting).
 *
 * What counts (/me says it in words):
 *  · time — only while the tab is in front and the reader was active (scroll, key, pointer, touch) within the last
 *    minute; on a text itself within the last three minutes, since a long purport is read without touching anything.
 *    Each second goes to the page that was open during it. With two windows side by side only the one touched last
 *    counts, so the record never runs faster than the clock.
 *  · read — a text counts as read after ten seconds of that attention on it: a verse on its own page, inside a chapter
 *    (its row on the screen; the seconds are shared between the rows in view) or open in the side panel; a chapter,
 *    talk, letter or song.
 */
import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useUi } from "@/lib/store";
import { to } from "@/lib/refs";
import { accessRequired, useAccess } from "./access";
import { ADMIN_KEYS, countWaiting } from "./accessAdmin";
import { Ring } from "./Ring";
import { classify, drawerItem, resumeAddress, titleFor, verseEntry, VERSE_BOOK, type PathInfo, type PathItem } from "./paths";
import { fmtDur, refreshToday, useProgress, useSaved, useTime, useTodayKey, writeKey } from "./store";
import { displayName, useSession } from "./supabase";
import { claimDevice, flushBeacon, syncNow } from "./sync";

const TICK_MS = 5_000;
/** the reader counts as active this long after the last scroll / key / pointer / touch … */
const ACTIVE_MS = 60_000;
/** … and on a text itself this long: a purport is read without touching the screen */
const READING_ACTIVE_MS = 180_000;
/** a text (or a verse row of a chapter) counts as read after this many seconds of attention on it */
export const READ_AFTER = 10;
const ACTIVITY = ["scroll", "keydown", "pointerdown", "pointermove", "touchstart", "wheel"] as const;

/* One window counts at a time. Each window that counts writes {id, active, at, until} here: `until` is the moment up to
   which time has been given out (no other window counts it again), `active` its reader's last touch. A window whose
   reader touched it less recently than the one holding the claim stands aside while that claim is fresh. */
const LEASE_KEY = "vani-tick";
const LEASE_MS = 2 * TICK_MS + 1_000;
const WINDOW_ID = Math.random().toString(36).slice(2, 10);
interface Lease { id: string; active: number; at: number; until: number }
function readLease(): Lease | null {
  try {
    const v = JSON.parse(localStorage.getItem(LEASE_KEY) ?? "null") as Partial<Lease> | null;
    return v && typeof v.id === "string" && typeof v.active === "number" && typeof v.at === "number" && typeof v.until === "number" ? (v as Lease) : null;
  } catch { return null; }
}
function writeLease(l: Lease) { try { localStorage.setItem(LEASE_KEY, JSON.stringify(l)); } catch { /* storage unusable: this window counts alone */ } }

/** "Continue reading": the text, its name, and the address that returns to the place reached (with its journey). */
function rememberLast(item: PathItem, title: string, href: string) {
  writeKey("vani-last", JSON.stringify({ title, href, path: item.href, kind: item.kind, at: Date.now() }));
}

export function Tracker() {
  const { pathname, search } = useLocation();
  const info = useRef<PathInfo>(classify(pathname));
  const query = useRef(search); query.current = search;
  /** set by the ticker: credit the seconds since its last tick to the page being left; start a new visit */
  const clock = useRef<{ leave: () => void; arrive: () => void } | null>(null);
  const { user } = useSession();
  const uid = user?.id ?? null;

  // current section / item; remember it for "Continue reading" once the page has had a moment to name itself
  useEffect(() => {
    clock.current?.leave();
    info.current = classify(pathname);
    clock.current?.arrive();
    const t = window.setTimeout(() => {
      const item = info.current.item;
      if (item) rememberLast(item, titleFor(item), resumeAddress(item, query.current));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [pathname]);

  // the ticker: every 5 s credit the elapsed seconds if the tab is visible and the reader was recently active
  useEffect(() => {
    let lastActive = Date.now(); let lastTick = Date.now(); let carry = 0;
    /** this visit of the page: seconds of attention per text ("book|entry"), per verse row, and what each was called */
    let onText = new Map<string, number>(); let rows = new Map<string, number>();
    const named = new Map<string, { title: string; resume: string }>();
    const windowFor = (cur: PathInfo) => (cur.item ? READING_ACTIVE_MS : ACTIVE_MS);
    const mark = () => {
      const now = Date.now();
      const wasIdle = now - lastActive > windowFor(info.current);
      lastActive = now;
      // picked up again (perhaps after reading on another device): take the account's figure for today first
      if (wasIdle) void syncNow({ fresh: true });
    };
    const opts: AddEventListenerOptions = { passive: true, capture: true };
    ACTIVITY.forEach((e) => window.addEventListener(e, mark, opts));
    // a tab coming back to the front is not by itself reading: the time it was hidden is never credited
    const onVisible = () => { lastTick = Date.now(); };
    document.addEventListener("visibilitychange", onVisible);

    /** the verse rows of a chapter page in view now share these seconds of attention */
    const creditRows = (secs: number) => {
      const vh = window.innerHeight;
      if (!vh) return;
      const inView: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("article[data-vid]")) {
        const r = el.getBoundingClientRect();
        const shown = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        if (shown > 0 && (shown >= r.height * 0.5 || shown >= vh * 0.5) && el.dataset.vid) inView.push(el.dataset.vid);
      }
      for (const id of inView) {
        const t = (rows.get(id) ?? 0) + secs / inView.length;
        rows.set(id, t);
        const book = id.match(VERSE_BOOK)?.[1];
        if (book && t >= READ_AFTER) useProgress.getState().add(`v:${book}`, verseEntry(id));
      }
    };

    /** `leaving`: the page is being left — its seconds are credited, but nothing is read from the screen (it is the next page's already) */
    const tick = (leaving: boolean) => {
      const now = Date.now();
      refreshToday();
      const lease = readLease();
      const other = lease && lease.id !== WINDOW_ID ? lease : null;
      const from = Math.max(lastTick, other ? other.until : 0);
      lastTick = now;
      const cur = info.current;
      if (!cur.track || document.visibilityState !== "visible" || now - lastActive > windowFor(cur)) { carry = 0; return; }
      if (other && now - other.at < LEASE_MS && other.active > lastActive) { carry = 0; return; }
      carry += Math.min(Math.max(0, now - from), 2 * TICK_MS); // never credit a sleep / throttled gap
      writeLease({ id: WINDOW_ID, active: lastActive, at: now, until: now });
      const secs = Math.floor(carry / 1000);
      if (secs <= 0) return;
      carry -= secs * 1000;
      const drawer = leaving ? null : drawerItem(useUi.getState().drawerVerse);
      const item = drawer ?? cur.item;
      if (!item) { useTime.getState().add(cur.section, secs); return; }
      if (!leaving) named.set(item.href, { title: titleFor(item), resume: resumeAddress(item, query.current) });
      const known = named.get(item.href);
      const title = known?.title ?? useTime.getState().items[item.href]?.title ?? item.fallbackTitle;
      useTime.getState().add(drawer ? "scriptures" : cur.section, secs, { href: item.href, kind: item.kind, title, resume: known?.resume });
      const key = `${item.book}|${item.entry}`;
      const seen = (onText.get(key) ?? 0) + secs;
      onText.set(key, seen);
      if (seen >= READ_AFTER) useProgress.getState().add(item.book, item.entry);
      if (leaving) return;
      rememberLast(item, title, known?.resume ?? item.href);
      if (!drawer && item.kind === "chapter" && item.book.startsWith("c:")) creditRows(secs);
    };
    clock.current = {
      leave: () => tick(true),
      arrive: () => { onText = new Map(); rows = new Map(); named.clear(); carry = 0; },
    };
    const timer = window.setInterval(() => tick(false), TICK_MS);
    // another tab wrote newer data: adopt it instead of overwriting it on our next tick
    const onStorage = (e: StorageEvent) => {
      if (e.key === "vani-time") void useTime.persist.rehydrate();
      else if (e.key === "vani-saved") void useSaved.persist.rehydrate();
      else if (e.key === "vani-progress") void useProgress.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      clock.current = null;
      window.clearInterval(timer);
      ACTIVITY.forEach((e) => window.removeEventListener(e, mark, opts));
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // account sync: on sign-in (merges local history), every ~60 s, and when the tab is hidden, shown again or closed
  useEffect(() => {
    if (!uid) return;
    // what is on this device belongs to one account: settle whose it is before anything is shown or sent
    claimDevice(uid);
    // a page load reads the account only when this browser has not read it lately (sync.ts, finding A15-02); the first
    // sync for an account on this device always reads all of it
    void syncNow({ fresh: true });
    const timer = window.setInterval(() => void syncNow(), 60_000);
    let lastFlush = 0;
    const flush = () => { const now = Date.now(); if (now - lastFlush < 5_000) return; lastFlush = now; flushBeacon(); };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); else void syncNow({ fresh: true }); };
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

/**
 * Administrators only: the way to /admin/access, with a badge when requests are waiting (asked once a minute).
 * Named "Access" beside the shield where the header has room; a 44 px target on phones.
 */
function AdminLink() {
  const { data: waiting = 0 } = useQuery({ queryKey: ADMIN_KEYS.waiting, queryFn: countWaiting, refetchInterval: 60_000, staleTime: 30_000, retry: false });
  const label = waiting > 0 ? `Access: ${waiting} ${waiting === 1 ? "request is" : "requests are"} waiting` : "Access: decide who may read the atlas";
  return (
    <Link to={to.admin()} aria-label={label} title={label}
      className="relative flex h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-2 text-sm text-muted transition-colors hover:border-line-strong hover:text-ink max-sm:size-11 xl:px-3">
      <ShieldCheck aria-hidden className="size-4 shrink-0" />
      <span className="hidden xl:inline">Access</span>
      {waiting > 0 && (
        <span aria-hidden className="absolute -right-1 -top-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-bold leading-none text-accent-ink">{waiting > 99 ? "99+" : waiting}</span>
      )}
    </Link>
  );
}

/** First letter of the reader's name. The picture a sign-in provider offers is not shown: loading it from that
 *  company's server on every page would tell it when this reader reads (review finding A8b-18). */
const initial = (name: string) => (name.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "·").toUpperCase();

export function HeaderMe() {
  const todayKey = useTodayKey();
  const today = useTime((s) => s.days[todayKey]?.total ?? 0);
  const goal = useTime((s) => s.goalMinutes);
  const isAdmin = useAccess((s) => s.isAdmin);
  const { user, configured } = useSession();
  const name = displayName(user);
  // the same whole minutes as the figure beside the ring and on /me (see fmtDur in ./store); the name begins with the
  // figure the link shows, so that "click 12m" works by voice (WCAG 2.5.3, finding A9b-12)
  const label = `${fmtDur(today)} read today, of a ${goal}-minute goal. Open My Atlas`;
  return (
    <>
      {accessRequired && isAdmin && <AdminLink />}
      <Link to={to.me()} aria-label={label} title={label}
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-1.5 text-sm tabular-nums text-muted transition-colors hover:text-ink min-[420px]:pr-3">
        <Ring value={today / (goal * 60)} size={24} stroke={3} />
        <span className="hidden min-[420px]:inline">{fmtDur(today)}</span>
      </Link>
      {configured && (user ? (
        <Link to={to.me()} aria-label={`Signed in as ${name}. Open My Atlas`} title={name}
          className="hidden size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-accent-soft text-sm font-semibold text-accent sm:grid">
          <span aria-hidden>{initial(name)}</span>
        </Link>
      ) : (
        <Link to={to.login()} className="hidden h-9 shrink-0 items-center rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:text-ink sm:flex">Sign in</Link>
      ))}
    </>
  );
}
