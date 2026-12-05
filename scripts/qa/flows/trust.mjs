/* Section 9 of the feature tracker — trust: the original file with its checksum, permanent addresses. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { inView, until } from "./lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export default [
  {
    id: "9.1-source", rows: ["9.1"], title: "View source JSON: the SHA-256 computed in the browser is the file's, and matches SHA256SUMS.txt",
    async run(t) {
      const { page } = t; const v = t.need("verse");
      await t.go(`/verse/${v.id}`, { wait: 'main section[aria-label="Translation"]' });
      t.step("View source JSON");
      await page.getByRole("link", { name: "View source JSON" }).first().click();
      const rel = `verses/${v.id.split("_")[0]}/${v.id}.json`;
      await page.waitForURL(`**/source/${rel}`);
      const want = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "public/corpus/stage3", rel))).digest("hex");
      const shown = await until(async () => (await page.locator("main code").allInnerTexts()).map((s) => s.trim()).find((s) => /^[0-9a-f]{64}$/.test(s)), "a SHA-256 on the page", { timeout: 15_000 });
      t.expect(shown === want, `the SHA-256 of public/corpus/stage3/${rel} (${want.slice(0, 12)}…)`, shown, "src/features/provenance/SourceBrowser.tsx");
      t.step("Check against the published checksum list");
      await page.getByRole("button", { name: "Check against the published checksum list" }).click();
      const status = page.locator("main").getByRole("status").filter({ hasText: /checksum|SHA256SUMS/ });
      await until(async () => !/Fetching/.test(await status.first().innerText().catch(() => "Fetching")), "the checksum list to be read", { timeout: 15_000 });
      const said = (await status.first().innerText()).replace(/\s+/g, " ");
      t.expect(/^Matches the checksum published in SHA256SUMS\.txt/.test(said), "“Matches the checksum published in SHA256SUMS.txt”", said, "public/index/SHA256SUMS.txt");
      t.step("Raw text view");
      await page.getByRole("tab", { name: "Raw text" }).click();
      await until(async () => (await page.locator("main pre, main code").allInnerTexts()).some((s) => s.includes(`"${v.id}"`) || s.includes(v.id)), "the raw JSON text with the verse id");
    },
  },
  {
    id: "9.3-permalinks", rows: ["9.3", "1.1"], title: "Permanent addresses: a talk segment (#S05), a purport paragraph (#p3), a verse inside a group",
    async run(t) {
      const { page } = t; const talk = t.need("talk"); const v = t.need("verse");
      const seg = Math.min(5, talk.segments);
      const anchor = `S${String(seg).padStart(2, "0")}`;
      await t.go(`/lectures/${talk.id}#${anchor}`, { wait: `main section#${anchor}`, state: "attached" });
      await until(() => inView(page, `section#${anchor}`, { minTop: -60, maxFrac: 0.6 }), `segment ${seg} at the top of the screen`, { timeout: 8000 });
      await t.go(`/verse/${v.id}#p3`, { wait: 'main section[aria-label="Purport"]' });
      if (await page.locator("#p3").count()) await until(() => inView(page, "#p3", { minTop: -10, maxFrac: 0.95 }), "purport paragraph 3 on screen", { timeout: 8000 });
      else t.warn(`${v.id} has fewer than three purport paragraphs; #p3 not checked`);
      // a verse translated together with its neighbours ("Texts 16–18") keeps an address of its own
      for (const key of ["BG_1", "BG_2", "BG_3"]) {
        const ch = t.index(`public/index/verses/ch/${key}.json`);
        const g = ch?.verses?.find((x) => /[–-]/.test(x.label));
        if (!g) continue;
        const [, end] = g.label.split(/[–-]/); const start = Number(g.id.split("_").at(-1));
        const asked = `${g.id.split("_").slice(0, -1).join("_")}_${String(start + 1).padStart(2, "0")}`;
        if (start + 1 > Number(end)) continue;
        t.step(`open /verse/${asked}, a verse inside “${g.label}”`);
        await page.goto(`/verse/${asked}`, { waitUntil: "domcontentloaded" });
        await page.waitForURL(`**/verse/${g.id}`, { timeout: 15_000 });
        await page.locator('main section[aria-label="Translation"]').waitFor();
        break;
      }
    },
  },
];
