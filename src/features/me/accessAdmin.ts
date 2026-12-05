/**
 * Administrator calls for the locked site (see supabase/migrations/0003_access.sql). Every write goes through a
 * security-definer function that checks the caller's administrator role in the database; the two lists that are
 * read directly (allow-list, audit trail) are readable by administrators only (row level security).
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

function client() {
  if (!supabase) throw new Error("Sign-in is not switched on for this site.");
  return supabase;
}
const raise = (error: { message?: string } | null): void => { if (error) throw new Error(error.message || "The request failed."); };

/** Everyone who has ever signed in — waiting requests first, then newest first. */
export async function listMembers(): Promise<Member[]> {
  const out: Member[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await client().rpc("admin_list_users").range(from, from + 999);
    raise(error);
    const rows = (data ?? []) as Member[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/** How many requests are waiting (a count only — used for the badge in the header). */
export async function countWaiting(): Promise<number> {
  const { count, error } = await client().from("user_access").select("user_id", { count: "exact", head: true }).eq("status", "pending");
  raise(error);
  return count ?? 0;
}

export async function setAccess(userId: string, status: MemberStatus, note?: string | null): Promise<void> {
  const { error } = await client().rpc("admin_set_access", { p_user: userId, p_status: status, p_note: note?.trim() || null });
  raise(error);
}

export async function setAdmin(userId: string, admin: boolean): Promise<void> {
  const { error } = await client().rpc("admin_set_admin", { p_user: userId, p_admin: admin });
  raise(error);
}

export async function listAllowed(): Promise<AllowedEmail[]> {
  const out: AllowedEmail[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await client().from("access_allowlist").select("email,note,added_at").order("added_at", { ascending: false }).order("email").range(from, from + 999);
    raise(error);
    const rows = (data ?? []) as AllowedEmail[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/** Pre-approve addresses one by one, so a single bad one does not stop the rest. */
export async function allowEmails(emails: string[], note?: string | null): Promise<{ added: string[]; failed: { email: string; reason: string }[] }> {
  const added: string[] = []; const failed: { email: string; reason: string }[] = [];
  for (const email of emails) {
    const { error } = await client().rpc("admin_allow_email", { p_email: email, p_note: note?.trim() || null });
    if (error) failed.push({ email, reason: error.message }); else added.push(email);
  }
  return { added, failed };
}

export async function removeEmail(email: string): Promise<void> {
  const { error } = await client().rpc("admin_remove_email", { p_email: email });
  raise(error);
}

export const AUDIT_PAGE = 100;
/** The audit trail, newest first; pass the id of the oldest entry already shown to get the page before it. */
export async function listAudit(beforeId?: number): Promise<AuditEntry[]> {
  let q = client().from("access_audit").select("id,at,actor,actor_email,action,target_user,target_email,detail").order("id", { ascending: false }).limit(AUDIT_PAGE);
  if (beforeId !== undefined) q = q.lt("id", beforeId);
  const { data, error } = await q;
  raise(error);
  return (data ?? []) as AuditEntry[];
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
