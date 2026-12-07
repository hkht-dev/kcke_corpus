/* Unit tests of the pure functions in src/lib/refs.ts that every page trusts: verse ids and their labels, the link
 * code of the source, citations in running text, diacritic folding, dates (audit A11-07, A11-22). The expected values
 * are the examples the functions' own comments give. Run: node --test scripts/qa/unit/ */
import test from "node:test";
import assert from "node:assert/strict";
import { appModule } from "./_app.mjs";

const R = await appModule("src/lib/refs.ts");

test("divisionKey: the chapter (or book) a verse id belongs to", () => {
  for (const [id, want] of [["BG_2_13", "BG_2"], ["SB_1_02_006", "SB_1_02"], ["CC_MADHYA_20_108", "CC_MADHYA_20"], ["ISO_02", "ISO"], ["NOI_03", "NOI"]])
    assert.equal(R.divisionKey(id), want, id);
});

test("verseLabel: the label a reader sees, never NaN", () => {
  for (const [id, want] of [["BG_2_13", "Bg. 2.13"], ["SB_1_02_006", "SB 1.2.6"], ["CC_MADHYA_20_108", "Cc. Madhya 20.108"], ["CC_ADI_01_001", "Cc. Ādi 1.1"],
    ["ISO_02", "Īśo 2"], ["ISO_00", "Īśo Invocation"], ["SB_2_01_000", "SB 2.1 Invocation"], ["NOI_02", "NoI 2"], ["BG_X", "BG_X"], ["BG_INTRO", "BG_INTRO"]])
    assert.equal(R.verseLabel(id), want, id);
  for (const id of ["BG_2", "SB_1", "CC_MADHYA_20"]) assert.doesNotMatch(R.verseLabel(id), /NaN/, id);
});

test("divisionLabel", () => {
  assert.equal(R.divisionLabel("BG_2"), "Chapter 2");
  assert.equal(R.divisionLabel("SB_1_02"), "Canto 1 · Chapter 2");
  assert.equal(R.divisionLabel("CC_MADHYA_20"), "Madhya-līlā · Chapter 20");
});

test("wikiTarget: the verse a link path of the source names", () => {
  for (const [p, want] of [["bg/4/9", "BG_4_09"], ["sb/7/5/23-24", "SB_7_05_023"], ["cc/madhya/22/31", "CC_MADHYA_22_031"], ["iso/1", "ISO_01"],
    ["iso/0b", "ISO_00"], ["noi/2", "NOI_02"], ["Bhāg./2/3/10", "SB_2_03_010"], ["bg/4", null], ["cc/purana/1/1", null], ["xyz/1/2", null], ["bg/a/b", null]])
    assert.equal(R.wikiTarget(p), want, p);
});

test("unwiki / readLinks: link code reads as its label; words of a transcript stay", () => {
  assert.equal(R.unwiki("as in [[bg/11/39|(Bg. 11.39)]] it says"), "as in (Bg. 11.39) it says");
  assert.equal(R.unwiki("hearing [[sb/2/3/19|[SB 2.3.19] ]]."), "hearing [SB 2.3.19].");
  assert.equal(R.unwiki("hearing [*śravaṇaṁ kīrtanaṁ viṣṇoḥ* [[sb/7/5/23|SB 7.5.23] ]],"), "hearing [*śravaṇaṁ kīrtanaṁ viṣṇoḥ* SB 7.5.23],");
  assert.equal(R.unwiki("the Lord says (Bg. 15.15)]] and"), "the Lord says (Bg. 15.15) and");
  assert.equal(R.unwiki("[[Someone may say that"), "[[Someone may say that");
  assert.equal(R.unwiki("no links here"), "no links here");
  const seen = [];
  R.readLinks("a [[bg/2/13|(Bg. 2.13)]] b", (p, l) => { seen.push([p, l]); return l; });
  assert.deepEqual(seen, [["bg/2/13", "(Bg. 2.13)"]]);
});

test("CITE_RE + citeToId: citations in running text", () => {
  const ids = (s) => [...s.matchAll(R.CITE_RE)].map(R.citeToId);
  assert.deepEqual(ids("see Bg. 2.13 and SB 1.2.6"), ["BG_2_13", "SB_1_02_006"]);
  assert.deepEqual(ids("Cc. Ādi 1.1, Cc. Madhya-līlā 20.108"), ["CC_ADI_01_001", "CC_MADHYA_20_108"]);
  assert.deepEqual(ids("Bhagavad-gītā 18.66"), ["BG_18_66"]);
  assert.deepEqual(ids("no citation 2.13 here"), []);
});

test("fold: diacritics and case are folded for matching", () => {
  assert.equal(R.fold("Kṛṣṇa"), "krsna");
  assert.equal(R.fold("Śrīmad-Bhāgavatam"), "srimad-bhagavatam");
  assert.equal(R.fold("Caitanya"), "caitanya");
});

test("fmtDate: UTC calendar date in words; undated said so", () => {
  assert.equal(R.fmtDate("1966-07-13"), "13 July 1966");
  assert.equal(R.fmtDate("1977-11-14"), "14 November 1977");
  assert.equal(R.fmtDate(null), "Undated");
  assert.equal(R.fmtDate(""), "Undated");
  assert.equal(R.fmtDate("1970-03-01", { year: "numeric", month: "short" }), "Mar 1970");
});

test("to: page addresses are built, not written by hand", () => {
  assert.equal(R.to.verse("BG_2_13"), "/verse/BG_2_13");
  assert.equal(R.to.lecture("660219_BG_UNKNOWN_NEW_YORK", 3), "/lectures/660219_BG_UNKNOWN_NEW_YORK#S03");
  assert.equal(R.to.lecture("660219_BG_UNKNOWN_NEW_YORK"), "/lectures/660219_BG_UNKNOWN_NEW_YORK");
});
