/**
 * Administrator calls for the locked site (see supabase/migrations/0003_access.sql). Every write goes through a
 * security-definer function that checks the caller's administrator role in the database; the two lists that are
 * read directly (allow-list, audit trail) are readable by administrators only (row level security) — they answer
 * anyone else with no rows, so an empty answer is checked against the caller's role before it is believed.
 * Failures are thrown as AdminCallError with a reason the page can act on; its message is a plain sentence, or the
 * database's own refusal (written for people: "You cannot change your own access").
 */
import { supabase } from "./supabaseClient";

export type MemberStatus = "pending" | "approved" | "blocked";
export interface Member {
  user_id: string; email: string | null; status: MemberStatus; is_admin: boolean; note: string | null;
  requested_at: string; decided_at: string | null; decided_by_email: string | null;
}
export interface AllowedEmail { email: string; note: string | null; added_at: string }
export interface AuditEntry {
  id: number; at: string; actor: string | null; actor_email: string | null; action: string;
  target_user: string | null; target_email: string | null; detail: string | null;
}

export const ADMIN_KEYS = {
  members: ["access-admin", "members"] as const,
  allowed: ["access-admin", "allowed"] as const,
  audit: ["access-admin", "audit"] as const,
  waiting: ["access-admin", "waiting"] as const,
};

/**
 * network    the database could not be reached (no connection, an error page, no answer)
 * not-admin  the caller is no longer an administrator
 * session    the sign-in is no longer accepted
 * missing    the database does not have this function yet (an update the owner applies: docs/owner/0005_lock_rules.sql)
 * refused    the database refused this action; the message is its own sentence
 */
export type AdminFailure = "network" | "not-admin" | "session" | "missing" | "refused";
export class AdminCallError extends Error {
  readonly reason: AdminFailure;
  constructor(reason: AdminFailure, message: string) { super(message); this.name = "AdminCallError"; this.reason = reason; }
}
export const ADMIN_TEXT: Record<Exclude<AdminFailure, "refused">, string> = {
  network: "The database could not be reached. Check the connection and try again.",
  "not-admin": "Your account is no longer an administrator.",
  session: "Your sign-in is no longer accepted.",
  missing: "The database cannot do this yet: the owner has still to apply its update.",
};
export const failureOf = (e: unknown): AdminFailure | null => (e instanceof AdminCallError ? e.reason : null);

function client() {
  if (!supabase) throw new AdminCallError("refused", "Sign-in is not switched on for this site.");
  return supabase;
}
type DbError = { message?: string; code?: string } | null;
/** The reason for a failed call, from the database's code and the HTTP status (0 = the request never got an answer). */
function reasonOf(error: NonNullable<DbError>, status: number | undefined): AdminFailure {
  const message = error.message ?? "";
  // 42501 is also the code of refusals written for people ("The library would be left without an administrator"):
  // only the role check's own sentence, or a bare refusal, means that the role is gone
  if (/administrators only|permission denied/i.test(message) || (error.code === "42501" && !message)) return "not-admin";
  if (status === 404 || error.code === "PGRST202") return "missing";
  if (status === 401 || /^PGRST30[0-3]$/.test(error.code ?? "") || /\bjwt\b/i.test(message)) return "session";
  if (!status || status >= 500 || status === 408 || /failed to fetch|networkerror|load failed|network request failed|fetch failed|aborted/i.test(message)) return "network";
  return "refused";
}
const failure = (error: NonNullable<DbError>, status: number | undefined): AdminCallError => {
  const reason = reasonOf(error, status);
  return new AdminCallError(reason, reason === "refused" ? (error.message || "The database refused this.") : ADMIN_TEXT[reason]);
};
const raise = (error: DbError, status?: number): void => { if (error) throw failure(error, status); };

/** The two tables answer a non-administrator with no rows: an empty answer counts only once the role is confirmed. */
async function confirmAdmin(): Promise<void> {
  const { data, error, status } = await client().rpc("my_access");
  raise(error, status);
  if ((data as { is_admin?: boolean } | null)?.is_admin !== true) throw new AdminCallError("not-admin", ADMIN_TEXT["not-admin"]);
}

/** Everyone who has ever signed in — waiting requests first, then newest first. */
export async function listMembers(): Promise<Member[]> {
  const out: Member[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error, status } = await client().rpc("admin_list_users").range(from, from + 999);
    raise(error, status);
    const rows = (data ?? []) as Member[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/** How many requests are waiting (a count only — used for the badge in the header). */
export async function countWaiting(): Promise<number> {
  const { count, error, status } = await client().from("user_access").select("user_id", { count: "exact", head: true }).eq("status", "pending");
  raise(error, status);
  return count ?? 0;
}

export async function setAccess(userId: string, status: MemberStatus, note?: string | null): Promise<void> {
  const r = await client().rpc("admin_set_access", { p_user: userId, p_status: status, p_note: note?.trim() || null });
  raise(r.error, r.status);
}

export async function setAdmin(userId: string, admin: boolean): Promise<void> {
  const r = await client().rpc("admin_set_admin", { p_user: userId, p_admin: admin });
  raise(r.error, r.status);
}

export async function listAllowed(): Promise<AllowedEmail[]> {
  const out: AllowedEmail[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error, status } = await client().from("access_allowlist").select("email,note,added_at").order("added_at", { ascending: false }).order("email").range(from, from + 999);
    raise(error, status);
    const rows = (data ?? []) as AllowedEmail[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  if (!out.length) await confirmAdmin();
  return out;
}

/**
 * What pre-approving each address will do, judged from the lists the administrator has in front of them:
 *   new       nobody with this address yet: let in at their first sign-in
 *   listed    already on the list (sending it again would replace its note)
 *   waiting   someone with this address is waiting: let in at once
 *   approved  already reads the atlas: nothing changes for them
 *   blocked   access switched off: stays switched off (only "Restore access" lets them in)
 */
export type EmailPlan = "new" | "listed" | "waiting" | "approved" | "blocked";
export function planEmails(emails: string[], allowed: AllowedEmail[] | undefined, members: Member[] | undefined): { email: string; plan: EmailPlan }[] {
  const listed = new Set((allowed ?? []).map((a) => a.email.toLowerCase()));
  const people = new Map((members ?? []).filter((m) => m.email).map((m) => [m.email!.toLowerCase(), m.status]));
  return emails.map((email) => {
    const status = people.get(email);
    const plan: EmailPlan = listed.has(email) ? "listed" : status === "pending" ? "waiting" : status === "approved" ? "approved" : status === "blocked" ? "blocked" : "new";
    return { email, plan };
  });
}

/** Pre-approve addresses one by one, so a single bad one does not stop the rest (a lost role or connection does). */
export async function allowEmails(emails: string[], note?: string | null): Promise<{ added: string[]; failed: { email: string; reason: string }[] }> {
  const added: string[] = []; const failed: { email: string; reason: string }[] = [];
  for (const email of emails) {
    const { error, status } = await client().rpc("admin_allow_email", { p_email: email, p_note: note?.trim() || null });
    if (!error) { added.push(email); continue; }
    const e = failure(error, status);
    if (e.reason !== "refused") {
      if (!added.length) throw e;
      // some went through: say which, and why the rest did not
      failed.push(...emails.slice(emails.indexOf(email)).map((rest) => ({ email: rest, reason: e.message })));
      break;
    }
    failed.push({ email, reason: e.message });
  }
  return { added, failed };
}

/**
 * Remove a person for good (finding A8b-13): their sign-in, access record, every row and any role go; their address
 * leaves the allow-list and is blanked in the history (admin_remove_person, docs/owner/0005_lock_rules.sql). Until
 * the owner applies that update the call fails with the reason "missing".
 */
export async function removePerson(userId: string): Promise<void> {
  const r = await client().rpc("admin_remove_person", { p_user: userId });
  raise(r.error, r.status);
}

export async function removeEmail(email: string): Promise<void> {
  const r = await client().rpc("admin_remove_email", { p_email: email });
  raise(r.error, r.status);
}

export const AUDIT_PAGE = 100;
/** The audit trail, newest first; pass the id of the oldest entry already shown to get the page before it. */
export async function listAudit(beforeId?: number): Promise<AuditEntry[]> {
  let q = client().from("access_audit").select("id,at,actor,actor_email,action,target_user,target_email,detail").order("id", { ascending: false }).limit(AUDIT_PAGE);
  if (beforeId !== undefined) q = q.lt("id", beforeId);
  const { data, error, status } = await q;
  raise(error, status);
  const rows = (data ?? []) as AuditEntry[];
  if (!rows.length && beforeId === undefined) await confirmAdmin();
  return rows;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/**
 * Pull the addresses out of pasted text ("a@b.org, Name <c@d.org>; e@f.org" or one per line). Words without an
 * "@" (names) are ignored; things that contain one but are not an address are reported back.
 */
export function parseEmails(text: string): { valid: string[]; invalid: string[] } {
  const valid = new Set<string>(); const invalid = new Set<string>();
  for (const raw of text.split(/[\s,;<>()[\]"']+/)) {
    const token = raw.replace(/^mailto:/i, "").replace(/[.:]+$/, "").trim().toLowerCase();
    if (!token.includes("@")) continue;
    if (EMAIL.test(token)) valid.add(token); else invalid.add(token);
  }
  return { valid: [...valid], invalid: [...invalid] };
}
