import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import * as d3 from "d3";
import { useDictIndex } from "@/lib/data";
import { to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { ExploreNav, Seg, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, focusPoint, useBox, usePalette, useTip, useViewState } from "./viz";

interface WNode { w?: string; n?: number; children?: WNode[] }

/* The pronouns and particles among the three hundred most frequent words of the synonyms, Sanskrit and Bengali: the
   words the switch "Without pronouns and particles" leaves out. Only the closed classes are in the list — personal,
   demonstrative, relative, interrogative and indefinite pronouns ("all" with them, as in Sanskrit grammar), and the
   particles, conjunctions, postpositions and adverbs that never decline — and each was checked against the meanings the
   dictionary itself gives for it (ca: also, and · saḥ: he, that · tabe: then, thereafter · tāṅra: his). Nouns, names,
   numerals, verbs and the formulas "… uvāca" stay in the picture. The list is shown to the reader under the picture.
   A frequent word that the index gains later and that is not listed here simply stays in the picture. */
const LITTLE = new Set(`
  ca na api eva iti hi tu iva atha evam vā vai yathā tathā tataḥ tatra yatra yadi punaḥ iha tadā yadā tasmāt saha svayam sākṣāt sadā ha yataḥ
  aho vinā yāvat tāvat katham kvacit mā atra ataḥ adya sma kim
  saḥ yat tat te yaḥ tam ye aham me tasya idam yena etat naḥ tvam ayam mām yasya tava asya mama eṣaḥ asau sā tām kaḥ tvām tān teṣām mayā
  vayam tasmin tasmai tena mayi yam tvayā vaḥ anye bhavān sarva sarve sarvam
  ei sei tumi tomāra tāṅra tāṅre āmi mora tāra more yei teṅho āmāra tāre tāhā se yāra yāṅra keha ihā muñi kichu yata saba sabe sabāra
  tabe āra nā nāhi nahe ei-mata tāhāṅ yaiche aiche ataeva yabe ta' kabhu saṅge haite ebe kene tāte ihāṅ kāhāṅ āpane tathāpi yadyapi
`.trim().split(/\s+/));

export default function WordsPage() {
  const dict = useDictIndex();
  const pal = usePalette();
  const [ref, width] = useBox();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<string | null>(null);
  const [sp, write] = useViewState();
  const lean = sp.get("without") === "particles";
  const H = width < 560 ? Math.round(width * 1.3) : Math.max(420, Math.min(700, Math.round(width * 0.66)));
  // As many bubbles as the picture can show at a readable size: the smallest is then about 44 px across (a finger's
  // target on a phone) and nearly every one carries its word in letters of 11 px or more. More bubbles would only add
  // unnamed dots; the dictionary has every word.
  const count = width < 400 ? 16 : width < 560 ? 24 : Math.max(30, Math.min(70, Math.floor((width * H) / 85000) * 10));
  const all = dict.data?.top ?? [];
  const ranked = useMemo(() => (lean ? all.filter(([w]) => !LITTLE.has(w)) : all), [all, lean]);
  const left = useMemo(() => all.filter(([w]) => LITTLE.has(w)), [all]);
  const words = useMemo(() => ranked.slice(0, count), [ranked, count]);
  const leaves = useMemo(() => {
    if (!width || !words.length) return [];
    const root = d3.hierarchy<WNode>({ children: words.map(([w, n]) => ({ w, n })) }).sum((d) => d.n ?? 0);
    return d3.pack<WNode>().size([width, H]).padding(3)(root).leaves();
  }, [words, width, H]);
  const list = ranked.slice(0, 30);
  const listMax = list[0]?.[1] ?? 1;
  // One Tab stop for the whole picture (roving focus): the arrow keys move from word to word, most frequent first,
  // Home and End to the first and the last, Enter opens the word; each word is named as the focus reaches it.
  const [cur, setCur] = useState(0);
  const marks = useRef<(HTMLAnchorElement | null)[]>([]);
  const at = Math.min(cur, Math.max(0, leaves.length - 1));
  const onKey = (e: KeyboardEvent) => {
    const last = leaves.length - 1;
    const i = e.key === "ArrowRight" || e.key === "ArrowDown" ? Math.min(last, at + 1) : e.key === "ArrowLeft" || e.key === "ArrowUp" ? Math.max(0, at - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (i == null) return;
    e.preventDefault();
    setCur(i); marks.current[i]?.focus();
  };
  const tipOf = (w: string, n: number | undefined) => <><TipTitle><span className="font-serif italic">{w}</span></TipTitle><TipRow color={pal.verses} label="Occurrences" value={nf(n)} /><TipHint>Open the dictionary entry</TipHint></>;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Sanskrit words" }]} eyebrow="The corpus in pictures" title="Sanskrit words"
        lede="The words that carry the verses. Each circle is one word from the word-for-word synonyms, sized by how many times it appears." />
      <ExploreNav />
      {dict.isLoading ? <Loading label="Counting words…" /> : dict.error || !dict.data ? <ErrorState error={dict.error ?? "The dictionary index is not available yet"} /> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <VizCard title={`The ${nf(words.length)} most frequent words${lean ? ", pronouns and particles left out" : ""}`} sub={<span className="tabular-nums">out of {nf(dict.data.total)} distinct words in the dictionary</span>}
            actions={<Seg label="Words shown" value={lean ? "lean" : "all"} onChange={(v) => write({ without: v === "lean" ? "particles" : null })} options={[{ value: "all", label: "Every word" }, { value: "lean", label: "No pronouns or particles" }]} />}
            footer={<ViewFoot>Select a word to open its dictionary entry with every meaning and verse. The area of a circle is the number of occurrences; a circle too small for its word in readable letters stays bare — its word is named when the pointer or the keyboard reaches it.
              {lean && left.length > 0 && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-muted hover:text-ink max-sm:flex max-sm:min-h-11 max-sm:items-center">Left out: {nf(left.length)} pronouns and particles of Sanskrit and Bengali, of the {nf(all.length)} most frequent words — show them</summary>
                  <p className="mt-1 font-serif text-sm italic text-muted">{left.map(([w]) => w).join(" · ")}</p>
                </details>
              )}</ViewFoot>}>
            <div ref={ref} className="w-full">
              {width > 0 && (
                <svg width={width} height={H} role="group" onKeyDown={onKey}
                  aria-label={`Bubble chart of the ${nf(words.length)} most frequent words${lean ? ", without pronouns and particles" : ""}. One stop for the keyboard: the arrow keys move from word to word, most frequent first; Enter opens the word.`} className="block">
                  {leaves.map((l, i) => {
                    const w = l.data.w ?? "", fs = Math.min(22, l.r * 0.8, (l.r * 2 - 8) / (Math.max(2, [...w].length) * 0.56)), fits = fs >= 11;
                    return (
                      <Link key={w} to={to.word(w)} ref={(el) => { marks.current[i] = el; }} tabIndex={i === at ? 0 : -1} aria-label={`${w}, ${nf(l.data.n)} occurrences, ${i + 1} of ${nf(leaves.length)}`} className="group/w outline-none"
                        onPointerMove={(e) => { setHot(w); show(e, tipOf(w, l.data.n)); }} onPointerLeave={() => { setHot(null); hide(); }}
                        onFocus={(e) => { setCur(i); setHot(w); if (!fits) show(focusPoint(e.currentTarget), tipOf(w, l.data.n)); }} onBlur={() => { setHot(null); hide(); }}>
                        {/* the circle that has the keyboard focus wears a ring of the focus colour, not only a deeper tint */}
                        <circle cx={l.x} cy={l.y} r={l.r} fill={pal.verses} fillOpacity={hot === w ? 0.38 : 0.16} stroke={pal.verses} strokeOpacity={hot === w ? 0.95 : 0.4} style={{ transition: "fill-opacity 160ms, stroke-opacity 160ms" }}
                          className="group-focus-visible/w:[stroke-opacity:1] group-focus-visible/w:[stroke-width:3] group-focus-visible/w:[stroke:var(--ring)]" />
                        {fits && <text x={l.x} y={l.y} dy="0.34em" textAnchor="middle" fontSize={fs} fontStyle="italic" fill={pal.ink} style={{ fontFamily: "var(--font-serif)" }} className="pointer-events-none">{w}</text>}
                      </Link>
                    );
                  })}
                </svg>
              )}
            </div>
          </VizCard>
          <VizCard title="Top thirty" sub={lean ? "Occurrences in the synonyms, pronouns and particles left out" : "Occurrences in the synonyms"}>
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
