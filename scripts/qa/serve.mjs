#!/usr/bin/env node
/**
 * Tiny static server for QA: serves a production build WITHOUT copying the 1 GB public/ folder into it.
 *
 *   BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir /tmp/qa_dist --emptyOutDir
 *   node scripts/qa/serve.mjs --dist /tmp/qa_dist --port 4780
 *   node scripts/qa/smoke.mjs --base http://127.0.0.1:4780
 *
 * Lookup order for a request path: <dist>/path → public/path → (/corpus/stage4/** → data/stage4/**) →
 * index.html for anything that looks like a page (single-page-app fallback). No file watching, no caching.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const DIST = path.resolve(arg("dist", path.join(ROOT, "dist")));
const PUBLIC = path.join(ROOT, "public");
const STAGE4 = path.join(ROOT, "data/stage4");
const PORT = Number(arg("port", "4780"));
const HOST = arg("host", "127.0.0.1");

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".map": "application/json",
};

function inside(base, rel) {
  const file = path.resolve(base, "." + path.sep + rel);
  return file === base || file.startsWith(base + path.sep) ? file : null;
}
function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}
function resolve(urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch { return null; }
  if (rel.includes("\0")) return null;
  rel = rel.replace(/^\/+/, "");
  if (rel.startsWith("corpus/stage4/")) {
    const f = inside(STAGE4, rel.slice("corpus/stage4/".length));
    return f && isFile(f) ? f : null;
  }
  for (const base of [DIST, PUBLIC]) {
    const f = inside(base, rel);
    if (f && isFile(f)) return f;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0].split("#")[0];
  let file = resolve(urlPath);
  let status = 200;
  if (!file) {
    // Everything that is not a data or asset path is a page of the single-page app — including page paths that
    // end in a file name, such as /source/verses/BG/BG_2_13.json.
    const fileSpace = /^\/(corpus|index|kg|pagefind|assets|icons|fonts|og)\//.test(urlPath);
    if (!fileSpace) file = path.join(DIST, "index.html");
    else status = 404;
  }
  if (status === 404 || !file || !isFile(file)) {
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end('{"error":"not found"}');
    return;
  }
  const type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  res.writeHead(200, { "Content-Type": type, "Content-Length": fs.statSync(file).size, "Cache-Control": "no-store" });
  if (req.method === "HEAD") { res.end(); return; }
  fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
});
server.listen(PORT, HOST, () => console.log(`qa server: http://${HOST}:${PORT}  dist=${DIST}`));
