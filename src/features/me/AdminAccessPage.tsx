/**
 * /admin/access — who may read Vāṇī Atlas. Administrators only: everyone else sees a short notice, and the
 * database refuses every call anyway (supabase/migrations/0003_access.sql).
 *   Requests   people waiting, with Approve / Block
 *   People     everyone who ever signed in — search, filter, block, restore, make or remove administrators
 *   Emails     the pre-approved list (approve an address before its owner signs up; paste many at once)
 *   History    the audit trail of every decision
 */
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNowStrict } from "date-fns";
import { Ban, Check, Inbox, MailPlus, RefreshCw, Search, ShieldCheck, ShieldMinus, ShieldPlus, Trash2, TriangleAlert, Undo2, X } from "lucide-react";
import { Badge, Button, Dialog, Empty, ErrorState, Loading, Page, PageHeader, Segmented, Stat, TabPanel, Tabs, nf, type TabItem } from "@/components/ui";
import { cn } from "@/lib/cn";
import { accessRequired, useAccess } from "./access";
import { serverLock } from "./pass";
import {
  ADMIN_KEYS, AUDIT_PAGE, allowEmails, listAllowed, listAudit, listMembers, parseEmails, removeEmail, setAccess, setAdmin,
  type AllowedEmail, type AuditEntry, type Member, type MemberStatus,
} from "./accessAdmin";

type TabId = "requests" | "people" | "emails" | "history";
type Filter = "all" | MemberStatus | "admins";
type Notice = { tone: "ok" | "error"; text: string } | null;
type Ask = { kind: "block" | "admin" | "unadmin"; member: Member } | null;
/** Runs one action: `key` marks it as in flight; the confirmation is `done`, or the sentence the action itself returns. */
type Run = (key: string, fn: () => Promise<unknown>, done?: string) => Promise<void>;

const TAB_IDS: TabId[] = ["requests", "people", "emails", "history"];
const IDS = "access-admin";
const day = (iso: string) => format(new Date(iso), "d MMM yyyy");
const dayTime = (iso: string) => format(new Date(iso), "d MMM yyyy, HH:mm");
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
const who = (m: Pick<Member, "email">) => m.email ?? "this account";

export default function AdminAccessPage() {
  const isAdmin = useAccess((s) => s.isAdmin);
  const crumbs = [{ label: "My Atlas", to: "/me" }, { label: "Access" }];
  if (!accessRequired || !isAdmin) {
    return (
      <Page className="max-w-3xl">
        <PageHeader eyebrow="Administration" title="Access" crumbs={crumbs} />
        <Empty icon={<ShieldCheck />} title={accessRequired ? "Administrators only" : "Access control is switched off"} action={<Button to="/" variant="primary">Back to the atlas</Button>}>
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

  const members = useQuery({ queryKey: ADMIN_KEYS.members, queryFn: listMembers, refetchInterval: 30_000, staleTime: 10_000 });
  const allowed = useQuery({ queryKey: ADMIN_KEYS.allowed, queryFn: listAllowed, staleTime: 30_000 });

  const list = members.data ?? [];
  const counts = useMemo(() => ({
    pending: list.filter((m) => m.status === "pending").length,
    approved: list.filter((m) => m.status === "approved").length,
    blocked: list.filter((m) => m.status === "blocked").length,
    admins: list.filter((m) => m.is_admin).length,
  }), [list]);

  const run: Run = async (key, fn, done) => {
    setWorking(key); setNotice(null);
    try { const said = await fn(); setNotice({ tone: "ok", text: done ?? (typeof said === "string" ? said : "Done.") }); }
    catch (e) { setNotice({ tone: "error", text: e instanceof Error ? e.message : String(e) }); }
    finally {
      setWorking(null);
      void qc.invalidateQueries({ queryKey: [IDS] });
    }
  };
  const decide = (m: Member, status: MemberStatus, note?: string) =>
    run(`${m.user_id}:${status}`, () => setAccess(m.user_id, status, note), status === "approved" ? `${who(m)} can now read the atlas.` : status === "blocked" ? `${who(m)} is blocked.` : `${who(m)} is waiting again.`);

  const tabs: TabItem<TabId>[] = [
    { id: "requests", label: "Requests", count: members.data ? counts.pending : undefined },
    { id: "people", label: "People", count: members.data ? list.length : undefined },
    { id: "emails", label: "Emails", count: allowed.data ? allowed.data.length : undefined },
    { id: "history", label: "History" },
  ];

  return (
    <Page className="max-w-5xl">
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

      <Tabs tabs={tabs} value={tab} onChange={setTab} idBase={IDS} variant="underline" aria-label="Access administration" className="mt-6" />

      <div aria-live="polite" className="mt-4 min-h-6">
        {notice && (
          <p role={notice.tone === "error" ? "alert" : "status"}
            className={cn("flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm text-ink", notice.tone === "error" ? "border-danger/40 bg-danger/10" : "border-success/40 bg-success/10")}>
            <span className="min-w-0 flex-1 break-words">{notice.text}</span>
            <button type="button" aria-label="Dismiss" className="shrink-0 text-muted hover:text-ink" onClick={() => setNotice(null)}><X aria-hidden className="size-4" /></button>
          </p>
        )}
      </div>

      {members.isError && !members.data ? <ErrorState error={members.error} title="Could not load the list of people." onRetry={() => void members.refetch()} /> : members.isLoading ? <Loading /> : (
        <>
          <TabPanel idBase={IDS} id="requests" active={tab === "requests"} className="mt-2 outline-none">
            <Requests list={list} working={working} onDecide={decide} />
          </TabPanel>
          <TabPanel idBase={IDS} id="people" active={tab === "people"} className="mt-2 outline-none">
            <People list={list} me={me} working={working} onDecide={decide} onAsk={setAsk} />
          </TabPanel>
        </>
      )}
      <TabPanel idBase={IDS} id="emails" active={tab === "emails"} className="mt-2 outline-none">
        <Emails list={allowed.data} loading={allowed.isLoading} error={allowed.isError ? allowed.error : null} retry={() => void allowed.refetch()} working={working} run={run} />
      </TabPanel>
      <TabPanel idBase={IDS} id="history" active={tab === "history"} className="mt-2 outline-none">
        <AuditTrail />
      </TabPanel>

      <ConfirmDialog ask={ask} busy={working !== null} onClose={() => setAsk(null)}
        onConfirm={async (note) => {
          if (!ask) return;
          const m = ask.member;
          if (ask.kind === "block") await decide(m, "blocked", note);
          else await run(`${m.user_id}:admin`, () => setAdmin(m.user_id, ask.kind === "admin"), ask.kind === "admin" ? `${who(m)} is now an administrator.` : `${who(m)} is no longer an administrator.`);
          setAsk(null);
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
    <p role="status" className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", state === "on" ? "bg-success" : state === "unknown" ? "bg-warn" : "bg-line-strong")} />
      {state === "on" && <span>Server lock on — data files are refused without a pass</span>}
      {state === "none" && <span>This host has no access server (local or static copy)</span>}
      {state === "checking" && <span>Checking the server lock…</span>}
      {state === "unknown" && (
        <>
          <span>Server lock: could not be checked</span>
          <button type="button" className="font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50" disabled={lock.isFetching} onClick={() => void lock.refetch()}>
            {lock.isFetching ? "Checking…" : "Retry"}
          </button>
        </>
      )}
    </p>
  );
}

/* ------------------------------------------------------------------ people */

function StatusBadge({ status }: { status: MemberStatus }) {
  return status === "approved" ? <Badge tone="success" dot>Approved</Badge> : status === "blocked" ? <Badge tone="danger" dot>Blocked</Badge> : <Badge tone="warn" dot>Waiting</Badge>;
}

function MemberRow({ m, self, working, onDecide, onAsk, compact }: {
  m: Member; self: boolean; working: string | null; onDecide: (m: Member, s: MemberStatus) => void; onAsk?: (a: Ask) => void; compact?: boolean;
}) {
  const busy = (k: string) => working === `${m.user_id}:${k}`;
  const idle = working === null;
  const decided = m.decided_at
    ? `${m.status === "approved" ? "Approved" : m.status === "blocked" ? "Blocked" : "Moved back to waiting"} ${day(m.decided_at)}${m.decided_by_email ? ` by ${m.decided_by_email}` : ""}`
    : null;
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 break-all font-medium text-ink">{m.email ?? <span className="text-faint">no email address</span>}</span>
          {!compact && <StatusBadge status={m.status} />}
          {m.is_admin && <Badge tone="accent">Administrator</Badge>}
          {self && <Badge>You</Badge>}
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
              <Button variant="primary" icon={<Check />} loading={busy("approved")} disabled={!idle} onClick={() => onDecide(m, "approved")} aria-label={`Approve ${who(m)}`}>Approve</Button>
              <Button variant="danger" icon={<Ban />} loading={busy("blocked")} disabled={!idle} onClick={() => onDecide(m, "blocked")} aria-label={`Block ${who(m)}`}>Block</Button>
            </>
          )}
          {m.status === "approved" && onAsk && (
            <>
              {m.is_admin
                ? <Button size="sm" icon={<ShieldMinus />} disabled={!idle} onClick={() => onAsk({ kind: "unadmin", member: m })} aria-label={`Remove the administrator role from ${who(m)}`}>Remove admin</Button>
                : <Button size="sm" icon={<ShieldPlus />} disabled={!idle} onClick={() => onAsk({ kind: "admin", member: m })} aria-label={`Make ${who(m)} an administrator`}>Make admin</Button>}
              <Button size="sm" variant="danger" icon={<Ban />} disabled={!idle} onClick={() => onAsk({ kind: "block", member: m })} aria-label={`Block ${who(m)}`}>Block</Button>
            </>
          )}
          {m.status === "blocked" && (
            <Button size="sm" icon={<Undo2 />} loading={busy("approved")} disabled={!idle} onClick={() => onDecide(m, "approved")} aria-label={`Restore access for ${who(m)}`}>Restore access</Button>
          )}
        </div>
      )}
    </li>
  );
}

function Requests({ list, working, onDecide }: { list: Member[]; working: string | null; onDecide: (m: Member, s: MemberStatus) => void }) {
  const waiting = list.filter((m) => m.status === "pending");
  if (!waiting.length) {
    return <Empty icon={<Inbox />} title="Nobody is waiting">New requests appear here by themselves. To let someone in before they ask, add their address under Emails.</Empty>;
  }
  return (
    <ul className="card divide-y divide-line">
      {waiting.map((m) => <MemberRow key={m.user_id} m={m} self={false} working={working} onDecide={onDecide} compact />)}
    </ul>
  );
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" }, { value: "approved", label: "Approved" }, { value: "pending", label: "Waiting" }, { value: "blocked", label: "Blocked" }, { value: "admins", label: "Admins" },
];

function People({ list, me, working, onDecide, onAsk }: { list: Member[]; me: string | null; working: string | null; onDecide: (m: Member, s: MemberStatus) => void; onAsk: (a: Ask) => void }) {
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
        <Segmented options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setLimit(100); }} size="sm" full aria-label="Show" className="lg:w-auto" />
      </div>
      <p className="mt-3 text-xs text-faint" aria-live="polite">{nf(shown.length)} of {nf(list.length)} {list.length === 1 ? "person" : "people"}</p>
      {shown.length ? (
        <>
          <ul className="card mt-2 divide-y divide-line">
            {shown.slice(0, limit).map((m) => <MemberRow key={m.user_id} m={m} self={m.user_id === me} working={working} onDecide={onDecide} onAsk={onAsk} />)}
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
  const text: Record<NonNullable<Ask>["kind"], { title: string; body: ReactNode; action: string }> = {
    block: { title: "Block this person?", body: <>They are signed out of the atlas within a few minutes and cannot come back until an administrator restores their access.</>, action: "Block" },
    admin: { title: "Make this person an administrator?", body: <>Administrators can approve and block people, pre-approve addresses and appoint other administrators.</>, action: "Make administrator" },
    unadmin: { title: "Remove the administrator role?", body: <>They keep reading the atlas but can no longer decide who else may.</>, action: "Remove role" },
  };
  const t = ask ? text[ask.kind] : null;
  const close = () => { setNote(""); onClose(); };
  return (
    <Dialog open={ask !== null} onClose={close} size="sm" title={t?.title} description={m ? who(m) : undefined}
      footer={ask && t && (
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>Cancel</Button>
          <Button variant={ask.kind === "block" ? "danger" : "primary"} loading={busy} onClick={() => void onConfirm(note).then(() => setNote(""))} data-autofocus={ask.kind === "block" ? undefined : true}>{t.action}</Button>
        </>
      )}>
      {t && <p className="text-sm text-muted">{t.body}</p>}
      {ask?.kind === "block" && (
        <label className="mt-4 block text-sm">
          <span className="font-medium text-ink">Reason <span className="font-normal text-faint">(optional — only administrators see it)</span></span>
          <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className="input mt-1.5" data-autofocus />
        </label>
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ pre-approved emails */

function Emails({ list, loading, error, retry, working, run }: {
  list: AllowedEmail[] | undefined; loading: boolean; error: unknown; retry: () => void; working: string | null; run: Run;
}) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const parsed = useMemo(() => parseEmails(text), [text]);
  const adding = working === "emails:add";

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsed.valid.length) return;
    await run("emails:add", async () => {
      const res = await allowEmails(parsed.valid, note);
      // what went through leaves the box; what failed stays there to be corrected
      if (res.added.length) { setText(res.failed.map((f) => f.email).join("\n")); setNote(""); }
      const summary = `${nf(res.added.length)} ${res.added.length === 1 ? "address" : "addresses"} pre-approved.`;
      if (res.failed.length) throw new Error(`${summary} ${res.failed.length} could not be added: ${res.failed.map((f) => `${f.email} (${f.reason})`).join("; ")}`);
      return summary;
    });
  };

  const rows = (list ?? []).filter((r) => !q.trim() || r.email.includes(q.trim().toLowerCase()) || (r.note ?? "").toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <form onSubmit={(e) => void add(e)} className="card p-4 sm:p-5">
        <h2 className="font-display text-xl font-semibold text-ink">Pre-approve addresses</h2>
        <p className="mt-1 text-sm text-muted">
          Anyone on this list is let in the first time they sign in with that address — and at once if they are already waiting.
        </p>
        <label className="mt-4 block text-sm font-medium text-ink" htmlFor="allow-emails">Email addresses</label>
        <textarea id="allow-emails" rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off"
          placeholder={"one@example.org, two@example.org\nthree@example.org"} className="input mt-1.5 h-auto min-h-24 resize-y py-2 font-mono text-sm leading-relaxed" aria-describedby="allow-emails-hint" />
        <p id="allow-emails-hint" className="mt-1.5 text-xs text-faint" aria-live="polite">
          {text.trim()
            ? <>{nf(parsed.valid.length)} {parsed.valid.length === 1 ? "address" : "addresses"} recognised{parsed.invalid.length > 0 && <span className="text-danger"> · not an address: {parsed.invalid.join(", ")}</span>}</>
            : "Paste one or many — separated by commas, spaces or new lines."}
        </p>
        <label className="mt-4 block text-sm font-medium text-ink" htmlFor="allow-note">Note <span className="font-normal text-faint">(optional)</span></label>
        <input id="allow-note" type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Sunday study group" className="input mt-1.5" />
        <Button type="submit" variant="primary" icon={<MailPlus />} loading={adding} disabled={!parsed.valid.length || (working !== null && !adding)} className="mt-4 w-full">
          Pre-approve{parsed.valid.length > 1 ? ` ${nf(parsed.valid.length)} addresses` : ""}
        </Button>
        <p className="mt-3 text-xs text-faint">Taking an address off this list later does not take away access that was already given — block the person for that.</p>
      </form>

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
                  <li key={r.email} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="break-all font-medium text-ink">{r.email}</div>
                      <div className="text-xs text-muted">Added {day(r.added_at)}{r.note && <> · {r.note}</>}</div>
                    </div>
                    <Button size="sm" variant="ghost" icon={<Trash2 />} loading={working === `emails:remove:${r.email}`} disabled={working !== null}
                      onClick={() => void run(`emails:remove:${r.email}`, () => removeEmail(r.email), `${r.email} was taken off the pre-approved list.`)} aria-label={`Remove ${r.email} from the pre-approved list`}>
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
    default: return { text: `${actor}: ${a.action} ${target}${a.detail ? ` — ${a.detail}` : ""}`, tone: "neutral" };
  }
}
const DOT: Record<ReturnType<typeof sentence>["tone"], string> = { neutral: "bg-line-strong", success: "bg-success", danger: "bg-danger", accent: "bg-accent", warn: "bg-warn" };

function AuditTrail() {
  const audit = useInfiniteQuery({
    queryKey: ADMIN_KEYS.audit,
    queryFn: ({ pageParam }) => listAudit(pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last: AuditEntry[]) => (last.length === AUDIT_PAGE ? last[last.length - 1].id : undefined),
    staleTime: 10_000,
  });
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
