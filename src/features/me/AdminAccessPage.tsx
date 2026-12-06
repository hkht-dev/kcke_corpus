/**
 * /admin/access — who may read Vāṇī Atlas. Administrators only: everyone else sees a short notice, and the
 * database refuses every call anyway (supabase/migrations/0003_access.sql).
 *   Requests   people waiting, with Approve / Refuse… (refusing is asked first, with an optional reason)
 *   People     everyone who ever signed in — search, filter, block, restore, move back to waiting, make or remove
 *              administrators, remove a person for good (once the database can: docs/owner/0005_lock_rules.sql)
 *   Emails     the pre-approved list (approve an address before its owner signs up; paste many at once), what each
 *              address will do before it is sent, and an invitation to copy afterwards
 *   History    the audit trail of every decision
 * Every decision says what it did and offers Undo for ten seconds where the earlier state can be put back exactly; the
 * keyboard focus then goes to the next request (or to the notice). When the database answers that this account is no
 * longer an administrator, the lists are dropped at once and the access is asked again — the page then shows what a
 * reload would.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNowStrict } from "date-fns";
import { Ban, Check, Copy, Hourglass, Inbox, MailPlus, RefreshCw, Search, ShieldCheck, ShieldMinus, ShieldPlus, Trash2, TriangleAlert, Undo2, X } from "lucide-react";
import { Badge, Button, Dialog, Empty, ErrorState, Loading, Page, PageHeader, Segmented, Stat, TabPanel, Tabs, nf, type TabItem } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { accessRequired, checkAccess, useAccess } from "./access";
import { serverLock } from "./pass";
import {
  ADMIN_KEYS, ADMIN_TEXT, AUDIT_PAGE, allowEmails, failureOf, listAllowed, listAudit, listMembers, parseEmails, planEmails, removeEmail, removePerson, setAccess, setAdmin,
  type AdminFailure, type AllowedEmail, type AuditEntry, type EmailPlan, type Member, type MemberStatus,
} from "./accessAdmin";

type TabId = "requests" | "people" | "emails" | "history";
type Filter = "all" | MemberStatus | "admins";
/** "note": not an error — something the database cannot do yet */
type Notice = { tone: "ok" | "error" | "note"; text: string; undo?: () => void } | null;
type Ask = { kind: "refuse" | "block" | "admin" | "unadmin" | "remove"; member: Member } | null;
/** Runs one action: `key` marks it as in flight; the confirmation is `done`, or the sentence the action itself returns. */
type Run = (key: string, fn: () => Promise<unknown>, done?: string, undo?: () => void) => Promise<boolean>;
type Decide = (m: Member, status: MemberStatus, note?: string) => Promise<void>;
type Refocus = (rows: (string | null | undefined)[]) => void;
/** The rows next to a row (`data-row`), as they are on the screen now: where the focus can go once it is gone. */
const neighbours = (row: string) => {
  const li = document.querySelector(`[data-row="${CSS.escape(row)}"]`);
  return [li?.nextElementSibling?.getAttribute("data-row"), li?.previousElementSibling?.getAttribute("data-row")];
};

const TAB_IDS: TabId[] = ["requests", "people", "emails", "history"];
const IDS = "access-admin";
const UNDO_MS = 10_000;
const day = (iso: string) => format(new Date(iso), "d MMM yyyy");
const dayTime = (iso: string) => format(new Date(iso), "d MMM yyyy, HH:mm");
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
const who = (m: Pick<Member, "email">) => m.email ?? "this account";
/** The role or the sign-in is gone: nothing on this page can be done any more. */
const lostRights = (e: unknown) => { const r = failureOf(e); return r === "not-admin" || r === "session"; };
const NOT_SAVED: Record<AdminFailure, ((e: unknown) => string)> = {
  network: () => `Not saved — ${ADMIN_TEXT.network.charAt(0).toLowerCase()}${ADMIN_TEXT.network.slice(1)}`,
  "not-admin": () => "Not saved — your account is no longer an administrator.",
  session: () => "Not saved — your sign-in is no longer accepted. Checking it again…",
  missing: () => "Not possible yet — the database has not been updated for this. The owner applies that update; until then nothing was changed.",
  refused: (e) => (e instanceof Error ? e.message : String(e)),
};
const notSaved = (e: unknown) => NOT_SAVED[failureOf(e) ?? "refused"](e);
// R12 on phones: badges and counters at 12 px (the kit's are 11 px)
const BADGE = "text-xs";

export default function AdminAccessPage() {
  const isAdmin = useAccess((s) => s.isAdmin);
  const qc = useQueryClient();
  // nothing an administrator saw stays in memory once the role is gone
  useEffect(() => { if (!isAdmin) qc.removeQueries({ queryKey: [IDS] }); }, [isAdmin, qc]);
  const crumbs = [{ label: "My Atlas", to: to.me() }, { label: "Access" }];
  if (!accessRequired || !isAdmin) {
    return (
      <Page>
        <PageHeader eyebrow="Administration" title="Access" crumbs={crumbs} />
        <Empty icon={<ShieldCheck />} title={accessRequired ? "Administrators only" : "Access control is switched off"} action={<Button to={to.home()} variant="primary">Back to the atlas</Button>}>
          {accessRequired
            ? "This page is for the people who look after access to Vāṇī Atlas. Your account is not one of them."
            : "This copy of the site runs without sign-in, so there is nobody to approve."}
        </Empty>
      </Page>
    );
  }
  return <AdminAccess crumbs={crumbs} />;
}

function AdminAccess({ crumbs }: { crumbs: { label: string; to?: string }[] }) {
  const me = useAccess((s) => s.userId);
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const wanted = params.get("tab") as TabId | null;
  const tab: TabId = wanted && TAB_IDS.includes(wanted) ? wanted : "requests";
  const setTab = (id: TabId) => setParams(id === "requests" ? {} : { tab: id }, { replace: true });

  const [notice, setNotice] = useState<Notice>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const [revoked, setRevoked] = useState(false);
  // "Remove…" is offered until the database answers that it cannot remove people yet (A8b-13)
  const [removable, setRemovable] = useState(true);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const members = useQuery({ queryKey: ADMIN_KEYS.members, queryFn: listMembers, refetchInterval: 30_000, staleTime: 10_000, enabled: !revoked });
  const allowed = useQuery({ queryKey: ADMIN_KEYS.allowed, queryFn: listAllowed, staleTime: 30_000, enabled: !revoked });

  // The database answered that this account is no longer an administrator (or no longer signed in): drop every list
  // at once and ask the access again. Without the role the page then says "Administrators only".
  const revoking = useRef(false);
  const revoke = useCallback(() => {
    if (revoking.current) return;
    revoking.current = true;
    setRevoked(true);
    qc.removeQueries({ queryKey: [IDS] });
    void checkAccess().finally(() => { revoking.current = false; setRevoked(false); });
  }, [qc]);
  useEffect(() => { if (lostRights(members.error) || lostRights(allowed.error)) revoke(); }, [members.error, allowed.error, revoke]);

  // Undo is offered for ten seconds
  useEffect(() => {
    if (!notice?.undo) return;
    const t = window.setTimeout(() => setNotice((n) => (n?.undo ? { ...n, undo: undefined } : n)), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [notice]);

  const list = useMemo(() => members.data ?? [], [members.data]);
  const counts = useMemo(() => ({
    pending: list.filter((m) => m.status === "pending").length,
    approved: list.filter((m) => m.status === "approved").length,
    blocked: list.filter((m) => m.status === "blocked").length,
    admins: list.filter((m) => m.is_admin).length,
  }), [list]);

  const run: Run = async (key, fn, done, undo) => {
    setWorking(key); setNotice(null);
    let ok = false;
    try {
      const said = await fn();
      setNotice({ tone: "ok", text: done ?? (typeof said === "string" ? said : "Done."), undo });
      ok = true;
    } catch (e) {
      setNotice({ tone: failureOf(e) === "missing" ? "note" : "error", text: notSaved(e) });
      if (lostRights(e)) { setWorking(null); revoke(); return false; }
    }
    setWorking(null);
    await qc.invalidateQueries({ queryKey: [IDS] }).catch(() => undefined);
    return ok;
  };

  /**
   * After an action (A14-09): the focus stays where it is if that control is still there; else it goes to the first
   * control of the first row named in `rows` that still exists (the same row, the next, the one before), else to the notice.
   */
  const refocus: Refocus = (rows) => window.setTimeout(() => {
    const a = document.activeElement as HTMLElement | null;
    if (a && a !== document.body && a.isConnected && !(a as HTMLButtonElement).disabled) return;
    for (const row of rows) {
      const b = row ? document.querySelector<HTMLElement>(`[data-row="${CSS.escape(row)}"] button:not([disabled])`) : null;
      if (b) { b.focus(); return; }
    }
    noticeRef.current?.focus();
  }, 80);
  const around = (m: Member) => [m.user_id, ...neighbours(m.user_id)];

  const decide: Decide = async (m, status, note) => {
    const near = around(m);
    const before = m.status;
    const text = status === "approved" ? (before === "blocked" ? `${who(m)} can read the atlas again.` : `${who(m)} can now read the atlas.`)
      : status === "blocked" ? (before === "pending" ? `The request of ${who(m)} was refused: access is switched off for this account.` : `${who(m)} is blocked${m.is_admin ? " and is no longer an administrator" : ""}.`)
      : `${who(m)} is waiting again.`;
    // Undo puts back exactly what was there — not for an administrator who loses access (the role goes with it)
    const undo = m.is_admin && status !== "approved" ? undefined : () => void decide({ ...m, status, note: note?.trim() || null }, before, m.note ?? undefined);
    await run(`${m.user_id}:${status}`, () => setAccess(m.user_id, status, note), text, undo);
    refocus(near);
  };

  const tabs: TabItem<TabId>[] = [
    { id: "requests", label: "Requests", count: members.data ? <span className={BADGE}>{counts.pending}</span> : undefined },
    { id: "people", label: "People", count: members.data ? <span className={BADGE}>{list.length}</span> : undefined },
    { id: "emails", label: "Emails", count: allowed.data ? <span className={BADGE}>{allowed.data.length}</span> : undefined },
    { id: "history", label: "History" },
  ];

  return (
    <Page>
      <PageHeader eyebrow="Administration" title="Access" crumbs={crumbs}
        lede="Decide who may read Vāṇī Atlas. Nobody sees anything of it until one of the administrators has approved them."
        actions={<Button icon={<RefreshCw />} loading={members.isFetching} onClick={() => void qc.invalidateQueries({ queryKey: [IDS] })}>Refresh</Button>} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Waiting" value={nf(counts.pending)} tone={counts.pending ? "warn" : undefined} sub={counts.pending ? "to decide" : "nobody waiting"} />
        <Stat label="Approved" value={nf(counts.approved)} tone="success" sub="can read" />
        <Stat label="Blocked" value={nf(counts.blocked)} tone={counts.blocked ? "danger" : undefined} sub="kept out" />
        <Stat label="Administrators" value={nf(counts.admins)} tone="accent" sub="can decide" />
      </div>

      <ServerLockLine />

      {/* four tabs fit a 375 px phone: a narrower gap there */}
      <Tabs tabs={tabs} value={tab} onChange={setTab} idBase={IDS} variant="underline" aria-label="Access administration" className="mt-6 gap-3 sm:gap-5" />

      <div aria-live="polite" className="mt-4 min-h-6">
        {notice && (
          <p ref={noticeRef} tabIndex={-1} role={notice.tone === "error" ? "alert" : "status"}
            className={cn("flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm text-ink", notice.tone === "error" ? "border-danger/40 bg-danger/10" : notice.tone === "note" ? "border-line bg-raised" : "border-success/40 bg-success/10")}>
            <span className="min-w-0 flex-1 break-words py-1">{notice.text}</span>
            {notice.undo && (
              <button type="button" className="shrink-0 rounded-full px-2.5 py-1 font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50 max-sm:min-h-11" disabled={working !== null}
                onClick={() => { const undo = notice.undo; setNotice(null); undo?.(); }}>
                Undo
              </button>
            )}
            <button type="button" aria-label="Dismiss" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink max-sm:size-11" onClick={() => setNotice(null)}><X aria-hidden className="size-4" /></button>
          </p>
        )}
      </div>

      {revoked ? <Loading /> : members.isError && !members.data ? <ErrorState error={members.error} title="Could not load the list of people." onRetry={() => void members.refetch()} /> : members.isLoading ? <Loading /> : (
        <>
          <TabPanel idBase={IDS} id="requests" active={tab === "requests"} className="mt-2 rounded-xl">
            <Requests list={list} working={working} onDecide={decide} onAsk={setAsk} />
          </TabPanel>
          <TabPanel idBase={IDS} id="people" active={tab === "people"} className="mt-2 rounded-xl">
            <People list={list} me={me} working={working} onDecide={decide} onAsk={setAsk} removable={removable} />
          </TabPanel>
        </>
      )}
      {!revoked && (
        <>
          <TabPanel idBase={IDS} id="emails" active={tab === "emails"} className="mt-2 rounded-xl">
            <Emails list={allowed.data} members={members.data} loading={allowed.isLoading} error={allowed.isError ? allowed.error : null} retry={() => void allowed.refetch()} working={working} run={run} refocus={refocus} />
          </TabPanel>
          <TabPanel idBase={IDS} id="history" active={tab === "history"} className="mt-2 rounded-xl">
            <AuditTrail onLostRights={revoke} />
          </TabPanel>
        </>
      )}

      <ConfirmDialog ask={ask} busy={working !== null} onClose={() => setAsk(null)}
        onConfirm={async (note) => {
          if (!ask) return;
          const m = ask.member;
          if (ask.kind === "block" || ask.kind === "refuse") { await decide(m, "blocked", note); setAsk(null); return; }
          if (ask.kind === "remove") {
            // no Undo: the account and everything of it are gone
            const near = neighbours(m.user_id);
            await run(`${m.user_id}:remove`, async () => {
              try { await removePerson(m.user_id); } catch (e) { if (failureOf(e) === "missing") setRemovable(false); throw e; }
            }, `${who(m)} was removed from the atlas: the account, its access and everything it saved are gone.`);
            setAsk(null);
            refocus([m.user_id, ...near]); // removed: a neighbour; not possible yet: the same row
            return;
          }
          await run(`${m.user_id}:admin`, () => setAdmin(m.user_id, ask.kind === "admin"), ask.kind === "admin" ? `${who(m)} is now an administrator.` : `${who(m)} is no longer an administrator.`);
          setAsk(null);
          refocus(around(m));
        }} />
    </Page>
  );
}

/* ------------------------------------------------------------------ server lock */

/**
 * One line that tells the administrators whether the SERVER enforces the lock on this host (the pages are
 * hidden by the browser either way; only the server can refuse the data files themselves).
 */
function ServerLockLine() {
  const lock = useQuery({ queryKey: [IDS, "server-lock"], queryFn: serverLock, staleTime: 60_000, retry: false });
  const state = lock.isLoading ? "checking" : lock.data ?? "unknown";
  if (state === "off" || state === "unready") {
    return (
      <p role="status" className="mt-4 flex items-start gap-2.5 rounded-xl border border-warn/50 bg-warn/10 px-3.5 py-2.5 text-sm text-ink">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
        {state === "off"
          ? <span><strong className="font-semibold">Server lock OFF on this host</strong> — the pages are hidden but the data files are not protected. Ask the developer.</span>
          : <span><strong className="font-semibold">Server lock is on but not fully configured</strong> — nobody can open the data until this is fixed. Ask the developer.</span>}
      </p>
    );
  }
  return (
    // the dot and its sentence stay on one line, also on a phone
    <p role="status" className="mt-4 flex items-start gap-2 text-sm text-muted">
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", state === "on" ? "bg-success" : state === "unknown" ? "bg-warn" : "bg-line-strong")} />
      <span className="min-w-0">
        {state === "on" && "Server lock on — data files are refused without a pass"}
        {state === "none" && "This host has no access server (local or static copy)"}
        {state === "checking" && "Checking the server lock…"}
        {state === "unknown" && (
          <>
            Server lock: could not be checked{" "}
            <button type="button" className="font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50 max-sm:min-h-11" disabled={lock.isFetching} onClick={() => void lock.refetch()}>
              {lock.isFetching ? "Checking…" : "Retry"}
            </button>
          </>
        )}
      </span>
    </p>
  );
}

/* ------------------------------------------------------------------ people */

function StatusBadge({ status }: { status: MemberStatus }) {
  return status === "approved" ? <Badge tone="success" dot className={BADGE}>Approved</Badge> : status === "blocked" ? <Badge tone="danger" dot className={BADGE}>Blocked</Badge> : <Badge tone="warn" dot className={BADGE}>Waiting</Badge>;
}

function MemberRow({ m, self, working, onDecide, onAsk, compact, approveIsPrimary, removable }: {
  m: Member; self: boolean; working: string | null; onDecide: Decide; onAsk: (a: Ask) => void; compact?: boolean; approveIsPrimary?: boolean; removable?: boolean;
}) {
  const busy = (k: string) => working === `${m.user_id}:${k}`;
  const idle = working === null;
  const decided = m.decided_at
    ? `${m.status === "approved" ? "Approved" : m.status === "blocked" ? "Blocked" : "Moved back to waiting"} ${day(m.decided_at)}${m.decided_by_email ? ` by ${m.decided_by_email}` : ""}`
    : null;
  return (
    <li data-row={m.user_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-all font-medium text-ink">{m.email ?? <span className="text-faint">no email address</span>}</span>
          {!compact && <StatusBadge status={m.status} />}
          {m.is_admin && <Badge tone="accent" className={BADGE}>Administrator</Badge>}
          {self && <Badge className={BADGE}>You</Badge>}
        </div>
        <div className="mt-1 text-xs text-muted">
          {compact ? <>Asked {ago(m.requested_at)} · <span className="text-faint">{dayTime(m.requested_at)}</span></> : <>Asked {day(m.requested_at)}{decided && <> · {decided}</>}</>}
          {m.note && <span className="block text-faint">Note: {m.note}</span>}
        </div>
      </div>
      {!self && (
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
          {m.status === "pending" && (
            <>
              {/* R6: one primary per view — Approve is primary only when it is the one decision on the page */}
              <Button size={compact ? "md" : "sm"} variant={approveIsPrimary ? "primary" : "secondary"} icon={<Check />} loading={busy("approved")} disabled={!idle} onClick={() => void onDecide(m, "approved")} aria-label={`Approve ${who(m)}`}>Approve</Button>
              <Button size={compact ? "md" : "sm"} variant="ghost" icon={<Ban />} disabled={!idle} onClick={() => onAsk({ kind: "refuse", member: m })} aria-label={`Refuse the request of ${who(m)}`}>Refuse…</Button>
            </>
          )}
          {m.status === "approved" && (
            <>
              {m.is_admin
                ? <Button size="sm" icon={<ShieldMinus />} disabled={!idle} onClick={() => onAsk({ kind: "unadmin", member: m })} aria-label={`Remove the administrator role from ${who(m)}`}>Remove admin</Button>
                : <Button size="sm" icon={<ShieldPlus />} disabled={!idle} onClick={() => onAsk({ kind: "admin", member: m })} aria-label={`Make ${who(m)} an administrator`}>Make admin</Button>}
              <Button size="sm" variant="danger" icon={<Ban />} disabled={!idle} onClick={() => onAsk({ kind: "block", member: m })} aria-label={`Block ${who(m)}`}>Block…</Button>
            </>
          )}
          {m.status === "blocked" && (
            <>
              <Button size="sm" icon={<Undo2 />} loading={busy("approved")} disabled={!idle} onClick={() => void onDecide(m, "approved")} aria-label={`Restore access for ${who(m)}`}>Restore access</Button>
              <Button size="sm" variant="ghost" icon={<Hourglass />} loading={busy("pending")} disabled={!idle} onClick={() => void onDecide(m, "pending")} aria-label={`Move ${who(m)} back to waiting`}>Move back to waiting</Button>
            </>
          )}
          {removable && !compact && <Button size="sm" variant="ghost" icon={<Trash2 />} loading={busy("remove")} disabled={!idle} onClick={() => onAsk({ kind: "remove", member: m })} aria-label={`Remove ${who(m)} from the atlas`}>Remove…</Button>}
        </div>
      )}
    </li>
  );
}

function Requests({ list, working, onDecide, onAsk }: { list: Member[]; working: string | null; onDecide: Decide; onAsk: (a: Ask) => void }) {
  const waiting = list.filter((m) => m.status === "pending");
  if (!waiting.length) {
    return <Empty icon={<Inbox />} title="Nobody is waiting">New requests appear here by themselves. To let someone in before they ask, add their address under Emails.</Empty>;
  }
  return (
    <ul className="card divide-y divide-line">
      {waiting.map((m) => <MemberRow key={m.user_id} m={m} self={false} working={working} onDecide={onDecide} onAsk={onAsk} compact approveIsPrimary={waiting.length === 1} />)}
    </ul>
  );
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" }, { value: "approved", label: "Approved" }, { value: "pending", label: "Waiting" }, { value: "blocked", label: "Blocked" }, { value: "admins", label: "Admins" },
];

function People({ list, me, working, onDecide, onAsk, removable }: { list: Member[]; me: string | null; working: string | null; onDecide: Decide; onAsk: (a: Ask) => void; removable: boolean }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(100);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return list.filter((m) => (filter === "all" || (filter === "admins" ? m.is_admin : m.status === filter))
      && (!needle || (m.email ?? "").toLowerCase().includes(needle) || (m.note ?? "").toLowerCase().includes(needle)));
  }, [list, q, filter]);
  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Search people by email address or note</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(100); }} placeholder="Search by email or note" className="input pl-9" />
        </label>
        {/* R12: the filter chips take a 44 px touch height on phones */}
        <Segmented options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setLimit(100); }} size="sm" full aria-label="Show" className="lg:w-auto max-sm:[&>button]:h-11" />
      </div>
      <p className="mt-3 text-xs text-faint" aria-live="polite">{nf(shown.length)} of {nf(list.length)} {list.length === 1 ? "person" : "people"}</p>
      {shown.length ? (
        <>
          <ul className="card mt-2 divide-y divide-line">
            {shown.slice(0, limit).map((m) => <MemberRow key={m.user_id} m={m} self={m.user_id === me} working={working} onDecide={onDecide} onAsk={onAsk} removable={removable} />)}
          </ul>
          {shown.length > limit && <div className="mt-4 text-center"><Button onClick={() => setLimit(limit + 100)}>Show 100 more</Button></div>}
        </>
      ) : <Empty title="Nobody matches">Try another search or filter.</Empty>}
    </div>
  );
}

function ConfirmDialog({ ask, busy, onClose, onConfirm }: { ask: Ask; busy: boolean; onClose: () => void; onConfirm: (note: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  const m = ask?.member;
  const text: Record<NonNullable<Ask>["kind"], { title: string; body: ReactNode; action: string; cancel: string }> = {
    refuse: { title: "Refuse this request?", body: <>They will see that access is switched off for their account. You can move them back to waiting, or let them in, later on the People tab.</>, action: "Refuse", cancel: "Leave waiting" },
    // as the lock really is (A8a-10): a pass already handed out stays valid for at most 15 minutes, and what the person
    // saved for offline reading stays on their device for up to 30 days
    block: { title: "Block this person?", body: <>They lose access within 15 minutes and cannot come back until an administrator restores it. What is already saved on their device stays readable offline for up to 30 days.</>, action: "Block", cancel: "Cancel" },
    admin: { title: "Make this person an administrator?", body: <>Administrators can approve and block people, pre-approve addresses and appoint other administrators.</>, action: "Make administrator", cancel: "Cancel" },
    unadmin: { title: "Remove the administrator role?", body: <>They keep reading the atlas but can no longer decide who else may.</>, action: "Remove role", cancel: "Cancel" },
    remove: { title: "Remove this person?", body: <>Their sign-in, their access and everything they saved are deleted, and their address leaves the pre-approved list. The history keeps what happened, without the address. This cannot be undone; if they sign in again, that is a new request.</>, action: "Remove", cancel: "Cancel" },
  };
  const t = ask ? text[ask.kind] : null;
  const withReason = ask?.kind === "block" || ask?.kind === "refuse";
  const danger = withReason || ask?.kind === "remove";
  const close = () => { setNote(""); onClose(); };
  // a form, so that Enter in the reason field confirms
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy && ask) void onConfirm(note).then(() => setNote("")); };
  return (
    <Dialog open={ask !== null} onClose={close} size="sm" title={t?.title} description={m ? who(m) : undefined}
      footer={ask && t && (
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>{t.cancel}</Button>
          <Button type="submit" form="access-confirm" variant={danger ? "danger" : "primary"} loading={busy} data-autofocus={withReason ? undefined : true}>{t.action}</Button>
        </>
      )}>
      <form id="access-confirm" onSubmit={submit}>
        {t && <p className="text-sm text-muted">{t.body}</p>}
        {withReason && (
          <label className="mt-4 block text-sm">
            <span className="font-medium text-ink">Reason <span className="font-normal text-faint">(optional — only administrators see it)</span></span>
            <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className="input mt-1.5" data-autofocus />
          </label>
        )}
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ pre-approved emails */

/** "a@b.org", "a@b.org and c@d.org", "a@b.org, c@d.org and 3 more" */
function addresses(list: string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  if (list.length <= 4) return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  return `${list.slice(0, 3).join(", ")} and ${nf(list.length - 3)} more`;
}

/** What happened, address by address (A14-13): sentences for the notice. */
function outcome(plan: { email: string; plan: EmailPlan }[], sent: Set<string>, added: Set<string>, failed: { email: string; reason: string }[]): string {
  const of = (k: EmailPlan, wasSent = true) => plan.filter((p) => p.plan === k && (wasSent ? added.has(p.email) : !sent.has(p.email))).map((p) => p.email);
  const out: string[] = [];
  const fresh = of("new"), waiting = of("waiting"), approved = of("approved"), blocked = of("blocked"), renoted = of("listed"), unchanged = of("listed", false);
  if (fresh.length) out.push(`Pre-approved: ${addresses(fresh)} — let in at the first sign-in.`);
  if (waiting.length) out.push(`Let in now (${waiting.length === 1 ? "this person was" : "these people were"} waiting): ${addresses(waiting)}.`);
  if (approved.length) out.push(`On the list now; ${approved.length === 1 ? "already reads" : "already read"} the atlas: ${addresses(approved)}.`);
  if (blocked.length) out.push(`On the list, but access stays switched off for ${addresses(blocked)} — use Restore access on the People tab to let ${blocked.length === 1 ? "this person" : "them"} in.`);
  if (renoted.length) out.push(`Already on the list — note replaced: ${addresses(renoted)}.`);
  if (unchanged.length) out.push(`Already on the list — nothing changed: ${addresses(unchanged)}.`);
  if (failed.length) out.push(`Not added: ${failed.map((f) => `${f.email} (${f.reason})`).join("; ")}`);
  return out.join(" ") || "Nothing to add.";
}

function Emails({ list, members, loading, error, retry, working, run, refocus }: {
  list: AllowedEmail[] | undefined; members: Member[] | undefined; loading: boolean; error: unknown; retry: () => void; working: string | null; run: Run; refocus: Refocus;
}) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [invite, setInvite] = useState<string[] | null>(null);
  const parsed = useMemo(() => parseEmails(text), [text]);
  const plan = useMemo(() => planEmails(parsed.valid, list, members), [parsed.valid, list, members]);
  const adding = working === "emails:add";
  const listedAlready = plan.filter((p) => p.plan === "listed").length;
  const blockedAlready = plan.filter((p) => p.plan === "blocked").length;
  const field = useRef<HTMLTextAreaElement>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsed.valid.length) return;
    const typedNote = note.trim();
    // an address already on the list is sent again only to give it the note typed here (it would replace the old one)
    const send = plan.filter((p) => p.plan !== "listed" || typedNote).map((p) => p.email);
    const thePlan = plan;
    const ok = await run("emails:add", async () => {
      const res = send.length ? await allowEmails(send, note) : { added: [], failed: [] };
      // what went through, or needed nothing, leaves the box; what failed stays there to be corrected
      setText(res.failed.map((f) => f.email).join("\n"));
      if (res.added.length) setNote("");
      const added = new Set(res.added);
      const invited = thePlan.filter((p) => (p.plan === "new" || p.plan === "waiting") && added.has(p.email)).map((p) => p.email);
      setInvite(invited.length ? invited : null);
      const said = outcome(thePlan, new Set(send), added, res.failed);
      if (res.failed.length) throw new Error(said);
      return said;
    });
    if (ok) refocus([]); else field.current?.focus();
  };

  const rows = (list ?? []).filter((r) => !q.trim() || r.email.includes(q.trim().toLowerCase()) || (r.note ?? "").toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <form onSubmit={(e) => void add(e)} className="card p-4 sm:p-5">
          <h2 className="font-display text-xl font-semibold text-ink">Pre-approve addresses</h2>
          <p className="mt-1 text-sm text-muted">
            Anyone on this list is let in the first time they sign in with that address — and at once if they are already waiting. A blocked person stays blocked.
          </p>
          <label className="mt-4 block text-sm font-medium text-ink" htmlFor="allow-emails">Email addresses</label>
          <textarea id="allow-emails" ref={field} rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off"
            placeholder={"one@example.org, two@example.org\nthree@example.org"} className="input mt-1.5 h-auto min-h-24 resize-y py-2 font-mono text-sm leading-relaxed" aria-describedby="allow-emails-hint" />
          <p id="allow-emails-hint" className="mt-1.5 text-xs text-faint" aria-live="polite">
            {text.trim()
              ? <>
                  {nf(parsed.valid.length)} {parsed.valid.length === 1 ? "address" : "addresses"} recognised
                  {listedAlready > 0 && <> · {nf(listedAlready)} already on the list{note.trim() ? " (its note will be replaced)" : " (left as it is)"}</>}
                  {blockedAlready > 0 && <> · {nf(blockedAlready)} of a blocked person (stays blocked)</>}
                  {parsed.invalid.length > 0 && <span className="text-danger"> · not an address: {parsed.invalid.join(", ")}</span>}
                </>
              : "Paste one or many — separated by commas, spaces or new lines."}
          </p>
          <label className="mt-4 block text-sm font-medium text-ink" htmlFor="allow-note">Note <span className="font-normal text-faint">(optional)</span></label>
          <input id="allow-note" type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Sunday study group" className="input mt-1.5" />
          <Button type="submit" variant="primary" icon={<MailPlus />} loading={adding} disabled={!parsed.valid.length || (working !== null && !adding)} className="mt-4 w-full">
            Pre-approve{parsed.valid.length > 1 ? ` ${nf(parsed.valid.length)} addresses` : ""}
          </Button>
          <p className="mt-3 text-xs text-faint">Taking an address off this list later does not take away access that was already given — block the person for that.</p>
        </form>
        {invite && <Invitation key={invite.join(",")} emails={invite} onClose={() => setInvite(null)} />}
      </div>

      <div className="min-w-0">
        {error && !list ? <ErrorState error={error} title="Could not load the pre-approved list." onRetry={retry} /> : loading ? <Loading /> : !list?.length ? (
          <Empty icon={<MailPlus />} title="No pre-approved addresses">Everyone who signs in waits for an administrator.</Empty>
        ) : (
          <>
            {list.length > 8 && (
              <label className="relative mb-3 block">
                <span className="sr-only">Search the pre-approved addresses</span>
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search addresses" className="input pl-9" />
              </label>
            )}
            {rows.length ? (
              <ul className="card divide-y divide-line">
                {rows.slice(0, 500).map((r) => (
                  <li key={r.email} data-row={`email:${r.email}`} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="break-all font-medium text-ink">{r.email}</div>
                      <div className="text-xs text-muted">Added {day(r.added_at)}{r.note && <> · {r.note}</>}</div>
                    </div>
                    <Button size="sm" variant="ghost" icon={<Trash2 />} loading={working === `emails:remove:${r.email}`} disabled={working !== null}
                      onClick={() => {
                        // afterwards the focus goes to the next address (or the one before, or the notice)
                        const near = neighbours(`email:${r.email}`);
                        void run(`emails:remove:${r.email}`, () => removeEmail(r.email), `${r.email} was taken off the pre-approved list.`).then(() => refocus(near));
                      }} aria-label={`Remove ${r.email} from the pre-approved list`}>
                      <span className="hidden sm:inline">Remove</span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : <Empty title="No address matches">Try another search.</Empty>}
            {rows.length > 500 && <p className="mt-3 text-center text-xs text-faint">Showing the first 500 — search to find the rest.</p>}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * An invitation ready to send (A14-21). The sign-in page tells a visitor nothing about the library, so the invitation
 * carries the explanation; the administrator edits it and sends it from their own mail.
 */
function Invitation({ emails, onClose }: { emails: string[]; onClose: () => void }) {
  const [text, setText] = useState(() => [
    "You are invited to read Vāṇī Atlas, a private online library.",
    "",
    `Open ${window.location.origin} and sign in with ${emails.length === 1 ? emails[0] : "the e-mail address this invitation was sent to"} — with Google, or with a sign-in link sent to that address. You are let in at once.`,
    "",
    "[Write here, in your own words, why you are inviting them.]",
  ].join("\n"));
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied("yes"); }
    catch { area.current?.focus(); area.current?.select(); setCopied("no"); }
  };
  return (
    <section aria-labelledby="access-invite-title" className="card p-4 sm:p-5">
      <h3 id="access-invite-title" className="font-display text-lg font-semibold text-ink">Invitation to send</h3>
      <p className="mt-1 text-sm text-muted">
        The sign-in page says nothing about the library, so your invitation is where the explanation goes. Change the text as you like, then copy it into your own message to {addresses(emails)}.
      </p>
      <label htmlFor="access-invite" className="sr-only">Invitation text</label>
      <textarea id="access-invite" ref={area} rows={7} value={text} onChange={(e) => { setText(e.target.value); setCopied(null); }} className="input mt-3 h-auto min-h-40 resize-y py-2 text-sm leading-relaxed" />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button icon={<Copy />} onClick={() => void copy()}>Copy invitation</Button>
        <Button variant="ghost" onClick={onClose}>Close</Button>
        <span role="status" className="text-xs text-muted">{copied === "yes" ? "Copied." : copied === "no" ? "Could not copy by itself — the text is selected: copy it with the keyboard." : ""}</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ history */

function sentence(a: AuditEntry): { text: string; tone: "neutral" | "success" | "danger" | "accent" | "warn" } {
  const actor = a.actor_email ?? (a.actor ? "An administrator" : "The system");
  const target = a.target_email ?? "an account";
  switch (a.action) {
    case "request": return { text: `${target} asked for access`, tone: "warn" };
    case "bootstrap_admin": return { text: `${target} became the first administrator`, tone: "accent" };
    case "auto_approve": return { text: `${target} was let in automatically (pre-approved address)`, tone: "success" };
    case "set_access": {
      const [status, ...rest] = (a.detail ?? "").split(" — ");
      const note = rest.join(" — ");
      const verb = status === "approved" ? "approved" : status === "blocked" ? "blocked" : "moved back to waiting:";
      return { text: `${actor} ${verb} ${target}${note ? ` — ${note}` : ""}`, tone: status === "approved" ? "success" : status === "blocked" ? "danger" : "warn" };
    }
    case "allow_email": return { text: `${actor} pre-approved ${target}${a.detail ? ` — ${a.detail}` : ""}`, tone: "success" };
    case "remove_email": return { text: `${actor} took ${target} off the pre-approved list`, tone: "neutral" };
    case "set_admin": return a.detail === "granted"
      ? { text: `${actor} made ${target} an administrator`, tone: "accent" }
      : { text: `${actor} removed the administrator role from ${target}`, tone: "neutral" };
    // the address of a removed person is blanked in the history (docs/owner/0005_lock_rules.sql)
    case "remove_account": return a.detail === "by the person"
      ? { text: "A person removed their own account (or withdrew their request)", tone: "neutral" }
      : /^request not answered/.test(a.detail ?? "")
        ? { text: `A request was removed: ${a.detail}`, tone: "neutral" }
        : { text: `${actor} removed a person from the atlas`, tone: "neutral" };
    default: return { text: `${actor}: ${a.action} ${target}${a.detail ? ` — ${a.detail}` : ""}`, tone: "neutral" };
  }
}
const DOT: Record<ReturnType<typeof sentence>["tone"], string> = { neutral: "bg-line-strong", success: "bg-success", danger: "bg-danger", accent: "bg-accent", warn: "bg-warn" };

function AuditTrail({ onLostRights }: { onLostRights: () => void }) {
  const audit = useInfiniteQuery({
    queryKey: ADMIN_KEYS.audit,
    queryFn: ({ pageParam }) => listAudit(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last: AuditEntry[]) => (last.length === AUDIT_PAGE ? last[last.length - 1].id : undefined),
    staleTime: 10_000,
  });
  useEffect(() => { if (lostRights(audit.error)) onLostRights(); }, [audit.error, onLostRights]);
  if (audit.isError && !audit.data) return <ErrorState error={audit.error} title="Could not load the history." onRetry={() => void audit.refetch()} />;
  if (audit.isLoading) return <Loading />;
  const entries = audit.data?.pages.flat() ?? [];
  if (!entries.length) return <Empty title="Nothing has happened yet">Every request and every decision is recorded here.</Empty>;
  return (
    <div>
      <ol className="card divide-y divide-line">
        {entries.map((a) => {
          const s = sentence(a);
          return (
            <li key={a.id} className="flex items-start gap-3 px-4 py-3">
              <span aria-hidden className={cn("mt-2 size-2 shrink-0 rounded-full", DOT[s.tone])} />
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm text-ink">{s.text}</div>
                <time dateTime={a.at} className="text-xs text-faint">{dayTime(a.at)} · {ago(a.at)}</time>
              </div>
            </li>
          );
        })}
      </ol>
      {audit.hasNextPage && (
        <div className="mt-4 text-center"><Button loading={audit.isFetchingNextPage} onClick={() => void audit.fetchNextPage()}>Show earlier entries</Button></div>
      )}
    </div>
  );
}
