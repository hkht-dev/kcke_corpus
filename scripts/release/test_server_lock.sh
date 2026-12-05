#!/usr/bin/env bash
# The server lock, checked with curl against a built Lovable server bundle (56 checks).
#
#   LOVABLE_DIR=<Lovable clone> scripts/release/test_server_lock.sh     tests <Lovable clone>/.output
#   scripts/release/test_server_lock.sh <path to .output>               tests that bundle
#   BASE=http://127.0.0.1:4853 DATA_ORIGIN=<address> scripts/release/test_server_lock.sh
#                                    tests a harness you started yourself: nothing is started or stopped
#                                    (for writing checks; its mock login backend must be freshly started)
#
# Without BASE the script starts what it needs — a mock login backend of its own (never a shared one: other tests
# change the people in a mock), the bundle under harness.mjs and, unless DATA_ORIGIN is given, a data server
# (scripts/qa/serve.mjs) over this repository's public/ and data/stage4 — and stops exactly those processes when
# it ends. It does not build anything: build the clone first (bunx vite build).
#
#   WORK_DIR     logs and scratch files, default ${TMPDIR:-/tmp}/vani-release (logs in WORK_DIR/logs)
#   PORT_BASE    default 4850; this script uses +1 (data server), +2 (mock login backend), +3 (harness)
#   DATA_ORIGIN  an address that serves /index, /corpus, /kg and /pagefind; default: the data server started here
#
# Prints one "ok" or "FAIL" line per check and, as its last line, "RESULT: <n> passed, <m> failed".
# Exit code 0 only when every check passed. What the checks cover and how to add one: docs/RELEASING.md.
set -euo pipefail
TOOL=server-lock
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
[ $# -le 1 ] || usage_error "too many arguments"
arm
STAGE="preparing"
need node curl
setup_work
TMP="$WORK_DIR/tmp/server-lock.$$"
mkdir -p "$TMP"
cleanup_extra() { rm -rf "$TMP"; rmdir "$WORK_DIR/tmp" 2>/dev/null || true; }

if [ -n "${BASE:-}" ]; then
  # a harness somebody else started: use it, start nothing, stop nothing
  B="${BASE%/}"
  [ -n "${DATA_ORIGIN:-}" ] || usage_error "with BASE, also give DATA_ORIGIN — the address the harness reads its data from (one check compares the bytes)"
  ensure_data_origin
  lcurl -o /dev/null --max-time 20 "$B/api/access/session" || die "nothing answers on $B"
  echo "server-lock: the harness on $B (started by you), data from $DATA_ORIGIN. These checks expect a mock login backend that nothing has used since it started."
else
  OUT="${1:-}"
  if [ -z "$OUT" ]; then
    [ -n "${LOVABLE_DIR:-}" ] || usage_error "give the path of a built .output folder, or set LOVABLE_DIR"
    OUT="$LOVABLE_DIR/.output"
  fi
  [ -f "$OUT/server/index.mjs" ] || die "$OUT/server/index.mjs does not exist — build the Lovable clone first (bunx vite build)"
  OUT="$(cd "$OUT" && pwd -P)"
  take_lock
  if [ -n "${DATA_ORIGIN:-}" ]; then need_free_ports "$PORT_MOCK" "$PORT_HARNESS"; else need_free_ports "$PORT_DATA" "$PORT_MOCK" "$PORT_HARNESS"; fi
  ensure_data_origin
  start_mock
  start_harness "$LOGS/harness-server-lock.log" "$OUT" "$PORT_HARNESS"
  B="http://127.0.0.1:$PORT_HARNESS"
  echo "server-lock: bundle $OUT on $B, data from $DATA_ORIGIN, mock login backend on :$PORT_MOCK"
fi
STAGE="checks"

pass=0; fail=0
t() { # name expected actual
  if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "ok   $1 → $3"; else fail=$((fail+1)); echo "FAIL $1 → expected [$2] got [$3]"; fi
}
code() { lcurl -o /dev/null -w "%{http_code}" "$@"; }
body() { lcurl "$@"; }
hdr()  { lcurl -D - -o /dev/null "$@" | tr -d '\r'; }
code_body() { local c; c=$(lcurl -o "$TMP/o.txt" -w '%{http_code}' "$@") || true; printf '%s %s' "$c" "$(cat "$TMP/o.txt" 2>/dev/null)"; }
# json '<expression in d>' — reads JSON on stdin, prints the value of the expression (nothing when it cannot)
json() { node -e 'let s="";process.stdin.on("data",(c)=>(s+=c)).on("end",()=>{try{const v=new Function("d","return ("+process.argv[1]+")")(JSON.parse(s));console.log(v===undefined||v===null?"":String(v));}catch{console.log("");}});' "$1"; }
sha16() { node -e 'const h=require("crypto").createHash("sha256");process.stdin.on("data",(c)=>h.update(c)).on("end",()=>console.log(h.digest("hex").slice(0,16)));'; }

echo "--- pages stay reachable (the shell holds no corpus text)"
t "GET /" 200 "$(code $B/)"
t "GET /verse/BG_2_13" 200 "$(code $B/verse/BG_2_13)"
t "pages ask not to be indexed (header)" "x-robots-tag: noindex, nofollow" "$(hdr $B/ | grep -i '^x-robots-tag')"
t "home HTML carries no verse text" 0 "$(body $B/verse/BG_2_13 | grep -c 'dehino')"

echo "--- data is refused without a pass"
for p in /index/manifest.json /corpus/stage3/verses/BG/BG_2_13.json /kg/manifest.json /pagefind/pagefind-entry.json /corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json; do
  t "no pass $p" 401 "$(code $B$p)"
done
t "401 body" '{"error":"access_required"}' "$(body $B/index/manifest.json)"
t "401 is not cacheable" "cache-control: no-store" "$(hdr $B/index/manifest.json | grep -i '^cache-control')"
t "pagefind library exempt" 200 "$(code $B/pagefind/pagefind.js)"
t "pagefind nested js NOT exempt" 401 "$(code $B/pagefind/fragment/x.js)"
t "HEAD without pass" 401 "$(code -I $B/index/manifest.json)"

echo "--- opening a session"
t "POST no token" 401 "$(code -X POST $B/api/access/session)"
t "POST no token reason" '{"ok":false,"reason":"signed_out"}' "$(body -X POST $B/api/access/session)"
t "POST junk token" 401 "$(code -X POST -H 'Authorization: Bearer notajwt' $B/api/access/session)"
t "POST expired token" 401 "$(code -X POST -H 'Authorization: Bearer aaa.expired.zzz' $B/api/access/session)"
t "POST pending" '403 {"ok":false,"reason":"pending"}' "$(code_body -X POST -H 'Authorization: Bearer aaa.pending.zzz' $B/api/access/session)"
t "POST blocked" '403 {"ok":false,"reason":"blocked"}' "$(code_body -X POST -H 'Authorization: Bearer aaa.blocked.zzz' $B/api/access/session)"
t "POST database error" 503 "$(code -X POST -H 'Authorization: Bearer aaa.down.zzz' $B/api/access/session)"
t "POST database error says why" '{"ok":false,"reason":"unavailable","detail":"database_500"}' "$(body -X POST -H 'Authorization: Bearer aaa.down.zzz' $B/api/access/session)"
R=$(body -X POST -H 'Authorization: Bearer aaa.approved.zzz' $B/api/access/session || true)
echo "     approved answer: $(echo "$R" | cut -c1-200)"
PASS=$(echo "$R" | json 'd.pass')
EXP=$(echo "$R" | json 'd.exp')
case "$EXP" in ''|*[!0-9]*) EXP=0 ;; esac
NOW=$(date +%s)
t "approved ok" true "$(echo "$R" | json 'd.ok === true && d.status === "approved" && d.is_admin === false')"
t "pass lives ~15 min" yes "$([ $((EXP-NOW)) -ge 880 ] && [ $((EXP-NOW)) -le 905 ] && echo yes || echo "no ($((EXP-NOW)))")"
t "admin flag" true "$(body -X POST -H 'Authorization: Bearer aaa.admin.zzz' $B/api/access/session | json 'd.is_admin')"
SC=$(hdr -X POST -H 'Authorization: Bearer aaa.approved.zzz' $B/api/access/session | grep -i '^set-cookie' || true)
echo "     $SC" | cut -c1-80
t "cookie attributes" yes "$(echo "$SC" | grep -q 'HttpOnly' && echo "$SC" | grep -q 'Secure' && echo "$SC" | grep -q 'SameSite=None' && echo "$SC" | grep -q 'Partitioned' && echo "$SC" | grep -q 'Max-Age=900' && echo "$SC" | grep -q 'Path=/' && echo yes || echo no)"
t "session answer not cacheable" "cache-control: no-store" "$(hdr -X POST -H 'Authorization: Bearer aaa.approved.zzz' $B/api/access/session | grep -i '^cache-control')"
t "pending clears cookie" yes "$(hdr -X POST -H 'Authorization: Bearer aaa.pending.zzz' $B/api/access/session | grep -i '^set-cookie' | grep -q 'Max-Age=0' && echo yes || echo no)"

echo "--- data with a pass"
for p in /index/manifest.json /corpus/stage3/verses/BG/BG_2_13.json /kg/manifest.json /pagefind/pagefind-entry.json /corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json; do
  t "header pass $p" 200 "$(code -H "X-Vani-Pass: $PASS" $B$p)"
done
t "cookie pass" 200 "$(code -H "Cookie: other=1; vani_pass=$PASS; x=y" $B/index/manifest.json)"
t "guarded answers are private" "cache-control: private, max-age=300" "$(hdr -H "X-Vani-Pass: $PASS" $B/index/manifest.json | grep -i '^cache-control')"
t "vary set" yes "$(hdr -H "X-Vani-Pass: $PASS" $B/index/manifest.json | grep -i '^vary' | grep -qi 'cookie' && echo yes || echo no)"
t "content intact (bytes)" "$(lcurl -f "$DATA_ORIGIN/index/manifest.json" | sha16 || echo "the data origin did not answer")" "$(body -H "X-Vani-Pass: $PASS" $B/index/manifest.json | sha16)"
t "missing file with pass" 404 "$(code -H "X-Vani-Pass: $PASS" $B/index/nope.json)"
t "traversal with pass" 404 "$(code --path-as-is -H "X-Vani-Pass: $PASS" "$B/index/..%2f..%2fpackage.json")"
t "GET session valid" '{"ok":true,"enforced":true,"ready":true,"valid":true' "$(body -H "X-Vani-Pass: $PASS" $B/api/access/session | cut -c1-52)"
t "GET session without pass" '{"ok":true,"enforced":true,"ready":true,"valid":false}' "$(body $B/api/access/session)"

echo "--- forged / broken passes"
UID_=$(echo "$PASS" | cut -d. -f2); SIG=$(echo "$PASS" | cut -d. -f4)
t "other user id" 401 "$(code -H "X-Vani-Pass: v1.22222222-2222-4222-8222-222222222222.$EXP.$SIG" $B/index/manifest.json)"
t "longer expiry" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$((EXP+86400)).$SIG" $B/index/manifest.json)"
if [ "${SIG:0:1}" != A ]; then FLIP="A${SIG:1}"; else FLIP="B${SIG:1}"; fi
t "flipped signature" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$EXP.$FLIP" $B/index/manifest.json)"
t "truncated" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$EXP" $B/index/manifest.json)"
t "empty" 401 "$(code -H "X-Vani-Pass: " $B/index/manifest.json)"
t "garbage" 401 "$(code -H "X-Vani-Pass: $(node -e 'process.stdout.write(require("crypto").randomBytes(225).toString("base64url"))')" $B/index/manifest.json)"
t "wrong version" 401 "$(code -H "X-Vani-Pass: v2.$UID_.$EXP.$SIG" $B/index/manifest.json)"
t "supabase token is not a pass" 401 "$(code -H "X-Vani-Pass: aaa.approved.zzz" $B/index/manifest.json)"
t "bearer token on data path is not a pass" 401 "$(code -H "Authorization: Bearer aaa.approved.zzz" $B/index/manifest.json)"
# Passes made here, by a second implementation of the documented format, with the TEST signing secret of the harness:
# line 1 correctly signed but already expired, line 2 correctly signed and valid, line 3 signed with another secret.
SECRET="$TEST_SERVICE_KEY" node -e '
const c=require("crypto");
const mk=(secret,uid,exp)=>{const key=c.createHmac("sha256","derived:"+secret).update("vani-atlas/access-pass/v1").digest();const body=`v1.${uid}.${exp}`;return body+"."+c.createHmac("sha256",key).update(body).digest("base64url");};
const now=Math.floor(Date.now()/1000);
console.log(mk(process.env.SECRET,"11111111-1111-4111-8111-111111111111",now-5));
console.log(mk(process.env.SECRET,"11111111-1111-4111-8111-111111111111",now+600));
console.log(mk("some-other-secret-0123456789abcdef000","11111111-1111-4111-8111-111111111111",now+600));
' > "$TMP/crafted.txt"
t "correctly signed but expired" 401 "$(code -H "X-Vani-Pass: $(sed -n 1p "$TMP/crafted.txt")" $B/index/manifest.json)"
t "independent implementation of the pass verifies (format is as documented)" 200 "$(code -H "X-Vani-Pass: $(sed -n 2p "$TMP/crafted.txt")" $B/index/manifest.json)"
t "signed with another secret" 401 "$(code -H "X-Vani-Pass: $(sed -n 3p "$TMP/crafted.txt")" $B/index/manifest.json)"

echo "--- sign-out and other methods"
t "DELETE clears cookie" yes "$(hdr -X DELETE $B/api/access/session | grep -i '^set-cookie' | grep -q 'Max-Age=0' && echo yes || echo no)"
t "PUT refused" 405 "$(code -X PUT $B/api/access/session)"
t "POST to data refused" 405 "$(code -X POST -H "X-Vani-Pass: $PASS" $B/index/manifest.json)"

echo
STAGE="result"
result "$pass passed, $fail failed"
[ "$fail" = 0 ] && [ "$pass" -gt 0 ]
