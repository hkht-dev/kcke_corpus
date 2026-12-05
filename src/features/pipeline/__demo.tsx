// TEMPORARY test harness for the embeddable components (deleted after the browser test).
import { Page, PageHeader } from "@/components/ui";
import { PipelineTeaser, Stage4Card, Stage4Dot, Stage4Pair, useStage4Lookup } from "./index";

const CARDS: ["v" | "l" | "t" | "b" | "s", string][] = [
  ["v", "BG_2_13"], ["l", "740611_SB_2_1_2_PARIS"], ["l", "660330_PU_NEW_YORK"], ["l", "760618_CONV_TORONTO_B"],
  ["t", "LTR_19741008_KARANDHARA_001"], ["t", "LTR_19670610_HAYAGRIVA_001"], ["b", "KRSNA_CH86_P2"], ["s", "SONG_ADITI_PRAYERS"], ["s", "SONG_GITAMALA_NOPE"], ["v", "NOPE_9_9"],
];
export default function Demo() {
  const s4 = useStage4Lookup("t");
  return (
    <Page>
      <PageHeader eyebrow="test" title="Stage 4 embeds" />
      <div data-testid="teaser"><PipelineTeaser /></div>
      <div data-testid="cards" className="mt-6 grid gap-4 sm:grid-cols-2">{CARDS.map(([k, id]) => <Stage4Card key={k + id} kind={k} id={id} />)}</div>
      <ul data-testid="dots" className="mt-6 space-y-1 text-sm text-ink">
        {["BG_2_13", "SB_1_02_006", "CC_ADI_01_097"].map((id) => <li key={id} className="flex items-center gap-2"><Stage4Dot kind="v" id={id} /> {id}</li>)}
        {["760618_CONV_TORONTO_B", "740611_SB_2_1_2_PARIS"].map((id) => <li key={id} className="flex items-center gap-2"><Stage4Dot kind="l" id={id} link showLabel /> {id}</li>)}
        {["LTR_19741008_KARANDHARA_001", "LTR_19670610_HAYAGRIVA_001"].map((id) => <li key={id} className="flex items-center gap-2"><Stage4Dot kind="t" id={id} status={s4.get(id)} showLabel /> {id}</li>)}
        {["SONG_ADITI_PRAYERS", "SONG_ABANIKA_MAJHE_DEKHA_DONA_BHAI"].map((id) => <li key={id} className="flex items-center gap-2"><Stage4Dot kind="s" id={id} showLabel /> {id}</li>)}
      </ul>
      <ul data-testid="dots-many" className="mt-6 flex flex-wrap gap-3 text-sm text-ink">
        {["BG_3_01", "BG_4_01", "BG_5_01", "BG_6_01", "BG_7_01", "BG_8_01", "BG_9_01", "BG_10_01", "BG_11_01", "BG_12_01"].map((id) => <li key={id} className="flex items-center gap-2"><Stage4Dot kind="v" id={id} /> {id}</li>)}
      </ul>
      <div data-testid="pairs" className="mt-6 space-y-3">
        {["verses/BG/BG_2_13.json", "lectures/CONV_v2/760618_CONV_TORONTO_B.json", "lectures/SB_v2/740611_SB_2_1_2_PARIS.json", "letters/LTR_19741008_KARANDHARA_001.json", "other_texts/KRSNA/KRSNA_CH86_P2.json", "songs/SONG_ADITI_PRAYERS.json", "/corpus/stage3/verses/SB/SB_1_02_006.json", "manifest.json"].map((p) => <Stage4Pair key={p} path={p} />)}
      </div>
    </Page>
  );
}
