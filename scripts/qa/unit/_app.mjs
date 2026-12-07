/* Load a module of the app (TypeScript, "@/" imports) for a unit test: bundled with the project's own Vite as an SSR
 * build into a temporary folder outside the checkout (removed at exit), then imported. No new dependency: node:test
 * runs the tests (node --test scripts/qa/unit/). Used by every scripts/qa/unit/*.test.mjs. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const cache = new Map();
/** appModule("src/lib/refs.ts") → the module's exports. */
export function appModule(file) {
  if (!cache.has(file)) cache.set(file, (async () => {
    const modules = path.join(ROOT, "node_modules");
    const dir = fs.mkdtempSync(path.join(process.env.UNIT_OUT || os.tmpdir(), "vani-unit-"));
    process.on("exit", () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ } });
    const { build } = await import(pathToFileURL(path.join(modules, "vite/dist/node/index.js")).href);
    await build({
      configFile: false, envFile: false, root: ROOT, publicDir: false, logLevel: "error", mode: "production",
      resolve: { alias: { "@": path.join(ROOT, "src") } },
      build: { ssr: path.join(ROOT, file), outDir: dir, emptyOutDir: true, minify: false, sourcemap: false, copyPublicDir: false, reportCompressedSize: false,
        rollupOptions: { output: { format: "esm", entryFileNames: "mod.mjs" } } },
    });
    return import(pathToFileURL(path.join(dir, "mod.mjs")).href);
  })());
  return cache.get(file);
}
