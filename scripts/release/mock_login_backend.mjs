// Stand-in for the services the lock talks to, for the tests of the lock. It imitates only what the lock, the access
// page and the account sync call; it is NOT the real backend: no Google sign-in, no e-mail, no real database.
//
//   node scripts/release/mock_login_backend.mjs [port=4852]
//
// 1. The login backend (its auth and REST endpoints).
//    The middle part of the fake access token names the user:  aaa.<approved|admin|pending|blocked>.zzz
//    Anything else = expired token. "down" = database error, "slow" = never answers.
//    The only publishable key it accepts is "pk_test". All people and addresses are made up (*.invalid).
//    A user's status can be changed at runtime:  POST /__set {"user":"pending","status":"approved"}
//    The personal tables (profiles, reading_time, saved_items, reading_progress, highlights) are KEPT in memory, per
//    made-up reader, the way the database keeps them: a bookmark, a note or a highlight a test sends comes back on the
//    next read — also on a second browser signed in as the same reader. Each reader sees only their own rows (the
//    database's row level security); the account functions upsert_reading_time(_batch), merge_reading_progress and
//    delete_my_data behave as in supabase/migrations. Read them:  GET /__rows?user=approved · empty them: POST /__reset
//    MOCK_MIGRATION_0005=1 imitates a database with docs/owner/0005_lock_rules.sql applied: reading time also takes
//    'songs' and 'knowledge'; delete_my_data also clears the profile name; delete_my_account, admin_remove_person and
//    admin_remove_old_requests exist (they forget the person's rows and write the history; the made-up person can
//    still sign in, so later tests keep working). Without it those three answer 404 PGRST202, as the live database does.
// 2. A data source, for the server checks of the data proxy (test_server_lock.sh):
//    /__origin/<prefix>/<path>              the site layout (index/, corpus/stage3/, kg/, pagefind/; corpus/stage4/
//                                           from data/stage4/) — point DATA_ORIGIN here
//    /__github/<owner>/<repo>/<ref>/<path>  GitHub's raw file host for a PRIVATE repository: it answers 404 unless the
//                                           request carries  Authorization: Bearer <TEST_DATA_TOKEN>  (or "token …"),
//                                           like GitHub; <path> is public/… or data/stage4/… of this repository
//                                           (whatever <ref> says: the working folder is served); with an ETag, and
//                                           304 for a matching If-None-Match, as GitHub does
//    POST /__data {"status":429,"times":3}  the next 3 data requests are answered with that status
//    POST /__data {"reset":true}            forget the log and any planned failures
//    GET  /__data                           { requests, log: [{ method, path, auth }] }; auth is none | expected | other
//                                           (the token itself is never written down)
// For debugging:  GET /__calls (how often my_access was asked) · GET /__log (the last 400 requests)
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const PORT = Number(process.argv[2] || 4852);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// TEST VALUE ONLY — made up; test_server_lock.sh hands the same value to the server bundle as GITHUB_DATA_TOKEN.
const TEST_DATA_TOKEN = "test-data-token-0123456789abcdef";
const USERS = {
  approved: { status: "approved", is_admin: false, user_id: "11111111-1111-4111-8111-111111111111", email: "approved@test.invalid" },
  admin:    { status: "approved", is_admin: true,  user_id: "22222222-2222-4222-8222-222222222222", email: "admin@test.invalid" },
  pending:  { status: "pending",  is_admin: false, user_id: "33333333-3333-4333-8333-333333333333", email: "pending@test.invalid" },
  blocked:  { status: "blocked",  is_admin: false, user_id: "44444444-4444-4444-8444-444444444444", email: "blocked@test.invalid" },
};
const ALLOW = [{ email: "friend@test.invalid", note: "invited", added_at: new Date().toISOString() }];
const AUDIT = [{ id: 1, at: new Date().toISOString(), actor_email: "admin@test.invalid", action: "bootstrap_admin", target_email: "admin@test.invalid", detail: "no administrator existed yet" }];
let calls = 0;
const log = [];
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "*",
  "Access-Control-Max-Age": "600",
};
const kindOf = (req) => String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").split(".")[1];
const readText = async (req) => { const chunks = []; for await (const c of req) chunks.push(c); return Buffer.concat(chunks).toString(); };
const readBody = async (req) => { try { return JSON.parse((await readText(req)) || "{}"); } catch { return {}; } };

/* ---------------------------------------------------------------- the personal tables, per made-up reader */
// owner = the column that must equal the reader's id (row level security); key = the primary key (the default conflict
// target); defaults = what the database fills in.
const now = () => new Date().toISOString();
const TABLES = {
  profiles:         { owner: "id",      key: ["id"],                        defaults: () => ({ display_name: null, daily_goal_minutes: 15, created_at: now() }) },
  reading_time:     { owner: "user_id", key: ["user_id", "day", "section"], defaults: () => ({ seconds: 0, updated_at: now() }) },
  saved_items:      { owner: "user_id", key: ["user_id", "kind", "item_id"], defaults: () => ({ title: null, href: null, note: null, saved_at: now() }) },
  reading_progress: { owner: "user_id", key: ["user_id", "book"],            defaults: () => ({ items: [], updated_at: now() }) },
  highlights:       { owner: "user_id", key: ["id"],                        defaults: () => ({ anchor: null, prefix: "", suffix: "", color: 1, note: "", title: "", created_at: now(), updated_at: now() }) },
};
const M5 = process.env.MOCK_MIGRATION_0005 === "1";
const SECTIONS = new Set(["scriptures", "books", "talks", "qa", "letters", "explore", "other", ...(M5 ? ["songs", "knowledge"] : [])]);
const ACCOUNT_FUNCTIONS = new Set(["upsert_reading_time", "upsert_reading_time_batch", "merge_reading_progress", "delete_my_data"]);
let rows = {};
function resetRows() {
  rows = Object.fromEntries(Object.keys(TABLES).map((t) => [t, []]));
  // every made-up reader has the profile row the sign-up trigger makes
  for (const [kind, u] of Object.entries(USERS)) rows.profiles.push({ id: u.user_id, display_name: kind, daily_goal_minutes: 15, created_at: now() });
}
resetRows();
const sameKey = (spec, a, b) => spec.key.every((k) => String(a[k]) === String(b[k]));

/** PostgREST filters as supabase-js writes them: col=eq.v, col=in.(a,"b,c"), col=neq/gt/gte/lt/lte.v, col=is.null */
function filtersOf(url) {
  const out = [];
  for (const [col, raw] of url.searchParams) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(col)) continue;
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(raw);
    if (!m) continue;
    let value = m[3];
    if (m[2] === "in") value = (value.replace(/^\(|\)$/g, "").match(/"(?:[^"\\]|\\.)*"|[^,]+/g) ?? []).map((v) => (v.startsWith('"') ? JSON.parse(v) : v));
    out.push({ col, not: !!m[1], op: m[2], value });
  }
  return out;
}
function matches(row, filters) {
  return filters.every(({ col, not, op, value }) => {
    const v = row[col];
    const s = v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v);
    let ok;
    switch (op) {
      case "eq": ok = s === value; break;
      case "neq": ok = s !== value; break;
      case "in": ok = value.includes(s); break;
      case "is": ok = value === "null" ? s === null : String(v) === value; break;
      case "gt": ok = s !== null && s > value; break;
      case "gte": ok = s !== null && s >= value; break;
      case "lt": ok = s !== null && s < value; break;
      case "lte": ok = s !== null && s <= value; break;
      default: ok = true;
    }
    return not ? !ok : ok;
  });
}
function shape(list, url) {
  let out = list.slice();
  const order = url.searchParams.get("order");
  if (order) {
    const keys = order.split(",").map((o) => { const [col, dir] = o.split("."); return { col, desc: dir === "desc" }; }).reverse();
    for (const { col, desc } of keys) out.sort((a, b) => { const x = a[col] ?? "", y = b[col] ?? ""; return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); });
  }
  const offset = Number(url.searchParams.get("offset") ?? 0), limit = url.searchParams.get("limit");
  out = out.slice(offset, limit === null ? undefined : offset + Number(limit));
  const select = url.searchParams.get("select");
  if (select && select !== "*") { const cols = select.split(",").map((c) => c.trim()); out = out.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null]))); }
  return out;
}
/** Insert or merge one row as the database would for this reader; returns an error message or null. */
function upsertRow(table, spec, user, incoming, conflict, merge) {
  const row = { ...spec.defaults(), ...incoming };
  if (row[spec.owner] === undefined) row[spec.owner] = user.user_id;
  if (row[spec.owner] !== user.user_id) return "new row violates row-level security policy";
  if (table === "reading_time" && !SECTIONS.has(row.section)) return "violates check constraint";
  if (table === "highlights" && (typeof row.quote !== "string" || !row.quote.length || row.quote.length > 20000)) return "violates check constraint";
  if (table === "highlights" && !row.id) row.id = crypto.randomUUID();
  const target = { key: conflict ?? spec.key };
  const i = rows[table].findIndex((r) => sameKey(target, r, row));
  if (i < 0) { rows[table].push(row); return null; }
  if (!merge) return "duplicate key value violates unique constraint";
  const old = rows[table][i];
  if (old[spec.owner] !== user.user_id) return "new row violates row-level security policy";
  if (table === "highlights") {
    if (String(row.updated_at) < String(old.updated_at)) return null; // last write wins (0002_highlights.sql)
    row.created_at = old.created_at;
  }
  rows[table][i] = { ...old, ...incoming, [spec.owner]: user.user_id };
  return null;
}
/** user_access, read-only as in 0003_access.sql: the own row, or every row for an administrator. Answers the header
 *  badge's count request (Prefer: count=exact) with Content-Range, as PostgREST does. */
function accessRows(req, res, url, user) {
  const list = Object.values(USERS)
    .filter((u) => user.is_admin || u.user_id === user.user_id)
    .map((u) => ({ user_id: u.user_id, email: u.email, status: u.status, note: null, decided_at: u.status === "pending" ? null : "2026-12-05T11:00:00Z", requested_at: "2026-12-05T10:00:00Z" }))
    .filter((r) => matches(r, filtersOf(url)));
  const found = shape(list, url);
  const headers = { "Content-Type": "application/json", ...CORS };
  if (/count=exact/.test(String(req.headers.prefer || ""))) headers["Content-Range"] = found.length ? `0-${found.length - 1}/${list.length}` : `*/${list.length}`;
  res.writeHead(200, headers);
  res.end(req.method === "HEAD" ? undefined : JSON.stringify(found));
}
async function tableRequest(req, res, url, send, user) {
  const table = url.pathname.slice("/rest/v1/".length);
  const spec = TABLES[table];
  if (!user) return send(401, { code: "PGRST301", message: "JWT expired" });
  if (table === "user_access" && (req.method === "GET" || req.method === "HEAD")) return accessRows(req, res, url, user);
  if (!spec) {
    // a table this stand-in does not keep: reads find nothing, writes are accepted and forgotten
    if (req.method === "GET" || req.method === "HEAD") return send(200, []);
    res.writeHead(req.method === "POST" ? 201 : 204, CORS); return res.end();
  }
  const mine = rows[table].filter((r) => r[spec.owner] === user.user_id);   // row level security: own rows only
  const filters = filtersOf(url);
  if (req.method === "GET" || req.method === "HEAD") {
    const found = shape(mine.filter((r) => matches(r, filters)), url);
    if (String(req.headers.accept || "").includes("vnd.pgrst.object")) {
      return found.length === 1 ? send(200, found[0]) : send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
    }
    return send(200, found);
  }
  if (req.method === "POST") {
    const body = await readBody(req);
    const list = Array.isArray(body) ? body : [body];
    const prefer = String(req.headers.prefer || "");
    const conflict = url.searchParams.get("on_conflict")?.split(",");
    for (const one of list) {
      const err = upsertRow(table, spec, user, one, conflict, /merge-duplicates/.test(prefer));
      if (err) return send(/security/.test(err) ? 403 : /duplicate/.test(err) ? 409 : 400, { code: /security/.test(err) ? "42501" : "23505", message: err });
    }
    return /return=representation/.test(prefer) ? send(201, list) : (res.writeHead(201, CORS), res.end());
  }
  if (req.method === "PATCH") {
    const body = await readBody(req);
    for (const r of mine) if (matches(r, filters)) Object.assign(r, body, { [spec.owner]: user.user_id });
    res.writeHead(204, CORS); return res.end();
  }
  if (req.method === "DELETE") {
    if (!filters.length) return send(400, { code: "21000", message: "DELETE requires a WHERE clause" });
    rows[table] = rows[table].filter((r) => r[spec.owner] !== user.user_id || !matches(r, filters));
    res.writeHead(204, CORS); return res.end();
  }
  return send(405, { message: "method not allowed" });
}
/** The account functions of supabase/migrations 0001 and 0004 (run as the caller: own rows only). */
function accountFunction(fn, b, user) {
  const uid = user.user_id;
  const time = (day, section, seconds) => {
    if (!day || !section || seconds === null || seconds === undefined) return;
    const s = Math.min(Math.max(Number(seconds) || 0, 0), 86400);
    const r = rows.reading_time.find((x) => x.user_id === uid && x.day === day && x.section === section);
    if (r) { if (s > r.seconds) { r.seconds = s; r.updated_at = now(); } }
    else if (SECTIONS.has(section)) rows.reading_time.push({ user_id: uid, day, section, seconds: s, updated_at: now() });
  };
  if (fn === "upsert_reading_time") { time(b.p_day, b.p_section, b.p_seconds); return true; }
  if (fn === "upsert_reading_time_batch") { for (const r of Array.isArray(b.p_rows) ? b.p_rows : []) time(r.day, r.section, r.seconds); return true; }
  if (fn === "merge_reading_progress") {
    const items = Array.isArray(b.p_items) ? b.p_items.map(String) : [];
    const r = rows.reading_progress.find((x) => x.user_id === uid && x.book === b.p_book);
    if (r) { r.items = [...new Set([...r.items.map(String), ...items])]; r.updated_at = now(); }
    else rows.reading_progress.push({ user_id: uid, book: b.p_book, items: [...new Set(items)], updated_at: now() });
    return true;
  }
  if (fn === "delete_my_data") {
    for (const t of ["reading_time", "saved_items", "reading_progress", "highlights"]) rows[t] = rows[t].filter((r) => r.user_id !== uid);
    for (const p of rows.profiles) if (p.id === uid) { p.daily_goal_minutes = 15; if (M5) p.display_name = null; }
    return true;
  }
  if (fn === "delete_my_account" && M5) { forgetPerson(uid, user.user_id, "by the person"); return true; }
  return false;
}

/** 0005's access_forget, as far as the mock keeps anything: the person's rows go and the history records it. */
function forgetPerson(uid, actorId, how) {
  for (const t of ["reading_time", "saved_items", "reading_progress", "highlights"]) rows[t] = rows[t].filter((r) => r.user_id !== uid);
  rows.profiles = rows.profiles.filter((r) => r.id !== uid);
  const actor = Object.values(USERS).find((u) => u.user_id === actorId);
  AUDIT.unshift({ id: AUDIT.length + 1, at: now(), actor_email: actorId === uid ? null : actor?.email ?? null, action: "remove_account", target_email: null, detail: how });
}

/* ---------------------------------------------------------------- the data source */
const dataLog = [];
let dataRequests = 0;
let planned = { status: 0, times: 0 };
const DATA_TYPES = { ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain" };
/** The file a data request names, inside public/ or data/stage4/ of this repository — or null. */
function dataFile(inRepo) {
  const segs = [];
  for (const raw of inRepo.split("/")) {
    let seg; try { seg = decodeURIComponent(raw); } catch { return null; }
    if (!seg || seg.startsWith(".") || /[\\/\u0000-\u001f]/.test(seg)) return null;
    segs.push(seg);
  }
  const rel = segs.join("/");
  if (!rel.startsWith("public/") && !rel.startsWith("data/stage4/")) return null;
  const file = path.join(REPO, rel);
  const root = path.join(REPO, rel.startsWith("public/") ? "public" : "data/stage4");
  return file.startsWith(root + path.sep) ? file : null;
}
function dataRequest(req, res, url) {
  const github = url.pathname.startsWith("/__github/");
  const auth = String(req.headers.authorization || "");
  const verdict = !auth ? "none" : auth === `Bearer ${TEST_DATA_TOKEN}` || auth === `token ${TEST_DATA_TOKEN}` ? "expected" : "other";
  dataRequests++;
  dataLog.push({ method: req.method, path: url.pathname.replace(/^\/__(github|origin)/, ""), auth: verdict }); if (dataLog.length > 400) dataLog.shift();
  const plain = (status, text) => { res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" }); res.end(req.method === "HEAD" ? undefined : text); };
  if (planned.times > 0) { planned.times--; return plain(planned.status, "planned failure"); }
  if (req.method !== "GET" && req.method !== "HEAD") return plain(405, "Method not allowed");
  let inRepo;
  if (github) {
    if (verdict !== "expected") return plain(404, "404: Not Found");                    // a private repository, as GitHub answers
    // /<owner>/<repo>/<ref>/<path in the repository>; a ref may hold slashes (a branch such as claude/…, which a copy
    // made with --no-pin follows), so the path starts at the first public/ or data/stage4/ after the ref
    const m = /^\/__github\/[^/]+\/[^/]+\/[^/]+(?:\/[^/]+)*?\/((?:public|data\/stage4)\/.+)$/.exec(url.pathname);
    inRepo = m?.[1] ?? "";
  } else {
    const rest = url.pathname.slice("/__origin/".length);                              // the site layout
    inRepo = rest.startsWith("corpus/stage4/") ? `data/stage4/${rest.slice("corpus/stage4/".length)}` : `public/${rest}`;
  }
  const file = dataFile(inRepo);
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return plain(404, "404: Not Found");
  const head = { "Content-Type": DATA_TYPES[path.extname(file)] ?? "application/octet-stream", "Content-Length": fs.statSync(file).size };
  if (github) {
    // GitHub's raw host sends a strong ETag and answers If-None-Match with 304 (the site-layout stand-in sends none)
    const etag = `"${crypto.createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 32)}"`;
    if (String(req.headers["if-none-match"] || "").split(",").some((t) => t.trim() === etag)) { res.writeHead(304, { ETag: etag }); return res.end(); }
    head.ETag = etag;
  }
  res.writeHead(200, head);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (status, body) => { res.writeHead(status, { "Content-Type": "application/json", ...CORS }); res.end(body === undefined ? "" : JSON.stringify(body)); };
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  log.push(`${req.method} ${url.pathname}`); if (log.length > 400) log.shift();
  if (url.pathname === "/__calls") return send(200, { calls });
  if (url.pathname === "/__log") return send(200, log);
  if (url.pathname === "/__set" && req.method === "POST") { const b = await readBody(req); if (USERS[b.user]) { Object.assign(USERS[b.user], b.status ? { status: b.status } : {}, typeof b.is_admin === "boolean" ? { is_admin: b.is_admin } : {}); } return send(200, USERS); }
  if (url.pathname === "/__rows") { const u = USERS[url.searchParams.get("user")]; return send(200, Object.fromEntries(Object.entries(rows).map(([t, list]) => [t, list.filter((r) => !u || r[TABLES[t].owner] === u.user_id)]))); }
  if (url.pathname === "/__reset" && req.method === "POST") { resetRows(); return send(200, { ok: true }); }
  if (url.pathname === "/__data") {
    if (req.method === "POST") { const b = await readBody(req); if (b.reset) { dataLog.length = 0; dataRequests = 0; planned = { status: 0, times: 0 }; } if (b.status) planned = { status: Number(b.status), times: Number(b.times ?? 1) }; }
    return send(200, { requests: dataRequests, log: dataLog });
  }
  if (url.pathname.startsWith("/__origin/") || url.pathname.startsWith("/__github/")) return dataRequest(req, res, url);
  const kind = kindOf(req);
  const user = USERS[kind];
  // ---- auth
  if (url.pathname === "/auth/v1/user") return user ? send(200, { id: user.user_id, aud: "authenticated", role: "authenticated", email: user.email, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "google" }, user_metadata: { full_name: kind + " tester" }, created_at: "2026-01-01T00:00:00Z" }) : send(401, { code: 401, msg: "invalid JWT" });
  if (url.pathname === "/auth/v1/logout") { res.writeHead(204, CORS); return res.end(); }
  if (url.pathname === "/auth/v1/token") return send(400, { error: "invalid_grant", error_description: "Invalid Refresh Token" });
  if (url.pathname === "/auth/v1/otp") return send(200, {});
  // ---- database functions
  if (req.method === "POST" && url.pathname === "/rest/v1/rpc/my_access") {
    calls++;
    if (!["pk_test"].includes(req.headers.apikey)) return send(401, { message: "Invalid API key" });
    if (kind === "down") return send(500, { message: "boom" });
    if (kind === "slow") return; // never answers
    if (!user) return send(401, { code: "PGRST301", message: "JWT expired" });
    return send(200, user);
  }
  if (req.method === "POST" && url.pathname.startsWith("/rest/v1/rpc/admin_")) {
    if (!user?.is_admin) return send(403, { code: "42501", message: "Administrators only" });
    const b = await readBody(req);
    const fn = url.pathname.split("/").pop();
    if (fn === "admin_list_users") return send(200, Object.values(USERS).map((u) => ({ user_id: u.user_id, email: u.email, status: u.status, is_admin: u.is_admin, note: null, requested_at: "2026-12-05T10:00:00Z", decided_at: u.status === "pending" ? null : "2026-12-05T11:00:00Z", decided_by_email: u.status === "pending" ? null : "admin@test.invalid" })));
    if (fn === "admin_set_access") { const t = Object.values(USERS).find((u) => u.user_id === b.p_user); if (!t) return send(400, { message: "Unknown user" }); if (t === user) return send(400, { message: "You cannot change your own access" }); t.status = b.p_status; if (b.p_status !== "approved") t.is_admin = false; AUDIT.unshift({ id: AUDIT.length + 1, at: new Date().toISOString(), actor_email: user.email, action: "set_access", target_email: t.email, detail: b.p_status }); res.writeHead(204, CORS); return res.end(); }
    if (fn === "admin_set_admin") { const t = Object.values(USERS).find((u) => u.user_id === b.p_user); if (!t) return send(400, { message: "Unknown user" }); t.is_admin = !!b.p_admin; res.writeHead(204, CORS); return res.end(); }
    if (fn === "admin_allow_email") { ALLOW.unshift({ email: String(b.p_email).toLowerCase(), note: b.p_note ?? null, added_at: new Date().toISOString() }); res.writeHead(204, CORS); return res.end(); }
    if (fn === "admin_remove_email") { const i = ALLOW.findIndex((a) => a.email === String(b.p_email).toLowerCase()); if (i >= 0) ALLOW.splice(i, 1); res.writeHead(204, CORS); return res.end(); }
    if (fn === "admin_remove_person" && M5) { const t = Object.values(USERS).find((u) => u.user_id === b.p_user); if (!t) return send(400, { message: "Unknown user" }); if (t === user) return send(400, { message: 'Use "Delete my account" to remove yourself' }); forgetPerson(t.user_id, user.user_id, "by an administrator"); res.writeHead(204, CORS); return res.end(); }
    if (fn === "admin_remove_old_requests" && M5) { if (!(Number(b.p_days) >= 30)) return send(400, { message: "Keep requests for at least 30 days" }); return send(200, 0); }
    return send(404, { code: "PGRST202", message: "Could not find the function" });
  }
  if (req.method === "POST" && url.pathname.startsWith("/rest/v1/rpc/")) {
    const fn = url.pathname.split("/").pop();
    if (fn === "delete_my_account" && !M5) return send(404, { code: "PGRST202", message: "Could not find the function public.delete_my_account without parameters in the schema cache" });
    if (fn === "delete_my_account" && !user) return send(401, { code: "PGRST301", message: "JWT expired" });
    if (user && accountFunction(fn, await readBody(req), user)) { res.writeHead(204, CORS); return res.end(); }
    if (!user && ACCOUNT_FUNCTIONS.has(fn)) return send(401, { code: "PGRST301", message: "JWT expired" });
    res.writeHead(204, CORS); return res.end(); // any other function: accepted, does nothing
  }
  // ---- tables
  if (url.pathname === "/rest/v1/access_allowlist" && req.method === "GET") return user?.is_admin ? send(200, ALLOW) : send(200, []);
  if (url.pathname === "/rest/v1/access_audit" && req.method === "GET") return user?.is_admin ? send(200, AUDIT) : send(200, []);
  if (url.pathname.startsWith("/rest/v1/")) return tableRequest(req, res, url, send, user);
  send(404, { message: "not found" });
}).listen(PORT, "127.0.0.1", () => console.log(`mock login backend on http://127.0.0.1:${PORT}`));
