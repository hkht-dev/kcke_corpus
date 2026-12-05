/**
 * /me — the personal dashboard: reading time, streak, bookmarks and notes, progress, offline books.
 * On the locked site the reader is always signed in here and everything syncs to the account; on a copy of the
 * site without sign-in it works from this device alone.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowRight, BookOpen, Check, Download, Flame, LogOut, Minus, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, Trophy, WifiOff } from "lucide-react";
import { Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useManifest } from "@/lib/data";
import { BOOK_TITLES, to } from "@/lib/refs";
import { Ring } from "./Ring";
import { DayBars, Heatmap, SectionDonut, type DayPoint } from "./charts";
import { fmtBytes, offlineSupported, OFFLINE_BOOKS, readOfflineMeta, removeBookOffline, saveBookOffline, type OfflineBook, type OfflineInfo } from "./offline";
import { addDays, dayKey, fmtDur, fmtLong, kindMeta, parseDay, useProgress, useSaved, useTime, type DayTime, type SavedItem, type Section } from "./store";
import { accessRequired, signOut, useAccess } from "./access";
import { displayName, useSession } from "./supabase";
import { deleteAllData, syncNow, useSyncStatus } from "./sync";

const ACTIVE_DAY = 60; // a day counts towards a streak with at least a minute of reading
const VERSE_BOOKS = ["BG", "SB", "CC", "ISO", "NOI"] as const;

function streaks(days: Record<string, DayTime>) {
  const active = (k: string) => (days[k]?.total ?? 0) >= ACTIVE_DAY;
  const today = new Date();
  let current = 0;
  let d = active(dayKey(today)) ? today : addDays(today, -1);
  while (active(dayKey(d))) { current++; d = addDays(d, -1); }
  const keys = Object.keys(days).filter(active).sort();
  let longest = 0; let run = 0; let prev: string | null = null;
  for (const k of keys) {
    run = prev && dayKey(addDays(parseDay(prev), 1)) === k ? run + 1 : 1;
    longest = Math.max(longest, run); prev = k;
  }
  return { current, longest: Math.max(longest, current), activeDays: keys.length };
}

function Card({ title, hint, actions, children, className, i = 0 }: { title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; i?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.3) }} className={cn("card min-w-0 p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>}
            {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </motion.section>
  );
}
const btn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:text-ink disabled:opacity-50";
const btnPrimary = "inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-50";

export default function MePage() {
  const days = useTime((s) => s.days);
  const items = useTime((s) => s.items);
  const goal = useTime((s) => s.goalMinutes);
  const setGoal = useTime((s) => s.setGoal);
  const { user, configured } = useSession();
  const todayKey = dayKey();
  const today = days[todayKey]?.total ?? 0;
  const goalSeconds = goal * 60;
  const [range, setRange] = useState<7 | 30 | 0>(30);

  const st = useMemo(() => streaks(days), [days, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const last30 = useMemo<DayPoint[]>(() => {
    const now = new Date();
    return Array.from({ length: 30 }, (_, i) => { const date = addDays(now, i - 29); const key = dayKey(date); return { key, date, seconds: days[key]?.total ?? 0 }; });
  }, [days, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const allTime = useMemo(() => Object.values(days).reduce((a, d) => a + d.total, 0), [days]);
  const week = last30.slice(-7).reduce((a, d) => a + d.seconds, 0);
  const sectionTotals = useMemo(() => {
    const cutoff = range ? dayKey(addDays(new Date(), -(range - 1))) : "";
    const out: Partial<Record<Section, number>> = {};
    for (const [k, d] of Object.entries(days)) {
      if (k < cutoff) continue;
      for (const [s, n] of Object.entries(d.bySection)) out[s as Section] = (out[s as Section] ?? 0) + (n ?? 0);
    }
    return out;
  }, [days, range, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const recent = useMemo(() => Object.entries(items).map(([href, it]) => ({ href, ...it })).sort((a, b) => b.last - a.last).slice(0, 8), [items]);
  const last = useMemo(() => {
    try { const v = JSON.parse(localStorage.getItem("vani-last") ?? "null") as { title?: string; href?: string } | null; return v?.href && v.title ? { title: v.title, href: v.href } : null; } catch { return null; }
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = Math.max(0, goalSeconds - today);

  return (
    <Page>
      <PageHeader eyebrow="Your reading" title="My Atlas"
        lede={accessRequired
          ? "A quiet record of the time you spend with these teachings — your streak, what you have opened, and the passages you saved. It belongs to your account and follows you to every device where you sign in."
          : "A quiet record of the time you spend with these teachings — your streak, what you have opened, and the passages you saved. It lives on this device; signing in is optional."} />

      <AccountBar configured={configured} signedIn={!!user} name={displayName(user)} email={user?.email ?? ""} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card i={0} className="lg:col-span-1">
          <div className="flex items-center gap-5">
            <Ring value={today / goalSeconds} size={132} stroke={11}>
              <span>
                <span className="block font-display text-4xl font-semibold leading-none text-ink">{Math.floor(today / 60)}</span>
                <span className="mt-1 block text-[11px] uppercase tracking-wider text-faint">min today</span>
              </span>
            </Ring>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold text-ink">{left === 0 ? "Goal reached" : "Today"}</h2>
              <p className="mt-1 text-sm text-muted">
                {left === 0 ? <span className="inline-flex items-center gap-1"><Check className="size-4 text-accent" /> {fmtLong(today)} of attentive reading.</span>
                  : today > 0 ? <>{fmtLong(left)} to go for your daily goal.</> : <>Open any verse, talk or letter — only active reading is counted.</>}
              </p>
              <div className="mt-3 flex items-center gap-1.5" role="group" aria-label="Daily goal">
                <button type="button" aria-label="Lower daily goal by 5 minutes" disabled={goal <= 5} onClick={() => setGoal(Math.max(5, goal - 5))} className="grid size-8 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink disabled:opacity-40"><Minus className="size-3.5" /></button>
                <span className="min-w-24 text-center text-sm tabular-nums text-ink">Goal {goal} min</span>
                <button type="button" aria-label="Raise daily goal by 5 minutes" disabled={goal >= 240} onClick={() => setGoal(Math.min(240, goal - (goal % 5) + 5))} className="grid size-8 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink disabled:opacity-40"><Plus className="size-3.5" /></button>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-4">
          <Tile i={1} icon={<Flame className="size-4" />} label="Current streak" value={st.current} unit={st.current === 1 ? "day" : "days"} sub={st.current ? "in a row, a minute or more" : "read a minute today to start"} />
          <Tile i={2} icon={<Trophy className="size-4" />} label="Longest streak" value={st.longest} unit={st.longest === 1 ? "day" : "days"} sub={`${nf(st.activeDays)} reading ${st.activeDays === 1 ? "day" : "days"} in all`} />
          <Tile i={3} label="This week" value={fmtDur(week)} sub="last 7 days" />
          <Tile i={4} label="All time" value={fmtDur(allTime)} sub="of active reading" />
        </div>
      </div>

      {last && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
          <Link to={last.href} className="card group flex items-center gap-4 p-4 transition-colors hover:border-accent/60">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><BookOpen className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-accent">Continue reading</span>
              <span className="block truncate font-display text-lg text-ink">{last.title}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
          </Link>
        </motion.div>
      )}

      <Card i={5} className="mt-4" title="Your year" hint="Every day of the last twelve months; the deeper the colour, the closer to your daily goal.">
        <Heatmap days={days} goalSeconds={goalSeconds} />
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card i={6} title="Last 30 days" hint="Minutes of active reading per day.">
          <DayBars data={last30} goalSeconds={goalSeconds} />
        </Card>
        <Card i={7} title="Where the time went" hint="Reading time by part of the site."
          actions={<div className="flex rounded-full border border-line bg-surface p-0.5 text-xs" role="group" aria-label="Period">
            {([[7, "7 days"], [30, "30 days"], [0, "All time"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)} className={cn("rounded-full px-2.5 py-1 transition-colors", range === v ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}>{label}</button>
            ))}
          </div>}>
          <SectionDonut totals={sectionTotals} />
        </Card>
      </div>

      <ProgressSection />

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card i={9} title="Recently read" hint="The pages you spent time on most recently.">
          {recent.length ? (
            <ul className="-mx-2">
              {recent.map((r) => (
                <li key={r.href}>
                  <Link to={r.href} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: kindMeta(r.kind).color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{r.title}</span>
                      <span className="block text-xs text-faint">{kindMeta(r.kind).label} · {formatDistanceToNow(r.last, { addSuffix: true })}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{fmtLong(r.seconds)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyNote>Nothing yet. <Link to={to.library()} className="text-accent hover:underline">Open the scriptures</Link> or <Link to={to.lectures()} className="text-accent hover:underline">a talk</Link> and it will appear here.</EmptyNote>}
        </Card>
        <OfflineSection />
      </div>

      <SavedSection />
      <PrivacySection signedIn={!!user} />
    </Page>
  );
}

function Tile({ label, value, unit, sub, icon, i }: { label: string; value: ReactNode; unit?: string; sub?: string; icon?: ReactNode; i: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: i * 0.04 }} className="card p-4">
      <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint">{icon && <span className="text-accent">{icon}</span>}{label}</div>
      <div className="mt-1 font-display text-3xl font-semibold text-ink">{value}{unit && <span className="ml-1.5 font-sans text-sm font-normal text-muted">{unit}</span>}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </motion.div>
  );
}
const EmptyNote = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-sm text-muted">{children}</p>;

/* ------------------------------------------------------------------ account */
function AccountBar({ configured, signedIn, name, email }: { configured: boolean; signedIn: boolean; name: string; email: string }) {
  const { syncing, lastSyncAt, error } = useSyncStatus();
  const isAdmin = useAccess((s) => s.isAdmin);
  const offline = useAccess((s) => s.offline);
  const [leaving, setLeaving] = useState(false);
  if (signedIn) {
    return (
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4 text-sm">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent">{name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-ink">{name}{email && email !== name && <span className="text-faint"> · {email}</span>}</div>
          <div className="text-xs text-muted" aria-live="polite">
            {syncing ? "Syncing…" : error ? `Sync paused — ${error}` : lastSyncAt ? `Synced across your devices · ${formatDistanceToNow(lastSyncAt, { addSuffix: true })}` : "Syncing across your devices"}
            {accessRequired && <span className="text-faint"> · {isAdmin ? "Administrator" : "Member"}</span>}
          </div>
        </div>
        {accessRequired && isAdmin && <Link to="/admin/access" className={btn}><ShieldCheck className="size-4" />Manage access</Link>}
        <button type="button" className={btn} disabled={syncing} onClick={() => void syncNow({ pull: true })}><RefreshCw className={cn("size-4", syncing && "animate-spin")} />Sync now</button>
        <button type="button" className={btn} disabled={leaving} title={accessRequired ? "Signs you out and removes what was saved for reading on this device" : undefined}
          onClick={() => { setLeaving(true); void signOut().finally(() => setLeaving(false)); }}><LogOut className="size-4" />{leaving ? "Signing out…" : "Sign out"}</button>
      </div>
    );
  }
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-accent-soft/40 px-4 py-3 text-sm text-muted">
      <ShieldCheck className="size-4 shrink-0 text-accent" />
      {accessRequired ? (
        // the locked site only shows this page without a session when the device is offline
        <span className="min-w-0 flex-1">{offline ? "You are offline: this is what is saved on this device. It syncs with your account when the connection is back." : "Your session has ended — sign in again to sync with your account."}</span>
      ) : configured ? (
        <>
          <span className="min-w-0 flex-1">Everything here is saved on this device only. <span className="text-ink">Sign in to keep it across devices</span> — optional, and nothing changes if you don't.</span>
          <Link to="/login" className={btnPrimary}>Sign in</Link>
        </>
      ) : (
        <span className="min-w-0 flex-1">Everything here is saved on this device only — no account needed. Optional sign-in, to keep it across devices, has not been switched on for this site yet.</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ progress */
function ProgressSection() {
  const books = useProgress((s) => s.books);
  const manifest = useManifest();
  const m = manifest.data;
  const n = (k: string) => books[k]?.length ?? 0;
  const started = Object.keys(books).filter((k) => k.startsWith("p:") && books[k].length).map((k) => k.slice(2));
  const rows: { key: string; title: string; href: string; read: number; total?: number; unit: string; extra?: string; color: string }[] = [
    ...VERSE_BOOKS.map((b) => {
      const info = m?.verseBooks.find((v) => v.book === b);
      return { key: b, title: info?.title ?? BOOK_TITLES[b], href: to.book(b), read: n(`v:${b}`), total: info?.verses, unit: "verses",
        extra: `${nf(n(`c:${b}`))}${info ? ` of ${nf(info.divisions)}` : ""} ${b === "ISO" || b === "NOI" ? "overview" : "chapters"} opened`, color: "var(--c-verses)" };
    }),
    { key: "lectures", title: "Talks & conversations", href: to.lectures(), read: n("lectures"), total: m?.counts.lectures, unit: "talks", color: "var(--c-lectures)" },
    { key: "letters", title: "Letters", href: to.letters(), read: n("letters"), total: m?.counts.letters, unit: "letters", color: "var(--c-letters)" },
    ...started.map((code) => {
      const info = m?.proseBooks.find((p) => p.code === code);
      return { key: `p:${code}`, title: info?.title ?? code, href: to.proseBook(code), read: n(`p:${code}`), total: info?.chapters, unit: "chapters", color: "var(--c-books)" };
    }),
  ];
  return (
    <Card i={8} className="mt-4" title="How far you have read" hint="Counted when you spend a few attentive seconds on a verse, chapter, talk or letter."
      actions={!started.length ? <Link to={to.proseBooks()} className={btn}>Start a book<ArrowRight className="size-4" /></Link> : undefined}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => {
          const read = r.total ? Math.min(r.read, r.total) : r.read;
          const frac = r.total ? read / r.total : 0;
          const pct = !r.total ? "–" : frac > 0 && frac < 0.01 ? "<1%" : `${Math.floor(frac * 100)}%`;
          return (
            <Link key={r.key} to={r.href} className="flex items-center gap-3.5 rounded-2xl border border-line bg-bg/40 p-3.5 transition-colors hover:border-accent/60">
              <Ring value={frac} size={60} stroke={6} color={r.color}><span className="text-[13px] font-semibold tabular-nums text-ink">{pct}</span></Ring>
              <span className="min-w-0">
                <span className="block truncate font-display text-base text-ink">{r.title}</span>
                <span className="block text-xs tabular-nums text-muted">{nf(read)}{r.total ? ` of ${nf(r.total)}` : ""} {r.unit}</span>
                {r.extra && <span className="block truncate text-xs tabular-nums text-faint">{r.extra}</span>}
              </span>
            </Link>
          );
        })}
      </div>
      {manifest.isError && <p className="mt-3 text-xs text-faint">Totals appear once the corpus index has been generated.</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ offline books */
function OfflineSection() {
  const [meta, setMeta] = useState<Partial<Record<OfflineBook, OfflineInfo>>>(() => readOfflineMeta());
  const [busy, setBusy] = useState<{ book: OfflineBook; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const supported = offlineSupported();
  const save = async (book: OfflineBook) => {
    setError(null); setBusy({ book, done: 0, total: 1 });
    const ctl = new AbortController(); abort.current = ctl;
    try { await saveBookOffline(book, (done, total) => setBusy({ book, done, total }), ctl.signal); setMeta(readOfflineMeta()); }
    catch (e) { if (!ctl.signal.aborted) setError(`${BOOK_TITLES[book]} could not be saved: ${(e as Error).message}`); }
    finally { setBusy(null); }
  };
  const remove = async (book: OfflineBook) => { await removeBookOffline(book); setMeta(readOfflineMeta()); };
  return (
    <Card i={10} title="Read offline" hint="Pages you open are kept for offline reading automatically (the most recent ~300). The three short scriptures can be saved whole.">
      {!supported ? <EmptyNote><WifiOff className="mx-auto mb-2 size-5 text-faint" />This browser does not offer offline storage here.</EmptyNote> : (
        <ul className="space-y-2.5">
          {OFFLINE_BOOKS.map((book) => {
            const info = meta[book]; const working = busy?.book === book;
            const pct = working && busy ? Math.round((busy.done / Math.max(busy.total, 1)) * 100) : 0;
            return (
              <li key={book} className="rounded-2xl border border-line bg-bg/40 p-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                    <div className="truncate font-display text-base text-ink">{BOOK_TITLES[book]}</div>
                    <div className="text-xs tabular-nums text-muted" aria-live="polite">
                      {working && busy ? `Saving… ${nf(busy.done)} of ${nf(busy.total)} files`
                        : info ? <span className="inline-flex items-center gap-1"><Check className="size-3.5 text-accent" />Saved · {nf(info.files)} files · {fmtBytes(info.bytes)} · {format(info.savedAt, "d MMM yyyy")}</span>
                        : "Not saved on this device"}
                    </div>
                  </div>
                  {working ? <button type="button" className={btn} onClick={() => abort.current?.abort()}>Cancel</button>
                    : info ? <><button type="button" className={btn} disabled={!!busy} onClick={() => void save(book)}><RefreshCw className="size-4" />Update</button><button type="button" className={btn} disabled={!!busy} aria-label={`Remove ${BOOK_TITLES[book]} from this device`} onClick={() => void remove(book)}><Trash2 className="size-4" /></button></>
                    : <button type="button" className={btn} disabled={!!busy} onClick={() => void save(book)}><Download className="size-4" />Save this book for offline</button>}
                </div>
                {working && <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-accent-soft" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Saving ${BOOK_TITLES[book]}`}><div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="mt-3 text-sm text-muted" role="alert">{error}</p>}
      {!import.meta.env.PROD && supported && <p className="mt-3 text-xs text-faint">Offline reading is active on the published site; in development the files are saved but not served offline.</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ bookmarks & notes */
function SavedSection() {
  const items = useSaved((s) => s.items);
  const remove = useSaved((s) => s.remove);
  const setNote = useSaved((s) => s.setNote);
  const [kind, setKind] = useState<string>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  const kinds = useMemo(() => { const c = new Map<string, number>(); items.forEach((i) => c.set(i.kind, (c.get(i.kind) ?? 0) + 1)); return [...c.entries()].sort((a, b) => b[1] - a[1]); }, [items]);
  const shown = useMemo(() => (kind === "all" ? items : kind === "notes" ? items.filter((i) => i.note) : items.filter((i) => i.kind === kind)), [items, kind]);
  const notes = items.filter((i) => i.note).length;
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), source: location.origin, items }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `vani-atlas-bookmarks-${dayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const chip = (id: string, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={kind === id} onClick={() => { setKind(id); setLimit(30); }}
      className={cn("rounded-full border px-3 py-1 text-xs transition-colors", kind === id ? "border-accent/50 bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:text-ink")}>
      {label} <span className="tabular-nums opacity-70">{nf(n)}</span>
    </button>
  );
  return (
    <Card i={11} className="mt-4" title="Bookmarks & notes" hint="Saved with the bookmark button on any verse, talk, letter or chapter."
      actions={<button type="button" className={btn} disabled={!items.length} onClick={exportJson}><Download className="size-4" />Export JSON</button>}>
      {!items.length ? <EmptyNote>No bookmarks yet. Use <span className="text-ink">Save</span> on any page, and add a note if something strikes you.</EmptyNote> : (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter bookmarks">
            {chip("all", "All", items.length)}
            {kinds.map(([k, n]) => chip(k, kindMeta(k).plural, n))}
            {notes > 0 && chip("notes", "With notes", notes)}
          </div>
          <ul className="divide-y divide-line">
            {shown.slice(0, limit).map((it) => <SavedRow key={`${it.kind}:${it.id}`} it={it} editing={editing === `${it.kind}:${it.id}`}
              onEdit={(on) => setEditing(on ? `${it.kind}:${it.id}` : null)} onNote={(t) => setNote(it.kind, it.id, t)} onRemove={() => remove(it.kind, it.id)} />)}
          </ul>
          {!shown.length && <EmptyNote>Nothing in this filter.</EmptyNote>}
          {shown.length > limit && <button type="button" className={cn(btn, "mt-3")} onClick={() => setLimit(limit + 50)}>Show more ({nf(shown.length - limit)} left)</button>}
        </>
      )}
    </Card>
  );
}
function SavedRow({ it, editing, onEdit, onNote, onRemove }: { it: SavedItem; editing: boolean; onEdit: (on: boolean) => void; onNote: (t: string) => void; onRemove: () => void }) {
  const meta = kindMeta(it.kind);
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: meta.color }} />
        <div className="min-w-0 flex-1">
          <Link to={it.href} className="block truncate text-ink hover:text-accent">{it.title}</Link>
          <div className="text-xs text-faint">{meta.label} · saved {format(it.savedAt, "d MMM yyyy")}</div>
          {editing ? (
            <div className="mt-2">
              <textarea autoFocus rows={3} maxLength={4000} value={it.note ?? ""} onChange={(e) => onNote(e.target.value)} aria-label={`Note on ${it.title}`} placeholder="What struck you here?"
                className="w-full resize-y rounded-xl border border-line bg-bg p-2.5 font-serif text-[15px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent" />
              <div className="mt-1.5 flex gap-2">
                <button type="button" className={btnPrimary} onClick={() => onEdit(false)}>Done</button>
                {it.note && <button type="button" className={btn} onClick={() => { onNote(""); onEdit(false); }}>Delete note</button>}
              </div>
            </div>
          ) : it.note && <p className="mt-1.5 whitespace-pre-wrap border-l-2 border-accent/50 pl-3 font-serif text-[15px] leading-relaxed text-muted">{it.note}</p>}
        </div>
        {!editing && <button type="button" onClick={() => onEdit(true)} aria-label={it.note ? `Edit note on ${it.title}` : `Add a note to ${it.title}`} title={it.note ? "Edit note" : "Add a note"} className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink"><Pencil className="size-4" /></button>}
        <button type="button" onClick={onRemove} aria-label={`Remove bookmark: ${it.title}`} title="Remove bookmark" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink"><Trash2 className="size-4" /></button>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ privacy */
function PrivacySection({ signedIn }: { signedIn: boolean }) {
  const [step, setStep] = useState<"idle" | "confirm" | "working" | "done">("idle");
  const [note, setNote] = useState<string | null>(null);
  const wipe = async () => {
    setStep("working");
    const res = await deleteAllData();
    setNote(res.remote === "failed" ? `This device was cleared, but the account could not be reached (${res.error ?? "unknown error"}). Try again when you are online.`
      : res.remote === "deleted" ? "Cleared on this device and in your account. Other devices you use keep their own copy until you delete it there too."
      : "Cleared on this device.");
    setStep("done");
  };
  return (
    <Card i={12} className="mt-4" title="Your data, plainly">
      <div className="grid grid-cols-1 gap-4 text-sm text-muted md:grid-cols-[1fr_auto] md:items-end">
        <ul className="max-w-3xl list-disc space-y-1.5 pl-5">
          <li><span className="text-ink">What is recorded:</span> seconds of active reading per day and per part of the site, which verses, chapters, talks and letters you opened, the last page you read, and your bookmarks and notes.</li>
          <li><span className="text-ink">What is not:</span> no advertising or analytics trackers, no keystrokes, no scroll positions, nothing while the tab is hidden or you are idle for a minute.</li>
          <li><span className="text-ink">Where it lives:</span> in this browser's own storage. {signedIn ? "Because you are signed in, a copy is kept in your private account so your other devices can show it; only you can read it." : "Nothing is sent anywhere unless you choose to sign in."}</li>
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          {step === "confirm" ? (
            <>
              <span className="text-ink">Delete all reading history, bookmarks and notes{signedIn ? " here and in your account" : ""}?</span>
              <button type="button" onClick={() => void wipe()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-letters px-4 text-sm font-semibold text-bg"><Trash2 className="size-4" />Delete everything</button>
              <button type="button" className={btn} onClick={() => setStep("idle")}>Keep it</button>
            </>
          ) : <button type="button" className={btn} disabled={step === "working"} onClick={() => { setNote(null); setStep("confirm"); }}><Trash2 className="size-4" />{step === "working" ? "Deleting…" : "Delete my data"}</button>}
        </div>
      </div>
      {note && <p className="mt-3 text-sm text-ink" role="status">{note}</p>}
    </Card>
  );
}
