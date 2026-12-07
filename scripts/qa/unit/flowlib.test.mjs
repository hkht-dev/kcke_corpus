/* The helpers the behaviour tests trust (scripts/qa/flows/lib.mjs): number formatting and reading, folding — a fault
 * here would make flows pass that should fail (audit A11-22). Run: node --test scripts/qa/unit/ */
import test from "node:test";
import assert from "node:assert/strict";
import { nf, num, fold, esc } from "../flows/lib.mjs";

test("nf / num: a count printed and read back", () => {
  assert.equal(nf(6582), "6,582");
  assert.equal(nf(null), "0");
  assert.equal(num("6,582 letters"), 6582);
  assert.equal(num(nf(1405300)), 1405300);
});
test("fold: the same folding as the app's", () => {
  assert.equal(fold("Kṛṣṇa"), "krsna");
  assert.equal(fold(undefined), "");
});
test("esc: a string used as a pattern matches itself only", () => {
  assert.ok(new RegExp(`^${esc("Bg. 2.13 (a)")}$`).test("Bg. 2.13 (a)"));
  assert.ok(!new RegExp(`^${esc("Bg. 2.13")}$`).test("Bgx 2x13"));
});
