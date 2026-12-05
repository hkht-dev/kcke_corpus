import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as d3 from "d3";
import { useDictIndex } from "@/lib/data";
import { to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { ExploreNav, Tip, TipHint, TipRow, TipTitle, VizCard, useBox, usePalette, useTip } from "./viz";

interface WNode { w?: string; n?: number; children?: WNode[] }

export default function WordsPage() {
  const dict = useDictIndex();
  const pal = usePalette();
  const [ref, width] = useBox();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<string | null>(null);
  const count = width < 560 ? 70 : 160;
  const words = useMemo(() => (dict.data?.top ?? []).slice(0, count), [dict.data, count]);
  const H = width < 560 ? Math.round(width * 1.3) : Math.max(420, Math.min(700, Math.round(width * 0.66)));
  const leaves = useMemo(() => {
    if (!width || !words.length) return [];
    const root = d3.hierarchy<WNode>({ children: words.map(([w, n]) => ({ w, n })) }).sum((d) => d.n ?? 0);
    return d3.pack<WNode>().size([width, H]).padding(3)(root).leaves();
  }, [words, width, H]);
  const list = (dict.data?.top ?? []).slice(0, 30);
  const listMax = list[0]?.[1] ?? 1;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Sanskrit words" }]} eyebrow="The corpus in pictures" title="Sanskrit words"
        lede="The words that carry the verses. Each circle is one Sanskrit word from the word-for-word synonyms, sized by how many times it appears." />
      <ExploreNav />
      {dict.isLoading ? <Loading label="Counting words…" /> : dict.error || !dict.data ? <ErrorState error={dict.error ?? "The dictionary index is not available yet"} /> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <VizCard title={`The ${nf(words.length)} most frequent words`} sub={<span className="tabular-nums">out of {nf(dict.data.total)} distinct words in the dictionary</span>} footer="Click a word to open its dictionary entry with every meaning and verse.">
            <div ref={ref} className="w-full">
              {width > 0 && (
                <svg width={width} height={H} role="group" aria-label="Bubble chart of the most frequent Sanskrit words" className="block">
                  {leaves.map((l) => {
                    const w = l.data.w ?? "", fs = Math.min(24, l.r * 0.44, (l.r * 2 - 8) / (Math.max(2, w.length) * 0.5)), fits = fs >= 8;
                    return (
                      <Link key={w} to={to.word(w)} aria-label={`${w}, ${nf(l.data.n)} occurrences`}
                        onPointerMove={(e) => { setHot(w); show(e, <><TipTitle><span className="font-serif italic">{w}</span></TipTitle><TipRow color={pal.verses} label="Occurrences" value={nf(l.data.n)} /><TipHint>Open the dictionary entry</TipHint></>); }}
                        onPointerLeave={() => { setHot(null); hide(); }} onFocus={() => setHot(w)} onBlur={() => setHot(null)} className="outline-none">
                        <circle cx={l.x} cy={l.y} r={l.r} fill={pal.verses} fillOpacity={hot === w ? 0.38 : 0.16} stroke={pal.verses} strokeOpacity={hot === w ? 0.95 : 0.4} style={{ transition: "fill-opacity 160ms, stroke-opacity 160ms" }} />
                        {fits && <text x={l.x} y={l.y} dy="0.34em" textAnchor="middle" fontSize={fs} fontStyle="italic" fill={pal.ink} style={{ fontFamily: "var(--font-serif)" }} className="pointer-events-none">{w}</text>}
                      </Link>
                    );
                  })}
                </svg>
              )}
            </div>
          </VizCard>
          <VizCard title="Top thirty" sub="Occurrences in the synonyms">
            <ol className="space-y-0.5">
              {list.map(([w, n], i) => (
                <li key={w}>
                  <Link to={to.word(w)} className="group grid grid-cols-[1.4rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-1.5 py-1 text-sm max-sm:min-h-11 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent">
                    <span className="text-right text-xs tabular-nums text-faint">{i + 1}</span>
                    <span className="truncate font-serif italic text-ink group-hover:text-accent">{w}</span>
                    <span className="tabular-nums text-muted">{nf(n)}</span>
                    <span className="col-span-2 col-start-2 h-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (100 * n) / listMax)}%`, background: pal.verses }} /></span>
                  </Link>
                </li>
              ))}
            </ol>
            <Link to={to.dictionary()} className="mt-4 inline-block text-sm text-accent hover:underline max-sm:mt-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Browse the whole dictionary →</Link>
          </VizCard>
        </div>
      )}
      <Tip tip={tip} />
    </Page>
  );
}
