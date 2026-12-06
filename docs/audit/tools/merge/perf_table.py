#!/usr/bin/env python3
"""Speed figures per route → S/merged/speed.md, from S/shared/perf/quiet_new.json (quiet machine, newest plain build)."""
import json, os
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
j = json.load(open(S + "/shared/perf/quiet_new.json"))
kb = lambda b: f"{(b or 0) / 1024:,.0f}"
out = []
out.append(f"Measured {j.get('startedAt', '')[:16].replace('T', ' ')}–{j.get('finishedAt', '')[11:16]} UTC on the newest plain build (commit `c2ee82182`, the code of releases 11–13; release 14 changed only the sign-in page), "
           f"4 cores, load average at start {j['machine']['loadavgAtStart'][0]} (every reviewer was stopped). One cold load per route at 1440×900, empty cache; "
           "sizes are what a compressing host would send (brotli, computed from each file); layout shift (CLS) is the median of three loads per width. "
           "Local server, so first-content and largest-content times show the work of the browser, not of a network; the slow-connection table below adds that.\n")
out.append("| Route | Requests | Total KB | of it script | fonts | data | First content ms | Largest content ms | Long tasks ms | CLS desktop | CLS phone | Largest shift comes from |")
out.append("|---|---|---|---|---|---|---|---|---|---|---|---|")
for name, o in j["routes"].items():
    w = o.get("weight") or {}
    bk = w.get("byKind", {})
    data = sum((bk.get(k, {}) or {}).get("br", 0) for k in ("json", "pagefind", "sem", "bin"))
    cls = o.get("cls") or {}
    d, p = (cls.get("desktop") or {}), (cls.get("phone") or {})
    worst = ""
    src = d if (d.get("median") or 0) >= (p.get("median") or 0) else p
    if src and (src.get("median") or 0) >= 0.05 and src.get("worst"):
        m = src["worst"][0].get("moved") or []
        worst = (m[0] if m else "")[-70:].replace("|", "\\|")
    f = lambda v: "—" if v is None else (f"{v:.3f}" if v >= 0.0005 else "0")
    lcp = (w.get("lcp") or {}).get("t")
    out.append(f"| `{o.get('route', name)}` | {(w.get('total') or {}).get('requests', '—')} | {kb((w.get('total') or {}).get('br'))} | {kb((bk.get('js') or {}).get('br'))} | {kb((bk.get('font') or {}).get('br'))} | {kb(data)} | {w.get('fcp', '—')} | {lcp if lcp is not None else '—'} | {(w.get('longTasks') or {}).get('totalMs', '—')} | {'**' + f(d.get('median')) + '**' if (d.get('median') or 0) > 0.1 else f(d.get('median'))} | {'**' + f(p.get('median')) + '**' if (p.get('median') or 0) > 0.1 else f(p.get('median'))} | {('`…' + worst + '`') if worst else ''} |")
t = j.get("throttled") or {}
if t.get("routes"):
    out.append(f"\n**A phone on a slow connection** (375×812, DevTools \"Slow 4G\": 1.44 Mbit/s down, 562 ms latency; processor slowed {t.get('cpuRate', 4)}×; files compressed, HTTP/2; one cold load each):\n")
    out.append("| Route | First content ms | Largest content ms | Usable ms | Requests | KB | CLS | Long tasks ms |")
    out.append("|---|---|---|---|---|---|---|---|")
    rr = t["routes"]
    items = rr.items() if isinstance(rr, dict) else [(x.get("route"), x) for x in rr]
    for name, o in items:
        runs = o.get("runs") or [o]
        x = runs[0]
        g = lambda *ks: next((x.get(k) for k in ks if x.get(k) is not None), "—")
        lcp = x.get("lcp"); lcp = lcp.get("t") if isinstance(lcp, dict) else lcp
        tot = x.get("total") or {}
        lt = x.get("longTasks") or {}
        cls = x.get("cls")
        out.append(f"| `{o.get('route', name)}` | {g('fcp')} | {lcp if lcp is not None else '—'} | {g('usableMs', 'usable')} | {tot.get('requests', g('requests'))} | {kb(tot.get('br')) if tot else '—'} | {cls if cls is not None else '—'} | {lt.get('totalMs', '—') if isinstance(lt, dict) else lt} |")
s = j.get("search") or {}
if s:
    out.append(f"\n**Search**, cold, not slowed, 1440×900: first result on screen after a median of {s.get('firstResultMsMedian')} ms for `/search?q=surrender`"
               + (f" and {s.get('kindLinkFirstResultMsMedian')} ms for `/search?q=surrender&kind=verse`" if s.get('kindLinkFirstResultMsMedian') else "") + ".")
    for r in (s.get("runs") or [])[:1]:
        b = r.get("untilFirstResult") or r.get("until") or {}
        if b:
            out.append(f"Until that first result the browser has made {b.get('requests', '?')} requests for {kb(b.get('br'))} KB (compressed).")
os.makedirs(S + "/merged", exist_ok=True)
open(S + "/merged/speed.md", "w", encoding="utf-8").write("\n".join(out) + "\n")
print("\n".join(out)[:6000])
