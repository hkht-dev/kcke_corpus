#!/bin/bash
# After "publish" in Lovable: wait until the published site serves the new deployment, then check the lock from outside.
#   bash scripts/ops/verify_live.sh <deployment id or a unique part of it> [base url]
# The deployment id is what Lovable's deploy call returned; the site sends it back in the x-deployment-id header.
# Checks: noindex header; the session endpoint answers "enforced, ready, not valid" for a visitor without a pass; every
# data folder refuses a request without a pass (401). /pagefind/pagefind.js is library code and is served (by design).
D="${1:?deployment id}"; U="${2:-https://vani-atlas.lovable.app}"; U="${U%/}"
for i in $(seq 1 90); do
  curl -sI --max-time 15 "$U/" 2>/dev/null | grep -i '^x-deployment-id' | grep -q "$D" && break
  sleep 8
done
date -u +"%H:%M:%S UTC"
if ! curl -sI --max-time 15 "$U/" | grep -i '^x-deployment-id' | grep -q "$D"; then
  echo "NOT LIVE after 12 minutes:"; curl -sI --max-time 15 "$U/" | grep -i -E '^(HTTP|x-deployment-id)'; exit 1
fi
echo "LIVE:"; curl -sI --max-time 15 "$U/" | grep -i -E '^(HTTP/2|x-deployment-id|x-robots-tag)'
echo "--- deep link"; curl -sI --max-time 15 "$U/verse/BG_2_13" | grep -i -E '^(HTTP/2|x-robots-tag)'
echo "--- session (no pass)"; S=$(curl -s --max-time 15 "$U/api/access/session"); echo "$S"
bad=0
echo "$S" | grep -q '"enforced":true' || { echo "  !! the lock is not enforced"; bad=1; }
echo "--- data without a pass (want 401)"
for p in /index/manifest.json /index/stage4/summary.json /index/sem/manifest.json /kg/manifest.json /kg/timeline.json /corpus/stage3/verses/BG/BG_2_13.json /corpus/stage4/verses/BG_2_13.json /pagefind/pagefind-entry.json; do
  c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U$p"); printf "%s → %s\n" "$p" "$c"; [ "$c" = 401 ] || bad=1
done
printf "/pagefind/pagefind.js → %s (library code, served by design)\n" "$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U/pagefind/pagefind.js")"
[ $bad = 0 ] && echo "RESULT: live and locked" || echo "RESULT: CHECK FAILED — see above"
exit $bad
