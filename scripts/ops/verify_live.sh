#!/bin/bash
# After "publish" in Lovable: wait until the published site serves the new deployment, then check the lock from outside.
#   bash scripts/ops/verify_live.sh <deployment id or a unique part of it> [base url]
#   bash scripts/ops/verify_live.sh - [base url]       no waiting: check whatever is live now, and print its id
# The deployment id is what Lovable's deploy call returned; the site sends it back in the x-deployment-id header. After
# a publication by hand (Publish → Update in the Lovable editor) there is no id to give: use "-" (or no argument).
# What a stranger sees — no pass, no key, no secret is sent — and every check decides the result:
#   - the home page and a deep link answer 200 with "x-robots-tag: noindex";
#   - the session endpoint answers enforced:true, ready:true and valid:false to a visitor without a pass;
#   - every data folder refuses a request without a pass with 401 (GET, and HEAD on the index);
#   - the public head says nothing about the inside (owner's decision, 6 Dec 2026): <title>, description and the link
#     preview's title and description are the fixed ones on the home page and on deep links, and so is the install
#     manifest (EXPECT_TITLE / EXPECT_DESCRIPTION, when the owner changes the wording);
#   - robots.txt keeps crawlers out of the data folders;
#   - the data repository on GitHub refuses an anonymous request (only a note while it is public; PRIVATE_REPO=1);
#   - from the release that carries them (EXPECT_HEADERS, see below): /pagefind/pagefind-ui.js refused, the frame-ancestors
#     and permissions policies on /, the fixed preview picture.
# /pagefind/pagefind.js is library code and is served (by design). The last line starts with "RESULT:". Exit code 0 =
# live and locked; 1 = a check failed, or the deployment did not go live within 12 minutes; 2 = the site did not answer.
# VERIFY_JSON=<file> also writes the result as JSON (time, deployment id, failures) for the release record.
# The outside watch runs it every few hours: .github/workflows/live-watch.yml (docs/RELEASING.md §5).
set -uo pipefail
D="${1:--}"; U="${2:-https://vani-atlas.lovable.app}"; U="${U%/}"
EXPECT_TITLE="${EXPECT_TITLE:-Vāṇī Atlas}"; EXPECT_DESCRIPTION="${EXPECT_DESCRIPTION:-A private library, by invitation.}"
FAILS=""
bad() { echo "  !! $*"; FAILS="$FAILS$*"$'\n'; }
# the deployment's id only: the header also carries a time and a signature that change with every answer
dep() { curl -sI --max-time 15 "$U/" 2>/dev/null | tr -d '\r' | grep -i '^x-deployment-id:' | head -n 1 | sed -E 's/^[^:]*:[[:space:]]*//; s/^[^.]*\.([0-9a-fA-F-]{8,})\..*$/\1/'; }
finish() {   # finish <exit code> <result text>
  echo "RESULT: $2"
  if [ -n "${VERIFY_JSON:-}" ]; then
    FAILS="$FAILS" python3 -c 'import json, os, sys; f = [l for l in os.environ["FAILS"].split("\n") if l]; json.dump({"checkedAt": sys.argv[1], "base": sys.argv[2], "deployment": sys.argv[3], "ok": not f and sys.argv[5] == "0", "result": sys.argv[4], "failures": f}, open(sys.argv[6], "w"), indent=1, ensure_ascii=False)' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$U" "${NOW:-}" "$2" "$1" "$VERIFY_JSON" || echo "(could not write $VERIFY_JSON)"
  fi
  exit "$1"
}
if [ "$D" != - ]; then
  for i in $(seq 1 90); do dep | grep -q -- "$D" && break; sleep 8; done
fi
date -u +"%H:%M:%S UTC"
NOW=$(dep)
if [ -z "$NOW" ] && [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$U/")" = 000 ]; then finish 2 "CHECK FAILED — $U did not answer"; fi
if [ "$D" != - ] && ! printf '%s' "$NOW" | grep -q -- "$D"; then
  echo "NOT LIVE after 12 minutes: the site serves ${NOW:-no x-deployment-id}"; FAILS="deployment $D is not live"; finish 1 "CHECK FAILED — deployment $D is not live"
fi
echo "LIVE: x-deployment-id ${NOW:-(none sent — not a Lovable deployment?)}"
echo "--- pages (want 200 and noindex)"
for p in / /verse/BG_2_13; do
  H=$(curl -sI --max-time 15 "$U$p" 2>/dev/null | tr -d '\r')
  st=$(printf '%s\n' "$H" | grep -E '^HTTP/' | tail -n 1); rt=$(printf '%s\n' "$H" | grep -i '^x-robots-tag:' | head -n 1)
  echo "$p → ${st:-no answer}; ${rt:-no x-robots-tag}"
  printf '%s' "$st" | grep -q ' 200' || bad "$p does not answer 200"
  printf '%s' "$rt" | grep -qi 'noindex' || bad "$p does not carry x-robots-tag: noindex"
done
echo "--- session (no pass)"; S=$(curl -s --max-time 15 "$U/api/access/session"); printf '%s\n' "$S" | tr '\n' ' ' | cut -c1-200
for kv in '"enforced":true' '"ready":true' '"valid":false'; do
  printf '%s' "$S" | tr -d ' \n\r\t' | grep -q "$kv" || bad "the session answer lacks $kv (enforced:false = the lock is off and the data is open; ready:false = nobody can get in — docs/LOVABLE_SUPABASE.md §5)"
done
echo "--- data without a pass (want 401)"
for p in /index/manifest.json /index/letters.json /index/stage4/summary.json /index/sem/manifest.json /kg/manifest.json /kg/timeline.json /corpus/SOURCE.json /corpus/stage3/verses/BG/BG_2_13.json /corpus/stage4/verses/BG_2_13.json /pagefind/pagefind-entry.json; do
  c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U$p"); printf "%s → %s\n" "$p" "$c"; [ "$c" = 401 ] || bad "$p answers $c without a pass"
done
c=$(curl -s -o /dev/null -I -w '%{http_code}' --max-time 20 "$U/index/manifest.json"); printf "HEAD /index/manifest.json → %s\n" "$c"; [ "$c" = 401 ] || bad "HEAD /index/manifest.json answers $c without a pass"
printf "/pagefind/pagefind.js → %s (library code, served by design)\n" "$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U/pagefind/pagefind.js")"
# From the first release with lock-server's changes of 6 Dec (A8a-03, O-01, O-03): the Pagefind interface file is
# refused, / sends a frame-ancestors and a permissions policy, the preview picture is the fixed icon. EXPECT_HEADERS=1
# makes these decide; default 1 when a deployment id is given (right after releasing the current tree), 0 for "-" (the
# outside watch: set it to 1 there once such a release is live). With 0 they are printed as notes.
EXPECT_HEADERS="${EXPECT_HEADERS:-$([ "$D" != - ] && echo 1 || echo 0)}"
soft() { if [ "$EXPECT_HEADERS" = 1 ]; then bad "$*"; else echo "  note (not yet required; EXPECT_HEADERS=0): $*"; fi; }
echo "--- the lock's headers and the preview picture (EXPECT_HEADERS=$EXPECT_HEADERS)"
c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U/pagefind/pagefind-ui.js"); echo "/pagefind/pagefind-ui.js → $c"
[ "$c" = 401 ] || soft "/pagefind/pagefind-ui.js answers $c without a pass (want 401: only pagefind.js and pagefind-worker.js are public, A8a-03)"
H=$(curl -sI --max-time 15 "$U/" 2>/dev/null | tr -d '\r'); csp=$(printf '%s\n' "$H" | grep -i '^content-security-policy:' | head -n 1); pp=$(printf '%s\n' "$H" | grep -i '^permissions-policy:' | head -n 1)
echo "${csp:-no content-security-policy}"; echo "${pp:-no permissions-policy}"
for k in "frame-ancestors" "'self'" "https://lovable.dev" "https://*.lovable.dev"; do printf '%s' "$csp" | grep -qF -- "$k" || { soft "/ does not send content-security-policy: frame-ancestors 'self' https://lovable.dev https://*.lovable.dev (O-01)"; break; }; done
for k in 'camera=()' 'microphone=()' 'geolocation=()' 'payment=()' 'usb=()'; do printf '%s' "$pp" | grep -qF -- "$k" || { soft "/ does not send permissions-policy: camera=(), microphone=(), geolocation=(), payment=(), usb=() (O-01)"; break; }; done
IMG=$(curl -s --max-time 20 "$U/" | grep -oiE '<meta[^>]+(og|twitter):image[^>]*>' | grep -oiE 'content="[^"]*"' | sed -E 's/^content="//; s/"$//' | sort -u)
echo "preview pictures: ${IMG:-none}" | tr '\n' ' '; echo
[ -n "$IMG" ] || soft "the home page names no preview picture (want /icons/icon-512.png, O-03)"
for i in $IMG; do case "$i" in */icons/icon-512.png) ;; *) soft "the link preview shows $i, not /icons/icon-512.png — the host still injects its screenshot: tell the owner (O-03)"; break ;; esac; done
echo "--- what a visitor can read (want title \"$EXPECT_TITLE\", description \"$EXPECT_DESCRIPTION\")"
HEADPY='import html.parser, json, sys
want_t, want_d, what = sys.argv[1], sys.argv[2], sys.argv[3]
raw = sys.stdin.read()
if what == "manifest":
    try: m = json.loads(raw)
    except Exception: print("the install manifest is not JSON"); sys.exit(1)
    bad = [k for k, v in (("name", want_t), ("description", want_d)) if m.get(k) != v]
    print("install manifest: name %r, description %r" % (m.get("name"), m.get("description")))
    for k in bad: print("BAD the install manifest %s is %r" % (k, m.get(k)))
    sys.exit(1 if bad else 0)
class P(html.parser.HTMLParser):
    def __init__(s): super().__init__(); s.t = None; s.inT = False; s.m = {}
    def handle_starttag(s, tag, a):
        a = dict(a)
        if tag == "title" and s.t is None: s.inT = True; s.t = ""
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k and k not in s.m: s.m[k] = a.get("content")
    def handle_endtag(s, tag):
        if tag == "title": s.inT = False
    def handle_data(s, d):
        if s.inT: s.t += d
p = P(); p.feed(raw)
got = {"title": (p.t or "").strip(), "description": p.m.get("description"), "og:title": p.m.get("og:title", want_t), "og:description": p.m.get("og:description", want_d), "twitter:title": p.m.get("twitter:title", want_t), "twitter:description": p.m.get("twitter:description", want_d)}
print("%s: title %r, description %r" % (what, got["title"], got["description"]))
bad = [k for k in got if got[k] != (want_t if k.endswith("title") else want_d)]
for k in bad: print("BAD %s: %s is %r" % (what, k, got[k]))
sys.exit(1 if bad else 0)'
for p in / /verse/BG_2_13 /knowledge/concept/Concept_Krishna /letters; do
  out=$(curl -s --max-time 20 "$U$p" | python3 -c "$HEADPY" "$EXPECT_TITLE" "$EXPECT_DESCRIPTION" "$p" 2>&1) || bad "the head of $p names something else: $(printf '%s\n' "$out" | grep '^BAD' | head -n 3 | tr '\n' ' ')"
  printf '%s\n' "$out" | grep -v '^BAD'
done
out=$(curl -s --max-time 20 "$U/manifest.webmanifest" | python3 -c "$HEADPY" "$EXPECT_TITLE" "$EXPECT_DESCRIPTION" manifest 2>&1) || bad "the install manifest names something else: $(printf '%s\n' "$out" | grep -v '^install' | head -n 3 | tr '\n' ' ')"
printf '%s\n' "$out" | grep '^install'
R=$(curl -s --max-time 20 "$U/robots.txt" | tr -d '\r')
if printf '%s\n' "$R" | grep -qx 'Disallow: /'; then echo "robots.txt: Disallow: /"
else
  miss=""; for d in /index/ /corpus/ /kg/ /pagefind/; do printf '%s\n' "$R" | grep -qx "Disallow: $d" || miss="$miss $d"; done
  if [ -n "$miss" ]; then bad "robots.txt does not keep crawlers out of:$miss"; else echo "robots.txt: the data folders are disallowed"; fi
fi
# The data repository: the site reads the data from GitHub at the pinned commit. While the repository is public anyone
# can read the data there without approval (owner's decision; A8b-23): a note. Once it is private, PRIVATE_REPO=1 (in
# .github/workflows/live-watch.yml) makes an anonymous answer with the data a failure.
RAW="${DATA_RAW_URL:-https://raw.githubusercontent.com/hkht-dev/kcke_corpus/HEAD/public/index/manifest.json}"
rc=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$RAW" 2>/dev/null || true)
case "$rc" in
  401|403|404) echo "data repository: an anonymous request is refused ($rc)" ;;
  200) if [ "${PRIVATE_REPO:-0}" = 1 ]; then bad "the data repository gives the data to an anonymous request ($RAW)"
       else echo "data repository: public — the data can be read on GitHub without approval (owner decision 1, docs/OWNER_STEPS_LOCK_SERVER.md §1; PRIVATE_REPO=1 makes it a failure)"; fi ;;
  *) echo "data repository: no clear answer (http ${rc:-none}) — not judged" ;;
esac
if [ -z "$FAILS" ]; then finish 0 "live and locked ($NOW)"; else finish 1 "CHECK FAILED — $(printf '%s' "$FAILS" | grep -c .) problem(s), see the lines marked !! above"; fi
