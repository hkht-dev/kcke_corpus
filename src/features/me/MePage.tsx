/**
 * /me — "My Atlas": reading time, streak, progress and what to read next, bookmarks and notes, highlights, offline
 * books, and the reader's own data. On the locked site the reader is always signed in here and everything syncs to
 * the account; on a copy of the site without sign-in it works from this device alone.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { format, formatDistanceToNow } from "date-fns";
import { ArrowRight, BookOpen, Check, Download, Flame, LogOut, Minus, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, Trophy, Undo2, WifiOff } from "lucide-react";
import { Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl, useManifest, useVerseChapter, useVerseToc } from "@/lib/data";
import { BOOK_TITLES, fmtDate, to, verseLabel } from "@/lib/refs";
import type { LectureStub, VerseBook, VerseStub } from "@/lib/types";
import { kgTo, useKgGone, type KgGone } from "@/lib/kg";
import { figureOf, hasFiguresFile, useFiguresFile } from "@/features/provenance/figures";
import { KgNotice } from "@/features/kg/KgNotice";
import { hlHref, isAiHighlight, useHighlights, type Highlight } from "@/features/highlights/store";
import { syncHighlights, useHlSync } from "@/features/highlights/sync";
import { ensureStyle } from "@/features/highlights/paint";
import { Ring } from "./Ring";
import { DayBars, Heatmap, SectionBars, type DayPoint } from "./charts";
import { clearKept, deviceStorage, fmtBytes, KEPT_MAX, offlineSupported, OFFLINE_BOOKS, readOfflineMeta, removeBookOffline, saveBookOffline, verifyOffline, type DeviceStorage, type OfflineBook, type OfflineInfo } from "./offline";
import { addDays, dayKey, DEVICE_TRACES, fmtDur, fmtLeft, fmtLong, kindMeta, SAVED_GROUPS, SECTION_META, savedKey, useProgress, useSaved, useTime, useTodayKey, type DayTime, type SavedGroup, type SavedItem, type Section } from "./store";
import { dateOfId, places, readLast, streaks, tidyTitle, totals } from "./stats";
import { buildExport, downloadJson, summarise } from "./mydata";
import { Backup } from "./Backup";
import { accessRequired, canLeave, deleteMyAccount, signOut, useAccess } from "./access";
import { displayName, useSession } from "./supabase";
import { deleteAllData, syncNow, useSyncStatus, type DeleteResult } from "./sync";
import { ContinueElsewhere } from "@/features/plans/Continue";   // plans (U9): the place left on another device

const VERSE_BOOKS = ["BG", "SB", "CC", "ISO", "NOI"] as const satisfies readonly VerseBook[];
/** Buttons of this page: the shared look, and a full 44 px target on phones (design rule R12). */
const BTN = "btn btn-sm max-sm:h-11 max-sm:px-4";
const ICON_BTN = "grid size-8 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink max-sm:size-11";
/** A small round link or filter among its peers (the jumps under the title, the bookmark filters): one look on the page. */
const CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors max-sm:min-h-11 max-sm:px-3.5";
const CHIP_IDLE = "border-line bg-surface text-muted hover:text-ink";
const NONE: string[] = [];
/** "1 day" · "3 days" */
const pl = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;
/** "a", "a and b", "a, b and c" */
const joinList = (a: string[]) => (a.length <= 1 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

function Card({ id, title, hint, actions, children, className, i = 0 }: { id?: string; title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; i?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section id={id} aria-labelledby={id && title ? `${id}-title` : undefined}
      initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.3) }}
      className={cn("card min-w-0 scroll-mt-20 p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            {/* focusable from script only: where focus goes when the row it was on disappears */}
            {title && <h2 id={id ? `${id}-title` : undefined} tabIndex={-1} className="h-card">{title}</h2>}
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

/** The parts of the page, in page order: a row of jumps under the title, so that a long page on a phone is one tap deep. */
const JUMPS: [id: string, label: string][] = [
  ["today", "Today"], ["year", "Year"], ["start", "Start reading"], ["progress", "Progress"], ["recent", "Recently read"], ["offline", "Offline"],
  ["bookmarks", "Bookmarks"], ["highlights", "Highlights"], ["data", "Your data"],
];

export default function MePage() {
  const days = useTime((s) => s.days);
  const items = useTime((s) => s.items);
  const goal = useTime((s) => s.goalMinutes);
  const setGoal = useTime((s) => s.setGoal);
  const opened = useProgress((s) => s.books);
  const { user, configured } = useSession();
  // moves on at midnight by itself (the tracker's clock, store.ts useToday), so the figures change with no touch (A7b-18)
  const todayKey = useTodayKey();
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
  // time read is counted in whole minutes done, time to go is rounded up: the two always add up to the goal (store.ts)
  const left = Math.max(0, goalSeconds - today);
  // nothing read at all: one card that says where to begin, instead of three empty charts and seven rings at 0 %
  const fresh = t.allTime === 0 && !Object.keys(items).length && !Object.values(opened).some((l) => l?.length);
  const parts = JUMPS.map(([id]) => id).filter((id) => (fresh ? id !== "progress" && id !== "recent" : id !== "start"));

  return (
    <Page>
      <PageHeader eyebrow="Your reading" title="My Atlas"
        lede={accessRequired
          ? "A quiet record of the time you spend with these teachings — your streak, what you have opened, and the passages you saved. It belongs to your account and follows you to every device where you sign in."
          : "A quiet record of the time you spend with these teachings — your streak, what you have opened, and the passages you saved. It lives on this device; signing in is optional."} />

      <nav aria-label="Parts of this page" className="scrollbar-thin -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {JUMPS.filter(([id]) => parts.includes(id)).map(([id, label]) => <a key={id} href={`#${id}`} className={cn(CHIP, CHIP_IDLE)}>{label}</a>)}
      </nav>

      <AccountBar configured={configured} signedIn={!!user} name={displayName(user)} email={user?.email ?? ""} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card id="today" i={0} className="lg:col-span-1">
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
                  : today > 0 ? <>{fmtLeft(left)} to go for your daily goal.</> : <>Open any verse, talk or letter — only active reading is counted.</>}
              </p>
            </div>
          </div>
          {/* the goal has a row of its own: beside the ring it ran past the card on a phone */}
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3" role="group" aria-label="Daily goal">
            <span className="label" aria-hidden="true">Daily goal</span>
            <span className="flex items-center gap-1">
              <button type="button" aria-label="Lower the daily goal by 5 minutes" disabled={goal <= 5} onClick={() => setGoal(Math.max(5, goal - 5))} className="btn btn-icon btn-sm max-sm:size-11"><Minus className="size-3.5" /></button>
              <span className="min-w-[4.5rem] text-center text-sm tabular-nums text-ink" aria-live="polite"><span className="sr-only">Daily goal </span>{goal} min</span>
              <button type="button" aria-label="Raise the daily goal by 5 minutes" disabled={goal >= 240} onClick={() => setGoal(Math.min(240, goal - (goal % 5) + 5))} className="btn btn-icon btn-sm max-sm:size-11"><Plus className="size-3.5" /></button>
            </span>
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

      <WeekCard />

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

      <ContinueElsewhere className="mt-4" />{/* plans (U9): "You stopped on your Mac …", only when that is newer than anything read here */}
      <Card id="year" i={5} className="mt-4" title="Your year" hint="Each square is a day; the deeper the colour, the closer you came to your daily goal.">
        <Heatmap days={days} goalMinutes={goal} />
      </Card>

      {fresh ? (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <StartCard />
          <OfflineSection />
        </div>
      ) : (
        <>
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
            <Card id="recent" i={9} title="Recently read" hint="The pages you spent time on most recently.">
              {recent.length ? (
                <ul className="-mx-2">
                  {recent.map((r) => {
                    const meta = kindMeta(r.kind, r.href);
                    const when = dateOfId(r.kind, r.href);
                    return (
                      <li key={r.href}>
                        <Link to={r.resume ?? r.href} className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised">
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
        </>
      )}

      <SavedSection />
      <HighlightsSection />
      <PrivacySection signedIn={!!user} account={user ? displayName(user) : null} />
    </Page>
  );
}

/* ------------------------------------------------------------------ nothing read yet */
const STARTS: { href: string; label: string; sub: string; color: string }[] = [
  { href: to.book("BG"), label: BOOK_TITLES.BG ?? "Bhagavad-gītā As It Is", sub: "Verse by verse, with translation and purport", color: "var(--c-verses)" },
  { href: to.lectures(), label: "Talks", sub: "Lectures, walks and conversations · 1966–1977", color: "var(--c-lectures)" },
  { href: to.letters(), label: "Letters", sub: "Letters of Śrīla Prabhupāda · 1947–1977", color: "var(--c-letters)" },
  { href: to.proseBooks(), label: "Books", sub: "The books in prose, chapter by chapter", color: "var(--c-books)" },
];
function StartCard() {
  return (
    <Card id="start" i={6} title="Nothing read yet" hint="Your time, streak, progress and recent pages fill in as you read. Only active reading is counted.">
      <ul className="-mx-2">
        {STARTS.map((s) => (
          <li key={s.href}>
            <Link to={s.href} className="group flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised">
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink group-hover:text-accent">{s.label}</span>
                <span className="block truncate text-xs text-faint">{s.sub}</span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ account */
type Problem = "offline" | "unreachable" | "refused" | "other";
/** What a failed sync means for the reader, in two plain cases and two less common ones; the message itself stays technical. */
function problemOf(error: string | null, online: boolean): Problem | null {
  if (!online) return "offline";
  if (!error) return null;
  if (/failed to fetch|networkerror|load failed|network request failed|fetch failed|err_(network|internet|connection)|timed? ?out|aborted/i.test(error)) return "unreachable";
  if (/jwt|token|\b40[13]\b|42501|pgrst30\d|permission|not allowed|forbidden|row-level security|policy|unauthori[sz]ed/i.test(error)) return "refused";
  return "other";
}
const PROBLEM: Record<Problem, string> = {
  offline: "Not synced — this device is offline",
  unreachable: "Not synced — your account could not be reached",
  refused: "Not synced — your account did not accept the last changes",
  other: "Not synced — the last attempt did not go through",
};
function useOnline(): boolean {
  const [on, setOn] = useState(() => typeof navigator === "undefined" || navigator.onLine !== false);
  useEffect(() => {
    const up = () => setOn(true); const down = () => setOn(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return on;
}
/** What this device holds that the account does not have yet (the stores' own lists of unsent changes). */
function usePending(): string[] {
  const saved = useSaved((s) => s.dirty.length + s.removed.length);
  const progress = useProgress((s) => s.dirty.length);
  const days = useTime((s) => s.dirtyDays.length);
  const goal = useTime((s) => s.goalDirty);
  const hl = useHighlights((s) => Object.keys(s.dirty).length + Object.keys(s.removed).length);
  return [
    saved ? pl(saved, "change to your bookmarks and notes", "changes to your bookmarks and notes") : "",
    hl ? pl(hl, "change to your highlights", "changes to your highlights") : "",
    days ? `the reading time of ${pl(days, "day", "days")}` : "",
    progress ? "the list of texts you opened" : "",
    goal ? "your daily goal" : "",
  ].filter(Boolean);
}
/** Sync is not getting through right now (signed in only): the page then says what waits, and marks it. */
function useSyncPaused(signedIn: boolean): { problem: Problem | null; technical: string } {
  const { syncing, error } = useSyncStatus();
  const hl = useHlSync();
  const gateOffline = useAccess((s) => s.offline);
  const online = useOnline();
  if (!signedIn || syncing) return { problem: null, technical: "" };
  return { problem: problemOf(error ?? hl.error, online && !gateOffline), technical: [error, hl.error].filter(Boolean).join(" · ") };
}

function AccountBar({ configured, signedIn, name, email }: { configured: boolean; signedIn: boolean; name: string; email: string }) {
  const { syncing, lastSyncAt } = useSyncStatus();
  const hlSyncing = useHlSync((s) => s.syncing);
  const isAdmin = useAccess((s) => s.isAdmin);
  const offline = useAccess((s) => s.offline);
  const { problem, technical } = useSyncPaused(signedIn);
  const waiting = usePending();
  const [leaving, setLeaving] = useState(false);
  if (signedIn) {
    const status = syncing ? "Syncing…" : problem ? PROBLEM[problem]
      : lastSyncAt ? `Synced across your devices · ${formatDistanceToNow(lastSyncAt, { addSuffix: true })}` : "Syncing across your devices";
    return (
      <section aria-label="Your account" className="card mb-4 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent">{name.slice(0, 1).toUpperCase()}</span>
          {/* the text keeps at least 12rem: on a phone the buttons go to the next row instead of squeezing the name */}
          <div className="min-w-[12rem] flex-1">
            <div className="truncate text-ink">{name}{email && email !== name && <span className="text-faint"> · {email}</span>}</div>
            <div className="text-xs text-muted" aria-live="polite" title={problem && technical ? `What the account said: ${technical}` : undefined}>
              {status}{accessRequired && <span className="text-faint"> · {isAdmin ? "Administrator" : "Member"}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
            {accessRequired && isAdmin && <Link to={to.admin()} className={BTN}><ShieldCheck className="size-4" />Manage access</Link>}
            {/* both syncs: bookmarks, time and progress, and the highlights (their own sync, listed on this page too) */}
            <button type="button" className={BTN} disabled={syncing || hlSyncing} onClick={() => { void syncNow({ pull: true }); void syncHighlights({ pull: true }); }}><RefreshCw className={cn("size-4", (syncing || hlSyncing) && "animate-spin")} />Sync now</button>
            <button type="button" className={BTN} disabled={leaving} title={accessRequired ? "Signs you out and removes what was saved for reading on this device" : undefined}
              onClick={() => { setLeaving(true); void signOut().finally(() => setLeaving(false)); }}><LogOut className="size-4" />{leaving ? "Signing out…" : "Sign out"}</button>
          </div>
        </div>
        {problem && (
          <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
            {waiting.length > 0 && <><span className="text-ink">Not yet in your account:</span> {joinList(waiting)}. </>}
            {problem === "offline" ? "Nothing is lost: it is kept on this device and sent to your account when the connection is back."
              : problem === "refused" ? "Nothing is lost: it is kept on this device and sent again at the next sync. If this goes on, sign out and sign in again."
              : "Nothing is lost: it is kept on this device and sent again at the next sync."}
          </p>
        )}
      </section>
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
          <Link to={to.login()} className="btn btn-primary btn-sm max-sm:h-11">Sign in</Link>
        </>
      ) : (
        <span className="min-w-0 flex-1">Everything here is saved on this device only — no account needed. Optional sign-in, to keep it across devices, has not been switched on for this site yet.</span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ progress */
/** "Bg. 2.13", "Bg. 1.16–18" (a verse file that holds several verses), "Īśo Invocation" */
function stubLabel(v: VerseStub): string {
  const base = verseLabel(v.id);
  if (!/\d/.test(v.label)) return `${base.replace(/\s*\d+$/, "")} ${v.label}`;
  return base.replace(/\d+$/, v.label.split(".").pop() ?? "");
}
/** The progress entry of a verse id ("BG_2_13" → "2_13") and the chapter it belongs to ("2_13" → "BG_2"). */
const entryOf = (book: string, id: string) => id.slice(book.length + 1);
const divisionOf = (book: string, entry: string) => { const i = entry.lastIndexOf("_"); return i > 0 ? `${book}_${entry.slice(0, i)}` : book; };

/**
 * What to read next in a scripture already begun: the first verse, in the order of the book, not yet opened
 * ("Next unread"), and a strip of the chapters (or cantos), each bar filled by the share of its verses read.
 */
function BookPlan({ book, read }: { book: VerseBook; read: string[] }) {
  const toc = useVerseToc(book);
  const plan = useMemo(() => {
    const tc = toc.data;
    if (!tc) return null;
    const per = new Map<string, number>();
    for (const e of new Set(read)) { const k = divisionOf(book, e); per.set(k, (per.get(k) ?? 0) + 1); }
    const divs = tc.groups.flatMap((g) => g.divisions.map((d) => ({ key: d.key, group: g.label, chapter: d.chapter, total: d.count, read: Math.min(per.get(d.key) ?? 0, d.count) })));
    const next = divs.find((d) => d.read < d.total) ?? null;
    // one bar per chapter when there are 5 to 70 of them, else one per canto or līlā when there are at least 5 (design rule R11)
    let bars: { key: string; label: string; read: number; total: number }[] = [];
    let by = "";
    if (divs.length >= 5 && divs.length <= 70) {
      const many = tc.groups.length > 1;
      bars = divs.map((d) => ({ key: d.key, label: many ? `${d.group} · Chapter ${d.chapter}` : `Chapter ${d.chapter}`, read: d.read, total: d.total }));
      by = "chapter";
    } else if (tc.groups.length >= 5) {
      bars = tc.groups.map((g) => {
        const own = divs.filter((d) => g.divisions.some((x) => x.key === d.key));
        return { key: g.key, label: g.label, read: own.reduce((a, d) => a + d.read, 0), total: own.reduce((a, d) => a + d.total, 0) };
      });
      by = tc.groups[0]?.label.split(" ")[0]?.toLowerCase() ?? "part";
    }
    return { next, bars, by };
  }, [toc.data, read, book]);
  const ch = useVerseChapter(plan?.next?.key);
  const nextVerse = useMemo(() => {
    if (!ch.data || ch.data.key !== plan?.next?.key) return null;
    const have = new Set(read);
    return ch.data.verses.find((v) => !have.has(entryOf(book, v.id))) ?? null;
  }, [ch.data, plan, read, book]);

  if (!plan) return <span aria-hidden className="block h-8" />;
  const begun = plan.bars.filter((b) => b.read > 0);
  const summary = plan.bars.length
    ? `Verses read by ${plan.by}: ${begun.map((b) => `${b.label}, ${b.read === b.total ? `all ${nf(b.total)}` : `${nf(b.read)} of ${nf(b.total)}`}`).join("; ")}${begun.length < plan.bars.length ? `; ${pl(plan.bars.length - begun.length, `other ${plan.by}`, `other ${plan.by}s`)} not begun` : ""}.`
    : "";
  return (
    <div className="mt-2.5 space-y-2">
      {plan.bars.length > 0 && (
        <div>
          <div role="img" aria-label={summary} className="flex h-4 items-end gap-px">
            {plan.bars.map((b) => (
              <span key={b.key} title={`${b.label}: ${nf(b.read)} of ${nf(b.total)} verses`}
                className="relative h-full min-w-0 flex-1 overflow-hidden rounded-[2px] bg-[color-mix(in_oklab,var(--c-verses)_16%,transparent)]">
                {/* linear; a part begun keeps at least 2 px so that it shows */}
                {b.read > 0 && <span className="absolute inset-x-0 bottom-0 bg-[var(--c-verses)]" style={{ height: `max(2px, ${(b.read / Math.max(b.total, 1)) * 100}%)` }} />}
              </span>
            ))}
          </div>
          <p className="mt-1 text-xs tabular-nums text-faint">By {plan.by}, the share of its verses read · {nf(begun.length)} of {pl(plan.bars.length, plan.by, `${plan.by}s`)} begun</p>
        </div>
      )}
      {!plan.next ? <p className="text-sm text-muted">Every verse read.</p>
        : nextVerse ? (
          <Link to={to.verse(nextVerse.id)} className="inline-flex min-h-8 items-center gap-1 text-sm font-medium text-accent hover:underline max-sm:min-h-11">
            Next unread: {stubLabel(nextVerse)}<ArrowRight aria-hidden className="size-3.5" />
          </Link>
        ) : <span aria-hidden className="block h-8" />}
    </div>
  );
}

/**
 * The talks read, counted the way the talks list and the home page count them: recordings (figures.json "talks", 3,705),
 * a recording the source keeps in two transcript files (`dupOf` on the second) counted once — not the 3,854 files of
 * manifest counts.lectures. The progress set holds the files opened, so the list of talks is read (only once a talk has
 * been read; the talks list shares the same cached file) to fold the second file onto the first. Until it arrives the
 * files opened stand in (at most one too many per recording read in both files); on an index without figures.json the
 * files are counted and called so.
 */
function useTalkProgress(ids: string[], m: ReturnType<typeof useManifest>["data"]) {
  const has = hasFiguresFile(m);
  const figures = useFiguresFile(has);
  const recordings = figureOf(figures.data, "talks");
  const list = useQuery({ queryKey: ["index", "lectures.json"], queryFn: () => getJSON<LectureStub[]>(indexUrl("lectures.json")),
    enabled: ids.length > 0 && recordings != null, staleTime: Infinity, gcTime: 30 * 60_000 });
  const waiting = !m || (has && figures.isLoading);
  return useMemo(() => {
    if (waiting) return { read: ids.length, total: undefined, files: false };            // a dash for a moment, never the other figure
    if (recordings == null) return { read: ids.length, total: m?.counts.lectures, files: true };
    if (!list.data) return { read: ids.length, total: recordings, files: false };          // the files opened: at most a twin too many
    const first = new Map<string, string>();
    for (const l of list.data) if (l.dupOf) first.set(l.id, l.dupOf);
    return { read: new Set(ids.map((id) => first.get(id) ?? id)).size, total: recordings, files: false };
  }, [ids, list.data, recordings, m, waiting]);
}

function ProgressSection() {
  const books = useProgress((s) => s.books);
  const manifest = useManifest();
  const m = manifest.data;
  const n = (k: string) => books[k]?.length ?? 0;
  const talks = useTalkProgress(books.lectures ?? NONE, m);
  const started = Object.keys(books).filter((k) => k.startsWith("p:") && books[k].length).map((k) => k.slice(2));
  const rows: { key: string; title: string; href: string; read: number; total?: number; unit: string; extra?: string; color: string; book?: VerseBook }[] = [
    ...VERSE_BOOKS.map((b) => {
      const info = m?.verseBooks.find((v) => v.book === b);
      return { key: b, book: b, title: info?.title ?? BOOK_TITLES[b], href: to.book(b), read: n(`v:${b}`), total: info?.verses, unit: "verses",
        extra: `${nf(n(`c:${b}`))}${info ? ` of ${nf(info.divisions)}` : ""} ${b === "ISO" || b === "NOI" ? "overview" : "chapters"} opened`, color: "var(--c-verses)" };
    }),
    { key: "lectures", title: "Talks", href: to.lectures(), read: talks.read, total: talks.total, unit: talks.files ? "talk files" : "talks",
      extra: talks.files ? undefined : "Recordings: two files of one talk count once", color: "var(--c-lectures)" },
    { key: "letters", title: "Letters", href: to.letters(), read: n("letters"), total: m?.counts.letters, unit: "letters", color: "var(--c-letters)" },
    // songs are recorded since me-data's pass (progress set `songs`, song ids as in /songs/<id>)
    { key: "songs", title: "Songs", href: to.songs(), read: n("songs"), total: m?.counts.songs, unit: "songs", color: "var(--c-songs)" },
    ...started.map((code) => {
      const info = m?.proseBooks.find((p) => p.code === code);
      return { key: `p:${code}`, title: info?.title ?? code, href: to.proseBook(code), read: n(`p:${code}`), total: info?.chapters, unit: "chapters", color: "var(--c-books)" };
    }),
  ];
  return (
    <Card id="progress" i={8} className="mt-4" title="How far you have read" hint="A text counts as read after ten seconds of attention: a verse on its own page, in its chapter (the seconds are shared among the verses on the screen) or in the side panel; a chapter, talk, letter or song. In a scripture you have begun, the next verse not yet read is one tap away."
      actions={!started.length ? <Link to={to.proseBooks()} className={BTN}>Start a book<ArrowRight className="size-4" /></Link> : undefined}>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => {
          const read = r.total ? Math.min(r.read, r.total) : r.read;
          const frac = r.total ? read / r.total : 0;
          const pct = !r.total ? "–" : frac > 0 && frac < 0.01 ? "<1%" : `${Math.floor(frac * 100)}%`;
          return (
            <li key={r.key} className="min-w-0 rounded-2xl border border-line bg-bg/40 p-3.5 transition-colors hover:border-accent/60">
              <Link to={r.href} className="flex items-center gap-3.5">
                <Ring value={frac} size={56} stroke={6} color={r.color}><span className="text-[13px] font-semibold tabular-nums text-ink">{pct}</span></Ring>
                <span className="min-w-0">
                  <span className="block truncate font-display text-base text-ink">{r.title}</span>
                  <span className="block text-xs tabular-nums text-muted">{nf(read)}{r.total ? ` of ${nf(r.total)}` : ""} {r.unit}</span>
                  {r.extra && <span className="block truncate text-xs tabular-nums text-faint">{r.extra}</span>}
                </span>
              </Link>
              {r.book && r.read > 0 && <BookPlan book={r.book} read={books[`v:${r.book}`] ?? NONE} />}
            </li>
          );
        })}
      </ul>
      {manifest.isError && <p className="mt-3 text-xs text-faint">Totals appear once the corpus index has been generated.</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ offline books */
function OfflineSection() {
  // the note in this browser says which books were saved; until the caches themselves have been looked at, a saved book
  // is shown as "checking" — the browser may have dropped a cache since (storage pressure, "clear site data")
  const [meta, setMeta] = useState<Partial<Record<OfflineBook, OfflineInfo>>>(() => readOfflineMeta());
  const [verified, setVerified] = useState(false);
  const [device, setDevice] = useState<DeviceStorage | null>(null);
  const [busy, setBusy] = useState<{ book: OfflineBook; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const supported = offlineSupported();
  const look = useRef<() => void>(() => undefined);
  look.current = () => {
    if (busy) return; // a book being saved has a cache but no note yet: look again when it is done
    void verifyOffline().then((m) => { setMeta(m); setVerified(true); }, () => setVerified(true));
    void deviceStorage().then(setDevice, () => undefined);
  };
  useEffect(() => {
    look.current();
    const again = () => { if (document.visibilityState === "visible") look.current(); };
    document.addEventListener("visibilitychange", again);
    return () => { document.removeEventListener("visibilitychange", again); abort.current?.abort(); };
  }, []);
  const save = async (book: OfflineBook) => {
    setError(null); setBusy({ book, done: 0, total: 1 });
    const ctl = new AbortController(); abort.current = ctl;
    try { await saveBookOffline(book, (done, total) => setBusy({ book, done, total }), ctl.signal); setMeta(readOfflineMeta()); }
    catch (e) { if (!ctl.signal.aborted) setError(`${BOOK_TITLES[book]} could not be saved: ${(e as Error).message}`); }
    finally { setBusy(null); void deviceStorage().then(setDevice, () => undefined); }
  };
  const remove = async (book: OfflineBook) => { await removeBookOffline(book); setMeta(readOfflineMeta()); void deviceStorage().then(setDevice, () => undefined); };
  // "Clear": the texts, lists and search files kept from reading go; the app itself and the books saved above stay
  const [clearing, setClearing] = useState<"idle" | "working" | "done">("idle");
  const clearNote = useRef<HTMLSpanElement>(null);
  const clear = async () => {
    setClearing("working");
    try { await clearKept(); } finally {
      const d = await deviceStorage().catch(() => null);
      if (d) setDevice(d);
      setClearing("done");
      requestAnimationFrame(() => clearNote.current?.focus()); // the button is gone: focus goes to the sentence that replaced it
    }
  };
  const kept = device?.keptPages ?? null; const used = device?.usage ?? null;
  return (
    <Card id="offline" i={10} title="Read offline" hint={`Pages you open are kept for offline reading automatically (the most recent ${nf(KEPT_MAX)}). The three short scriptures can be saved whole.`}>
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
                        : info && !verified ? "Checking this device…"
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
      {supported && (kept !== null || used !== null) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
          <p className="min-w-0 flex-1 basis-full sm:basis-auto">
            {kept !== null && <>On this device now: <span className="tabular-nums text-ink">{pl(kept, "text", "texts")}</span> you opened, kept for offline reading. </>}
            {used !== null && <>This site uses <span className="tabular-nums text-ink">{fmtBytes(used)}</span> of the browser&rsquo;s storage here.</>}
          </p>
          {clearing === "done" && !kept ? (
            <span ref={clearNote} tabIndex={-1} role="status" className="inline-flex items-center gap-1 outline-none"><Check className="size-3.5 text-accent" />Cleared. The books saved above stay.</span>
          ) : kept ? (
            <button type="button" className={BTN} disabled={clearing === "working" || !!busy}
              aria-label={`Clear the ${pl(kept, "text", "texts")} kept for offline reading`} title="Removes the texts kept from your reading; the books saved above stay"
              onClick={() => void clear()}><Trash2 className="size-4" />{clearing === "working" ? "Clearing…" : "Clear"}</button>
          ) : null}
        </div>
      )}
      {!import.meta.env.PROD && supported && <p className="mt-3 text-xs text-faint">Offline reading is active on the published site; in development the files are saved but not served offline.</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ bookmarks & notes */
type SavedFilter = "all" | "notes" | SavedGroup;
function SavedSection() {
  const items = useSaved((s) => s.items);
  const dirty = useSaved((s) => s.dirty);
  const remove = useSaved((s) => s.remove);
  const restore = useSaved((s) => s.restore);
  const setNote = useSaved((s) => s.setNote);
  const { user } = useSession();
  const { problem } = useSyncPaused(!!user);
  const [filter, setFilter] = useState<SavedFilter>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  // the bookmark just removed and the place it had in the list (focus goes back there when "Undo" expires)
  const [undo, setUndo] = useState<{ item: SavedItem; at: number } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const undoBtn = useRef<HTMLButtonElement>(null);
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
  /** keyboard focus to the row now at `at` (the one that took the removed row's place), else the last row, else the heading */
  const focusRow = (at: number) => {
    const rows = list.current ? [...list.current.querySelectorAll<HTMLElement>(":scope > li a")] : [];
    (rows[Math.min(at, rows.length - 1)] ?? document.getElementById("bookmarks-title"))?.focus();
  };
  // a removal offers "Undo" for 9 seconds, and puts the keyboard on it; when it goes, the keyboard goes back to the list
  useEffect(() => {
    if (!undo) return;
    undoBtn.current?.focus({ preventScroll: true });
    const t = window.setTimeout(() => {
      const had = document.activeElement === undoBtn.current;
      setUndo(null);
      if (had) requestAnimationFrame(() => focusRow(undo.at));
    }, 9000);
    return () => window.clearTimeout(t);
  }, [undo]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => (filter === "all" ? items : filter === "notes" ? items.filter((i) => i.note) : items.filter((i) => kindMeta(i.kind, i.href).group === filter)), [items, filter]);
  const visible = shown.slice(0, limit);
  const anyKg = visible.some((i) => kindMeta(i.kind, i.href).kg);
  // what became of a saved knowledge entry whose id a later build no longer has (gone.json) — read only when one is saved
  const hasKg = useMemo(() => items.some((i) => kindMeta(i.kind, i.href).kg), [items]);
  const gone = useKgGone(hasKg).data;
  const exportJson = () => downloadJson(`vani-atlas-bookmarks-${dayKey()}.json`, {
    exportedAt: new Date().toISOString(), source: location.origin,
    items: items.map((i) => ({ kind: i.kind, id: i.id, title: i.title, href: i.href, savedAt: new Date(i.savedAt).toISOString(), note: i.note ?? null })),
  });
  const undoIt = () => {
    if (!undo) return;
    const key = savedKey(undo.item.kind, undo.item.id);
    restore(undo.item); setUndo(null);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`li[data-key="${CSS.escape(key)}"] a`)?.focus());
  };
  const chip = (id: SavedFilter, label: string, n: number) => (
    <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(30); }}
      className={cn(CHIP, filter === id ? "border-accent/40 bg-accent-soft text-accent" : CHIP_IDLE)}>
      {label} <span className="tabular-nums opacity-70">{nf(n)}</span>
    </button>
  );
  return (
    <Card id="bookmarks" i={11} className="mt-4" title="Bookmarks & notes" hint="Saved with the bookmark button on any verse, chapter, talk, letter or song."
      actions={<button type="button" className={BTN} disabled={!items.length} onClick={exportJson}><Download className="size-4" />Export bookmarks</button>}>
      {undo && (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-raised/60 px-3 py-2 text-sm text-muted">
          <span className="min-w-0 flex-1 truncate">Removed “{tidyTitle(undo.item.title).head}”.</span>
          <button ref={undoBtn} type="button" className={BTN} onClick={undoIt}><Undo2 className="size-4" />Undo</button>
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
          <ul ref={list} className="divide-y divide-line">
            {visible.map((it, at) => {
              const key = savedKey(it.kind, it.id);
              return <SavedRow key={key} it={it} fate={kindMeta(it.kind, it.href).kg ? fateOf(gone, it.id) : null} editing={editing === key} waiting={!!problem && dirty.includes(key)}
                onEdit={(on) => setEditing(on ? key : null)} onNote={(text) => setNote(it.kind, it.id, text)}
                onRemove={() => { remove(it.kind, it.id); setUndo({ item: it, at }); }} />;
            })}
          </ul>
          {!shown.length && <EmptyNote>Nothing in this filter.</EmptyNote>}
          {shown.length > limit && <button type="button" className={cn(BTN, "mt-3")} onClick={() => setLimit(limit + 50)}>Show more ({nf(shown.length - limit)} left)</button>}
        </>
      )}
    </Card>
  );
}
/**
 * What became of a saved knowledge-layer entry (request A10e-04): its id under `ids` of kg/gone.json — withdrawn, or
 * replaced by another — or under `reassigned`: the id still exists but now stands for another item. A catalogue entry is
 * saved as "<catalogue>:<id>", so the id after the prefix is looked up too.
 */
type Fate = { left: KgGone["ids"][string] } | { since: string };
function fateOf(g: KgGone | undefined, savedId: string): Fate | null {
  if (!g) return null;
  const ids = [savedId];
  const colon = savedId.indexOf(":");
  if (colon > 0) ids.push(savedId.slice(colon + 1));
  for (const id of ids) {
    const left = g.ids && Object.prototype.hasOwnProperty.call(g.ids, id) ? g.ids[id] : undefined;
    if (left && typeof left.gone === "string") return { left };
    const moved = g.reassigned && Object.prototype.hasOwnProperty.call(g.reassigned, id) ? g.reassigned[id] : undefined;
    if (moved && typeof moved.since === "string") return { since: moved.since };
  }
  return null;
}
function FateNote({ fate, title }: { fate: Fate; title: string }) {
  if ("since" in fate) return <p className="mt-1 text-xs text-muted">This entry changed on {fmtDate(fate.since)}: it may now show another item.</p>;
  const { left } = fate;
  const next = typeof left.replacedBy === "string" && left.replacedBy ? left.replacedBy : null;
  const label = typeof left.label === "string" && left.label.trim() ? left.label.trim() : null;
  return (
    <p className="mt-1 text-xs text-muted">
      {next ? "Replaced" : "Withdrawn from the knowledge layer"} on {fmtDate(left.gone)}
      {next && left.kind === "concept" ? <> · <Link to={kgTo.concept(next)} className="text-accent underline">open the entry that took its place</Link></> : next ? " by another entry" : ""}
      {label && label !== title && <span className="text-faint"> · last recorded as “{label}” (AI-extracted, pending review)</span>}
    </p>
  );
}
function SavedRow({ it, fate, editing, waiting, onEdit, onNote, onRemove }: { it: SavedItem; fate: Fate | null; editing: boolean; waiting: boolean; onEdit: (on: boolean) => void; onNote: (t: string) => void; onRemove: () => void }) {
  const meta = kindMeta(it.kind, it.href);
  const { head, tail } = tidyTitle(it.title);
  const when = dateOfId(it.kind, it.id);
  const plain = tail ? `${head} — ${tail}` : head;
  const pencil = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  // the note editor closed (Esc, Done, Delete note) while the keyboard was in it: back to this row's pencil.
  // Not when another row's editor opened — that one has the keyboard now.
  useEffect(() => {
    if (wasEditing.current && !editing && (!document.activeElement || document.activeElement === document.body)) pencil.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  return (
    <li className="py-3" data-key={savedKey(it.kind, it.id)}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: meta.color }} />
        <div className="min-w-0 flex-1">
          <Link to={it.href} className="group block">
            <span className="line-clamp-2 text-ink group-hover:text-accent">{head}{tail && <span className="text-muted"> — {tail}</span>}</span>
            <span className="block text-xs text-faint">{meta.label}{when && !it.title.includes(when) ? ` · ${when}` : ""} · saved {format(it.savedAt, "d MMM yyyy")}{waiting && <span className="text-muted"> · not yet in your account</span>}</span>
          </Link>
          {fate && <FateNote fate={fate} title={head} />}
          {editing ? (
            <div className="mt-2">
              <textarea autoFocus rows={3} maxLength={4000} value={it.note ?? ""} onChange={(e) => onNote(e.target.value)} aria-label={`Note on ${plain}`} placeholder="What struck you here?"
                onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onEdit(false); } }}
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
          {!editing && <button ref={pencil} type="button" onClick={() => onEdit(true)} aria-label={it.note ? `Edit note on ${plain}` : `Add a note to ${plain}`} title={it.note ? "Edit note" : "Add a note"} className={ICON_BTN}><Pencil className="size-4" /></button>}
          <button type="button" onClick={onRemove} aria-label={`Remove bookmark: ${plain}`} title="Remove bookmark" className={ICON_BTN}><Trash2 className="size-4" /></button>
        </div>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ last week */
/**
 * "Last week" (finding A7b-39), made on this device from what the stores already hold — no e-mail and no server:
 * Monday to Sunday before the current week, in the reader's own time zone.
 */
function weekSummary(days: Record<string, DayTime>, saved: SavedItem[], hl: Highlight[], now = new Date()) {
  const monday = addDays(now, -((now.getDay() + 6) % 7) - 7);
  const next = addDays(monday, 7);
  const timeIn = (from: Date, to: Date) => {
    const a = dayKey(from), b = dayKey(to);
    let seconds = 0, read = 0; const by: Partial<Record<Section, number>> = {};
    for (const [k, d] of Object.entries(days)) {
      if (k < a || k >= b) continue;
      if (d.total > 0) { seconds += d.total; read++; }
      for (const [s, n] of Object.entries(d.bySection)) by[s as Section] = (by[s as Section] ?? 0) + (n ?? 0);
    }
    return { seconds, read, by };
  };
  const week = timeIn(monday, next);
  const inWeek = (t: number) => t >= monday.getTime() && t < next.getTime();
  const top = (Object.entries(week.by) as [Section, number][]).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
  return {
    monday, sunday: addDays(monday, 6), seconds: week.seconds, read: week.read, top,
    marked: hl.filter((h) => inWeek(h.createdAt)).length, saved: saved.filter((s) => inWeek(s.savedAt)).length,
    before: timeIn(addDays(monday, -7), monday).seconds,
  };
}
function WeekCard() {
  const days = useTime((s) => s.days);
  const saved = useSaved((s) => s.items);
  const hl = useHighlights((s) => s.items);
  const todayKey = useTodayKey();
  const w = useMemo(() => weekSummary(days, saved, hl), [days, saved, hl, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w.seconds && !w.marked && !w.saved) return null;
  const parts = [
    w.seconds ? `${fmtLong(w.seconds)} of reading on ${pl(w.read, "day", "days")}` : "",
    w.top ? `most time in ${SECTION_META[w.top].label}` : "",
    w.marked ? pl(w.marked, "new highlight", "new highlights") : "",
    w.saved ? pl(w.saved, "new bookmark", "new bookmarks") : "",
  ].filter(Boolean);
  return (
    <Card id="week" i={4} className="mt-4" title="Last week" hint={`${format(w.monday, "EEEE d MMM")} to ${format(w.sunday, "EEEE d MMM yyyy")}`}>
      <p className="text-sm text-ink">{parts.join(" · ")}.</p>
      {w.before > 0 && <p className="mt-1 text-xs text-muted">The week before: {fmtLong(w.before)}.</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ highlights & notes */
/**
 * A highlight made on AI-extracted text (the knowledge layer). Such text is never shown as a passage of the work it
 * is about without the notice (CLAUDE.md rule 7). The highlights store marks these itself (`kind: "kg"`, finding
 * A7b-01; older entries are marked when read back), so this asks it.
 */
function aiHighlight(h: Highlight): boolean {
  return isAiHighlight(h);
}
function HighlightsSection() {
  const items = useHighlights((s) => s.items);
  const dirty = useHighlights((s) => s.dirty);
  const { user } = useSession();
  const { problem } = useSyncPaused(!!user);
  useEffect(() => { ensureStyle(); }, []);
  const pages = useMemo(() => new Set(items.map((h) => h.path)).size, [items]);
  const withNote = useMemo(() => items.filter((h) => h.note.trim()).length, [items]);
  // counted as the library page counts them: passages of the source apart from AI-extracted study notes (rule 7)
  const nKg = useMemo(() => items.filter(aiHighlight).length, [items]);
  const latest = useMemo(() => [...items].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3), [items]);
  const what = `${pl(items.length - nKg, "passage", "passages")}${nKg ? ` and ${pl(nKg, "study note", "study notes")}` : ""}`;
  return (
    <Card id="highlights" i={12} className="mt-4" title="Highlights & notes"
      hint={items.length ? `${what} marked on ${pl(pages, "page", "pages")}${withNote ? ` · ${nf(withNote)} with a note of yours` : ""}. The latest:` : "Passages you mark on a reading page, with your private notes."}
      actions={items.length ? <Link to={to.highlights()} className={BTN}>All highlights &amp; notes<ArrowRight className="size-4" /></Link> : undefined}>
      {!items.length ? (
        <EmptyNote>Nothing marked yet. Select a few words on any verse, talk or letter and choose a colour. <Link to={to.highlights()} className="text-accent hover:underline">How highlights work</Link></EmptyNote>
      ) : (
        <ul className="divide-y divide-line">
          {latest.map((h) => {
            const ai = aiHighlight(h);
            return (
              <li key={h.id} className="py-3">
                {/* the whole entry opens the page at the passage, which is shown marked there */}
                <Link to={hlHref(h)} state={{ vaniHl: h.id }} className="group block rounded-xl">
                  <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-faint">
                    <span className="font-medium text-muted group-hover:text-accent">{h.title || h.path}</span>
                    <span>{format(h.createdAt, "d MMM yyyy")}</span>
                    {problem && h.id in dirty && <span className="text-muted">not yet in your account</span>}
                  </span>
                  {/* a passage of the source is set as a quotation; an AI-extracted study note is not (rule 7) */}
                  <span className={cn("mt-1 line-clamp-3 text-[15px] leading-relaxed text-ink", !ai && "font-serif")}>
                    {ai && <span className="sr-only">Study note: </span>}
                    <span className="rounded-[0.2em] box-decoration-clone px-0.5" style={{ background: `var(--vani-hl-${h.color})` }}>{h.quote}</span>
                  </span>
                </Link>
                {ai && <KgNotice compact className="mt-1.5" />}
                {h.note.trim() && <p className="mt-1.5 whitespace-pre-wrap break-words border-l-2 border-accent/50 pl-3 text-sm leading-relaxed text-muted"><span className="sr-only">Your note: </span>{h.note}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ privacy */
const RESULT: Record<DeleteResult["remote"], (error?: string) => string> = {
  deleted: () => "Deleted, on this device and in your account. Other devices keep what they hold until they next sync.",
  skipped: () => "Deleted from this device.",
  partial: (e) => `Everything but your highlights was deleted, here and in your account. The highlights could not be deleted from the account${e ? ` (${e})` : ""} and are still here; try again when you are online.`,
  failed: (e) => `Nothing was deleted: the account could not be reached${e ? ` (${e})` : ""}. Try again when you are online.`,
};
/**
 * "Delete my account" (finding A8b-13, request of lock-server): the account, the access to the library and everything
 * saved in it go (delete_my_account, docs/owner/0005_lock_rules.sql); then this device is signed out the way a removed
 * account is — nothing is synced, nothing of it stays. Offered only on the locked site to a signed-in member, and only
 * while the database has not answered that it cannot do it yet (0005 not applied): then it says so once, quietly.
 */
function LeaveLibrary() {
  const isAdmin = useAccess((s) => s.isAdmin);
  const [stage, setStage] = useState<"idle" | "asking" | "working" | "missing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [offered] = useState(canLeave);
  const openRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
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
    if (answer.result === "done") { await signOut("Your account has been deleted, with your access to the library and everything saved in it."); return; }
    if (answer.result === "missing") { setStage("missing"); return; }
    setError(answer.error); setStage("asking");
  };
  return (
    <div className="mt-4 border-t border-line pt-4 text-sm" data-leave>
      {stage === "missing" ? (
        <p ref={noteRef} tabIndex={-1} role="status" className="text-pretty text-xs text-muted outline-none">Deleting an account is not possible here yet. To have yours removed, tell the person who invited you.</p>
      ) : stage === "idle" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto min-w-0 basis-full text-xs text-faint sm:basis-auto">Leave the library for good: your account goes with everything saved in it.</span>
          <button ref={openRef} type="button" className={BTN} onClick={() => setStage("asking")}><Trash2 className="size-4" />Delete my account</button>
        </div>
      ) : (
        <div role="group" aria-label="Delete my account" className="flex flex-wrap items-center gap-2">
          <p className="basis-full text-pretty text-ink">Delete your account? It goes with your access to the library and everything saved in it — reading time, what you opened, bookmarks, notes and highlights, in your account and on this device — and your e-mail address. To read here again you would have to ask again and be approved again.</p>
          {isAdmin && <p className="basis-full text-pretty text-xs text-muted">The library is never left without an administrator: if you are the only one, make someone else an administrator first (Manage access).</p>}
          {error && <p role="alert" className="basis-full text-pretty text-danger">{error}</p>}
          <button type="button" className="btn btn-sm border-danger/40 bg-danger/12 text-danger shadow-none hover:border-danger/70 hover:bg-danger/20 max-sm:h-11" disabled={stage === "working"} aria-busy={stage === "working" || undefined} onClick={() => void go()}>
            <Trash2 className="size-4" />{stage === "working" ? "Deleting…" : "Delete the account"}
          </button>
          <button ref={keepRef} type="button" className={BTN} disabled={stage === "working"} onClick={() => { setError(null); setStage("idle"); }}>Keep it</button>
        </div>
      )}
    </div>
  );
}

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
    // every day that holds any record (A7b-19: "reading days" on this page are the days with at least a minute)
    sum.days ? `reading time on ${nf(sum.days)} ${sum.days === 1 ? "day" : "days"} (${fmtLong(sum.seconds)})` : null,
    sum.opened ? `${nf(sum.opened)} ${sum.opened === 1 ? "text" : "texts"} opened` : null,
    sum.bookmarks ? `${nf(sum.bookmarks)} ${sum.bookmarks === 1 ? "bookmark" : "bookmarks"}${sum.notes ? ` (${nf(sum.notes)} with notes)` : ""}` : null,
    sum.highlights ? `${nf(sum.highlights)} ${sum.highlights === 1 ? "highlight" : "highlights"}` : null,
  ].filter(Boolean).join(" · ");
  return (
    <Card id="data" i={13} className="mt-4" title="Your data, plainly">
      <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-muted">
        <li><span className="text-ink">What is recorded:</span> seconds of active reading per day and per part of the site; how long you spent on each of the last 150 pages you read (that is the list “Recently read”); which verses, chapters, talks, letters and songs you opened; your daily goal; your bookmarks, notes and highlights. Kept in this browser only, never sent anywhere: {joinList(DEVICE_TRACES.map((d) => d.what))}.</li>
        <li><span className="text-ink">What is not:</span> no keystrokes, and nothing while the tab is hidden, or once you have been idle for a minute — three minutes while a verse, chapter, talk, letter or song is open, since a long purport is read without touching anything; with two windows open, only the one you used last counts. The site&rsquo;s own code has no advertising or analytics trackers.</li>
        <li><span className="text-ink">The hosting:</span> the published site runs on Lovable, whose own visitor-statistics script is on every page. It reports to Lovable the address of each page opened, clicks, the time spent on a page and errors; the site&rsquo;s owner sees them there as visitor statistics. It belongs to the hosting, not to this site&rsquo;s code, and cannot be switched off from here.</li>
        <li><span className="text-ink">Where it lives:</span> in this browser&rsquo;s own storage. {signedIn
          ? "Because you are signed in, a copy of what is recorded (all but the things kept in this browser only) is kept in your account, in the site’s database, so your other devices can show it. Other readers and the administrators of the atlas cannot read it; the database itself is run by the site’s hosting service."
          : "None of it is sent anywhere unless you choose to sign in."}</li>
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
        {step === "confirm" ? (
          <>
            <p className="basis-full text-ink">Delete your reading time, what you opened, bookmarks, notes, highlights, the places you reached and the texts kept from your reading{signedIn ? ", here and in your account" : " from this device"}? The look of the site and books saved for offline stay.</p>
            <button type="button" onClick={() => void wipe()} className="btn btn-sm border-danger/40 bg-danger/12 text-danger shadow-none hover:border-danger/70 hover:bg-danger/20 max-sm:h-11"><Trash2 className="size-4" />Delete everything</button>
            <button type="button" className={BTN} onClick={() => setStep("idle")}>Keep it</button>
          </>
        ) : (
          <>
            <span className="mr-auto min-w-0 basis-full text-xs text-faint sm:basis-auto">{sum.empty ? "Nothing about your reading is held on this device." : `${sum.unsaved ? "In this window now" : "On this device now"}: ${held || "the last places you read"}.`}</span>
            <button type="button" className={BTN} disabled={sum.empty} onClick={() => downloadJson(`vani-atlas-my-data-${dayKey()}.json`, buildExport(account))}><Download className="size-4" />Export my data</button>
            <button type="button" className={BTN} disabled={step === "working" || sum.empty} onClick={() => { setNote(null); setStep("confirm"); }}><Trash2 className="size-4" />{step === "working" ? "Deleting…" : "Delete my data"}</button>
          </>
        )}
      </div>
      {/* whether this browser keeps the record, a reminder to export when it lives here alone, and "Restore from a file" (A7b-07, A7b-37) */}
      <Backup signedIn={signedIn} />
      {note && <p className="mt-3 text-sm text-ink" role="status">{note}</p>}
      {accessRequired && signedIn && <LeaveLibrary />}
    </Card>
  );
}
