# Orchestrator state (kept current; read this first after a context reset)

Reviewed commit: 4274632bdf223074aa643a62d6c7bfea74b5496e (00:09 UTC). Newest on the builders' branch: c2ee82182 (01:02 UTC,
releases 11-13, "every builder finished"). v-atlas origin/main: ed32a2c (= release 13). Live deployment at 01:32: 1adc8bcd.
My branch: claude/festive-meitner-5ifye5 (no commits yet; nothing in docs/audit yet).

## Servers
- 4901-4930: plain build of 4274632bd (S/dist). 4931-4938: plain build of c2ee82182 (S/dist-new; sources S/src-new).
- Locked build (v-atlas ed32a2c, mock login): data :4851, mock :4852, app :4853 (shared: my suites + A15);
  second instance mock :4872, app :4873 (A14 only). Built copies: S/lock/work/lovable-copy/.output, S/lock/copy2/.output.
- Worktree S/wt-gen (A10c) must be removed at the end: git -C /home/user/kcke_corpus worktree remove --force S/wt-gen

## Results of my own runs
- Live (signed out): locked at releases 12 and 13 (S/shared/live/verify_live*.txt, liveprobe*.txt, probe_more.txt,
  probe_server_files_r13.txt); GitHub repo hkht-dev/kcke_corpus is PUBLIC (github_visibility.txt).
- Lock suites at release-13 code: browser 42/42 (S/lock/locktest.log), server 56/56 (S/lock/server_lock.log).
  At the reviewed commit (A8a rehearsal, PUSH=0): smoke 82/82, flows 49/49, 56, 42.
- Signed in as made-up approved reader through the locked build: smoke 163/164 (+ the one, /me/highlights phone,
  3/3 alone) S/lock/smoke-approved*; flows 47/49 (3.6-today: clock set to 2028 -> session renewal refused by the mock;
  8.4-bookmark: mock stores no rows) S/lock/flows-approved*; crawl S/lock/crawl-approved.jsonl (running, slow).
- Plain build, reviewed commit: smoke 491/492 (sepia desktop /knowledge/instructions notFound flag -> A11 analyses),
  flows 47/49 under load, 49/49 calmer, phone 44/44 (S/agents/A11/*).

## Agents (limit: 20 at once)
Finished: A8a, A8b, A5a.
Running (resumed or new): A1a A2a A2b A3a A4a A6a A7b A9a A9b A9d A10a A10b A10c A10d A10e A11 A12 A13 A14 A15
STILL TO RESUME with SendMessage (stopped by the usage limit, never resumed):
  A1b a50b2b07ceb7b94d7 (4902) · A3b a012d8d2d839122d3 (4906) · A4b a98e70ed0f9b53361 (4908) · A5b adc3337c861682a75 (4910)
  A6b a7160a4ddcfcd1f62 (4912) · A7a a3e7c41aace2b2ac2 (4913) · A9c a737a32d03368afdd (4919)
  (resume text: limit reset; read BRIEF §9 + §10; save as you go; re-check changed areas on ports 4931-4938)

## After the area agents
1. Quiet machine: speed figures (S/agents/A9c/perf_measure.cjs) on 4931 (and locked 4853 signed in).
2. Wave 2: verifiers for critical/high (new build), section writers (design rules + a11y + speed; connection map;
   documentation + not-checked + owner checklist; ROADMAP draft from S/notes/A10e-later-stages.md and idea findings).
3. Merge: tools/merge.py dups -> S/merged/decisions.json -> tools/assemble.py -> tools/build_report.py (use the NEW
   tracker in S/src-new/docs) -> tools/rules_grid.py.
4. Fast-forward my branch to c2ee82182 (no agents running), write docs/audit/{AUDIT_REPORT.md,findings.jsonl,ROADMAP.md,
   evidence/}, scan for e-mail addresses/tokens (never copy S/shared/live/home.html: it holds the host's statistics
   token), commit with the attribution lines, push -u origin claude/festive-meitner-5ifye5, remove worktree.
5. Chat: summary, ten most important findings, five upgrades first, what could not be checked, owner checks.

## Decisions so far: S/merged/decisions.json (merges, severities, my verification notes)
Dropped idea: "unrecorded release after release 10" (the newest documents record releases 11-13).
User instruction (01:35): no sign-in on the live site; signed-in checks only on the local locked build with made-up
users; mark as "owner check" only what needs the real service; re-run failing flows alone before calling them defects;
re-check findings in areas changed by releases 12-13.
