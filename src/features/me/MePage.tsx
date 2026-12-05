/**
 * /me — "My Atlas": reading time, streak, bookmarks and notes, progress, offline books, and the reader's own data.
 * On the locked site the reader is always signed in here and everything syncs to the account; on a copy of the
 * site without sign-in it works from this device alone.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowRight, BookOpen, Check, Download, Flame, LogOut, Minus, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, Trophy, Undo2, WifiOff } from "lucide-react";
import { Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useManifest } from "@/lib/data";
import { BOOK_TITLES, fmtDate, to } from "@/lib/refs";
import { KgNotice } from "@/features/kg/KgNotice";
import { useHighlights } from "@/features/highlights/store";
import { Ring } from "./Ring";
import { DayBars, Heatmap, SectionBars, type DayPoint } from "./charts";
import { fmtBytes, offlineSupported, OFFLINE_BOOKS, readOfflineMeta, removeBookOffline, saveBookOffline, type OfflineBook, type OfflineInfo } from "./offline";
import { addDays, dayKey, fmtDur, fmtLong, kindMeta, SAVED_GROUPS, useProgress, useSaved, useTime, type SavedGroup, type SavedItem, type Section } from "./store";
import { dateOfId, places, readLast, streaks, tidyTitle, totals } from "./stats";
import { buildExport, downloadJson, summarise } from "./mydata";
import { accessRequired, signOut, useAccess } from "./access";
import { displayName, useSession } from "./supabase";
import { deleteAllData, syncNow, useSyncStatus, type DeleteResult } from "./sync";

const VERSE_BOOKS = ["BG", "SB", "CC", "ISO", "NOI"] as const;
/** Buttons of this page: the shared look, and a full 44 px target on phones (design rule R12). */
const BTN = "btn btn-sm max-sm:h-11 max-sm:px-4";
const ICON_BTN = "grid size-8 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink max-sm:size-11";

function Card({ title, hint, actions, children, className, i = 0 }: { title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; i?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.3) }} className={cn("card min-w-0 p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="h-card">{title}</h2>}
            {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </motion.section>
  );
}
const EmptyNote = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-sm text-muted">{children}</p>;
const unit = (n: number, one: string, many: string) => <span className="ml-1.5 font-sans text-sm font-normal text-muted">{n === 1 ? one : many}</span>;

export default function MePage() {
  const days = useTime((s) => s.days);
  const items = useTime((s) => s.items);
  const goal = useTime((s) => s.goalMinutes);
  const setGoal = useTime((s) => s.setGoal);
  const { user, configured } = useSession();
  const todayKey = dayKey();
  const goalSeconds = goal * 60;
  const [range, setRange] = useState<7 | 30 | 0>(30);

  // todayKey keeps the figures right when the page stays open past midnight
  const st = useMemo(() => streaks(days), [days, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = useMemo(() => totals(days), [days, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = t.today;
  const last30 = useMemo<DayPoint[]>(() => {
    const now = new Date();
    return Array.from({ length: 30 }, (_, i) => { const date = addDays(now, i - 29); const key = dayKey(date); return { key, date, seconds: days[key]?.total ?? 0 }; });
  }, [days, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const sectionTotals = useMemo(() => {
    const cutoff = range ? dayKey(addDays(new Date(), -(range - 1))) : "";
    const out: Partial<Record<Section, number>> = {};
    for (const [k, d] of Object.entries(days)) {
      if (k < cutoff) continue;
      for (const [s, n] of Object.entries(d.bySection)) out[s as Section] = (out[s as Section] ?? 0) + (n ?? 0);
    }
    return out;
  }, [days, range, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const recent = useMemo(() => places(items).slice(0, 8), [items]);
  const last = useMemo(() => readLast(), [items]); // eslint-disable-line react-hooks/exhaustive-deps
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
          <div className="flex items-center gap-5 max-[400px]:gap-4">
            <Ring value={today / goalSeconds} size={124} stroke={10}>
              <span>
                <span className="block font-display text-4xl font-semibold leading-none text-ink">{Math.floor(today / 60)}</span>
                <span className="label mt-1 block">min today</span>
              </span>
            </Ring>
            <div className="min-w-0">
              <h2 className="h-card">{left === 0 ? "Goal reached" : "Today"}</h2>
              <p className="mt-1 text-sm text-muted">
                {left === 0 ? <span className="inline-flex items-center gap-1"><Check className="size-4 shrink-0 text-accent" /> {fmtLong(today)} of attentive reading.</span>
                  : today > 0 ? <>{fmtLong(left)} to go for your daily goal.</> : <>Open any verse, talk or letter — only active reading is counted.</>}
              </p>
              <div className="mt-3 flex items-center gap-1" role="group" aria-label="Daily goal">
                <button type="button" aria-label="Lower the daily goal by 5 minutes" disabled={goal <= 5} onClick={() => setGoal(Math.max(5, goal - 5))} className="btn btn-icon btn-sm max-sm:size-11"><Minus className="size-3.5" /></button>
                <span className="min-w-[5.5rem] text-center text-sm tabular-nums text-ink" aria-live="polite">Goal {goal} min</span>
                <button type="button" aria-label="Raise the daily goal by 5 minutes" disabled={goal >= 240} onClick={() => setGoal(Math.min(240, goal - (goal % 5) + 5))} className="btn btn-icon btn-sm max-sm:size-11"><Plus className="size-3.5" /></button>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2 lg:grid-cols-4">
          <Stat icon={<Flame />} label="Current streak" value={<>{nf(st.current)}{unit(st.current, "day", "days")}</>}
            sub={st.current ? (st.todayCounts ? "in a row, today included" : "in a row — read a minute today to keep it") : "read a minute today to start"} />
          <Stat icon={<Trophy />} label="Longest streak" value={<>{nf(st.longest)}{unit(st.longest, "day", "days")}</>}
            sub={`${nf(st.activeDays)} reading ${st.activeDays === 1 ? "day" : "days"} in all`} />
          <Stat label="This week" value={fmtDur(t.week)} sub={t.lastWeek ? `since Monday · last week ${fmtDur(t.lastWeek)}` : "since Monday"} />
          <Stat label="All time" value={fmtDur(t.allTime)} sub={t.firstDay ? `since ${fmtDate(t.firstDay)}` : "of active reading"} />
        </div>
      </div>

      {last && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
          <Link to={last.href} className="card group flex items-center gap-4 p-4 transition-colors hover:border-accent/60">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><BookOpen className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block">Continue reading</span>
              <span className="block truncate font-display text-lg text-ink">{last.title}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
          </Link>
        </motion.div>
      )}

      <Card i={5} className="mt-4" title="Your year" hint="Each square is a day; the deeper the colour, the closer you came to your daily goal.">
        <Heatmap days={days} goalMinutes={goal} />
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card i={6} title="Last 30 days" hint="Minutes of active reading per day.">
          <DayBars data={last30} goalSeconds={goalSeconds} />
        </Card>
        <Card i={7} title="Where the time went" hint="Reading time by part of the site."
          actions={<div className="flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5" role="group" aria-label="Period">
            {([[7, "7 days"], [30, "30 days"], [0, "All time"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)}
                className={cn("tab !px-3 !py-1 text-xs max-sm:min-h-11", range === v && "is-active")}>{label}</button>
            ))}
          </div>}>
          <SectionBars totals={sectionTotals} empty={range === 7 ? "No reading in the last 7 days yet." : range === 30 ? "No reading in the last 30 days yet." : "No reading recorded yet."} />
        </Card>
      </div>

      <ProgressSection />

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card i={9} title="Recently read" hint="The pages you spent time on most recently.">
          {recent.length ? (
            <ul className="-mx-2">
              {recent.map((r) => {
                const meta = kindMeta(r.kind, r.href);
                const when = dateOfId(r.kind, r.href);
                return (
                  <li key={r.href}>
                    <Link to={r.href} className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised">
                      <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: meta.color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{r.title}</span>
                        <span className="block truncate text-xs text-faint">{meta.label}{when && !r.title.includes(when) ? ` · ${when}` : ""} · {formatDistanceToNow(r.last, { addSuffix: true })}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">{fmtLong(r.seconds)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyNote>Nothing yet. <Link to={to.library()} className="text-accent hover:underline">Open the scriptures</Link> or <Link to={to.lectures()} className="text-accent hover:underline">a talk</Link> and it will appear here.</EmptyNote>}
        </Card>
        <OfflineSection />
      </div>

      <SavedSection />
      <PrivacySection signedIn={!!user} account={user ? displayName(user) : null} />
    </Page>
  );
}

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
        {accessRequired && isAdmin && <Link to="/admin/access" className={BTN}><ShieldCheck className="size-4" />Manage access</Link>}
        <button type="button" className={BTN} disabled={syncing} onClick={() => void syncNow({ pull: true })}><RefreshCw className={cn("size-4", syncing && "animate-spin")} />Sync now</button>
        <button type="button" className={BTN} disabled={leaving} title={accessRequired ? "Signs you out and removes what was saved for reading on this device" : undefined}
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
          <Link to="/login" className="btn btn-primary btn-sm max-sm:h-11">Sign in</Link>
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
    { key: "lectures", title: "Talks", href: to.lectures(), read: n("lectures"), total: m?.counts.lectures, unit: "talks", color: "var(--c-lectures)" },
    { key: "letters", title: "Letters", href: to.letters(), read: n("letters"), total: m?.counts.letters, unit: "letters", color: "var(--c-letters)" },
    ...started.map((code) => {
      const info = m?.proseBooks.find((p) => p.code === code);
      return { key: `p:${code}`, title: info?.title ?? code, href: to.proseBook(code), read: n(`p:${code}`), total: info?.chapters, unit: "chapters", color: "var(--c-books)" };
    }),
  ];
  return (
    <Card i={8} className="mt-4" title="How far you have read" hint="Counted when you spend a few attentive seconds on a verse, chapter, talk or letter."
      actions={!started.length ? <Link to={to.proseBooks()} className={BTN}>Start a book<ArrowRight className="size-4" /></Link> : undefined}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => {
          const read = r.total ? Math.min(r.read, r.total) : r.read;
          const frac = r.total ? read / r.total : 0;
          const pct = !r.total ? "–" : frac > 0 && frac < 0.01 ? "<1%" : `${Math.floor(frac * 100)}%`;
          return (
            <Link key={r.key} to={r.href} className="flex items-center gap-3.5 rounded-2xl border border-line bg-bg/40 p-3.5 transition-colors hover:border-accent/60">
              <Ring value={frac} size={56} stroke={6} color={r.color}><span className="text-[13px] font-semibold tabular-nums text-ink">{pct}</span></Ring>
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
                  {working ? <button type="button" className={BTN} onClick={() => abort.current?.abort()}>Cancel</button>
                    : info ? <><button type="button" className={BTN} disabled={!!busy} onClick={() => void save(book)}><RefreshCw className="size-4" />Update</button><button type="button" className={cn(BTN, "btn-icon max-sm:w-11 max-sm:px-0")} disabled={!!busy} aria-label={`Remove ${BOOK_TITLES[book]} from this device`} title="Remove from this device" onClick={() => void remove(book)}><Trash2 className="size-4" /></button></>
                    : <button type="button" className={BTN} disabled={!!busy} onClick={() => void save(book)}><Download className="size-4" />Save for offline</button>}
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
type SavedFilter = "all" | "notes" | SavedGroup;
function SavedSection() {
  const items = useSaved((s) => s.items);
  const remove = useSaved((s) => s.remove);
  const restore = useSaved((s) => s.restore);
  const setNote = useSaved((s) => s.setNote);
  const [filter, setFilter] = useState<SavedFilter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  const [undo, setUndo] = useState<SavedItem | null>(null);
  // the filters follow one fixed order (store.SAVED_GROUPS); only groups that hold something are offered
  const groups = useMemo(() => {
    const c = new Map<SavedGroup, number>();
    items.forEach((i) => { const g = kindMeta(i.kind, i.href).group; c.set(g, (c.get(g) ?? 0) + 1); });
    return SAVED_GROUPS.filter((g) => c.has(g.id)).map((g) => ({ ...g, n: c.get(g.id) ?? 0 }));
  }, [items]);
  const notes = items.filter((i) => i.note).length;
  // a filter whose last item was removed falls back to everything
  useEffect(() => {
    if (filter === "all" || (filter === "notes" ? notes > 0 : groups.some((g) => g.id === filter))) return;
    setFilter("all");
  }, [filter, groups, notes]);
  useEffect(() => { if (!undo) return; const t = window.setTimeout(() => setUndo(null), 9000); return () => window.clearTimeout(t); }, [undo]);
  const shown = useMemo(() => (filter === "all" ? items : filter === "notes" ? items.filter((i) => i.note) : items.filter((i) => kindMeta(i.kind, i.href).group === filter)), [items, filter]);
  const visible = shown.slice(0, limit);
  const anyKg = visible.some((i) => kindMeta(i.kind, i.href).kg);
  const exportJson = () => downloadJson(`vani-atlas-bookmarks-${dayKey()}.json`, {
    exportedAt: new Date().toISOString(), source: location.origin,
    items: items.map((i) => ({ kind: i.kind, id: i.id, title: i.title, href: i.href, savedAt: new Date(i.savedAt).toISOString(), note: i.note ?? null })),
  });
  const chip = (id: SavedFilter, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(30); }}
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors max-sm:min-h-11 max-sm:px-3.5",
        filter === id ? "border-accent/40 bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:text-ink")}>
      {label} <span className="tabular-nums opacity-70">{nf(n)}</span>
    </button>
  );
  return (
    <Card i={11} className="mt-4" title="Bookmarks & notes" hint="Saved with the bookmark button on any verse, chapter, talk, letter or song."
      actions={<button type="button" className={BTN} disabled={!items.length} onClick={exportJson}><Download className="size-4" />Export bookmarks</button>}>
      {undo && (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-raised/60 px-3 py-2 text-sm text-muted">
          <span className="min-w-0 flex-1 truncate">Removed “{tidyTitle(undo.title).head}”.</span>
          <button type="button" className={BTN} onClick={() => { restore(undo); setUndo(null); }}><Undo2 className="size-4" />Undo</button>
        </div>
      )}
      {!items.length ? <EmptyNote>No bookmarks yet. Use <span className="text-ink">Save</span> on any page, and add a note if something strikes you.</EmptyNote> : (
        <>
          <div className="scrollbar-thin -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" role="group" aria-label="Show bookmarks of one kind">
            {chip("all", "All", items.length)}
            {groups.map((g) => chip(g.id, g.label, g.n))}
            {notes > 0 && chip("notes", "With notes", notes)}
          </div>
          {anyKg && <KgNotice compact className="mb-2" />}
          <ul className="divide-y divide-line">
            {visible.map((it) => <SavedRow key={`${it.kind}:${it.id}`} it={it} editing={editing === `${it.kind}:${it.id}`}
              onEdit={(on) => setEditing(on ? `${it.kind}:${it.id}` : null)} onNote={(text) => setNote(it.kind, it.id, text)}
              onRemove={() => { remove(it.kind, it.id); setUndo(it); }} />)}
          </ul>
          {!shown.length && <EmptyNote>Nothing in this filter.</EmptyNote>}
          {shown.length > limit && <button type="button" className={cn(BTN, "mt-3")} onClick={() => setLimit(limit + 50)}>Show more ({nf(shown.length - limit)} left)</button>}
        </>
      )}
    </Card>
  );
}
function SavedRow({ it, editing, onEdit, onNote, onRemove }: { it: SavedItem; editing: boolean; onEdit: (on: boolean) => void; onNote: (t: string) => void; onRemove: () => void }) {
  const meta = kindMeta(it.kind, it.href);
  const { head, tail } = tidyTitle(it.title);
  const when = dateOfId(it.kind, it.id);
  const plain = tail ? `${head} — ${tail}` : head;
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: meta.color }} />
        <div className="min-w-0 flex-1">
          <Link to={it.href} className="group block">
            <span className="line-clamp-2 text-ink group-hover:text-accent">{head}{tail && <span className="text-muted"> — {tail}</span>}</span>
            <span className="block text-xs text-faint">{meta.label}{when && !it.title.includes(when) ? ` · ${when}` : ""} · saved {format(it.savedAt, "d MMM yyyy")}</span>
          </Link>
          {editing ? (
            <div className="mt-2">
              <textarea autoFocus rows={3} maxLength={4000} value={it.note ?? ""} onChange={(e) => onNote(e.target.value)} aria-label={`Note on ${plain}`} placeholder="What struck you here?"
                onKeyDown={(e) => { if (e.key === "Escape") onEdit(false); }}
                className="w-full resize-y rounded-xl border border-line bg-bg p-2.5 font-serif text-[15px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent" />
              <div className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-sm max-sm:h-11" onClick={() => onEdit(false)}>Done</button>
                {it.note && <button type="button" className={BTN} onClick={() => { onNote(""); onEdit(false); }}>Delete note</button>}
              </div>
            </div>
          ) : it.note && <p className="mt-1.5 whitespace-pre-wrap border-l-2 border-accent/50 pl-3 font-serif text-[15px] leading-relaxed text-muted">{it.note}</p>}
        </div>
        {/* on a phone the two 44 px buttons stand one above the other, so the title keeps most of the line */}
        <div className="flex shrink-0 items-center gap-1 max-sm:-my-1.5 max-sm:flex-col max-sm:gap-0">
          {!editing && <button type="button" onClick={() => onEdit(true)} aria-label={it.note ? `Edit note on ${plain}` : `Add a note to ${plain}`} title={it.note ? "Edit note" : "Add a note"} className={ICON_BTN}><Pencil className="size-4" /></button>}
          <button type="button" onClick={onRemove} aria-label={`Remove bookmark: ${plain}`} title="Remove bookmark" className={ICON_BTN}><Trash2 className="size-4" /></button>
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ privacy */
const RESULT: Record<DeleteResult["remote"], (error?: string) => string> = {
  deleted: () => "Deleted, on this device and in your account. Other devices keep what they hold until they next sync.",
  skipped: () => "Deleted from this device.",
  partial: (e) => `Everything but your highlights was deleted, here and in your account. The highlights could not be deleted from the account${e ? ` (${e})` : ""} and are still here; try again when you are online.`,
  failed: (e) => `Nothing was deleted: the account could not be reached${e ? ` (${e})` : ""}. Try again when you are online.`,
};
function PrivacySection({ signedIn, account }: { signedIn: boolean; account: string | null }) {
  const [step, setStep] = useState<"idle" | "confirm" | "working" | "done">("idle");
  const [note, setNote] = useState<string | null>(null);
  // what is held right now: re-read whenever one of the stores changes
  const days = useTime((s) => s.days); const saved = useSaved((s) => s.items); const books = useProgress((s) => s.books); const hl = useHighlights((s) => s.items);
  const sum = useMemo(() => summarise(), [days, saved, books, hl, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const wipe = async () => {
    setStep("working");
    const res = await deleteAllData();
    setNote(RESULT[res.remote](res.error));
    setStep("done");
  };
  const held = [
    sum.days ? `${nf(sum.days)} reading ${sum.days === 1 ? "day" : "days"} (${fmtLong(sum.seconds)})` : null,
    sum.opened ? `${nf(sum.opened)} ${sum.opened === 1 ? "text" : "texts"} opened` : null,
    sum.bookmarks ? `${nf(sum.bookmarks)} ${sum.bookmarks === 1 ? "bookmark" : "bookmarks"}${sum.notes ? ` (${nf(sum.notes)} with notes)` : ""}` : null,
    sum.highlights ? `${nf(sum.highlights)} ${sum.highlights === 1 ? "highlight" : "highlights"}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <Card i={12} className="mt-4" title="Your data, plainly">
      <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-muted">
        <li><span className="text-ink">What is recorded:</span> seconds of active reading per day and per part of the site, which verses, chapters, talks and letters you opened, the last page you read and the place you reached in a chapter or talk, your bookmarks, notes and highlights.</li>
        <li><span className="text-ink">What is not:</span> no advertising or analytics trackers, no keystrokes, nothing while the tab is hidden or you are idle for a minute.</li>
        <li><span className="text-ink">Where it lives:</span> in this browser's own storage. {signedIn ? "Because you are signed in, a copy is kept in your private account so your other devices can show it; only you can read it." : "Nothing is sent anywhere unless you choose to sign in."}</li>
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
        {step === "confirm" ? (
          <>
            <p className="basis-full text-ink">Delete your reading time, what you opened, bookmarks, notes and highlights{signedIn ? ", here and in your account" : " from this device"}? The look of the site and books saved for offline stay.</p>
            <button type="button" onClick={() => void wipe()} className="btn btn-sm border-danger/40 bg-danger/12 text-danger shadow-none hover:border-danger/70 hover:bg-danger/20 max-sm:h-11"><Trash2 className="size-4" />Delete everything</button>
            <button type="button" className={BTN} onClick={() => setStep("idle")}>Keep it</button>
          </>
        ) : (
          <>
            <span className="mr-auto min-w-0 basis-full text-xs text-faint sm:basis-auto">{sum.empty ? "Nothing about your reading is held on this device." : `On this device now: ${held || "the last places you read"}.`}</span>
            <button type="button" className={BTN} disabled={sum.empty} onClick={() => downloadJson(`vani-atlas-my-data-${dayKey()}.json`, buildExport(account))}><Download className="size-4" />Export my data</button>
            <button type="button" className={BTN} disabled={step === "working" || sum.empty} onClick={() => { setNote(null); setStep("confirm"); }}><Trash2 className="size-4" />{step === "working" ? "Deleting…" : "Delete my data"}</button>
          </>
        )}
      </div>
      {note && <p className="mt-3 text-sm text-ink" role="status">{note}</p>}
    </Card>
  );
}
