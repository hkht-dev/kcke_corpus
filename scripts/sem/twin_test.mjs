#!/usr/bin/env node
/**
 * Tokenizer twin test: the browser tokenizer (src/features/sem/tokenize.ts) must split every passage into exactly the
 * tokens the Python generator (scripts/sem/build_sem.py, words()) produced.
 *
 *   python3 scripts/sem/eval_sem.py --work DIR twin --out /tmp/twin.json     500 random passages + tricky strings
 *   node scripts/sem/twin_test.mjs /tmp/twin.json                             exit 1 on any difference
 *
 * Node 22.18 or later runs the TypeScript module directly (type stripping); older Node needs --experimental-strip-types.
 */
import fs from "node:fs";
import { words } from "../../src/features/sem/tokenize.ts";

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/sem/twin_test.mjs twin.json"); process.exit(2); }
const rows = JSON.parse(fs.readFileSync(file, "utf8"));
let bad = 0, tokens = 0;
for (const r of rows) {
  const js = words(r.text);
  tokens += js.length;
  const same = js.length === r.tokens.length && js.every((w, i) => w === r.tokens[i]);
  if (!same) {
    bad++;
    const at = js.findIndex((w, i) => w !== r.tokens[i]);
    if (bad <= 5) console.log(`DIFFERENT (unit ${r.i}) at token ${at}: js ${JSON.stringify(js.slice(at, at + 5))} python ${JSON.stringify(r.tokens.slice(at, at + 5))}`);
  }
}
console.log(`${rows.length} passages, ${tokens} tokens: ${bad ? `${bad} DIFFER` : "identical token streams"}`);
process.exit(bad ? 1 : 0);
