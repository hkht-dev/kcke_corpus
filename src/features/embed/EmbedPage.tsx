/** /embed — "Embed the Vāṇī": what the widgets are, live previews of each, and a configurator that turns a typed
 *  reference ("bg 2.13") into a canonical id, a preview and a copy-paste snippet. */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BookOpenText, CalendarDays, Check, CircleAlert, Lock, Mail, MicVocal, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { Empty, Page, PageHeader, SectionTitle, Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useLecture, useLetter, useVerseChapter } from "@/lib/data";
import { divisionKey } from "@/lib/refs";
import { Configurator } from "./Configurator";
import { EmbedPreview } from "./Preview";
import { DEFAULT_OPTS, EMBED_MAX_WIDTH, canonVerseId, coveringId, guessCol, parseRef, refLabel, targetKey, type EmbedOpts, type EmbedTarget } from "./lib";
import { accessRequired } from "@/features/me/access";

/* ---------- typed references ---------- */

/** The search box's reference parser understands the same shorthand ("bg 2.13", "adi 1.1"); it belongs to another
 *  feature, so it is loaded lazily and optionally: if it is missing or changes shape, our own parser carries on. */
type SearchRefs = { parseRef?: (input: string) => unknown; resolveRef?: (r: unknown, refs?: unknown) => { type?: string; verseId?: string } | null };
const searchRefModules = import.meta.glob<SearchRefs>("../search/refparse.ts");
type RefFn = (input: string) => string | null;
let searchRefs: Promise<RefFn | null> | undefined;
function loadSearchRefs(): Promise<RefFn | null> {
  return (searchRefs ??= (async () => {
    try {
      const load = Object.values(searchRefModules)[0];
      const m = load ? await load() : null;
      if (!m || typeof m.parseRef !== "function" || typeof m.resolveRef !== "function") return null;
      const { parseRef: parse, resolveRef: resolve } = m;
      return (input: string) => {
        try { const t = resolve(parse(input)); return t?.type === "verse" && typeof t.verseId === "string" ? canonVerseId(t.verseId) : null; } catch { return null; }
      };
    } catch { return null; }
  })());
}
function useSearchRefs(): RefFn | null {
  const [fn, setFn] = useState<RefFn | null>(null);
  useEffect(() => { let on = true; void loadSearchRefs().then((f) => { if (on && f) setFn(() => f); }); return () => { on = false; }; }, []);
  return fn;
}

type Resolved =
  | { state: "empty" } | { state: "unknown" } | { state: "pending"; target: EmbedTarget }
  | { state: "missing"; target: EmbedTarget } | { state: "ok"; target: EmbedTarget; note?: string };

/** Typed text → a target that really exists in the corpus (verses are checked against their chapter, so "bg 1.17"
 *  lands on the file that holds 1.16–18 and "bg 2.99" is reported as missing). */
function useResolved(text: string): Resolved {
  const viaSearch = useSearchRefs();
  const parsed = useMemo<EmbedTarget | null>(() => {
    const id = viaSearch?.(text);
    return id ? { kind: "verse", id } : parseRef(text);
  }, [text, viaSearch]);
  const verseId = parsed?.kind === "verse" ? parsed.id : undefined;
  const chapter = useVerseChapter(verseId ? divisionKey(verseId) : undefined);
  const letter = useLetter(parsed?.kind === "letter" ? parsed.id : undefined);
  const talk = useLecture(parsed?.kind === "talk" ? parsed.id : undefined, parsed?.kind === "talk" && parsed.id ? guessCol(parsed.id) : undefined);
  return useMemo<Resolved>(() => {
    if (!text.trim()) return { state: "empty" };
    if (!parsed) return { state: "unknown" };
    if (parsed.kind === "today" || parsed.kind === "daily-verse") return { state: "ok", target: parsed };
    const q = parsed.kind === "verse" ? chapter : parsed.kind === "letter" ? letter : talk;
    if (q.isLoading) return { state: "pending", target: parsed };
    if (!q.data) return { state: "missing", target: parsed };
    if (parsed.kind !== "verse") {
      if (parsed.kind === "talk" && parsed.seg && !talk.data?.segments?.some((s) => s.segment_index === parsed.seg)) return { state: "ok", target: { ...parsed, seg: null }, note: `This talk has no segment ${parsed.seg}; showing its opening.` };
      return { state: "ok", target: parsed };
    }
    const id = coveringId(chapter.data?.verses ?? [], parsed.id ?? "");
    if (!id) return { state: "missing", target: parsed };
    const stub = chapter.data?.verses.find((v) => v.id === id);
    return { state: "ok", target: { kind: "verse", id }, note: id !== parsed.id && stub ? `${refLabel(parsed.id ?? "")} is part of ${stub.label}, which is kept as one text.` : undefined };
  }, [text, parsed, chapter, letter, talk]);
}

/* ---------- content ---------- */

const EXAMPLES = ["bg 2.13", "sb 1.2.6", "cc madhya 20.108", "īśo 1", "noi 5", "LTR_19690128_MALATI_001", "720908_BG_2_13_PITTSBURGH", "750203_MW_HONOLULU#S03", "today", "daily verse"];

const WIDGETS: { target: EmbedTarget; opts?: Partial<EmbedOpts>; icon: ReactNode; name: string; attr: string; ref: string; text: string }[] = [
  { target: { kind: "verse", id: "BG_2_13" }, icon: <BookOpenText />, name: "Verse", attr: `data-verse="BG_2_13"`, ref: "bg 2.13",
    text: "Any verse of Bhagavad-gītā, Śrīmad-Bhāgavatam, Caitanya-caritāmṛta, Īśopaniṣad and Nectar of Instruction: script, transliteration, translation and, if you wish, the opening of the purport." },
  { target: { kind: "letter", id: "LTR_19690128_MALATI_001" }, opts: { theme: "sepia" }, icon: <Mail />, name: "Letter", attr: `data-letter="LTR_19690128_MALATI_001"`, ref: "LTR_19690128_MALATI_001",
    text: "The opening of one of Śrīla Prabhupāda's letters, with its recipient, date and place, and a link to the full text." },
  { target: { kind: "talk", id: "720908_BG_2_13_PITTSBURGH" }, opts: { theme: "dark" }, icon: <MicVocal />, name: "Talk", attr: `data-talk="720908_BG_2_13_PITTSBURGH"`, ref: "720908_BG_2_13_PITTSBURGH",
    text: "The opening of a lecture, morning walk or conversation. Add data-seg to start at a particular segment, speaker by speaker." },
  { target: { kind: "today" }, opts: { theme: "dark" }, icon: <CalendarDays />, name: "On this day", attr: `data-widget="today"`, ref: "today",
    text: "What was spoken and written on today's date across the years, with counts and links. It follows each visitor's own calendar." },
  { target: { kind: "daily-verse" }, icon: <Sparkles />, name: "Verse of the day", attr: `data-widget="daily-verse"`, ref: "daily verse",
    text: "One of the 200 most-quoted verses, a different one each day and the same for everyone on that day." },
];

const OPTIONS: { attr: string; param: string; values: string; note: string }[] = [
  { attr: "data-verse · data-letter · data-talk", param: "/embed/verse/…", values: "an id", note: "What to show. Ids are the ones in this site's addresses, e.g. BG_2_13, SB_1_02_006, CC_MADHYA_20_108." },
  { attr: "data-widget", param: "/embed/today", values: "today · daily-verse", note: "The two calendar widgets need no id." },
  { attr: "data-theme", param: "theme", values: "light · sepia · dark · auto", note: "Card colours. “auto” follows the visitor's system setting. Default: light." },
  { attr: "data-layers", param: "layers", values: "deva, iast, tr, purport", note: "Verse cards: which parts to show, comma-separated. Default: deva,iast,tr." },
  { attr: "data-accent", param: "accent", values: "hex colour, no #", note: "Your own highlight colour, e.g. 0e8f8a." },
  { attr: "data-compact", param: "compact", values: "1", note: "Tighter spacing and smaller type, for sidebars." },
  { attr: "data-seg", param: "seg", values: "a number", note: "Talk cards: start at this segment of the transcript." },
  { attr: "data-width", param: "—", values: "CSS length", note: "Maximum width of the card on your page. Default: 640px." },
  { attr: "data-align", param: "—", values: "center", note: "Centre the card in its column instead of aligning it to the left." },
];

const code = "rounded-md border border-line bg-raised/60 px-1.5 py-0.5 font-mono text-[0.8125rem] text-ink";

/**
 * Embeds are paused while the library is private (open decision 7, HANDOFF.md §8): on the locked site a card placed on
 * another website could show its visitors only a sign-in notice, and the copy-paste code would carry the passage
 * itself outside the lock. So while the access gate is on, this page hands out no code and starts no preview frames,
 * and item pages show no Embed button (EmbedButton). An open build keeps the whole feature.
 */
export default function EmbedPage() {
  return accessRequired ? <EmbedsPaused /> : <EmbedStudio />;
}

function EmbedsPaused() {
  return (
    <Page>
      <PageHeader eyebrow="For websites & blogs" title="Embed the Vāṇī" />
      <Empty icon={<Lock />} title="Embeds are paused while the library is private" className="card px-5 py-12">
        A card placed on another website would show its visitors only a note that this library is private, so no embed code
        is offered for now.
      </Empty>
    </Page>
  );
}

function EmbedStudio() {
  const [text, setText] = useState("bg 2.13");
  const typed = useDeferredValue(text);
  const resolved = useResolved(typed);
  // While the deferred value is catching up with the keyboard, the old answer must not sit next to the new text.
  const res: Resolved = text !== typed && text.trim() ? { state: "pending", target: { kind: "verse" } } : resolved;
  // Keep showing the last good card while the reader is still typing the next reference.
  const [shown, setShown] = useState<EmbedTarget>({ kind: "verse", id: "BG_2_13" });
  const okKey = res.state === "ok" ? targetKey(res.target) : null;
  useEffect(() => { if (res.state === "ok") setShown(res.target); }, [okKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const customise = (ref: string) => {
    setText(ref);
    top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  return (
    <Page>
      <PageHeader eyebrow="For websites & blogs" title="Embed the Vāṇī"
        lede="Place a verse, a letter, a talk or a daily widget from this library on your own pages. Each card is a small, self-sizing frame that looks at home on light and dark sites, and always links back to the full text." />

      <section ref={top} aria-labelledby="embed-build" className="scroll-mt-24">
        <SectionTitle id="embed-build" eyebrow="Configurator" title="Build an embed" lede="Type a reference the way you would cite it, or paste the address of a letter or talk from this site." />
        <div className="card p-4 sm:p-6">
          <label htmlFor="embed-ref" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-faint">Reference</label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input id="embed-ref" ref={input} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off"
              placeholder="bg 2.13 · sb 1.2.6 · cc madhya 20.108 · a letter or talk link" aria-describedby="embed-ref-status"
              className="input h-12 pl-10 text-base" />
          </div>
          <div id="embed-ref-status" role="status" aria-live="polite" className="mt-2 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {res.state === "ok" && (
              <>
                <Check aria-hidden className="size-4 shrink-0 text-success" />
                <span className="text-ink">{res.target.kind === "verse" ? refLabel(res.target.id ?? "") : res.target.kind === "letter" ? "Letter" : res.target.kind === "talk" ? "Talk" : res.target.kind === "today" ? "On this day" : "Verse of the day"}</span>
                {res.target.id && <code className={code}>{res.target.id}{res.target.kind === "talk" && res.target.seg ? ` · segment ${res.target.seg}` : ""}</code>}
                {res.note && <span className="text-muted">{res.note}</span>}
              </>
            )}
            {res.state === "pending" && <><Spinner className="size-3.5" /><span className="text-muted">Looking it up…</span></>}
            {res.state === "missing" && <><CircleAlert aria-hidden className="size-4 shrink-0 text-warn" /><span className="text-muted">{res.target.kind === "verse" ? `${refLabel(res.target.id ?? "")} is not in the corpus.` : `Nothing in the corpus matches “${res.target.id}”.`}</span></>}
            {res.state === "unknown" && <><CircleAlert aria-hidden className="size-4 shrink-0 text-warn" /><span className="text-muted">Not a reference yet. Try one of the examples below.</span></>}
            {res.state === "empty" && <span className="text-muted">Start with a book and numbers, e.g. <span className="text-ink">bg 2.13</span>.</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Examples">
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" onClick={() => { setText(ex); input.current?.focus(); }} aria-pressed={text === ex}
                className={cn("chip max-w-full cursor-pointer truncate hover:border-line-strong hover:text-ink", text === ex && "border-accent/50 bg-accent-soft text-accent")}>{ex}</button>
            ))}
          </div>
          <div className="mt-6 border-t border-line pt-6"><Configurator key={targetKey(shown)} target={shown} /></div>
        </div>
      </section>

      <section aria-labelledby="embed-widgets" className="mt-16">
        <SectionTitle id="embed-widgets" eyebrow="Gallery" title="Five widgets" lede="These are the real frames, exactly as they would appear on your site." />
        <div className="gap-6 lg:columns-2">
          {WIDGETS.map((w) => (
            <article key={w.name} className="card mb-6 flex min-w-0 break-inside-avoid flex-col p-4 sm:p-5">
              <header className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:size-5" aria-hidden>{w.icon}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-xl font-semibold text-ink">{w.name}</h3>
                  <p className="mt-1 text-pretty text-sm text-muted">{w.text}</p>
                </div>
              </header>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <code className={cn(code, "max-w-full truncate")}>{w.attr}</code>
                <button type="button" onClick={() => customise(w.ref)} className="btn btn-sm"><SlidersHorizontal aria-hidden className="size-3.5" />Customise</button>
              </div>
              <div className="mt-4 rounded-xl border border-line bg-bg px-2 py-4 sm:px-4">
                <div className="mx-auto" style={{ maxWidth: EMBED_MAX_WIDTH }}>
                  <EmbedPreview lazy target={w.target} opts={{ ...DEFAULT_OPTS, ...w.opts }} title={`${w.name} widget`} />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="embed-how" className="mt-16">
        <SectionTitle id="embed-how" eyebrow="How it works" title="One quote, one script" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <ol className="space-y-4">
            {[
              ["Write an ordinary quote", <>Mark a <code className={code}>&lt;blockquote class="vani-embed"&gt;</code> with what you want to show. Whatever you put inside is what readers see without JavaScript, in feed readers and in search results.</>],
              ["Add the script once", <><code className={code}>{origin}/embed.js</code> is under 3 kB, has no dependencies and sets no cookies. It replaces each quote with its card as soon as the card is ready.</>],
              ["The card sizes itself", <>Every card reports its height to your page, so there are no scrollbars and no guessed heights. It follows the width of your column, down to phone size.</>],
            ].map(([t, body], i) => (
              <li key={i} className="card flex gap-4 p-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-sm font-semibold tabular-nums text-accent" aria-hidden>{i + 1}</span>
                <div className="min-w-0"><h3 className="font-semibold text-ink">{t}</h3><p className="mt-1 text-pretty text-sm leading-relaxed text-muted">{body}</p></div>
              </li>
            ))}
          </ol>
          <div className="card min-w-0 overflow-hidden">
            <div className="scrollbar-thin overflow-x-auto" tabIndex={0} role="region" aria-label="Options of the embed script (the table moves sideways on a narrow screen)">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <caption className="sr-only">Options of the embed script and the matching address parameters</caption>
                <colgroup><col className="w-[12rem]" /><col className="w-[10.5rem]" /><col /></colgroup>
                <thead className="border-b border-line bg-raised/50 text-xs uppercase tracking-wider text-faint">
                  <tr><th scope="col" className="px-4 py-2.5 font-semibold">Attribute</th><th scope="col" className="px-4 py-2.5 font-semibold">Values</th><th scope="col" className="px-4 py-2.5 font-semibold">What it does</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {OPTIONS.map((o) => (
                    <tr key={o.attr} className="align-top">
                      <th scope="row" className="px-4 py-2.5 font-normal"><span className="font-mono text-[0.8125rem] text-ink">{o.attr}</span><span className="mt-0.5 block font-mono text-xs text-faint">{o.param === "—" ? "script only" : o.param.startsWith("/") ? o.param : `?${o.param}=`}</span></th>
                      <td className="px-4 py-2.5 text-muted">{o.values}</td>
                      <td className="px-4 py-2.5 text-pretty text-muted">{o.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card p-4 sm:p-5">
            <h3 className="font-semibold text-ink">Pages that load content later</h3>
            <p className="mt-1 text-pretty text-sm leading-relaxed text-muted">The script upgrades the quotes it finds when it loads. If your site inserts posts afterwards (a single-page app, infinite scroll), call it again; quotes that are already cards are left alone.</p>
            <pre tabIndex={0} role="region" aria-label="Code sample: load the script again" className="scrollbar-thin mt-3 overflow-x-auto rounded-xl border border-line bg-raised/50 p-3 text-[12px] leading-relaxed text-ink"><code className="font-mono">{`VaniEmbed.load();            // whole page\nVaniEmbed.load(container);   // or just one element`}</code></pre>
          </div>
          <div className="card p-4 sm:p-5">
            <h3 className="font-semibold text-ink">Your own iframe</h3>
            <p className="mt-1 text-pretty text-sm leading-relaxed text-muted">Without the script, a card is simply a page under <code className={code}>/embed/…</code>. It posts its height to the parent window whenever it changes; add <code className={code}>?id=</code> to tell several frames apart.</p>
            <pre tabIndex={0} role="region" aria-label="Code sample: your own iframe" className="scrollbar-thin mt-3 overflow-x-auto rounded-xl border border-line bg-raised/50 p-3 text-[12px] leading-relaxed text-ink"><code className="font-mono">{`addEventListener("message", (e) => {\n  if (e.origin !== "${origin}") return;\n  if (e.data.type === "vani-embed-height")\n    document.getElementById(e.data.id).style.height = e.data.height + "px";\n});`}</code></pre>
          </div>
        </div>
        <p className="mt-6 max-w-3xl text-pretty text-sm text-faint">The texts are © The Bhaktivedanta Book Trust International, Inc. and are shown unaltered; every card carries that credit and a link to its source here.</p>
      </section>
    </Page>
  );
}
