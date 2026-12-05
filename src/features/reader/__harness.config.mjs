import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
const root = "/home/user/kcke_corpus";
export default defineConfig({
  root,
  cacheDir: "/tmp/claude-0/s/770239987828/scratchpad/.vite-reader",
  plugins: [react(), tailwindcss(), { name: "reader-harness-entry", transformIndexHtml: (html) => html.replace("/src/main.tsx", "/src/features/reader/__harness.tsx") }],
  resolve: { alias: { "@": `${root}/src` } },
  server: { host: "127.0.0.1", port: 5392, strictPort: true, hmr: false, watch: null },
});
