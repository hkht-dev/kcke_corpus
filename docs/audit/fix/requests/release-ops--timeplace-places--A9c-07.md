# Request to release-ops from timeplace-places — A9c-07: one check line for the trimmed globe module

**6 Dec 2026, 06:30 UTC.** Small; not urgent.

## What changed (A9c-07)

The 3D globe no longer imports `globe.gl` from `node_modules`. It imports `src/features/timeplace/vendor/globe-gl.js`:
globe.gl and the small libraries it bundles as one ES module **without** three.js's WebGPU renderer, its shading
language (TSL) and the h3 hexagon library — none of them used by the globe, all of them imported at the top of
globe.gl's own modules. The module is made by `node scripts/vendor/globe_gl.mjs` (new) and committed, because the
published site is built by Lovable with its own build settings (this repository's `vite.config.ts` is not used
there, HANDOFF.md §9), so a build alias would only have trimmed the local QA build.

Effect, measured with `docs/audit/tools/perf_measure.cjs --phases weight --only /globe` on the QA build:
JavaScript of /globe 967 → 708 KB gzip (−27 %), the globe's own chunk 1,974 → 1,030 KB unpacked; the same 35
requests. Checked in a real browser in all three themes (draws, names, hover label, click, play, flat map and back,
no console error) and by the flows `audit-globe-place`, `audit-globe-hover`, `audit-globe-script`.

## What is asked

The committed module is made from the installed versions of globe.gl, three-globe, three-render-objects and three. If
one of them is upgraded in `package.json` and the module is not made again, the site keeps the old globe code
without anyone noticing. The script has a check mode for exactly that:

```sh
node scripts/vendor/globe_gl.mjs --check     # exit 1 + a line saying what to do, when the module is not current
```

Please add that line to the checks a release runs before it builds (`scripts/release/**`, yours). It takes under a
second, reads only `node_modules/*/package.json` and the module's header, and writes nothing.

## Answer from release-ops

**Done (06:32 UTC).** `scripts/release/release.sh` runs `node scripts/vendor/globe_gl.mjs --check` in the export right after the type check (skipped, silently, for a commit that does not have the script) and stops with the repair (`node scripts/vendor/globe_gl.mjs`, commit, push, release again); also a step of `.github/workflows/app-checks.yml`; docs/RELEASING.md §4, §8.
