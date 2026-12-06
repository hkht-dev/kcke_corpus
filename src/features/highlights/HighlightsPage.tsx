/* /me/highlights — every highlight and private note, grouped by the page it came from.
   Passages of the source text and AI-extracted study notes are kept apart everywhere: on the list (study notes under
   their own heading with the AI notice, never set as a quotation), in Copy, in the Markdown and in the JSON export. */
import { Component, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Check, Cloud, CloudOff, Copy, FileJson, FileText, HardDrive, Highlighter, NotebookPen, Printer, Quote, RefreshCw, Search, StickyNote, Trash2, TriangleAlert, Undo2, Upload, X } from "lucide-react";
import { Empty, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { useSession } from "@/features/me/supabase";
import { fmtDate, fold, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { citation, copyText, sourceLine } from "./dom";
import { ensureStyle } from "./paint";
import { HL_COLORS, hlHref, sanitize, sitePath, useHighlights, type Highlight, type HlColor, type HlKind } from "./store";
import { syncHighlights, useHlSync } from "./sync";
import { useLeaving } from "./presence";

const SITE = "Vāṇī Atlas";
const NOTE_LABEL = "AI-extracted, pending review";
/** the full sentence of <KgNotice/>, for the exported files */
const NOTE_SENTENCE = "Study aid: these concepts, claims and summaries were extracted by AI from the source texts and are still pending review by senior devotees. Always read the original text, linked beside every item.";
const PAGE_SIZE = 120;
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const stamp = () => new Date().toISOString().slice(0, 10);
const anchorOrder = (a: string | null) => { const m = a?.match(/\d+/); return m ? Number(m[0]) : -1; };
const colorName = (c: number) => HL_COLORS.find((x) => x.c === c)?.name ?? "Yellow";
const plural = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;

/** What a page is, in words a reader knows — never the file's id ("Talk · 19 February 1966", not "/lectures/660219_…"). */
function kindLine(path: string): string {
  const [head, id = ""] = path.split("/").filter(Boolean);
  const talk = id.match(/^(\d{2})(\d{2})(\d{2})(?=_|$)/);
  const letter = id.match(/^LTR_(\d{4})(\d{2})(\d{2})(?=_|$)/);
  const date = (y: string, m: string, d: string) => (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31 ? fmtDate(`${y}-${m}-${d}`) : "");
  switch (head) {
    case "verse": return "Verse";
    case "read": return "Chapter of verses";
    case "compare": return "Verse · translations compared";
    case "books": return "Book chapter";
    case "lectures": { const d = talk ? date(`19${talk[1]}`, talk[2], talk[3]) : ""; return d ? `Talk · ${d}` : "Talk"; }
    case "letters": { const d = letter ? date(letter[1], letter[2], letter[3]) : ""; return d ? `Letter · ${d}` : "Letter"; }
    case "songs": return "Song";
    case "knowledge": case "stage4": return "Knowledge layer";
    default: return "Page";
  }
}

function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

interface Group { path: string; title: string; about: string; text: Highlight[]; kg: Highlight[]; latest: number }
const inPlace = (a: Highlight, b: Highlight) => anchorOrder(a.anchor) - anchorOrder(b.anchor) || a.createdAt - b.createdAt;
function groupByPage(list: Highlight[]): Group[] {
  const by = new Map<string, Group>();
  for (const h of list) {
    let g = by.get(h.path);
    if (!g) by.set(h.path, (g = { path: h.path, title: h.title || kindLine(h.path), about: "", text: [], kg: [], latest: 0 }));
    (h.kind === "kg" ? g.kg : g.text).push(h);
    if (h.createdAt > g.latest) { g.latest = h.createdAt; if (h.title) g.title = h.title; }
    if (h.kind === "kg" && h.cite && !g.about) g.about = h.cite;
  }
  const groups = [...by.values()];
  for (const g of groups) { g.text.sort(inPlace); g.kg.sort(inPlace); if (!g.about) g.about = g.title; }
  return groups.sort((a, b) => b.latest - a.latest);
}
/** Text of one group for the clipboard: the passages with their citations, then the study notes, labelled. */
function groupText(g: Group): string {
  return [...g.text.map((h) => citation(h)), ...g.kg.map((h) => citation(h))].join("\n\n");
}
function toMarkdown(groups: Group[], total: number): string {
  const origin = window.location.origin;
  const nText = groups.reduce((n, g) => n + g.text.length, 0), nKg = total - nText;
  const what = [nText ? plural(nText, "passage", "passages") : "", nKg ? plural(nKg, "study note", "study notes") : ""].filter(Boolean).join(" and ");
  const out: string[] = [`# Highlights & notes — ${SITE}`, "", `_Exported ${day(Date.now())} · ${what || "nothing"} from ${plural(groups.length, "page", "pages")}_`, ""];
  if (nKg) out.push(`Study notes are kept apart under their own heading: they are not quotations. ${NOTE_SENTENCE}`, "");
  const note = (h: Highlight, indent = "") => (h.note ? [`${indent}**Note:** ${h.note.replace(/\n{2,}/g, "\n\n").trim().replace(/\n/g, `\n${indent}`)}`] : []);
  for (const g of groups) {
    out.push(`## ${g.title}`, "", `${kindLine(g.path)} · <${origin}${g.path}>`, "");
    for (const h of g.text) {
      out.push(...h.quote.split("\n").map((l) => `> ${l}`), ">", `> — [${sourceLine(h) || g.title}](${origin}${hlHref(h)}) · ${colorName(h.color).toLowerCase()} · ${day(h.createdAt)}`, "");
      const n = note(h); if (n.length) out.push(...n, "");
    }
    if (g.kg.length) {
      out.push(`### ${g.about === kindLine(g.path) ? "Study notes" : `Study notes on ${g.about}`} — ${NOTE_LABEL}`, "");
      for (const h of g.kg) {
        out.push(`- ${h.quote.replace(/\s*\n\s*/g, " ")} ([open](${origin}${hlHref(h)}) · ${colorName(h.color).toLowerCase()} · ${day(h.createdAt)})`);
        const n = note(h, "  "); if (n.length) out.push(...n);
      }
      out.push("");
    }
  }
  return out.join("\n");
}

const onlineNow = () => typeof navigator === "undefined" || navigator.onLine !== false;
const watchOnline = (fn: () => void) => { window.addEventListener("online", fn); window.addEventListener("offline", fn); return () => { window.removeEventListener("online", fn); window.removeEventListener("offline", fn); }; };

type KindFilter = HlKind | "";
export default function HighlightsPage() {
  const items = useHighlights((s) => s.items);
  const missing = useHighlights((s) => s.missing);
  const dirty = useHighlights((s) => s.dirty);
  const sync = useHlSync();
  const { user } = useSession();
  const signedIn = !!user || sync.signedIn;
  const online = useSyncExternalStore(watchOnline, onlineNow, () => true);
  // the account cannot be reached just now: what was changed here waits on this device, and each such entry says so
  const waiting = signedIn && sync.configured && (!!sync.error || !online);
  // the filters live in the address, so that Back from "Open in context" returns to the list as it was left
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const c = Number(sp.get("c"));
  const color: HlColor | 0 = c === 1 || c === 2 || c === 3 || c === 4 ? c : 0;
  const notesOnly = sp.get("notes") === "1";
  const kind: KindFilter = sp.get("k") === "kg" ? "kg" : sp.get("k") === "text" ? "text" : "";
  const setParam = (key: string, value: string | null) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  const dq = useDeferredValue(q);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [msg, setMsg] = useState<{ text: string; undo?: () => void; id: number } | null>(null);
  const toast = useLeaving(msg, 180);                      // fades out instead of vanishing (presence.ts)
  const [confirmClear, setConfirmClear] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => { ensureStyle(); }, []);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg((m) => (m?.id === msg.id ? null : m)), msg.undo ? 7000 : msg.text.length > 70 ? 6500 : 3200);
    return () => window.clearTimeout(t);
  }, [msg]);
  useEffect(() => { setLimit(PAGE_SIZE); }, [dq, color, notesOnly, kind]);
  useEffect(() => { if (!confirmClear) return; const t = window.setTimeout(() => setConfirmClear(false), 4000); return () => window.clearTimeout(t); }, [confirmClear]);
  const say = (text: string, undo?: () => void) => setMsg({ text, undo, id: Date.now() });

  const filtered = useMemo(() => {
    const words = fold(dq).split(/\s+/).filter(Boolean);
    return items.filter((h) => {
      if (color && h.color !== color) return false;
      if (notesOnly && !h.note) return false;
      if (kind && h.kind !== kind) return false;
      if (!words.length) return true;
      const hay = fold(`${h.quote} ${h.note} ${h.title} ${h.cite ?? ""} ${h.section ?? ""}`);
      return words.every((w) => hay.includes(w));
    });
  }, [items, dq, color, notesOnly, kind]);
  const groups = useMemo(() => groupByPage(filtered), [filtered]);
  const shown = useMemo(() => {
    const out: Group[] = []; let n = 0;
    for (const g of groups) {
      if (n >= limit) break;
      const size = g.text.length + g.kg.length;
      if (n + size <= limit) out.push(g);
      else { const room = limit - n; const text = g.text.slice(0, room); out.push({ ...g, text, kg: g.kg.slice(0, Math.max(0, room - text.length)) }); }
      n += size;
    }
    return out;
  }, [groups, limit]);
  const nNotes = useMemo(() => items.filter((h) => h.note).length, [items]);
  const nKg = useMemo(() => items.filter((h) => h.kind === "kg").length, [items]);
  const nPages = useMemo(() => new Set(items.map((h) => h.path)).size, [items]);
  const perColor = useMemo(() => { const n = [0, 0, 0, 0, 0]; for (const h of items) n[h.color]++; return n; }, [items]);
  const filtering = !!dq.trim() || !!color || notesOnly || !!kind;
  const list = filtering ? filtered : items;

  const exportMd = () => { download(`vani-atlas-highlights-${stamp()}.md`, toMarkdown(groupByPage(list), list.length), "text/markdown;charset=utf-8"); say(`Exported ${nf(list.length)} as Markdown`); };
  const exportJson = () => {
    const body = {
      app: "vani-atlas", kind: "highlights", version: 2, exportedAt: new Date().toISOString(), origin: window.location.origin,
      kinds: { text: "a passage of the source text", kg: `a study note — ${NOTE_LABEL}; not a quotation` },
      highlights: list.map(({ id, path, anchor, quote, prefix, suffix, color: ink, note, title, kind: k, section, cite, createdAt, updatedAt }) =>
        ({ id, kind: k, path, anchor, section, cite, title, quote, prefix, suffix, color: ink, note, createdAt, updatedAt })),
    };
    download(`vani-atlas-highlights-${stamp()}.json`, JSON.stringify(body, null, 2), "application/json");
    say(`Exported ${nf(list.length)} as JSON`);
  };
  const onImport = async (f: File | undefined) => {
    if (!f) return;
    const NOT_OURS = "This file is not a Vāṇī Atlas highlights file. Choose a JSON file exported from this page.";
    try {
      if (f.size > 20_000_000) { say("This file is too large to be a highlights file."); return; }
      let data: unknown;
      try { data = JSON.parse(await f.text()); } catch { say(NOT_OURS); return; }
      const raw = Array.isArray(data) ? data : (data as { highlights?: unknown } | null)?.highlights;
      if (!Array.isArray(raw)) { say(NOT_OURS); return; }
      const good = raw.map(sanitize).filter((h): h is Highlight => h !== null);
      const left = raw.length - good.length;
      if (!good.length) { say(raw.length ? `Nothing imported: none of the ${plural(raw.length, "entry", "entries")} in this file could be read.` : "This file holds no highlights."); return; }
      const r = useHighlights.getState().importMany(good);
      say([`Imported ${nf(r.added)} new`, r.updated ? `updated ${nf(r.updated)}` : "", r.unchanged ? `${nf(r.unchanged)} already here` : "",
        left ? `${plural(left, "entry", "entries")} left out: not readable, or not a page of this site` : ""].filter(Boolean).join(" · "));
    } catch { say("The file could not be read."); }
    finally { if (file.current) file.current.value = ""; }
  };
  const remove = (h: Highlight) => { useHighlights.getState().remove(h.id); say(h.note ? "Highlight and note removed" : "Highlight removed", () => useHighlights.getState().restore([h])); };
  const clearAll = () => {
    const all = useHighlights.getState().items;
    useHighlights.getState().clear(); setConfirmClear(false);
    say(`Removed ${nf(all.length)} highlights`, () => useHighlights.getState().restore(all));
  };
  const copyGroup = async (g: Group) => { say((await copyText(groupText(g))) ? `Copied ${plural(g.text.length + g.kg.length, "entry", "entries")} from ${g.title}` : "Could not reach the clipboard"); };
  const chip = (on: boolean) => cn("chip h-8 shrink-0 cursor-pointer !px-3 !text-[13px] max-sm:h-11", on && "!border-accent/50 !bg-accent-soft !text-accent");
  const where = signedIn ? "Everything is kept in your account and follows you to every device where you sign in."
    : sync.configured ? "Everything is kept in this browser and, once you sign in, in your account." : "Everything is kept in this browser.";

  return (
    <Page>
      <PageHeader crumbs={[{ label: "My Atlas", to: to.me() }, { label: "Highlights & notes" }]} eyebrow="Your reading" title="Highlights & notes"
        lede={items.length
          ? <>{plural(items.length - nKg, "passage", "passages")}{nKg ? <> and {plural(nKg, "study note", "study notes")}</> : null} marked on {plural(nPages, "page", "pages")}{nNotes ? <>, {nf(nNotes)} with a note of yours</> : null}. “Open in context” takes you to the exact place of each.</>
          : "Select any passage while you read to highlight it, add a private note, copy it with its citation or turn it into a share card."} />

      {items.length === 0 ? (
        <>
          <Empty icon={<Highlighter />} title="Nothing marked yet"
            action={<><Link to={to.library()} className="btn btn-primary">Open the scriptures</Link><button type="button" onClick={() => file.current?.click()} className="btn"><Upload className="size-4" />Import JSON</button></>}>
            Select a sentence in any verse, purport, talk or letter. A small toolbar appears with four highlight colours, a note, copy-with-citation and a share card. {where}
          </Empty>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
        </>
      ) : (
        <>
          <div className="card no-print mb-6 flex flex-col gap-3 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 basis-56">
                <span className="sr-only">Search your highlights and notes</span>
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input value={q} onChange={(e) => setParam("q", e.target.value || null)} type="search" placeholder="Search quotes, notes and sources…" className="input !pl-9 text-base sm:text-sm" />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={exportMd} className="btn btn-sm max-sm:min-h-11" title="Download as Markdown: every passage with its full reference, study notes apart"><FileText className="size-4" /><span>Markdown</span></button>
                <button type="button" onClick={exportJson} className="btn btn-sm max-sm:min-h-11" title="Download as JSON (can be imported again)"><FileJson className="size-4" /><span>JSON</span></button>
                <button type="button" onClick={() => file.current?.click()} className="btn btn-sm max-sm:min-h-11" title="Import a JSON export of your own highlights"><Upload className="size-4" /><span>Import</span></button>
                <button type="button" onClick={() => window.print()} className="btn btn-sm max-sm:min-h-11" title="Print this list as a study sheet"><Printer className="size-4" /><span>Print</span></button>
                <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
              </div>
            </div>
            <div className="flex items-center gap-x-2 gap-y-2 max-sm:-mx-1 max-sm:overflow-x-auto max-sm:px-1 sm:flex-wrap">
              <div role="group" aria-label="Filter by colour" className="flex shrink-0 items-center gap-1.5">
                <button type="button" aria-pressed={color === 0} onClick={() => setParam("c", null)} className={chip(color === 0)}>All <span className="tabular-nums opacity-70">{nf(items.length)}</span></button>
                {HL_COLORS.map(({ c: ink, name }) => (
                  <button key={ink} type="button" aria-pressed={color === ink} aria-label={`${name} highlights (${perColor[ink]})`} onClick={() => setParam("c", color === ink ? null : String(ink))} className={chip(color === ink)}>
                    <span aria-hidden className="size-3 rounded-full" style={{ background: `var(--vani-hl-s${ink})` }} />{name}<span className="tabular-nums opacity-70">{nf(perColor[ink])}</span>
                  </button>
                ))}
              </div>
              <button type="button" aria-pressed={notesOnly} onClick={() => setParam("notes", notesOnly ? null : "1")} className={chip(notesOnly)}>
                <StickyNote aria-hidden className="size-3.5" />With notes <span className="tabular-nums opacity-70">{nf(nNotes)}</span>
              </button>
              {nKg > 0 && (
                <div role="group" aria-label="Filter by source" className="flex shrink-0 items-center gap-1.5">
                  <button type="button" aria-pressed={kind === "text"} onClick={() => setParam("k", kind === "text" ? null : "text")} className={chip(kind === "text")}><Quote aria-hidden className="size-3.5" />Passages <span className="tabular-nums opacity-70">{nf(items.length - nKg)}</span></button>
                  <button type="button" aria-pressed={kind === "kg"} onClick={() => setParam("k", kind === "kg" ? null : "kg")} className={chip(kind === "kg")}><StickyNote aria-hidden className="size-3.5" />Study notes <span className="tabular-nums opacity-70">{nf(nKg)}</span></button>
                </div>
              )}
              <SyncLine sync={sync} signedIn={signedIn} />
            </div>
          </div>

          {groups.length === 0 ? (
            <Empty icon={<Search />} title="No match" action={<button type="button" className="btn max-sm:min-h-11" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Clear filters</button>}>Nothing among your highlights matches these filters.</Empty>
          ) : (
            <div className="space-y-8">
              {shown.map((g) => (
                <section key={g.path} aria-label={g.title} className="[contain-intrinsic-size:auto_320px] [content-visibility:auto]">
                  <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
                    <h2 className="h-section min-w-0"><GroupTitle g={g} /></h2>
                    {g.title !== kindLine(g.path) && <span className="text-xs text-muted">{kindLine(g.path)}</span>}
                    <span className="ml-auto flex items-center gap-2 text-xs tabular-nums text-muted">
                      {plural(g.text.length + g.kg.length, "entry", "entries")}
                      <button type="button" onClick={() => void copyGroup(g)} className="no-print inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-[var(--hover)] hover:text-ink max-sm:min-h-11" title="Copy everything marked on this page, each with its citation"><Copy aria-hidden className="size-3.5" />Copy all</button>
                    </span>
                  </header>
                  {g.text.length > 0 && (
                    <ul className="grid grid-cols-1 gap-3">
                      {g.text.map((h) => <ItemGuard key={h.id} h={h}><Item h={h} missing={missing[h.id]} waiting={waiting && !!dirty[h.id]} onRemove={remove} say={say} /></ItemGuard>)}
                    </ul>
                  )}
                  {g.kg.length > 0 && (
                    <div className={cn("rounded-2xl border border-dashed border-line p-3 sm:p-4", g.text.length > 0 && "mt-4")}>
                      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                        <h3 className="h-card min-w-0">{g.about === kindLine(g.path) ? "Study notes" : <>Study notes on {g.about}</>}</h3>
                        <KgNotice compact className="!py-1" />
                      </div>
                      <ul className="grid grid-cols-1 gap-3">
                        {g.kg.map((h) => <ItemGuard key={h.id} h={h}><Item h={h} missing={missing[h.id]} waiting={waiting && !!dirty[h.id]} onRemove={remove} say={say} /></ItemGuard>)}
                      </ul>
                    </div>
                  )}
                </section>
              ))}
              {filtered.length > limit && (
                <div className="no-print flex justify-center"><button type="button" className="btn max-sm:min-h-11" onClick={() => setLimit((l) => l + PAGE_SIZE)}>Show {nf(Math.min(PAGE_SIZE, filtered.length - limit))} more <span className="text-faint">· {nf(filtered.length - limit)} left</span></button></div>
              )}
            </div>
          )}

          <div className="no-print mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-faint">
            <span>Highlights and notes are private. {signedIn ? "They follow your account to every device you sign in on." : "They are stored in this browser — export a JSON copy to back them up or move them."}</span>
            {confirmClear
              ? <span className="flex items-center gap-2"><button type="button" onClick={clearAll} className="btn btn-sm !border-danger/50 !text-danger max-sm:min-h-11">Yes, delete all {nf(items.length)}</button><button type="button" onClick={() => setConfirmClear(false)} className="btn btn-sm btn-ghost max-sm:min-h-11">Keep them</button></span>
              : <button type="button" onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-faint hover:text-danger max-sm:min-h-11"><Trash2 className="size-3.5" />Delete all highlights</button>}
          </div>
        </>
      )}

      {toast.kept && (
        <div key={toast.kept.id} role="status" inert={toast.leaving} data-leaving={toast.leaving || undefined}
          className="pointer-events-none fixed inset-x-0 z-[65] flex justify-center px-4 transition-[opacity,translate] duration-[180ms] ease-[var(--ease)] starting:translate-y-3 starting:opacity-0 data-[leaving]:translate-y-2 data-[leaving]:opacity-0"
          style={{ bottom: "calc(var(--tabbar-h, 0px) + 1.25rem)" }}>
          <div className={cn("flex max-w-xl items-center gap-3 rounded-2xl border border-line-strong bg-raised py-2 pl-4 pr-2 text-sm text-ink shadow-e3", !toast.leaving && "pointer-events-auto")}>
            <span className={toast.kept.undo ? "" : "pr-2"}>{toast.kept.text}</span>
            {toast.kept.undo && <button type="button" onClick={() => { toast.kept?.undo?.(); setMsg(null); }} className="flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent max-sm:min-h-11"><Undo2 className="size-3.5" />Undo</button>}
          </div>
        </div>
      )}
    </Page>
  );
}

const TITLE_LINK = "hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center";
/** The page title of a group: with one entry it opens that entry in context, like the entry's own link; else the page. */
function GroupTitle({ g }: { g: Group }) {
  if (!sitePath(g.path)) return <>{g.title}</>;
  const only = g.text.length + g.kg.length === 1 ? (g.text[0] ?? g.kg[0]) : null;
  return only
    ? <Link to={hlHref(only)} state={{ vaniHl: only.id }} className={TITLE_LINK}>{g.title}</Link>
    : <Link to={g.path} className={TITLE_LINK} title="Open the page at its top">{g.title}</Link>;
}

function SyncLine({ sync, signedIn }: { sync: { configured: boolean; syncing: boolean; lastSyncAt: number | null; error: string | null }; signedIn: boolean }) {
  const base = "ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs max-sm:min-h-11";
  if (!sync.configured) return <span className={cn(base, "text-faint")}><HardDrive className="size-3.5" />Kept in this browser</span>;
  if (!signedIn) return <Link to={to.login()} className={cn(base, "text-muted hover:text-accent")}><CloudOff className="size-3.5" />Sign in to sync across devices</Link>;
  return (
    <button type="button" onClick={() => void syncHighlights({ pull: true })} disabled={sync.syncing} title={sync.error ? `Last sync failed: ${sync.error}` : "Sync now"}
      className={cn(base, "rounded-full px-2 py-1 hover:text-accent", sync.error ? "text-danger" : "text-muted")}>
      {sync.syncing ? <RefreshCw className="size-3.5 animate-spin" /> : <Cloud className="size-3.5" />}
      {sync.syncing ? "Syncing…" : sync.error ? "Sync failed — retry" : sync.lastSyncAt ? `Synced ${new Date(sync.lastSyncAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Synced to your account"}
    </button>
  );
}

/** One unreadable entry must never take the whole list down: it is shown as such, with a way to remove it. */
class ItemGuard extends Component<{ h: Highlight; children: ReactNode }, { dead: boolean }> {
  state = { dead: false };
  static getDerivedStateFromError() { return { dead: true }; }
  componentDidCatch(e: unknown) { console.warn("[highlights] entry", e); }
  render() {
    if (!this.state.dead) return this.props.children;
    return (
      <li className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted">
        <span>This entry cannot be shown.</span>
        <button type="button" onClick={() => useHighlights.getState().remove(this.props.h.id)} className="btn btn-sm max-sm:min-h-11"><Trash2 className="size-3.5" />Remove it</button>
      </li>
    );
  }
}

function Item({ h, missing, waiting, onRemove, say }: { h: Highlight; missing: number | undefined; waiting: boolean; onRemove: (h: Highlight) => void; say: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(h.note);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const kg = h.kind === "kg";
  useEffect(() => { if (editing) { setDraft(h.note); requestAnimationFrame(() => { const el = area.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { useHighlights.getState().update(h.id, { note: draft.trim() }); setEditing(false); };
  const copy = async () => {
    if (!(await copyText(citation(h)))) { say("Could not reach the clipboard"); return; }
    setCopied(true); window.setTimeout(() => setCopied(false), 1400);
  };
  const act = "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs text-muted transition-colors hover:bg-[var(--hover)] hover:text-ink max-sm:size-11 max-sm:px-0";
  const href = sitePath(h.path) ? hlHref(h) : null;
  const mark = <span className="rounded-[0.2em] box-decoration-clone px-0.5" style={{ background: `var(--vani-hl-${h.color})` }}>{h.quote}</span>;
  return (
    <li className="card relative overflow-hidden px-4 py-3.5 sm:px-5 sm:py-4">
      {kg
        ? <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink"><span className="sr-only">Study note, {NOTE_LABEL}: </span>{mark}</p>
        : <blockquote className="font-serif text-[1.05rem] leading-relaxed text-ink">{mark}</blockquote>}
      {!kg && h.cite && <p className="mt-1.5 text-xs text-muted">— {h.cite}</p>}
      {waiting && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted"><CloudOff aria-hidden className="mt-px size-3.5 shrink-0 text-faint" />Not yet in your account — kept on this device and sent when the connection is back.</p>
      )}
      {missing !== undefined && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-muted"><TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0 text-accent" />
          {missing === 0 ? "Imported from a file — not yet found in the text of its page." : `Not found on its page when last opened (${day(missing)}): the text may have changed, or the part it is in was switched off.`}</p>
      )}
      {!editing && h.note && (
        <p className="mt-3 flex gap-2 whitespace-pre-wrap rounded-xl bg-raised px-3 py-2 text-sm leading-relaxed text-ink"><StickyNote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-accent" /><span className="min-w-0 break-words"><span className="sr-only">Your note: </span>{h.note}</span></p>
      )}
      {editing && (
        <div className="mt-3">
          <label className="sr-only" htmlFor={`note-${h.id}`}>Your private note</label>
          <textarea ref={area} id={`note-${h.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={8000} placeholder="Add a private note…"
            onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(false); } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save(); }}
            className="input font-serif !text-base" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Highlight colour" className="flex items-center">
              {HL_COLORS.map(({ c, name }) => (
                <button key={c} type="button" aria-label={name} aria-pressed={h.color === c} title={name} onClick={() => useHighlights.getState().update(h.id, { color: c })} className="grid size-8 place-items-center rounded-lg max-sm:size-11">
                  <span className={cn("size-4 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)]", h.color === c && "ring-2 ring-ink/70 ring-offset-2 ring-offset-surface")} style={{ background: `var(--vani-hl-s${c})` }} />
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <button type="button" onClick={() => setEditing(false)} className="btn btn-sm btn-ghost max-sm:min-h-11"><X className="size-3.5" />Cancel</button>
            <button type="button" onClick={save} className="btn btn-sm btn-primary max-sm:min-h-11"><Check className="size-3.5" />Save</button>
          </div>
        </div>
      )}
      <div className="no-print mt-2.5 flex items-center gap-x-1">
        {href
          ? <Link to={href} state={{ vaniHl: h.id }} className="inline-flex h-8 min-w-0 items-center gap-1 rounded-full pr-2 text-xs font-medium text-accent hover:underline max-sm:h-11">
              <span className="truncate">Open in context{h.section ? <span className="font-normal text-muted"> · {h.section}</span> : null}</span><ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
            </Link>
          : <span className="text-xs text-faint">No page to open</span>}
        <span className="shrink-0 text-xs tabular-nums text-faint max-sm:hidden">· {colorName(h.color)} · {day(h.createdAt)}</span>
        <span className="flex-1" />
        {!editing && <button type="button" onClick={() => setEditing(true)} className={act} aria-label={h.note ? "Edit your note" : "Add a note"} title={h.note ? "Edit your note" : "Add a note"}><NotebookPen aria-hidden className="size-3.5" /><span className="max-sm:hidden">{h.note ? "Edit" : "Add note"}</span></button>}
        <button type="button" onClick={() => void copy()} className={cn(act, copied && "text-accent")} aria-label={kg ? `Copy as a study note (${NOTE_LABEL})` : "Copy with citation"} title={kg ? "Copy as a study note — not a quotation" : "Copy with citation"}>{copied ? <Check aria-hidden className="size-3.5" /> : kg ? <StickyNote aria-hidden className="size-3.5" /> : <Quote aria-hidden className="size-3.5" />}<span className="max-sm:hidden">{copied ? "Copied" : "Copy"}</span></button>
        <button type="button" onClick={() => onRemove(h)} className={cn(act, "hover:text-danger")} aria-label="Delete this highlight" title="Delete"><Trash2 aria-hidden className="size-3.5" /><span className="max-sm:hidden">Delete</span></button>
      </div>
    </li>
  );
}
