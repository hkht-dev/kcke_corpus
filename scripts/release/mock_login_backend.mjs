// Stand-in for the login backend (its auth and REST endpoints), for the tests of the lock. It imitates only what
// the lock and the access page call; it is NOT the real backend: no Google sign-in, no e-mail, no row-level security.
//
//   node scripts/release/mock_login_backend.mjs [port=4852]
//
// The middle part of the fake access token names the user:  aaa.<approved|admin|pending|blocked>.zzz
// Anything else = expired token. "down" = database error, "slow" = never answers.
// The only publishable key it accepts is "pk_test". All people and addresses are made up (*.invalid).
// A user's status can be changed at runtime:  POST /__set {"user":"pending","status":"approved"}
// For debugging:  GET /__calls (how often my_access was asked) · GET /__log (the last 400 requests)
import http from "node:http";
const PORT = Number(process.argv[2] || 4852);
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
const readBody = async (req) => { const chunks = []; for await (const c of req) chunks.push(c); try { return JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { return {}; } };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const send = (status, body) => { res.writeHead(status, { "Content-Type": "application/json", ...CORS }); res.end(body === undefined ? "" : JSON.stringify(body)); };
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  log.push(`${req.method} ${url.pathname}`); if (log.length > 400) log.shift();
  if (url.pathname === "/__calls") return send(200, { calls });
  if (url.pathname === "/__log") return send(200, log);
  if (url.pathname === "/__set" && req.method === "POST") { const b = await readBody(req); if (USERS[b.user]) { Object.assign(USERS[b.user], b.status ? { status: b.status } : {}, typeof b.is_admin === "boolean" ? { is_admin: b.is_admin } : {}); } return send(200, USERS); }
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
    return send(404, { code: "PGRST202", message: "Could not find the function" });
  }
  if (req.method === "POST" && url.pathname.startsWith("/rest/v1/rpc/")) { res.writeHead(204, CORS); return res.end(); } // upserts etc.
  // ---- tables
  if (url.pathname === "/rest/v1/access_allowlist" && req.method === "GET") return user?.is_admin ? send(200, ALLOW) : send(200, []);
  if (url.pathname === "/rest/v1/access_audit" && req.method === "GET") return user?.is_admin ? send(200, AUDIT) : send(200, []);
  if (url.pathname.startsWith("/rest/v1/")) {
    if (!user) return send(401, { code: "PGRST301", message: "JWT expired" });
    if (req.method === "GET" || req.method === "HEAD") {
      const single = String(req.headers.accept || "").includes("vnd.pgrst.object");
      return single ? send(200, { id: user.user_id, display_name: kind, daily_goal_minutes: 15 }) : send(200, []);
    }
    return send(201, []);
  }
  send(404, { message: "not found" });
}).listen(PORT, "127.0.0.1", () => console.log(`mock login backend on http://127.0.0.1:${PORT}`));
