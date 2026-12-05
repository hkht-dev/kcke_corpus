/* TEMPORARY test harness — removed after the visual check. */
import { Page } from "@/components/ui";
import { KnowledgePanel } from "./KnowledgePanel";
import { KnowledgeBadge } from "./KnowledgeBadge";
export default function Preview() {
  return (
    <Page>
      <h1 className="font-display text-3xl text-ink">Panel preview</h1>
      <p className="prose-reading mt-4 text-ink">I am the source of all spiritual and material worlds. Everything emanates from Me.</p>
      <KnowledgePanel kind="v" id="BG_10_08" className="mt-6" />
      <ul className="mt-6 space-y-1 text-sm text-ink">
        <li className="flex items-center gap-2">Bg. 10.8 <KnowledgeBadge kind="v" id="BG_10_08" /></li>
        <li className="flex items-center gap-2">Missing verse <KnowledgeBadge kind="v" id="BG_99_99" /><span data-after>after</span></li>
        <li className="flex items-center gap-2">Gītā introduction talk <KnowledgeBadge kind="l" id="660219_BG_UNKNOWN_NEW_YORK" /></li>
      </ul>
      <p className="mt-6 text-muted">Talk (all segments)</p>
      <KnowledgePanel kind="l" id="660219_BG_UNKNOWN_NEW_YORK" className="mt-2" />
      <p className="mt-6 text-muted">Talk, segment 2 only</p>
      <KnowledgePanel kind="l" id="660219_BG_UNKNOWN_NEW_YORK" seg={2} className="mt-2" />
      <p className="mt-6 text-muted">Letter</p>
      <KnowledgePanel kind="t" id="LTR_19470712_MAHATMA_GANDHI_001" className="mt-2" />
      <p className="mt-6 text-muted">Chapter</p>
      <KnowledgePanel kind="b" id="BBD_CH01" className="mt-2" />
      <p className="mt-6 text-muted" data-missing-before>Missing item (nothing should render between these two lines)</p>
      <KnowledgePanel kind="v" id="BG_99_99" className="mt-40" />
      <p className="text-muted" data-missing-after>— end —</p>
      <div style={{ height: 1400 }} />
      <p className="text-muted">Far below the fold (must not fetch until scrolled near)</p>
      <KnowledgePanel kind="t" id="LTR_19490228_SARDAR_PATEL_001" className="mt-2" />
    </Page>
  );
}
