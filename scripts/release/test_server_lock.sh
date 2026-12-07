#!/usr/bin/env bash
# The server lock, checked with curl against a built Lovable server bundle (about 190 checks, 40–90 seconds).
#
#   LOVABLE_DIR=<Lovable clone> scripts/release/test_server_lock.sh     tests <Lovable clone>/.output
#   scripts/release/test_server_lock.sh <path to .output>               tests that bundle
#   BASE=http://127.0.0.1:4853 DATA_ORIGIN=<address> scripts/release/test_server_lock.sh
#                                    tests a harness you started yourself: nothing is started or stopped
#                                    (for writing checks; its mock login backend must be freshly started). The
#                                    groups that start the bundle again with other settings need the .output folder:
#                                    they are skipped and counted as skipped.
#
# Without BASE the script starts what it needs — a mock login backend of its own (never a shared one: other tests
# change the people in a mock), the bundle under harness.mjs and, unless DATA_ORIGIN is given, a data server
# (scripts/qa/serve.mjs) over this repository's public/ and data/stage4 — and stops exactly those processes when
# it ends. It does not build anything: build the clone first (bunx vite build).
#
# The groups: pages stay reachable (and what any page's head shows a visitor and a link preview: the name, one
# sentence, the app icon — the home page, a deep link, an unknown address) · data is refused without a pass (also to a
# person who opens the address: a page, not JSON, with the same head) · opening a session (also: sign-in tokens the
# database refused, from one address or one IPv6 /64, are slowed down) · data with a pass (the header or the cookie,
# either is enough) · forged and broken passes · sign-out and other methods — then the same bundle started again,
# one start per state, on the same port:
#   · a missing or blank setting: the lock stays on and refuses (fail closed) — every combination of the three
#     database settings, a blank value, the switch, the off switch with and without a data token;
#   · the signing secret: a dedicated VANI_ACCESS_SECRET replaces the derived key; a short one is not used (logged);
#   · the data source: what a visitor without a pass can make the server fetch (only the two Pagefind library
#     files), and when the server stops asking a source that refuses (three refusals in a row, per source);
#   · the edge cache (imitated by harness.mjs): a kept copy needs a pass like any other; copies an older release kept
#     under its own key are never served (the key carries the proxy's version); stage 4 stays withheld on a hit;
#   · a private data repository read with GITHUB_DATA_TOKEN: GitHub's raw file host imitated by the mock
#     (harness.mjs GITHUB_RAW_STANDIN) — the token goes there and nowhere else; a wrong token shows as missing files
#     and the server log says why.
#
#   WORK_DIR     logs and scratch files, default ${TMPDIR:-/tmp}/vani-release (logs in WORK_DIR/logs)
#   PORT_BASE    default 4850; this script uses +1 (data server), +2 (mock login backend), +3 (harness)
#   DATA_ORIGIN  an address that serves /index, /corpus, /kg and /pagefind; default: the data server started here
#
# Prints one "ok", "FAIL" or "skip" line per check and, as its last line, "RESULT: <n> passed, <m> failed"
# (", <k> skipped" with BASE). Exit code 0 only when every check that ran passed. What the checks cover and how to add
# one: docs/RELEASING.md.
set -euo pipefail
TOOL=server-lock
# shellcheck source=scripts/release/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# TEST VALUE ONLY — made up; mock_login_backend.mjs (/__github) accepts exactly this one as the data repository's token.
TEST_DATA_TOKEN="test-data-token-0123456789abcdef"

case "${1:-}" in -h|--help) print_help "${BASH_SOURCE[0]}"; exit 0 ;; esac
[ $# -le 1 ] || usage_error "too many arguments"
arm
STAGE="preparing"
need node curl
setup_work
TMP="$WORK_DIR/tmp/server-lock.$$"
mkdir -p "$TMP"
cleanup_extra() { rm -rf "$TMP"; rmdir "$WORK_DIR/tmp" 2>/dev/null || true; }

OUT=""; HARNESS_PID=""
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
  HARNESS_PID=$LAST_PID
  B="http://127.0.0.1:$PORT_HARNESS"
  echo "server-lock: bundle $OUT on $B, data from $DATA_ORIGIN, mock login backend on :$PORT_MOCK"
fi
MOCK="http://127.0.0.1:$PORT_MOCK"
STAGE="checks"

pass=0; fail=0; skipped=0
t() { # name expected actual
  if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "ok   $1 → $3"; else fail=$((fail+1)); echo "FAIL $1 → expected [$2] got [$3]"; fi
}
skip() { skipped=$((skipped+$2)); echo "skip $1 ($2 checks)"; }
code() { lcurl -o /dev/null -w "%{http_code}" "$@"; }
body() { lcurl "$@"; }
hdr()  { lcurl -D - -o /dev/null "$@" | tr -d '\r'; }
code_body() { local c; c=$(lcurl -o "$TMP/o.txt" -w '%{http_code}' "$@") || true; printf '%s %s' "$c" "$(cat "$TMP/o.txt" 2>/dev/null)"; }
# json '<expression in d>' — reads JSON on stdin, prints the value of the expression (nothing when it cannot)
json() { node -e 'let s="";process.stdin.on("data",(c)=>(s+=c)).on("end",()=>{try{const v=new Function("d","return ("+process.argv[1]+")")(JSON.parse(s));console.log(v===undefined||v===null?"":String(v));}catch{console.log("");}});' "$1"; }
sha16() { node -e 'const h=require("crypto").createHash("sha256");process.stdin.on("data",(c)=>h.update(c)).on("end",()=>console.log(h.digest("hex").slice(0,16)));'; }
open_pass() { body -X POST -H 'Authorization: Bearer aaa.approved.zzz' "$B/api/access/session" | json 'd.pass'; }

echo "--- pages stay reachable (the shell holds no corpus text)"
t "GET /" 200 "$(code $B/)"
t "GET /verse/BG_2_13" 200 "$(code $B/verse/BG_2_13)"
t "pages ask not to be indexed (header)" "x-robots-tag: noindex, nofollow" "$(hdr $B/ | grep -i '^x-robots-tag')"
t "pages may be framed only by the site and the Lovable editor" "content-security-policy: frame-ancestors 'self' https://lovable.dev https://*.lovable.dev" "$(hdr $B/verse/BG_2_13 | grep -i '^content-security-policy')"
t "pages switch off camera, microphone and location" "permissions-policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()" "$(hdr $B/ | grep -i '^permissions-policy')"
# What anyone reads in a page's head, and what a link preview shows when a member pastes an address — a deep link as
# much as the home page (lovable/overlay/src/vani/public-head.ts): the name, one sentence, and the app icon as the
# picture at an ABSOLUTE address of this site, twitter:card summary; each tag exactly once, no other og:/twitter: tag
# (a page without its own og:image gets the hosting's screenshot injected — audit O-03). Owner's decision, 6 Dec 2026.
# head_tags <html file> [origin] — "<tag>=<content>" for the title, description, og:* and twitter:*, sorted, one per line
# (a tag that appears twice is listed twice); "the picture's address" is written as {origin} when it starts with [origin].
head_tags() { node -e '
const html=require("fs").readFileSync(process.argv[1],"utf8"), origin=process.argv[2]||"";
const dec=(s)=>s.replace(/&quot;/g,"\"").replace(/&#x27;|&#39;/g,"\x27").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&");
const out=[];
for (const m of html.matchAll(/<title[^>]*>([^<]*)<\/title>/gi)) out.push("title="+dec(m[1]));
for (const m of html.matchAll(/<meta\s([^>]*?)\/?>/gi)) {
  const a={}; for (const x of m[1].matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) a[x[1].toLowerCase()]=dec(x[2]);
  const k=a.property??a.name; if (!k||!(k==="description"||/^(og|twitter):/.test(k))) continue;
  let v=a.content??""; if (origin && v.startsWith(origin+"/")) v="{origin}"+v.slice(origin.length);
  out.push(k+"="+v);
}
console.log(out.sort().join("\n"));' "$@"; }
WANT_HEAD='description=A private library, by invitation.
og:description=A private library, by invitation.
og:image:alt=Vāṇī Atlas
og:image={origin}/icons/icon-512.png
og:site_name=Vāṇī Atlas
og:title=Vāṇī Atlas
og:type=website
title=Vāṇī Atlas
twitter:card=summary
twitter:image={origin}/icons/icon-512.png'
for p in / /verse/BG_2_13 /letters/zz-no-such-letter /zz-no-such-page; do
  body "$B$p" > "$TMP/head.html" || true
  t "the head of $p: the name, one sentence, the app icon at this site's address (link previews), nothing more" "$WANT_HEAD" "$(head_tags "$TMP/head.html" "$B")"
done
body -H 'Host: vani-atlas.example.invalid' "$B/verse/BG_2_13" > "$TMP/head.html" || true
t "the picture's address is the one the page was asked for (not a fixed host)" "og:image=http://vani-atlas.example.invalid/icons/icon-512.png" "$(head_tags "$TMP/head.html" | grep '^og:image=')"
t "the picture is served to anyone, without a pass" "200 image/png" "$(lcurl -o /dev/null -w '%{http_code} %{content_type}' $B/icons/icon-512.png | cut -d';' -f1)"
t "home HTML carries no verse text" 0 "$(body $B/verse/BG_2_13 | grep -c 'dehino')"

echo "--- data is refused without a pass"
for p in /index/manifest.json /corpus/stage3/verses/BG/BG_2_13.json /kg/manifest.json /pagefind/pagefind-entry.json /corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json; do
  t "no pass $p" 401 "$(code $B$p)"
done
t "401 body" '{"error":"access_required"}' "$(body $B/index/manifest.json)"
t "401 is not cacheable" "cache-control: no-store" "$(hdr $B/index/manifest.json | grep -i '^cache-control')"
t "pagefind library exempt" 200 "$(code $B/pagefind/pagefind.js)"
t "pagefind worker exempt (new Worker cannot carry a header)" 200 "$(code $B/pagefind/pagefind-worker.js)"
t "pagefind nested js NOT exempt" 401 "$(code $B/pagefind/fragment/x.js)"
for n in pagefind-ui.js pagefind-ui.css pagefind-highlight.js pagefind-modular-ui.js zz-not-there.js zz.mjs PAGEFIND.JS; do
  t "pagefind: any other name needs a pass ($n)" 401 "$(code $B/pagefind/$n)"
done
t "HEAD without pass" 401 "$(code -I $B/index/manifest.json)"
NAV=(-H 'Sec-Fetch-Mode: navigate' -H 'Sec-Fetch-Dest: document' -H 'Accept: text/html,application/xhtml+xml,*/*;q=0.8')
t "a person who opens a data address gets a page (401, HTML)" "401 text/html" "$(lcurl -o /dev/null -w '%{http_code} %{content_type}' "${NAV[@]}" $B/corpus/stage3/verses/BG/BG_2_13.json | cut -d';' -f1)"
body "${NAV[@]}" $B/corpus/stage3/verses/BG/BG_2_13.json > "$TMP/refusal.html" || true
t "the page says what to do" yes "$(grep -q 'This file belongs to a private library' "$TMP/refusal.html" && grep -q 'sign in, and follow the link again' "$TMP/refusal.html" && grep -q 'href="/"' "$TMP/refusal.html" && echo yes || echo no)"
t "the page holds no text of the library and loads nothing" yes "$(! grep -q 'dehino' "$TMP/refusal.html" && ! grep -qi '<script\|src=' "$TMP/refusal.html" && echo yes || echo no)"
t "the page's head is every page's head (a raw-file link pasted into a chat): the name, one sentence, the app icon" "$WANT_HEAD" "$(head_tags "$TMP/refusal.html" "$B")"
t "the page is not cacheable" "cache-control: no-store" "$(hdr "${NAV[@]}" $B/index/manifest.json | grep -i '^cache-control')"
t "the page's own fetches still get JSON" '{"error":"access_required"}' "$(body -H 'Sec-Fetch-Mode: cors' -H 'Accept: text/html' $B/index/manifest.json)"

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
# Refused attempts from one address (the host names it in cf-connecting-ip): 30 a minute, then the database is not asked.
CALLS0=$(body $MOCK/__calls | json 'd.calls')
for i in $(seq 1 30); do code -X POST -H 'cf-connecting-ip: 203.0.113.7' -H "Authorization: Bearer aaa.nobody$i.zzz" $B/api/access/session > /dev/null; done
CALLS1=$(body $MOCK/__calls | json 'd.calls')
t "30 refused attempts from one address all reach the database" 30 "$((CALLS1-CALLS0))"
t "the 31st is refused without asking the database" '503 {"ok":false,"reason":"unavailable","detail":"too_many_attempts"}' "$(code_body -X POST -H 'cf-connecting-ip: 203.0.113.7' -H 'Authorization: Bearer aaa.nobody31.zzz' $B/api/access/session)"
t "…the database was not asked" "$CALLS1" "$(body $MOCK/__calls | json 'd.calls')"
t "another address is not slowed down" 401 "$(code -X POST -H 'cf-connecting-ip: 203.0.113.8' -H 'Authorization: Bearer aaa.nobody32.zzz' $B/api/access/session)"
# Only tokens the database refused count: requests that cost nothing (no sign-in token at all) never keep the approved
# readers of a shared address from a pass. An IPv6 address counts by its /64 (one subscriber's block, inside which the
# rest of the address can be changed at will); an IPv4 address written as IPv6 counts as that IPv4 address.
CALLS2=$(body $MOCK/__calls | json 'd.calls')
for i in $(seq 1 40); do code -X POST -H 'cf-connecting-ip: 203.0.113.9' -H "Authorization: Bearer junk$i" $B/api/access/session > /dev/null; done
t "40 requests without a sign-in token from one address: refused, the database not asked" "$CALLS2" "$(body $MOCK/__calls | json 'd.calls')"
t "…and not counted: an approved reader at that address still gets a pass" true "$(body -X POST -H 'cf-connecting-ip: 203.0.113.9' -H 'Authorization: Bearer aaa.approved.zzz' $B/api/access/session | json 'd.ok === true && /^v1\./.test(d.pass)')"
for i in $(seq 1 30); do code -X POST -H "cf-connecting-ip: 2001:db8:1:2:$(printf '%x' "$i")::1" -H "Authorization: Bearer aaa.nobodysix$i.zzz" $B/api/access/session > /dev/null; done
t "30 refusals from 30 addresses of one IPv6 /64: another address in it is refused without asking the database" '503 {"ok":false,"reason":"unavailable","detail":"too_many_attempts"}' "$(code_body -X POST -H 'cf-connecting-ip: 2001:0db8:0001:0002:ffff:ffff:ffff:ffff' -H 'Authorization: Bearer aaa.nobodysix31.zzz' $B/api/access/session)"
t "…the next /64 is not slowed down" 401 "$(code -X POST -H 'cf-connecting-ip: 2001:db8:1:3::1' -H 'Authorization: Bearer aaa.nobodysix32.zzz' $B/api/access/session)"
t "an IPv4 address written as IPv6 counts as that address (::ffff:203.0.113.7 is over its limit)" '503 {"ok":false,"reason":"unavailable","detail":"too_many_attempts"}' "$(code_body -X POST -H 'cf-connecting-ip: ::ffff:203.0.113.7' -H 'Authorization: Bearer aaa.nobody33.zzz' $B/api/access/session)"

echo "--- data with a pass"
for p in /index/manifest.json /corpus/stage3/verses/BG/BG_2_13.json /kg/manifest.json /pagefind/pagefind-entry.json /corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json; do
  t "header pass $p" 200 "$(code -H "X-Vani-Pass: $PASS" $B$p)"
done
t "cookie pass" 200 "$(code -H "Cookie: other=1; vani_pass=$PASS; x=y" $B/index/manifest.json)"
t "a good cookie with an empty header" 200 "$(code -H 'X-Vani-Pass;' -H "Cookie: vani_pass=$PASS" $B/index/manifest.json)"
t "a good cookie with a broken header" 200 "$(code -H 'X-Vani-Pass: x' -H "Cookie: vani_pass=$PASS" $B/index/manifest.json)"
t "a good header with a broken cookie" 200 "$(code -H "X-Vani-Pass: $PASS" -H 'Cookie: vani_pass=x' $B/index/manifest.json)"
t "a broken header and a broken cookie" 401 "$(code -H 'X-Vani-Pass: x' -H 'Cookie: vani_pass=y' $B/index/manifest.json)"
t "a person who opens a data address with a pass gets the file" 200 "$(code "${NAV[@]}" -H "Cookie: vani_pass=$PASS" $B/corpus/stage3/verses/BG/BG_2_13.json)"
t "guarded answers are private" "cache-control: private, max-age=300" "$(hdr -H "X-Vani-Pass: $PASS" $B/index/manifest.json | grep -i '^cache-control')"
t "vary set" yes "$(hdr -H "X-Vani-Pass: $PASS" $B/index/manifest.json | grep -i '^vary' | grep -qi 'cookie' && echo yes || echo no)"
t "content intact (bytes)" "$(lcurl -f "$DATA_ORIGIN/index/manifest.json" | sha16 || echo "the data origin did not answer")" "$(body -H "X-Vani-Pass: $PASS" $B/index/manifest.json | sha16)"
t "missing file with pass" 404 "$(code -H "X-Vani-Pass: $PASS" $B/index/nope.json)"
t "traversal with pass" 404 "$(code --path-as-is -H "X-Vani-Pass: $PASS" "$B/index/..%2f..%2fpackage.json")"
# A few hundred stage 4 files name the e-mail address of the person who supplied an input file: the mirror keeps it,
# a reader never gets it (the server withholds it as the raw-file viewer does). One such file, found in the data:
SAMPLE=$(cd "$REPO" && timeout 30 grep -rl --include='*.json' -m1 -E '"input_file_supplied_by": *"[^"]*@' data/stage4 2>/dev/null | head -n 1 || true)
if [ -n "$SAMPLE" ]; then
  S4="/corpus/stage4/${SAMPLE#data/stage4/}"
  body -H "X-Vani-Pass: $PASS" "$B$S4" > "$TMP/s4.json"
  t "stage 4: no e-mail address reaches the reader" 0 "$(grep -cE '[^[:space:]"]@[^[:space:]"]+[.][A-Za-z]' "$TMP/s4.json" || true)"
  t "stage 4: the rest of that file is there, the address marked as withheld" yes "$(node -e 'const d=require("fs").readFileSync(process.argv[1],"utf8");JSON.parse(d);console.log(d.includes("[withheld]")?"yes":"no")' "$TMP/s4.json" 2>/dev/null || echo "not JSON")"
  t "stage 4: the answer says something was withheld" "x-data-withheld: e-mail" "$(hdr -H "X-Vani-Pass: $PASS" "$B$S4" | grep -i '^x-data-withheld')"
else
  skip "stage 4: no file with a supplier's address found in data/stage4 (nothing to withhold)" 3
fi
t "stage 4: a file without an address arrives byte for byte" "$(lcurl -f "$DATA_ORIGIN/corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json" | sha16 || echo "the data origin did not answer")" "$(body -H "X-Vani-Pass: $PASS" $B/corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json | sha16)"
t "GET session valid" '{"ok":true,"enforced":true,"ready":true,"valid":true' "$(body -H "X-Vani-Pass: $PASS" $B/api/access/session | cut -c1-52)"
t "GET session valid (cookie, broken header)" '{"ok":true,"enforced":true,"ready":true,"valid":true' "$(body -H 'X-Vani-Pass: x' -H "Cookie: vani_pass=$PASS" $B/api/access/session | cut -c1-52)"
t "GET session without pass" '{"ok":true,"enforced":true,"ready":true,"valid":false}' "$(body $B/api/access/session)"

echo "--- forged / broken passes"
UID_=$(echo "$PASS" | cut -d. -f2); SIG=$(echo "$PASS" | cut -d. -f4)
t "other user id" 401 "$(code -H "X-Vani-Pass: v1.22222222-2222-4222-8222-222222222222.$EXP.$SIG" $B/index/manifest.json)"
t "longer expiry" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$((EXP+86400)).$SIG" $B/index/manifest.json)"
if [ "${SIG:0:1}" != A ]; then FLIP="A${SIG:1}"; else FLIP="B${SIG:1}"; fi
t "flipped signature" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$EXP.$FLIP" $B/index/manifest.json)"
t "truncated" 401 "$(code -H "X-Vani-Pass: v1.$UID_.$EXP" $B/index/manifest.json)"
t "empty" 401 "$(code -H 'X-Vani-Pass;' $B/index/manifest.json)"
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

# ---------------------------------------------------------------------------------------------------------------
# The same bundle, started again with other settings: one start per state, each replacing the one before on the
# same port. Only test values; every setting of the shell is taken away first (as start_harness does).
U="SUPABASE_URL=$MOCK"; K="SUPABASE_PUBLISHABLE_KEY=$TEST_PUBLISHABLE_KEY"; S="SUPABASE_SERVICE_ROLE_KEY=$TEST_SERVICE_KEY"
VARIANT=0; VLOG=""
variant() { # variant <label> [NAME=value …] — DATA_ORIGIN as above unless one of the settings names it
  local label="$1"; shift
  VARIANT=$((VARIANT+1)); VLOG="$LOGS/harness-server-lock-$VARIANT.log"
  if [ -n "$HARNESS_PID" ]; then stop_pid "$HARNESS_PID"; HARNESS_PID=""; fi
  start_bg "$VLOG" env -u VANI_REQUIRE_ACCESS -u VANI_ACCESS_SECRET -u GITHUB_DATA_TOKEN -u GITHUB_RAW_STANDIN -u DATA_REPO -u DATA_REF \
    -u DATA_ORIGIN -u DATA_ORIGIN_STAGE4 -u STRIP_COOKIES -u EDGE_CACHE_STANDIN -u SUPABASE_URL -u SUPABASE_PUBLISHABLE_KEY -u SUPABASE_SERVICE_ROLE_KEY \
    DATA_ORIGIN="$DATA_ORIGIN" "$@" node "$HERE/harness.mjs" "$OUT" "$PORT_HARNESS"
  HARNESS_PID=$LAST_PID
  wait_http "the bundle ($label)" "$HARNESS_PID" "$B/api/access/session" "$VLOG"
  echo "  [$label]"
}
closed() { # closed <label> <status of a data file without a pass> [settings…] — three checks
  local label="$1" want="$2"; shift 2
  variant "$label" "$@"
  t "$label: the health check says on, not ready" '{"ok":true,"enforced":true,"ready":false,"valid":false}' "$(body $B/api/access/session)"
  t "$label: data refused" "$want" "$(code $B/corpus/stage3/verses/BG/BG_2_13.json)"
  t "$label: nobody gets a pass" '503 {"ok":false,"reason":"unavailable","detail":"not_configured"}' "$(code_body -X POST -H 'Authorization: Bearer aaa.approved.zzz' $B/api/access/session)"
}

echo "--- the login stand-in keeps each made-up reader's rows, as the database does (the browser suites rely on it)"
SB=(-H 'apikey: pk_test' -H 'Content-Type: application/json')
lcurl -o /dev/null -X POST $MOCK/__reset
t "a reader saves a bookmark" 201 "$(code "${SB[@]}" -H 'Authorization: Bearer aaa.approved.zzz' -X POST -d '{"user_id":"11111111-1111-4111-8111-111111111111","kind":"verse","item_id":"BG_2_13","note":"n1"}' $MOCK/rest/v1/saved_items)"
t "…it comes back on the next read, with its note" "BG_2_13 n1" "$(body "${SB[@]}" -H 'Authorization: Bearer aaa.approved.zzz' "$MOCK/rest/v1/saved_items?select=item_id,note" | json 'd.map((r) => r.item_id + " " + r.note).join(",")')"
t "…another reader does not see it" "0" "$(body "${SB[@]}" -H 'Authorization: Bearer aaa.admin.zzz' "$MOCK/rest/v1/saved_items?select=item_id" | json 'd.length')"
t "…nobody writes a row for someone else" 403 "$(code "${SB[@]}" -H 'Authorization: Bearer aaa.approved.zzz' -X POST -d '{"user_id":"22222222-2222-4222-8222-222222222222","kind":"verse","item_id":"BG_1_1"}' $MOCK/rest/v1/saved_items)"
lcurl -o /dev/null "${SB[@]}" -H 'Authorization: Bearer aaa.approved.zzz' -X POST -d '{}' $MOCK/rest/v1/rpc/delete_my_data
t "…\"Delete my data\" empties it" "0" "$(body "${SB[@]}" -H 'Authorization: Bearer aaa.approved.zzz' "$MOCK/rest/v1/saved_items?select=item_id" | json 'd.length')"
lcurl -o /dev/null -X POST $MOCK/__reset

echo "--- a missing or blank setting: the lock stays on and refuses (fail closed)"
if [ -z "$OUT" ]; then skip "with BASE: needs the .output folder to start the bundle again" 43; else
  # without a signing secret nothing can be checked: 503; with one, passes are still checked: 401
  closed "no database settings at all" 503
  closed "no service-role key" 503 "$U" "$K"
  closed "only the service-role key" 401 "$S"
  closed "no publishable key" 401 "$U" "$S"
  closed "no database address" 401 "$K" "$S"
  closed "only the database address" 503 "$U"
  closed "only the publishable key" 503 "$K"
  closed "a blank service-role key" 503 "$U" "$K" "SUPABASE_SERVICE_ROLE_KEY=   "
  closed "an empty database address" 401 "SUPABASE_URL=" "$K" "$S"
  closed "a blank publishable key" 401 "$U" "SUPABASE_PUBLISHABLE_KEY= " "$S"
  closed "VANI_REQUIRE_ACCESS=1 and nothing else" 503 "VANI_REQUIRE_ACCESS=1"
  closed "an unknown VANI_REQUIRE_ACCESS value" 503 "VANI_REQUIRE_ACCESS=maybe"
  closed "a data token and nothing else" 503 "GITHUB_DATA_TOKEN=$TEST_DATA_TOKEN"
  variant "the off switch on a host with a data token" "$U" "$K" "$S" "VANI_REQUIRE_ACCESS=0" "GITHUB_DATA_TOKEN=$TEST_DATA_TOKEN"
  t "off switch + data token: the lock stays on" '{"ok":true,"enforced":true,"ready":true,"valid":false}' "$(body $B/api/access/session)"
  t "off switch + data token: data refused" 401 "$(code $B/corpus/stage3/verses/BG/BG_2_13.json)"
  variant "the off switch (VANI_REQUIRE_ACCESS=0)" "$U" "$K" "$S" "VANI_REQUIRE_ACCESS=0"
  t "off switch: the health check says so (verify_live.sh and /admin/access show it)" '{"ok":true,"enforced":false,"ready":true,"valid":false}' "$(body $B/api/access/session)"
  variant "all three settings (the normal case)" "$U" "$K" "$S"
  t "all three settings: on and ready" '{"ok":true,"enforced":true,"ready":true,"valid":false}' "$(body $B/api/access/session)"
fi

echo "--- the signing secret: VANI_ACCESS_SECRET (at least 32 characters) replaces the derived key; a shorter one is not used, and the log says so"
if [ -z "$OUT" ]; then skip "with BASE: needs the .output folder to start the bundle again" 6; else
  # craft <signing secret with its prefix> — a pass for the approved reader, valid for ten minutes, made here by a second
  # implementation of the documented format (key = HMAC-SHA256(secret, label); "dedicated:" or "derived:" + the value)
  craft() { SECRET="$1" node -e 'const c=require("crypto");const key=c.createHmac("sha256",process.env.SECRET).update("vani-atlas/access-pass/v1").digest();const body=`v1.11111111-1111-4111-8111-111111111111.${Math.floor(Date.now()/1000)+600}`;console.log(body+"."+c.createHmac("sha256",key).update(body).digest("base64url"));'; }
  DEDICATED="test-dedicated-signing-secret-0123456789abcdef"   # TEST VALUE ONLY — made up, 46 characters
  variant "a dedicated signing secret" "$U" "$K" "$S" "VANI_ACCESS_SECRET=$DEDICATED"
  t "a pass signed with the dedicated secret opens the data" 200 "$(code -H "X-Vani-Pass: $(craft "dedicated:$DEDICATED")" $B/index/manifest.json)"
  t "…a pass signed with the key derived from the service-role key does not (setting the secret signs everyone out)" 401 "$(code -H "X-Vani-Pass: $(craft "derived:$TEST_SERVICE_KEY")" $B/index/manifest.json)"
  t "…and a pass the server hands out now works" 200 "$(code -H "X-Vani-Pass: $(open_pass)" $B/index/manifest.json)"
  variant "a signing secret shorter than 32 characters" "$U" "$K" "$S" "VANI_ACCESS_SECRET=too-short-secret"
  t "a short secret is not used: passes are signed with the derived key" 200 "$(code -H "X-Vani-Pass: $(craft "derived:$TEST_SERVICE_KEY")" $B/index/manifest.json)"
  t "…the server log says so" yes "$(grep -q 'VANI_ACCESS_SECRET is shorter than 32 characters and is NOT used' "$VLOG" && echo yes || echo no)"
  t "…once per server instance, and never the value itself" "1 0" "$(grep -c 'VANI_ACCESS_SECRET is shorter' "$VLOG" || true) $(grep -c 'too-short-secret' "$VLOG" || true)"
fi

echo "--- the data source: what a visitor without a pass can make the server fetch, and a source that refuses"
if [ -z "$OUT" ]; then skip "with BASE: needs the .output folder to start the bundle again" 14; else
  variant "data from the mock's data stand-in" "$U" "$K" "$S" "DATA_ORIGIN=$MOCK/__origin"
  P2=$(open_pass)
  lcurl -o /dev/null -X POST -d '{"reset":true}' $MOCK/__data
  for n in pagefind-ui.js pagefind-ui.css pagefind-highlight.js zz-not-there-1.js zz-not-there-2.css zz.mjs; do code $B/pagefind/$n > /dev/null; done
  for p in /index/manifest.json /corpus/stage3/verses/BG/BG_2_13.json /pagefind/fragment/x.pf_fragment /corpus/stage4/x.json; do code $B$p > /dev/null; done
  t "ten requests without a pass: none reached the data source" 0 "$(body $MOCK/__data | json 'd.requests')"
  t "pagefind.js is fetched for anyone" 200 "$(code $B/pagefind/pagefind.js)"
  t "pagefind-worker.js is fetched for anyone" 200 "$(code $B/pagefind/pagefind-worker.js)"
  t "…and these two are all that reached it" "/pagefind/pagefind.js /pagefind/pagefind-worker.js" "$(body $MOCK/__data | json 'd.log.map((r) => r.path).join(" ")')"
  t "with a pass the data comes from the source" 200 "$(code -H "X-Vani-Pass: $P2" $B/kg/manifest.json)"
  t "stage 4 is read from data/stage4" 200 "$(code -H "X-Vani-Pass: $P2" $B/corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json)"
  lcurl -o /dev/null -X POST -d '{"status":429,"times":1}' $MOCK/__data
  t "one refusal from the source: that file answers 503" 503 "$(code -H "X-Vani-Pass: $P2" $B/index/books.json)"
  t "…and the next file is asked for again and served" 200 "$(code -H "X-Vani-Pass: $P2" $B/index/stats.json)"
  t "…also the library file" 200 "$(code $B/pagefind/pagefind.js)"
  lcurl -o /dev/null -X POST -d '{"status":403,"times":3}' $MOCK/__data
  for p in /index/books.json /index/lectures.json /index/letters.json; do code -H "X-Vani-Pass: $P2" $B$p > /dev/null; done
  N=$(body $MOCK/__data | json 'd.requests')
  t "after three refusals in a row the source is not asked for half a minute" "503 Data source temporarily unavailable" "$(code_body -H "X-Vani-Pass: $P2" $B/index/manifest.json)"
  t "…nothing more reached it" "$N" "$(body $MOCK/__data | json 'd.requests')"
  t "…the answer says when to try again" "retry-after: 30" "$(hdr -H "X-Vani-Pass: $P2" $B/index/manifest.json | grep -i '^retry-after')"
  t "…and the server log says why" yes "$(grep -q 'not asked again for 30 s' "$VLOG" && echo yes || echo no)"
  t "…the session is not affected" '{"ok":true,"enforced":true,"ready":true,"valid":true' "$(body -H "X-Vani-Pass: $P2" $B/api/access/session | cut -c1-52)"
fi

echo "--- the edge cache (the host keeps data answers in caches.default; imitated by the harness): a kept copy needs a pass like any other, and copies kept by an older proxy are never served"
if [ -z "$OUT" ]; then skip "with BASE: needs the .output folder to start the bundle again" 9; else
  variant "an edge cache (harness.mjs EDGE_CACHE_STANDIN)" "$U" "$K" "$S" "EDGE_CACHE_STANDIN=1"
  P5=$(open_pass)
  edge_keys() { body "$B/__harness/edge-cache" | json 'd.keys.join("\n")'; }
  kept() { local i=0; while [ "$i" -lt 50 ]; do if edge_keys | grep -q -- "$1\$"; then return 0; fi; sleep 0.1; i=$((i + 1)); done; return 0; }  # the copy is stored after the answer went out
  t "with a pass: the first answer comes from the source" "x-data-cache: MISS" "$(hdr -H "X-Vani-Pass: $P5" $B/index/books.json | grep -i '^x-data-cache')"
  kept /index/books.json
  hdr -H "X-Vani-Pass: $P5" $B/index/books.json > "$TMP/hit.hdr"
  t "…the next one from the edge cache, still private to the reader's browser" "x-data-cache: HIT|cache-control: private, max-age=300" "$(grep -i '^x-data-cache' "$TMP/hit.hdr")|$(grep -i '^cache-control' "$TMP/hit.hdr")"
  t "…with the bytes of the source" "$(lcurl -f "$DATA_ORIGIN/index/books.json" | sha16 || echo "the data origin did not answer")" "$(body -H "X-Vani-Pass: $P5" $B/index/books.json | sha16)"
  t "a kept copy without a pass: refused like any other, page or JSON" "401 401" "$(code $B/index/books.json) $(code "${NAV[@]}" $B/index/books.json)"
  # A copy an older release kept under its own key (the key of release 14, which had no version in it) — for example a
  # stage 4 file from before the e-mail addresses were withheld — must never be served by this one.
  OLDKEY=$(node -e 'console.log(process.argv[1]+"/__vani-data/"+encodeURIComponent(process.argv[2])+"/index/stats.json")' "$B" "$DATA_ORIGIN")
  seed() { lcurl -o /dev/null -X POST -H 'Content-Type: application/json' --data "$(node -e 'console.log(JSON.stringify({url:process.argv[1],body:process.argv[2],headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300, s-maxage=2592000","x-data-cache":"MISS"}}))' "$1" "$2")" "$B/__harness/edge-cache"; }
  seed "$OLDKEY" '{"kept":"vani-test-older-copy"}'
  t "a copy kept under an older release's key is not served (the answer comes from the source)" "x-data-cache: MISS 0" "$(hdr -H "X-Vani-Pass: $P5" $B/index/stats.json | grep -i '^x-data-cache') $(body -H "X-Vani-Pass: $P5" $B/index/stats.json | grep -c 'vani-test-older-copy' || true)"
  kept /index/stats.json
  NEWKEY=$(edge_keys | grep '/index/stats\.json$' | grep -vxF "$OLDKEY" | head -n 1 || true)
  t "…this proxy keeps its copy under a key of its own (with its version)" yes "$([ -n "$NEWKEY" ] && [ "$NEWKEY" != "$OLDKEY" ] && echo yes || echo "no ($NEWKEY)")"
  seed "${NEWKEY:-none}" '{"kept":"vani-test-current-copy"}'
  t "…and what is kept under that key IS served (so the older copy would have been, under the same key)" "x-data-cache: HIT 1" "$(hdr -H "X-Vani-Pass: $P5" $B/index/stats.json | grep -i '^x-data-cache') $(body -H "X-Vani-Pass: $P5" $B/index/stats.json | grep -c 'vani-test-current-copy' || true)"
  if [ -n "$SAMPLE" ]; then
    body -H "X-Vani-Pass: $P5" "$B$S4" > /dev/null
    kept "/corpus/stage4/${SAMPLE#data/stage4/}"
    hdr -H "X-Vani-Pass: $P5" "$B$S4" > "$TMP/s4hit.hdr"; body -H "X-Vani-Pass: $P5" "$B$S4" > "$TMP/s4hit.json"
    t "stage 4 from the edge cache: still no e-mail address" "x-data-cache: HIT 0" "$(grep -i '^x-data-cache' "$TMP/s4hit.hdr") $(grep -cE '[^[:space:]"]@[^[:space:]"]+[.][A-Za-z]' "$TMP/s4hit.json" || true)"
    t "…and the answer still says so" "x-data-withheld: e-mail" "$(grep -i '^x-data-withheld' "$TMP/s4hit.hdr")"
  else
    skip "stage 4 from the edge cache: no file with a supplier's address found in data/stage4" 2
  fi
fi

echo "--- a private data repository read with GITHUB_DATA_TOKEN (GitHub's raw file host imitated by the mock)"
if [ -z "$OUT" ]; then skip "with BASE: needs the .output folder to start the bundle again" 14; else
  variant "GitHub with the right token" "$U" "$K" "$S" "DATA_ORIGIN=" "GITHUB_DATA_TOKEN=$TEST_DATA_TOKEN" "GITHUB_RAW_STANDIN=$MOCK/__github"
  P3=$(open_pass)
  lcurl -o /dev/null -X POST -d '{"reset":true}' $MOCK/__data
  t "no pass: refused, GitHub not asked" "401 0" "$(code $B/index/manifest.json) $(body $MOCK/__data | json 'd.requests')"
  t "with a pass: served from the repository" 200 "$(code -H "X-Vani-Pass: $P3" $B/index/manifest.json)"
  t "the bytes are those of the repository file" "$(sha16 < "$REPO/public/index/manifest.json")" "$(body -H "X-Vani-Pass: $P3" $B/index/manifest.json | sha16)"
  t "stage 4 comes from data/stage4" 200 "$(code -H "X-Vani-Pass: $P3" $B/corpus/stage4/kg_extracted_v8/BG_2_13_kg_v8_claude.json)"
  # the pinned data commit of the tree under test (lovable/apply_overlay.sh writes it into src/vani/data-ref.ts)
  WANT_REF=$(grep -oE '"[0-9a-f]{40}"' "$(dirname "$OUT")/src/vani/data-ref.ts" 2>/dev/null | head -n 1 | tr -d '"' | cut -c1-12 || true)   # none in a copy made with --no-pin
  if [ -n "$WANT_REF" ]; then
    t "the answer names the pinned data commit (x-data-ref = src/vani/data-ref.ts)" "x-data-ref: $WANT_REF" "$(hdr -H "X-Vani-Pass: $P3" $B/kg/manifest.json | grep -i '^x-data-ref')"
  else
    t "the answer names the snapshot (x-data-ref; no data-ref.ts next to the bundle)" yes "$(hdr -H "X-Vani-Pass: $P3" $B/kg/manifest.json | grep -qiE '^x-data-ref: [0-9a-z._/-]{1,12}$' && echo yes || echo no)"
  fi
  hdr -H "X-Vani-Pass: $P3" $B/index/books.json > "$TMP/etag.hdr"
  t "an answer from the source says so, and that this host has no edge cache (x-data-cache: NONE; it exists only on the host or the stand-in)" "x-data-cache: NONE" "$(grep -i '^x-data-cache' "$TMP/etag.hdr")"
  ETAG=$(grep -i '^etag:' "$TMP/etag.hdr" | cut -d' ' -f2-)
  t "with the etag of that answer the next request is answered 304 (GitHub asked with If-None-Match)" 304 "$(code -H "X-Vani-Pass: $P3" -H "If-None-Match: ${ETAG:-none}" $B/index/books.json)"
  t "every request to GitHub carried the token (Authorization: Bearer …)" yes "$(body $MOCK/__data | json 'd.log.length >= 4 && d.log.every((r) => r.auth === "expected") ? "yes" : JSON.stringify(d.log)')"
  t "…for <repo>/<ref>/public/… and <repo>/<ref>/data/stage4/…" yes "$(body $MOCK/__data | json 'd.log.some((r) => /^\/hkht-dev\/kcke_corpus\/[^/]+(\/[^/]+)*\/public\/index\/manifest\.json$/.test(r.path)) && d.log.some((r) => /^\/hkht-dev\/kcke_corpus\/[^/]+(\/[^/]+)*\/data\/stage4\/kg_extracted_v8\//.test(r.path)) ? "yes" : JSON.stringify(d.log.map((r) => r.path))')"
  hdr -H "X-Vani-Pass: $P3" $B/index/manifest.json > "$TMP/gh.hdr"; body -H "X-Vani-Pass: $P3" $B/index/manifest.json > "$TMP/gh.body"
  t "the token never reaches the browser" 0 "$(cat "$TMP/gh.hdr" "$TMP/gh.body" | grep -c "$TEST_DATA_TOKEN" || true)"
  t "the pagefind library still loads for anyone" 200 "$(code $B/pagefind/pagefind.js)"
  variant "GitHub with a token that cannot read the repository" "$U" "$K" "$S" "DATA_ORIGIN=" "GITHUB_DATA_TOKEN=not-the-right-token" "GITHUB_RAW_STANDIN=$MOCK/__github"
  P4=$(open_pass)
  t "a token that cannot read it: files are missing (GitHub answers 404)" 404 "$(code -H "X-Vani-Pass: $P4" $B/index/manifest.json)"
  t "…and the server log says why" yes "$(grep -q 'the data repository answered 404' "$VLOG" && echo yes || echo no)"
  t "…the lock is still on" '{"ok":true,"enforced":true,"ready":true,"valid":false}' "$(body $B/api/access/session)"
fi

echo
STAGE="result"
if [ "$skipped" -gt 0 ]; then result "$pass passed, $fail failed, $skipped skipped"; else result "$pass passed, $fail failed"; fi
[ "$fail" = 0 ] && [ "$pass" -gt 0 ]
