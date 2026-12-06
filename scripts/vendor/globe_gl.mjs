#!/usr/bin/env node
/* Builds src/features/timeplace/vendor/globe-gl.js — globe.gl and the small libraries it bundles, as ONE ES module
   WITHOUT three.js's WebGPU renderer, its shading language (TSL) and the h3 hexagon library.

   Why (audit finding A9c-07): the 3D globe (src/features/timeplace/Globe3D.tsx) draws with WebGL and uses no WebGPU,
   heat-map or hexagon layer, yet globe.gl imports all three at the top of its modules, so every reader of /globe
   downloaded and parsed about 260 KB (gzip) of script that never runs. The published site is built by Lovable with
   its own build settings (this repository's vite.config.ts is not used there), so the trim cannot be a build alias:
   it is done here, once, and the result is committed. Both builds then import the trimmed module.

   Kept as imports, so that the app has one copy of each: `three` and its examples/addons, and d3 (written as the
   package "d3", which re-exports every d3-* module the globe libraries use). Everything else globe.gl needs is inside.
   The three left-out modules are replaced by stand-ins that throw if anything ever calls them — only the layers
   Globe3D does not use would (heat maps, hexagon bins, hexed polygons, the WebGPU renderer).

   Run it after every change of the versions of globe.gl, three-globe, three-render-objects or three in package.json:
       node scripts/vendor/globe_gl.mjs            (writes the module, then checks it)
       node scripts/vendor/globe_gl.mjs --check    (only checks: exit 1 when the committed module is not from the
                                                    installed versions, or imports one of the left-out modules)
       node scripts/vendor/globe_gl.mjs --out <file>   (writes the module elsewhere, to try a change first)
   Then open /globe in all three themes (3D and flat map), and run the globe flows of scripts/qa/flows. */
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outAt = process.argv.indexOf("--out");      // --out <file>: write elsewhere (to try a change before it is kept)
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : path.join(ROOT, "src/features/timeplace/vendor/globe-gl.js");
const req = createRequire(path.join(ROOT, "package.json"));
const nm = (p) => path.join(ROOT, "node_modules", p);
const version = (p) => JSON.parse(fs.readFileSync(path.join(nm(p), "package.json"), "utf8")).version;
const KEY = ["globe.gl", "three-globe", "three-render-objects", "three"].map((p) => `${p}@${version(p)}`).join(" ");
const LEFT_OUT = ["three/webgpu", "three/tsl", "h3-js"];

/** the names globe.gl's libraries take from the three left-out modules, each a stand-in that throws */
const ABSENT = {
  "three/webgpu": { what: "three.js's WebGPU renderer", classes: ["WebGPURenderer", "StorageInstancedBufferAttribute"], fns: [] },
  "three/tsl": { what: "three.js's shading language (TSL)", classes: [], fns: ["Fn", "If", "uniform", "storage", "float", "instanceIndex", "Loop", "sqrt", "sin", "cos", "asin", "exp", "negate"] },
  "h3-js": { what: "the h3 hexagon library", classes: [], fns: ["latLngToCell", "cellToLatLng", "cellToBoundary", "polygonToCells"] },
};
const D3 = new Set("array axis brush chord color contour delaunay dispatch drag dsv ease fetch force format geo hierarchy interpolate path polygon quadtree random scale scale-chromatic selection shape time time-format timer transition zoom".split(" ").map((s) => `d3-${s}`));

function check(code) {
  const problems = [];
  const head = code.slice(0, 6000);
  if (!head.includes(`@generated ${KEY}`)) problems.push(`the module was not made from the installed versions (${KEY}): run node scripts/vendor/globe_gl.mjs`);
  const imports = [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)].map((m) => m[1]);
  for (const id of imports) if (LEFT_OUT.includes(id)) problems.push(`it still imports ${id}`);
  for (const id of imports) if (!(id === "three" || id.startsWith("three/") || id === "d3")) problems.push(`unexpected import ${id}`);
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(code.replace(/@generated [^\n]*/, ""))) problems.push("it contains something that looks like an e-mail address");
  return problems;
}

if (process.argv.includes("--check")) {
  const problems = fs.existsSync(OUT) ? check(fs.readFileSync(OUT, "utf8")) : [`${path.relative(ROOT, OUT)} is missing`];
  for (const p of problems) console.error(`globe-gl.js: ${p}`);
  if (!problems.length) console.log(`globe-gl.js is current (${KEY})`);
  process.exit(problems.length ? 1 : 0);
}

const { build } = await import(pathToFileURL(req.resolve("vite")).href);
const seen = new Set();      // package folders whose code went into the module
const pkgOf = (file) => {
  let dir = path.dirname(file);
  while (dir.startsWith(path.join(ROOT, "node_modules"))) {
    const pj = path.join(dir, "package.json");
    if (fs.existsSync(pj)) { const j = JSON.parse(fs.readFileSync(pj, "utf8")); if (j.name && j.version) return dir; }
    dir = path.dirname(dir);
  }
  return null;
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "globe-gl-"));
try {
  await build({
    configFile: false, root: ROOT, logLevel: "warn", publicDir: false,
    plugins: [{
      name: "vani:left-out",
      enforce: "pre",
      resolveId(id) { return LEFT_OUT.includes(id) ? `\0left-out:${id}` : null; },
      load(id) {
        if (!id.startsWith("\0left-out:")) return null;
        const a = ABSENT[id.slice("\0left-out:".length)];
        const no = `() => { throw new Error(${JSON.stringify(`${a.what} is not part of the trimmed globe module (scripts/vendor/globe_gl.mjs)`)}); }`;
        return [`const no = ${no};`, ...a.classes.map((c) => `export class ${c} { constructor() { no(); } }`), ...a.fns.map((f) => `export const ${f} = no;`)].join("\n");
      },
      transform(_code, id) { if (!id.startsWith("\0")) { const p = pkgOf(id.split("?")[0]); if (p) seen.add(p); } return null; },
    }],
    build: {
      outDir: tmp, emptyOutDir: true, minify: true, sourcemap: false, target: "es2022", copyPublicDir: false, reportCompressedSize: false,
      lib: { entry: path.join(nm("globe.gl"), "dist/globe.gl.mjs"), formats: ["es"], fileName: () => "globe-gl.js" },
      rollupOptions: {
        external: (id) => !LEFT_OUT.includes(id) && !id.startsWith("\0") && (id === "three" || id.startsWith("three/") || id === "d3" || D3.has(id)),
        output: { paths: (id) => (D3.has(id) ? "d3" : id) },
      },
    },
  });
  const body = fs.readFileSync(path.join(tmp, "globe-gl.js"), "utf8").replace(/\n?\/\/# sourceMappingURL=.*$/, "");

  // the notices of every package inside the module: name, version, licence, copyright line (any e-mail address removed)
  const rows = [...seen].map((dir) => {
    const j = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    const lic = fs.readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
    const text = lic ? fs.readFileSync(path.join(dir, lic), "utf8") : "";
    const copy = (text.match(/^.*\bcopyright\b.*$/gim) ?? [])
      .filter((l) => (/^\s*(copyright|\(c\)|©)/i.test(l) || /copyright\s*(\(c\)|©)/i.test(l)) && !/notice|holders|permission|licen[cs]e|owner|licensor|waived|related rights/i.test(l))
      .map((l) => l.replace(/<?[\w.+-]+@[\w-]+\.[\w.-]+>?/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    const repo = typeof j.repository === "string" ? j.repository : j.repository?.url ?? "";
    return { name: j.name, version: j.version, license: typeof j.license === "string" ? j.license : j.license?.type ?? "see the package", copy, repo: repo.replace(/^git\+/, "").replace(/\.git$/, "") };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const lic = new Set(rows.map((r) => r.license));
  const header = [
    "/*! Trimmed globe.gl for Vāṇī Atlas — DO NOT EDIT: made by scripts/vendor/globe_gl.mjs",
    ` * @generated ${KEY}`,
    " * globe.gl and the libraries below as one ES module, without three.js's WebGPU renderer, its shading language (TSL)",
    " * and the h3 hexagon library (stand-ins that throw take their place). `three` and `d3` stay imports of the app.",
    " *",
    " * Inside, with their licences (each package's full licence text is in its own folder under node_modules):",
    ...rows.map((r) => ` *   ${r.name} ${r.version} — ${r.license}${r.copy.length ? ` — ${r.copy.join("; ")}` : ""}`),
    ...(lic.has("MIT") ? [
      " *",
      " * MIT licence: Permission is hereby granted, free of charge, to any person obtaining a copy of this software and",
      " * associated documentation files (the \"Software\"), to deal in the Software without restriction, including without",
      " * limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the",
      " * Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:",
      " * The above copyright notice and this permission notice shall be included in all copies or substantial portions of",
      " * the Software. THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT",
      " * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT",
      " * SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF",
      " * CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS",
      " * IN THE SOFTWARE.",
    ] : []),
    ...(lic.has("ISC") ? [
      " *",
      " * ISC licence: Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee",
      " * is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.",
      " * THE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING",
      " * ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL,",
      " * DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,",
      " * WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE",
      " * USE OR PERFORMANCE OF THIS SOFTWARE.",
    ] : []),
    ...rows.filter((r) => r.license !== "MIT" && r.license !== "ISC").map((r) => ` * ${r.name}: ${r.license}; the licence text and the source are in the package (${r.repo || "npm"}).`),
    " */",
    "",
  ].join("\n");
  const code = header + body + (body.endsWith("\n") ? "" : "\n");
  const problems = check(code);
  if (problems.length) { for (const p of problems) console.error(`globe-gl.js: ${p}`); process.exit(1); }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, code);
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${(code.length / 1024).toFixed(0)} KiB, ${rows.length} packages inside (${rows.map((r) => r.name).join(", ")})`);
  console.log(`imports kept: ${[...new Set([...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((m) => m[1]))].join(", ")}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
