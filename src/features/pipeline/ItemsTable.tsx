/**
 * Every text of one collection beside its knowledge file: searchable, filterable, sortable, virtualised.
 * Each row opens the page of the knowledge file and its status, and the text itself. Filters live in the URL:
 * st (complete · partial · waiting · excluded; "missing" is read as waiting), q, fl, sort; by + g for a group.
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
import { BookOpen, Download, FileCheck2, Search, X } from "lucide-react";
import { Empty, ErrorState, Loading, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold, verseLabel } from "@/lib/refs";
import {
  S4_FLAG, s4Bytes, s4StatusOf, s4To, useStage4Rows,
  type S4Collection, type S4FlagName, type S4Rows,
} from "@/lib/stage4";
import { COLL_UNIT, Choice, KIND_LABEL, KIND_PART, SELECT, STATUS, StatusIcon, dateWords, monthWords, plural, stage3Route, statusSentence, useParams2, waitingOf } from "./parts";

const NBSP = "\u00a0";   // a space that a flex item does not drop at its start
const ROW_H = 58;
type StatusFilter = "all" | "complete" | "partial" | "waiting" | "excluded";
const STATUS_FILTERS: StatusFilter[] = ["complete", "partial", "waiting", "excluded"];
/** The status filter of the address; "missing" is the older word for waiting. */
export function readStatusFilter(v: string | null): StatusFilter {
  if (v === "missing") return "waiting";
  return STATUS_FILTERS.includes(v as StatusFilter) ? (v as StatusFilter) : "all";
}
const SORTS: { value: string; label: string }[] = [
  { value: "order", label: "Corpus order" }, { value: "gaps", label: "Waiting first" }, { value: "concepts", label: "Most concepts" },
  { value: "claims", label: "Most key points" }, { value: "bytes", label: "Largest file" }, { value: "parts", label: "Most parts" },
];
/** The flags in plain words (the option's tooltip gives the longer sentence). "Not planned" is a status of its own, not a flag here. */
const FLAG_SHORT: Record<S4FlagName, string> = {
  alias: "Shares a twin's files", empty: "Empty file", explicit: "Files with their own names", excluded: "Not planned",
  quarantined: "Withdrawn upstream", unreadable: "Unreadable file", extra: "Extra file", irregular: "Sections absent",
};
const FLAG_TITLE: Record<S4FlagName, string> = {
  alias: "A second copy of the same recording: it shares the knowledge files of the first",
  empty: "The knowledge file exists but holds no concepts and no key points",
  explicit: "The knowledge files of this text do not follow the usual naming rule",
  excluded: "No knowledge file is planned for this text",
  quarantined: "An earlier extraction of this text was withdrawn upstream",
  unreadable: "One of its knowledge files could not be read",
  extra: "It has one more knowledge file than its parts call for",
  irregular: "One of its knowledge files lacks some of the usual sections",
};
/** Folded for search: no diacritics, lower case, letters and digits of every script kept (a Devanagari or Cyrillic query must not fold to nothing). */
const norm = (s: string) => fold(s).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** What a row is found by: its id, its title and its date both as the row shows it ("2 December 1974") and as 1974-12-02. */
function useHaystack(rows: S4Rows | undefined) {
  return useMemo(() => {
    if (!rows) return [];
    const { id } = rows.cols, label = rows.label;
    return id.map((x, i) => {
      const d = rows.date?.[i] ?? "";
      return ` ${norm(`${x} ${rows.kind === "v" ? verseLabel(x) : label?.[i] ?? ""} ${d} ${d ? dateWords(d) : ""}`)} `;
    });
  }, [rows]);
}

/** A text box that answers at once and writes its value to the URL a moment later (and follows the URL when it changes elsewhere). */
function useUrlText(value: string, commit: (v: string) => void, delay = 220): [string, (v: string) => void] {
  const [text, setText] = useState(value);
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setText(value); } }, [value]);
  useEffect(() => {
    if (text === last.current) return;
    const t = window.setTimeout(() => { last.current = text; commit(text); }, delay);
    return () => window.clearTimeout(t);
  }, [text, delay]); // eslint-disable-line react-hooks/exhaustive-deps
  return [text, setText];
}

/** On a phone the toolbar is one row that scrolls sideways, out to the screen edges (R12); from `sm` it wraps. */
const ROW = "-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 scrollbar-thin sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0";

export function ItemsTable({ coll, by, group, onClearGroup }: { coll: S4Collection; by: string | null; group: string | null; onClearGroup: () => void }) {
  const [sp, set] = useParams2();
  const q = useStage4Rows(coll.key);
  const rows = q.data;
  const st = readStatusFilter(sp.get("st"));
  const [text, setText] = useUrlText(sp.get("q") ?? "", (v) => set({ q: v || null }));
  const query = useDeferredValue(text);
  const flag = (sp.get("fl") && sp.get("fl")! in S4_FLAG ? sp.get("fl") : null) as S4FlagName | null;
  const sort = SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort")! : "order";
  const hay = useHaystack(rows);
  const [one, many] = COLL_UNIT[coll.key];
  const waiting = waitingOf(coll);

  const groupSet = coll.groups.find((g) => g.by === by) ?? null;
  const groupIndex = useMemo(() => (group && groupSet ? groupSet.items.findIndex((it) => it[0] === group) : -1), [group, groupSet]);
  const groupLabel = useMemo(() => {
    if (groupIndex < 0 || !groupSet) return null;
    if (groupSet.by === "month" && group) return monthWords(group);   // "December 1974", not "1974 · Dec"
    const it = groupSet.items[groupIndex], label = String(it[1]), sec = groupSet.sections?.find(([k]) => k === String(it[2]))?.[1];
    return sec && sec !== label ? `${sec} · ${label}` : label;
  }, [groupIndex, groupSet, group]);
  const flagOptions = useMemo(() => {
    if (!rows) return [] as S4FlagName[];
    let all = 0;
    for (const f of rows.cols.fl) all |= f;
    return (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => ((all & S4_FLAG[f]) !== 0 && f !== "excluded") || f === flag);
  }, [rows, flag]);

  const idx = useMemo(() => {
    if (!rows) return [] as number[];
    // a query of signs only (no letter, no digit, in any script) matches nothing, rather than everything
    const c = rows.cols, gi = groupIndex >= 0 && by ? rows.gi[by] : null, nq = norm(query), none = !!query.trim() && !nq, bit = flag ? S4_FLAG[flag] : 0;
    if (none) return [] as number[];
    const needle = /^\p{N}/u.test(nq) ? ` ${nq}` : nq;   // a number matches from the start of a word: "2 December 1974" is not inside "12 December 1974"
    const keep = (i: number) => {
      switch (st) {
        case "complete": return c.st[i] === 2 && c.exp[i] > 0;
        case "partial": return c.st[i] === 1;
        case "waiting": return c.st[i] === 0 && c.exp[i] > 0;
        case "excluded": return c.exp[i] === 0;
        default: return true;
      }
    };
    const out: number[] = [];
    for (let i = 0; i < rows.n; i++) {
      if (!keep(i)) continue;
      if (gi && gi[i] !== groupIndex) continue;
      if (bit && (c.fl[i] & bit) === 0) continue;
      if (nq && !hay[i].includes(needle)) continue;
      out.push(i);
    }
    if (sort !== "order") {
      const key = sort === "concepts" ? rows.counts.concepts : sort === "claims" ? rows.counts.claims : sort === "bytes" ? c.bytes : sort === "parts" ? c.exp : null;
      if (key) out.sort((a, b) => key[b] - key[a] || a - b);
      else out.sort((a, b) => rank(c, a) - rank(c, b) || a - b);   // waiting first, then partly extracted, then the rest
    }
    return out;
  }, [rows, st, query, flag, sort, groupIndex, by, hay]);

  const scroller = useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({ count: idx.length, getScrollElement: () => scroller.current, estimateSize: () => ROW_H, overscan: 12 });
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [idx]);

  const hasDate = !!rows?.date;
  const showParts = coll.kind !== "v" && coll.kind !== "t";   // one file per verse / letter: a parts column would only repeat the status
  const cols = "md:[grid-template-columns:var(--cols)]";
  const tracks = { "--cols": ["1.5rem", "minmax(0,1fr)", ...(hasDate ? ["8.5rem"] : []), ...(showParts ? ["5rem"] : []), "5rem", "5.5rem", "5.5rem", "9rem"].join(" ") } as CSSProperties;
  const filtered = st !== "all" || !!text || !!flag;
  const statusOptions = [
    { value: "all" as const, label: "All", count: nf(coll.stage3Files) },
    { value: "complete" as const, label: STATUS.complete.short, count: nf(coll.complete), title: STATUS.complete.label },
    ...(coll.partial > 0 || st === "partial" ? [{ value: "partial" as const, label: STATUS.partial.short, count: nf(coll.partial), title: STATUS.partial.label }] : []),
    ...(waiting > 0 || st === "waiting" ? [{ value: "waiting" as const, label: STATUS.missing.short, count: nf(waiting), title: STATUS.missing.label }] : []),
    ...(coll.excluded > 0 || st === "excluded" ? [{ value: "excluded" as const, label: STATUS.excluded.short, count: nf(coll.excluded), title: STATUS.excluded.label }] : []),
  ];

  return (
    <div className="min-w-0">
      <div role="group" aria-label={`Filter the ${many}`} className={ROW}>
        <label className="relative w-44 shrink-0 sm:w-auto sm:min-w-[13rem] sm:max-w-xs sm:flex-1">
          <span className="sr-only">Search the {many} by title{rows?.date ? ", id or date" : " or id"}</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={rows?.date ? "Title, id or date…" : "Title or id…"} autoComplete="off" spellCheck={false}
            className="input h-11 rounded-full pl-9 text-sm sm:h-8" />
        </label>
        <Choice size="sm" aria-label="Show" value={st} onChange={(v) => set({ st: v === "all" ? null : v })} className="shrink-0 flex-nowrap"
          options={statusOptions} />
        {flagOptions.length > 0 && (
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted">Only
            <select value={flag ?? ""} onChange={(e) => set({ fl: e.target.value || null })} className={SELECT}>
              <option value="">everything</option>
              {flagOptions.map((f) => <option key={f} value={f} title={FLAG_TITLE[f]}>{FLAG_SHORT[f]}</option>)}
            </select>
          </label>
        )}
        <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted">Sort
          <select value={sort} onChange={(e) => set({ sort: e.target.value === "order" ? null : e.target.value })} className={SELECT}>
            {SORTS.filter((s) => s.value !== "parts" || showParts).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-2 flex min-h-7 flex-wrap items-center gap-2 text-sm text-muted">
        <span role="status" aria-live="polite">{rows ? <>{nf(idx.length)} of {plural(rows.n, one, many)}</> : "Loading the list…"}</span>
        {groupLabel && (
          <button type="button" onClick={onClearGroup} className="chip min-h-11 gap-1 border-accent/40 bg-accent-soft/50 px-3 text-xs font-medium text-ink hover:border-accent sm:min-h-7">
            {groupSet?.label}: {groupLabel} <X aria-hidden className="size-3" /><span className="sr-only">remove this filter</span>
          </button>
        )}
        {filtered && (
          <button type="button" onClick={() => { setText(""); set({ st: null, q: null, fl: null }); }} className="min-h-11 text-xs text-accent hover:underline sm:min-h-7">Reset filters</button>
        )}
        {/* the reader's list of letters has the same filter (A6a-35) */}
        {coll.key === "letters" && st === "waiting" && (
          <Link to="/letters?kl=none" className="inline-flex min-h-11 items-center text-xs text-accent hover:underline sm:min-h-7">The same letters in the list of letters</Link>
        )}
        {rows && idx.length > 0 && (
          <button type="button" onClick={() => saveCsv(listCsv(rows, idx), `${coll.key}${st !== "all" ? `-${st}` : ""}${filtered && (text || flag) ? "-filtered" : ""}.csv`)}
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-xs text-accent hover:underline sm:min-h-7">
            <Download aria-hidden className="size-3.5" /> Download this list (CSV)
          </button>
        )}
      </div>

      {q.isError ? <div className="mt-3"><ErrorState error={q.error} title="The list could not be loaded." onRetry={() => q.refetch()} /></div>
        : !rows ? <Loading label={`Loading ${plural(coll.stage3Files, one, many)}…`} />
          : idx.length === 0 ? <Empty icon={<Search />} title="Nothing matches" className="py-10">No {one} fits these filters.</Empty>
            : (
              <div role="table" aria-label={`${KIND_LABEL[coll.kind]}s and their knowledge files`} aria-rowcount={idx.length + 1} className="card mt-3 min-w-0 overflow-hidden">
                <div role="row" aria-rowindex={1} style={tracks} className={cn("hidden items-center gap-3 border-b border-line bg-raised/60 px-4 py-2 md:grid", cols)}>
                  <span role="columnheader"><span className="sr-only">Status</span></span>
                  <span role="columnheader" className="label">{KIND_LABEL[coll.kind]}</span>
                  {hasDate && <span role="columnheader" className="label">Date</span>}
                  {showParts && <span role="columnheader" className="label text-right">{KIND_PART[coll.kind][1]}</span>}
                  <span role="columnheader" className="label text-right">Concepts</span>
                  <span role="columnheader" className="label text-right">Key points</span>
                  <span role="columnheader" className="label text-right">File size</span>
                  <span role="columnheader" className="label text-right">Open</span>
                </div>
                <div ref={scroller} role="rowgroup" tabIndex={0} className="scrollbar-thin overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" style={{ height: Math.min(idx.length * ROW_H, 620) }}>
                  <div style={{ height: virt.getTotalSize(), position: "relative" }}>
                    {virt.getVirtualItems().map((v) => {
                      const i = idx[v.index], c = rows.cols, id = c.id[i];
                      const status = s4StatusOf(rows.collection, c.found[i], c.exp[i], !!rows.folder);
                      const label = rows.kind === "v" ? verseLabel(id) : rows.label?.[i] || "";
                      const route3 = stage3Route(rows.kind, id, rows.books && rows.bo ? rows.books[rows.bo[i]] : null);
                      const flags = (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => (c.fl[i] & S4_FLAG[f]) !== 0 && f !== "explicit" && f !== "excluded");
                      const partsWords = c.exp[i] ? `${nf(c.found[i])}/${nf(c.exp[i])}` : "–";
                      const name = label && rows.kind !== "v" ? label : rows.kind === "v" ? label || id : id;
                      return (
                        <div key={id} role="row" aria-rowindex={v.index + 2}
                          className={cn("absolute inset-x-0 top-0 grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 text-sm hover:bg-raised/50", cols)}
                          style={{ ...tracks, height: ROW_H, transform: `translateY(${v.start}px)` }}>
                          <span role="cell"><StatusIcon status={status} title={`${STATUS[status].label}. ${statusSentence(rows.kind, status, c.found[i], c.exp[i])}`} /></span>
                          {/* on a phone the title's link covers the whole row (a target of a full row's height); "Read" sits above it */}
                          <span role="cell" className="min-w-0">
                            <Link to={s4To.item(rows.kind, id)} className="block truncate font-medium text-ink underline-offset-4 hover:text-accent hover:underline max-md:after:absolute max-md:after:inset-0 max-md:after:content-['']" title={`${name} — its knowledge file and status`}>
                              {name}
                            </Link>
                            {/* the id gives way first: on a phone the parts and the size stay readable, and nothing runs past the row */}
                            <span className="flex min-w-0 text-xs text-faint">
                              <span className="min-w-0 truncate font-mono">{id}</span>
                              <span className="shrink-0 md:hidden">{NBSP}· {c.exp[i] > 1 ? `${partsWords} ${KIND_PART[rows.kind][1]} · ` : ""}{c.found[i] ? s4Bytes(c.bytes[i]) : STATUS[status].short.toLowerCase()}</span>
                              {flags.length > 0 && <span className="min-w-0 truncate text-muted">{NBSP}· {flags.map((f) => FLAG_SHORT[f].toLowerCase()).join(", ")}</span>}
                            </span>
                          </span>
                          {hasDate && <span role="cell" className="hidden truncate text-muted md:block">{dateWords(rows.date?.[i])}</span>}
                          {showParts && <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{partsWords}</span>}
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? nf(rows.counts.concepts[i]) : "–"}</span>
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? nf(rows.counts.claims[i]) : "–"}</span>
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? s4Bytes(c.bytes[i]) : "–"}</span>
                          <span role="cell" className="flex items-center justify-end gap-1">
                            {route3 && (
                              <Link to={route3} aria-label={`Read ${name}`} title={`Read the ${KIND_LABEL[rows.kind].toLowerCase()}`} className="relative z-[1] inline-flex size-11 items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted outline-none hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:w-auto md:px-2">
                                <BookOpen aria-hidden className="size-4 md:size-3.5" /><span className="hidden md:inline">Read</span>
                              </Link>
                            )}
                            <Link to={s4To.item(rows.kind, id)} aria-label={`Knowledge file and status of ${name}`} title="Its knowledge file and status" className="hidden h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted outline-none hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-ring md:inline-flex">
                              <FileCheck2 aria-hidden className="size-3.5" />File
                            </Link>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
    </div>
  );
}

/** One CSV field: quoted when needed; a leading = + - @ is kept from being read as a formula by a spreadsheet. */
const csvField = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === "string") s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * The rows the list shows now, as a CSV file built in the browser from the rows already loaded (A6a-35: for the people
 * who run the extraction). The knowledge-layer counts carry their label in the column names.
 */
function listCsv(rows: S4Rows, idx: number[]): string {
  const c = rows.cols;
  const head = ["id", "title", ...(rows.date ? ["date"] : []), "status", "parts found", "parts expected",
    "concepts (AI-extracted, pending review)", "key points (AI-extracted, pending review)", "bytes", "notes"];
  const lines = [head.map(csvField).join(",")];
  for (const i of idx) {
    const id = c.id[i];
    const status = s4StatusOf(rows.collection, c.found[i], c.exp[i], !!rows.folder);
    const label = rows.kind === "v" ? verseLabel(id) : rows.label?.[i] || "";
    const flags = (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => (c.fl[i] & S4_FLAG[f]) !== 0 && f !== "explicit").map((f) => FLAG_SHORT[f].toLowerCase());
    lines.push([id, label, ...(rows.date ? [rows.date[i] ?? ""] : []), STATUS[status].label, c.found[i], c.exp[i],
      c.found[i] ? rows.counts.concepts[i] : "", c.found[i] ? rows.counts.claims[i] : "", c.found[i] ? c.bytes[i] : "", flags.join("; ")].map(csvField).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

function saveCsv(text: string, name: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Order of "Waiting first": waiting, partly extracted, has a file, not planned. */
function rank(c: S4Rows["cols"], i: number) {
  if (c.exp[i] === 0) return 3;
  return c.st[i] === 0 ? 0 : c.st[i] === 1 ? 1 : 2;
}
