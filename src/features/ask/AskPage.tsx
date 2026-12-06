/**
 * /ask — a question in the reader's own words, answered only with Śrīla Prabhupāda's own words (roadmap U3).
 *
 * The answer IS the passages: from his books, his talks and his letters, each shown exactly as written, with its place
 * and a link that opens the text at the closest sentence (answer.ts) — and the questions people put to him that are
 * most like the reader's, each with the start of his reply in the talk (similar.ts). Nothing is written, generated or
 * summed up, and nothing of the AI-extracted knowledge layer is shown. When nothing holds the question closely, the
 * page says so.
 *
 * The question is held in this page's memory only: it is not put in the address (so it is not in the browser's
 * history, nor in the "continue reading" note, which keeps addresses), not stored, and not sent — the matching runs on
 * this device; what is fetched from the site are index files shared by many words and the texts of the passages shown.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, MessageCircleQuestion, X } from "lucide-react";
import { ErrorState, Page, PageHeader, Skeleton, Spinner } from "@/components/ui";
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { fmtDate, to } from "@/lib/refs";
import type { ProseBook, QaIndex, QaItem } from "@/lib/types";
import { askerLabel } from "@/features/lectures/lib";
import { isMissing } from "@/features/sem/engine";
import { Emph, KindBadge, subLine } from "@/features/sem/ui";
import { anyShown, ask, canShowMore, fill, GROUPS, STEP, type Answer, type AskDeps, type Empty, type GroupRun, type Passage } from "./answer";
import { takeQuestion } from "./handoff";
import { MAX_QUESTION } from "./question";
import { similarQuestions, type QaDeps, type Similar } from "./similar";

/** Questions that show what the page is for (each checked on the shipped files: every group has passages for it). */
const EXAMPLES = [
  "Why do good people suffer?",
  "How can I control my mind?",
  "What happens at the time of death?",
  "Is it wrong to eat meat?",
  "How should I chant the holy name?",
  "What is the duty of a householder?",
];
/** A phone: the box is not focused by itself there (the on-screen keyboard would cover the page). */
const phone = () => window.matchMedia("(max-width: 639.98px)").matches;

type State =
  | { s: "idle" }
  | { s: "busy"; question: string; a?: Answer }
  | { s: "empty"; question: string; why: Empty }
  | { s: "done"; question: string; a: Answer }
  | { s: "error"; question: string; error: unknown };
type Sim = { s: "idle" } | { s: "busy" } | { s: "done"; items: Similar[] } | { s: "error" };

/* ------------------------------------------------------------------------------------------------ the files */
const DAY = { staleTime: Infinity, gcTime: 30 * 60_000 } as const;
/** The files the answer reads, through the page cache: the same entries as the reading pages and the Q&A page. */
function depsOf(qc: QueryClient): { ask: AskDeps; qa: QaDeps } {
  let others: Promise<Set<string>> | null = null;
  return {
    ask: {
      fetchRaw: (file) => qc.fetchQuery({ queryKey: ["raw", file], queryFn: () => getJSON<unknown>(corpusUrl(file)), ...DAY }),
      byOthers: () => (others ??= qc.fetchQuery({ queryKey: ["index", "books.json"], queryFn: () => getJSON<ProseBook[]>(indexUrl("books.json")), ...DAY })
        .then((bs) => new Set(bs.flatMap((b) => b.chapters.filter((c) => c.by).map((c) => c.id))))
        .catch((e: unknown) => { others = null; throw e; })),
    },
    qa: {
      index: () => qc.fetchQuery({ queryKey: ["index", "qa/index.json"], queryFn: () => getJSON<QaIndex>(indexUrl("qa/index.json")), ...DAY }),
      year: (y) => qc.fetchQuery({ queryKey: ["index", `qa/${y}.json`], queryFn: () => getJSON<QaItem[]>(indexUrl(`qa/${y}.json`)), ...DAY }),
    },
  };
}

export default function AskPage() {
  const qc = useQueryClient();
  const deps = useRef<ReturnType<typeof depsOf>>(null);
  deps.current ??= depsOf(qc);
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ s: "idle" });
  const [sim, setSim] = useState<Sim>({ s: "idle" });
  const [moreBusy, setMoreBusy] = useState<number | null>(null);
  const run = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (raw: string) => {
    const question = raw.trim().replace(/\s+/g, " ").slice(0, MAX_QUESTION);
    setText(question);
    if (!question) { run.current++; setState({ s: "idle" }); setSim({ s: "idle" }); return; }
    const me = ++run.current;
    const live = () => run.current === me;
    setState({ s: "busy", question });
    setSim({ s: "idle" });
    setMoreBusy(null);
    const d = deps.current!;
    ask(question, d.ask, (a) => {
      if (!live()) return;
      setState({ s: "busy", question, a });
      if (!a.terms.length) { setSim({ s: "done", items: [] }); return; }
      setSim({ s: "busy" });
      similarQuestions(a.terms, a.unknown.length, a.res[0]?.parsed.rows ?? [], a.core, d.qa).then(
        (items) => { if (live()) setSim({ s: "done", items }); },
        () => { if (live()) setSim({ s: "error" }); },
      );
    }).then(
      (r) => { if (live()) setState(typeof r === "string" ? { s: "empty", question, why: r } : { s: "done", question, a: r }); },
      (error: unknown) => { if (live()) setState({ s: "error", question, error }); },
    );
  };

  const showMore = (g: number) => {
    if (state.s !== "done") return;
    const me = run.current;
    const cur = state.a;
    setMoreBusy(g);
    fill(cur, g, cur.groups[g].shown.length + STEP, deps.current!.ask).then(
      (next) => {
        if (run.current !== me) return;
        setMoreBusy(null);
        setState((p) => (p.s === "done" && p.a.question === cur.question ? { ...p, a: { ...p.a, groups: p.a.groups.map((x, k) => (k === g ? next : x)) } } : p));
      },
      () => { if (run.current === me) setMoreBusy(null); },
    );
  };

  // a question handed over from elsewhere in the site (handoff.ts) is asked at once; otherwise the box takes the focus
  useEffect(() => {
    const q = takeQuestion();
    if (q) { submit(q); return; }
    if (!phone()) inputRef.current?.focus({ preventScroll: true });
    return () => { run.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = state.s === "busy" || moreBusy !== null;
  const asked = state.s === "idle" ? "" : state.question;
  const clear = () => { setText(""); run.current++; setState({ s: "idle" }); setSim({ s: "idle" }); inputRef.current?.focus(); };

  return (
    <Page wide>
      <PageHeader eyebrow="Discover" title="Ask" className="mb-4 sm:mb-6"
        lede={<>Ask a question in your own words. The answer is Śrīla Prabhupāda’s own words: passages of his books, talks and letters, shown exactly as written, each with its place — and questions people put to him that are like yours, with the start of his reply. Nothing is written or summed up for you.</>} />

      <form role="search" aria-label="Ask" className="measure" onSubmit={(e) => { e.preventDefault(); submit(text); }} data-ask-form>
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface pl-4 pr-2 shadow-e1 transition-colors focus-within:border-accent">
          {state.s === "busy" ? <Loader2 aria-hidden className="size-5 shrink-0 animate-spin text-accent" /> : <MessageCircleQuestion aria-hidden className="size-5 shrink-0 text-faint" />}
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_QUESTION}
            onKeyDown={(e) => { if (e.key === "Escape" && text) { e.preventDefault(); setText(""); } }}
            type="search" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck
            aria-label="Your question" placeholder="Your question"
            className="h-14 w-full min-w-0 bg-transparent text-lg text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" data-ask-input />
          {text && (
            <button type="button" aria-label="Clear" onClick={clear}
              className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink sm:size-9">
              <X aria-hidden className="size-4" />
            </button>
          )}
          <button type="submit" className="btn btn-primary h-11 shrink-0 px-4">Ask</button>
        </div>
      </form>
      <p className="measure mt-2 text-sm text-muted" data-ask-private>
        Your question is matched on this device. It is not stored, not put in the page’s address and not sent anywhere.
      </p>

      <section aria-label="The answer" className="mt-6 min-h-[50dvh]">
        {state.s === "idle" && <Welcome onPick={(q) => submit(q)} />}
        {state.s === "busy" && !state.a && <Opening />}
        {state.s === "error" && (
          <div data-ask-error>
            <ErrorState error={state.error} title={isMissing(state.error) ? "The index the page needs is not on the server yet." : "The question could not be matched."} onRetry={() => submit(state.question)} />
          </div>
        )}
        {state.s === "empty" && <EmptyQuestion why={state.why} />}
        {(state.s === "done" || (state.s === "busy" && state.a)) && (
          <Results key={asked} a={(state as { a: Answer }).a} pending={state.s === "busy"} sim={sim} moreBusy={moreBusy} onMore={showMore} />
        )}
      </section>
      <span className="sr-only" aria-live="polite">{busy ? "" : state.s === "done" ? summaryText(state.a, sim) : ""}</span>
    </Page>
  );
}

/* ------------------------------------------------------------------------------------------------ before a question */
function Welcome({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="label mb-2">Try a question</h2>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((q) => (
            <button key={q} type="button" className="btn btn-sm h-auto min-h-11 max-w-full whitespace-normal py-1.5 text-left leading-snug sm:min-h-8" onClick={() => onPick(q)} data-ask-example>{q}</button>
          ))}
        </div>
      </div>
      <HowItWorks open />
    </div>
  );
}

function Opening() {
  return (
    <div role="status" className="card flex items-start gap-3 p-5 text-sm text-muted" data-ask-loading>
      <Spinner className="mt-0.5" />
      <span>Loading the index of his words — about 3 MB, once per visit. The matching is then done on this device.</span>
    </div>
  );
}

function EmptyQuestion({ why }: { why: Empty }) {
  return (
    <div className="card p-6 text-center sm:p-8" data-ask-empty={why}>
      <p className="font-display text-xl text-ink">{why === "nothing" ? "Type a question" : "Ask about something"}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        {why === "frame"
          ? "The question has only words that name Śrīla Prabhupāda or frame the question. Every passage shown here is his already; say what you would like to know."
          : why === "asking"
            ? "The question has no subject yet: say what you would like to know, for example “What is the purpose of human life?”"
            : "The question has no words that can be matched. Write it with letters (diacritics are optional)."}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ the answer */
const groupCount = (g: GroupRun) => g.shown.length;
function summaryText(a: Answer, sim: Sim): string {
  const parts = GROUPS.map((g, k) => `${groupCount(a.groups[k])} from ${g.what}`);
  const n = sim.s === "done" ? sim.items.length : 0;
  return anyShown(a) || n ? `${parts.join(", ")}; ${n} similar ${n === 1 ? "question" : "questions"}.` : "Nothing close was found.";
}

/** A word list in the reader's own spelling: "a, b and c". */
function List({ items }: { items: string[] }) {
  return <>{items.map((w, k) => <Fragment key={w}>{k > 0 && (k === items.length - 1 ? " and " : ", ")}<b className="font-semibold text-ink">{w}</b></Fragment>)}</>;
}

function Results({ a, pending, sim, moreBusy, onMore }: { a: Answer; pending: boolean; sim: Sim; moreBusy: number | null; onMore: (g: number) => void }) {
  const typed = (w: string) => a.prep.typed[w] ?? w;
  const unknown = a.unknown.map(typed);
  const matched = a.terms.map((t) => typed(t.word));
  const nSim = sim.s === "done" ? sim.items.length : 0;
  const nothing = !pending && !anyShown(a) && sim.s === "done" && nSim === 0;

  const words = (
    <div className="measure space-y-1 text-sm text-muted" data-ask-words>
      {matched.length > 0 && <p>Matched by {matched.length === 1 ? "the word" : "the words"} <List items={matched} />, and words of the same root.</p>}
      {a.prep.setAside.length > 0 && <p data-ask-aside>Set aside: <List items={a.prep.setAside} /> — every passage here is his.</p>}
      {unknown.length > 0 && <p data-ask-unknown>Not in the texts, so not used: <List items={unknown} />.</p>}
    </div>
  );

  if (!a.terms.length) {
    return (
      <div className="space-y-4">
        {words}
        <div className="card p-6 text-center sm:p-8" data-ask-empty="words">
          <p className="font-display text-xl text-ink">{unknown.length && !a.prep.words.some((w) => !a.unknown.includes(w)) ? "None of these words occur in the texts" : "These words are too common to tell passages apart"}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">Say a little more, or use other words (diacritics are optional: krsna finds Kṛṣṇa).</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-ask-results data-pending={pending ? "1" : "0"}>
      <div className="space-y-3">
        {words}
        {!pending && !nothing && (
          <nav aria-label="Parts of the answer" className="flex flex-wrap gap-x-4 gap-y-1 text-sm" data-ask-toc>
            {GROUPS.map((g, k) => (
              <a key={g.id} href={`#ask-${g.id}`} className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0">
                {g.title} <span className="ml-1 tabular-nums text-muted">({groupCount(a.groups[k])})</span>
              </a>
            ))}
            <a href="#ask-asked" className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0">
              Questions people asked him <span className="ml-1 tabular-nums text-muted">({sim.s === "done" ? nSim : "…"})</span>
            </a>
          </nav>
        )}
      </div>

      {nothing && (
        <div className="card p-6 sm:p-8" role="status" data-ask-nothing>
          <p className="font-display text-xl text-ink">Nothing close was found</p>
          <p className="measure mt-2 text-sm text-muted">
            No passage of his books, talks or letters, and no question put to him, holds even half of this question. Other
            words may find more; <Link to={to.search()} className="text-accent underline-offset-4 hover:underline">word search</Link> finds
            exact words and names, and <Link to={to.meaning()} className="text-accent underline-offset-4 hover:underline">search by meaning</Link> lists
            the nearest passages even when none is close.
          </p>
        </div>
      )}

      {!nothing && GROUPS.map((g, k) => (
        <GroupSection key={g.id} id={g.id} title={g.title} what={g.what} run={a.groups[k]} pending={pending} busy={moreBusy === k} onMore={() => onMore(k)} terms={matched} />
      ))}

      {!nothing && <AskedSection sim={sim} terms={matched} />}

      <HowItWorks />
    </div>
  );
}

function GroupSection({ id, title, what, run, pending, busy, onMore, terms }: {
  id: string; title: string; what: string; run: GroupRun; pending: boolean; busy: boolean; onMore: () => void; terms: string[];
}) {
  return (
    <section aria-labelledby={`ask-${id}-h`} id={`ask-${id}`} className="scroll-mt-24" data-ask-group={id} data-shown={run.shown.length}>
      <h2 id={`ask-${id}-h`} className="h-section mb-3">{title}</h2>
      {pending && !run.shown.length
        ? <div className="card p-4 sm:p-5"><Skeleton lines={4} /></div>
        : run.shown.length
          ? (
            <ol className="space-y-3">
              {run.shown.map((p) => <li key={p.i}><PassageCard p={p} terms={terms} /></li>)}
            </ol>
          )
          : (
            <p className="card p-4 text-sm text-muted sm:p-5" data-ask-none={id}>
              {run.failed ? `Some of ${what} could not be loaded; nothing close was found in the rest.` : `Nothing in ${what} holds this question closely.`}
            </p>
          )}
      {!pending && run.shown.length > 0 && run.failed > 0 && <p className="mt-2 text-xs text-faint">Some passages could not be loaded.</p>}
      {!pending && canShowMore(run) && (
        <div className="mt-3 flex">
          <button type="button" className="btn btn-sm min-h-11 sm:min-h-8" onClick={onMore} disabled={busy} aria-busy={busy} data-ask-more={id}>
            {busy ? <><Spinner className="size-3.5" /> Looking further…</> : `Show more from ${what}`}
          </button>
        </div>
      )}
    </section>
  );
}

/** Which of the reader's words the passage holds — the reason it is shown. */
function WordsHere({ has, terms }: { has: number[]; terms: string[] }) {
  if (terms.length < 2) return null;
  return (
    <p className="mt-2 text-xs text-faint" data-words={`${has.length}/${terms.length}`}>
      {has.length === terms.length ? `Has all ${terms.length} of your words that count.` : <>Has {has.length} of your {terms.length} words: <span className="text-muted">{has.map((k) => terms[k]).join(", ")}</span></>}
    </p>
  );
}

function PassageCard({ p, terms }: { p: Passage; terms: string[] }) {
  const sub = [subLine(p.u), p.part].filter(Boolean).join(" · ");
  return (
    <article className="card p-4 sm:p-5" data-ask-passage={p.u.kind} data-unit={p.i}>
      {/* the link carries the closest sentence: the text opens at it, marked (sem/arrive.ts) */}
      <Link to={p.href} className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface" data-ask-link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={p.u.kind} />
          <h3 className="h-card min-w-0 flex-1 basis-40 leading-snug group-hover:text-accent">{p.u.title}</h3>
        </div>
        {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
        <Excerpt p={p} />
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent">Read it in its place<ArrowRight aria-hidden className="size-3.5" /></span>
      </Link>
      <WordsHere has={p.has} terms={terms} />
    </article>
  );
}

/** The closest sentence with those around it — one continuous piece, exactly as written, the closest one marked. */
function Excerpt({ p }: { p: Passage }) {
  const { ex } = p;
  return (
    <blockquote className="measure mt-3 font-serif text-[1.02rem] leading-relaxed text-muted" data-excerpt>
      {p.spoken && <span className="mr-1.5 font-sans text-xs font-semibold uppercase tracking-wider text-faint">Śrīla Prabhupāda</span>}
      {ex.gapBefore[0] && <span aria-hidden className="text-faint">… </span>}
      {ex.parts.map((part, k) => (
        <Fragment key={k}>
          {part.br && k > 0 && <br />}
          {part.best ? <mark className="rounded bg-accent-soft px-0.5 text-ink" data-best><Emph text={part.text} /></mark> : <Emph text={part.text} />}
          {" "}
        </Fragment>
      ))}
      {ex.gapAfter && <span aria-hidden className="text-faint">…</span>}
    </blockquote>
  );
}

/* ------------------------------------------------------------------------------------------------ questions asked */
function AskedSection({ sim, terms }: { sim: Sim; terms: string[] }) {
  return (
    <section aria-labelledby="ask-asked-h" id="ask-asked" className="scroll-mt-24" data-ask-group="asked" data-shown={sim.s === "done" ? sim.items.length : 0}>
      <h2 id="ask-asked-h" className="h-section mb-1">Questions people asked him</h2>
      <p className="measure mb-3 text-sm text-muted">Questions put to Śrīla Prabhupāda in his talks that are like yours, in the words of the transcript, with the start of his reply.</p>
      {sim.s === "busy" || sim.s === "idle"
        ? <div className="card p-4 sm:p-5"><Skeleton lines={4} /></div>
        : sim.s === "error"
          ? <p className="card p-4 text-sm text-muted sm:p-5">The questions asked in the talks could not be loaded.</p>
          : sim.items.length
            ? <ol className="space-y-3">{sim.items.map((s) => <li key={s.it.id}><AskedCard s={s} terms={terms} /></li>)}</ol>
            : <p className="card p-4 text-sm text-muted sm:p-5" data-ask-none="asked">No question put to him in the talks is close to this one.</p>}
      <p className="mt-3 text-sm text-muted">
        All of them: <Link to={to.qa()} className="text-accent underline-offset-4 hover:underline">Questions people asked Śrīla Prabhupāda</Link>.
      </p>
    </section>
  );
}

/** "Asked by Tamāla Kṛṣṇa in Los Angeles on 2 May 1973" — or "Asked from the audience …" when the transcript names nobody. */
function askedLine(it: QaItem): ReactNode {
  const who = askerLabel(it.who);
  const where = it.loc ? ` in ${it.loc}` : "";
  const when = it.d ? ` on ${fmtDate(it.d, { day: "numeric", month: "long", year: "numeric" })}` : "";
  return <>{who.label ? `A question from the audience${who.name.includes("translated") ? " (translated)" : ""}` : <>Asked by {it.whoSlug ? <Link to={to.person(it.whoSlug)} className="text-ink underline underline-offset-2">{who.name}</Link> : <span className="text-ink">{who.name}</span>}</>}{where}{when}</>;
}

function AskedCard({ s, terms }: { s: Similar; terms: string[] }) {
  const { it } = s;
  const cut = !/[.!?…"”’)]\s*$/.test(it.a.trim());
  return (
    <article className="card p-4 sm:p-5" data-ask-asked={it.id}>
      <p className="text-xs text-muted">{askedLine(it)}</p>
      <p className="measure mt-2 font-serif text-[1.02rem] font-medium leading-relaxed text-ink" data-ask-q><Emph text={it.q} /></p>
      {it.a.trim() && (
        <div className="mt-3 border-t border-line pt-3">
          <div className="label mb-1">Śrīla Prabhupāda</div>
          <blockquote className="measure font-serif text-[1.02rem] leading-relaxed text-muted" data-ask-a><Emph text={it.a.trim()} />{cut && <span aria-hidden className="text-faint"> …</span>}</blockquote>
        </div>
      )}
      <Link to={s.href} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline sm:min-h-0" data-ask-link>
        His answer in the talk<ArrowRight aria-hidden className="size-3.5" />
      </Link>
      <WordsHere has={s.has} terms={terms} />
    </article>
  );
}

/* ------------------------------------------------------------------------------------------------ how it works */
function HowItWorks({ open }: { open?: boolean }) {
  return (
    <details className="card p-4 text-sm text-muted sm:p-5" open={open} data-ask-how>
      <summary className="cursor-pointer font-medium text-ink max-sm:-my-3 max-sm:py-3">How this works</summary>
      <div className="measure mt-3 space-y-2.5">
        <p>
          Nothing here is written for you. Your question is compared with the passages of Śrīla Prabhupāda’s books, talks
          and letters by the words it uses (and words of the same root, rarer words counting more) and a little by related
          words — the method of <Link to={to.meaning()} className="text-accent underline-offset-4 hover:underline">search by meaning</Link>. A
          passage is shown only when it holds at least half of your question, and it is shown exactly as written, with the
          sentences around the closest one; the link opens the text at that sentence.
        </p>
        <p>
          Only his own words are offered: the verses, purports and books that carry his authorship (not the verses of the
          Bhāgavatam completed by his disciples, nor a foreword, introduction or article written by somebody else); of a
          talk, and of the books that are conversations, only what stands under his name — never a question, another
          speaker or a translator’s note; and the letters he wrote, not those his secretaries wrote for him.
        </p>
        <p>
          The questions people put to him come from the talks themselves: the question and the start of his reply as the
          transcript has them. Nothing from the AI-extracted knowledge layer is used on this page.
        </p>
        <p>
          Your question stays on this device. The page fetches index files shared by many words and the texts of the
          passages it shows; it does not keep the question, put it in the address or send it anywhere. For exact words,
          names and phrases, <Link to={to.search()} className="text-accent underline-offset-4 hover:underline">word search</Link> is better.
        </p>
      </div>
    </details>
  );
}
