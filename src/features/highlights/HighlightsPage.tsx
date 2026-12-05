/* /me/highlights — every highlight and private note, grouped by the page it came from. */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, Cloud, CloudOff, FileJson, FileText, HardDrive, Highlighter, NotebookPen, Quote, RefreshCw, Search, StickyNote, Trash2, Undo2, Upload, X } from "lucide-react";
import { Empty, Page, PageHeader, nf } from "@/components/ui";
import { fold, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { citation, copyText } from "./dom";
import { ensureStyle } from "./paint";
import { HL_COLORS, hlHref, sanitize, useHighlights, type Highlight, type HlColor } from "./store";
import { syncHighlights, useHlSync } from "./sync";

const SITE = "Vāṇī Atlas";
const PAGE_SIZE = 120;
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const stamp = () => new Date().toISOString().slice(0, 10);
const anchorOrder = (a: string | null) => { const m = a?.match(/\d+/); return m ? Number(m[0]) : -1; };
const colorName = (c: number) => HL_COLORS.find((x) => x.c === c)?.name ?? "Saffron";

function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
interface Group { path: string; title: string; items: Highlight[]; latest: number }
function groupByPage(list: Highlight[]): Group[] {
  const by = new Map<string, Group>();
  for (const h of list) {
    let g = by.get(h.path);
    if (!g) by.set(h.path, (g = { path: h.path, title: h.title || h.path, items: [], latest: 0 }));
    g.items.push(h);
    if (h.createdAt > g.latest) { g.latest = h.createdAt; if (h.title) g.title = h.title; }
  }
  const groups = [...by.values()];
  for (const g of groups) g.items.sort((a, b) => anchorOrder(a.anchor) - anchorOrder(b.anchor) || a.createdAt - b.createdAt);
  return groups.sort((a, b) => b.latest - a.latest);
}
function toMarkdown(groups: Group[], total: number): string {
  const origin = window.location.origin;
  const out: string[] = [`# Highlights & notes — ${SITE}`, "", `_Exported ${day(Date.now())} · ${total} ${total === 1 ? "highlight" : "highlights"} from ${groups.length} ${groups.length === 1 ? "page" : "pages"}_`, ""];
  for (const g of groups) {
    out.push(`## ${g.title}`, "", `<${origin}${g.path}>`, "");
    for (const h of g.items) {
      out.push(...h.quote.split("\n").map((l) => `> ${l}`), ">", `> — [${g.title}${h.anchor ? ` #${h.anchor}` : ""}](${origin}${hlHref(h)}) · ${colorName(h.color).toLowerCase()} · ${day(h.createdAt)}`, "");
      if (h.note) out.push(`**Note:** ${h.note.replace(/\n{2,}/g, "\n\n").trim()}`, "");
    }
  }
  return out.join("\n");
}

export default function HighlightsPage() {
  const items = useHighlights((s) => s.items);
  const sync = useHlSync();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [color, setColor] = useState<HlColor | 0>(0);
  const [notesOnly, setNotesOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [msg, setMsg] = useState<{ text: string; undo?: () => void; id: number } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => { ensureStyle(); }, []);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg((m) => (m?.id === msg.id ? null : m)), msg.undo ? 7000 : 3200);
    return () => window.clearTimeout(t);
  }, [msg]);
  useEffect(() => { setLimit(PAGE_SIZE); }, [dq, color, notesOnly]);
  useEffect(() => { if (!confirmClear) return; const t = window.setTimeout(() => setConfirmClear(false), 4000); return () => window.clearTimeout(t); }, [confirmClear]);
  const say = (text: string, undo?: () => void) => setMsg({ text, undo, id: Date.now() });

  const filtered = useMemo(() => {
    const words = fold(dq).split(/\s+/).filter(Boolean);
    return items.filter((h) => {
      if (color && h.color !== color) return false;
      if (notesOnly && !h.note) return false;
      if (!words.length) return true;
      const hay = fold(`${h.quote} ${h.note} ${h.title}`);
      return words.every((w) => hay.includes(w));
    });
  }, [items, dq, color, notesOnly]);
  const groups = useMemo(() => groupByPage(filtered), [filtered]);
  const shown = useMemo(() => {
    const out: Group[] = []; let n = 0;
    for (const g of groups) { if (n >= limit) break; out.push(n + g.items.length > limit ? { ...g, items: g.items.slice(0, limit - n) } : g); n += g.items.length; }
    return out;
  }, [groups, limit]);
  const nNotes = useMemo(() => items.filter((h) => h.note).length, [items]);
  const nPages = useMemo(() => new Set(items.map((h) => h.path)).size, [items]);
  const perColor = useMemo(() => { const c = [0, 0, 0, 0, 0]; for (const h of items) c[h.color]++; return c; }, [items]);
  const filtering = !!dq.trim() || !!color || notesOnly;

  const exportMd = () => { const all = groupByPage(filtering ? filtered : items); download(`vani-atlas-highlights-${stamp()}.md`, toMarkdown(all, (filtering ? filtered : items).length), "text/markdown;charset=utf-8"); say(`Exported ${nf((filtering ? filtered : items).length)} as Markdown`); };
  const exportJson = () => {
    const list = filtering ? filtered : items;
    download(`vani-atlas-highlights-${stamp()}.json`, JSON.stringify({ app: "vani-atlas", kind: "highlights", version: 1, exportedAt: new Date().toISOString(), origin: window.location.origin, highlights: list }, null, 2), "application/json");
    say(`Exported ${nf(list.length)} as JSON`);
  };
  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      if (f.size > 20_000_000) throw new Error("file too large");
      const data: unknown = JSON.parse(await f.text());
      const raw = Array.isArray(data) ? data : (data as { highlights?: unknown })?.highlights;
      if (!Array.isArray(raw)) throw new Error("no highlights in this file");
      const list = raw.map(sanitize).filter((h): h is Highlight => h !== null);
      if (!list.length) throw new Error("no valid highlights in this file");
      const r = useHighlights.getState().importMany(list);
      say(`Imported ${nf(r.added)} new${r.updated ? `, updated ${nf(r.updated)}` : ""}${r.unchanged ? ` · ${nf(r.unchanged)} already here` : ""}`);
    } catch (e) { say(`Could not import: ${(e as Error).message}`); }
    finally { if (file.current) file.current.value = ""; }
  };
  const remove = (h: Highlight) => { useHighlights.getState().remove(h.id); say(h.note ? "Highlight and note removed" : "Highlight removed", () => useHighlights.getState().restore([h])); };
  const clearAll = () => {
    const all = useHighlights.getState().items;
    useHighlights.getState().clear(); setConfirmClear(false);
    say(`Removed ${nf(all.length)} highlights`, () => useHighlights.getState().restore(all));
  };

  return (
    <Page>
      <PageHeader crumbs={[{ label: "You", to: to.me() }, { label: "Highlights & notes" }]} eyebrow="Your reading" title="Highlights & notes"
        lede={items.length
          ? <>{nf(items.length)} {items.length === 1 ? "passage" : "passages"} marked on {nf(nPages)} {nPages === 1 ? "page" : "pages"}{nNotes ? <>, {nf(nNotes)} with a note</> : null}. Each one opens at its exact place.</>
          : "Select any passage while you read to highlight it, add a private note, copy it with its citation or turn it into a share card."} />

      {items.length === 0 ? (
        <>
          <Empty icon={<Highlighter />} title="Nothing marked yet"
            action={<><Link to={to.library()} className="btn btn-primary">Open the scriptures</Link><button type="button" onClick={() => file.current?.click()} className="btn"><Upload className="size-4" />Import JSON</button></>}>
            Select a sentence in any verse, purport, lecture or letter. A small toolbar appears with four highlight colours, a note, copy-with-citation and a share card. Everything is kept in this browser{sync.configured ? " and, when you sign in, in your account" : ""}.
          </Empty>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
        </>
      ) : (
        <>
          <div className="card mb-6 flex flex-col gap-3 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 basis-56">
                <span className="sr-only">Search your highlights and notes</span>
                <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search quotes, notes and sources…" className="input !pl-9" />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={exportMd} className="btn btn-sm" title="Download as Markdown"><FileText className="size-4" /><span>Markdown</span></button>
                <button type="button" onClick={exportJson} className="btn btn-sm" title="Download as JSON (can be imported again)"><FileJson className="size-4" /><span>JSON</span></button>
                <button type="button" onClick={() => file.current?.click()} className="btn btn-sm" title="Import a JSON export"><Upload className="size-4" /><span>Import</span></button>
                <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e.target.files?.[0])} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
              <div role="group" aria-label="Filter by colour" className="flex flex-wrap items-center gap-1.5">
                <button type="button" aria-pressed={color === 0} onClick={() => setColor(0)} className={cn("chip h-8 cursor-pointer !px-3 !text-[13px]", color === 0 && "!border-accent/50 !bg-accent-soft !text-accent")}>All <span className="tabular-nums opacity-70">{nf(items.length)}</span></button>
                {HL_COLORS.map(({ c, name }) => (
                  <button key={c} type="button" aria-pressed={color === c} aria-label={`${name} highlights (${perColor[c]})`} title={name} onClick={() => setColor(color === c ? 0 : c)}
                    className={cn("chip h-8 cursor-pointer !px-2.5 !text-[13px]", color === c && "!border-accent/50 !bg-accent-soft !text-ink")}>
                    <span className="size-3 rounded-full" style={{ background: `var(--vani-hl-s${c})` }} /><span className="tabular-nums">{nf(perColor[c])}</span>
                  </button>
                ))}
              </div>
              <button type="button" aria-pressed={notesOnly} onClick={() => setNotesOnly(!notesOnly)} className={cn("chip h-8 cursor-pointer !px-3 !text-[13px]", notesOnly && "!border-accent/50 !bg-accent-soft !text-accent")}>
                <StickyNote className="size-3.5" />With notes <span className="tabular-nums opacity-70">{nf(nNotes)}</span>
              </button>
              <SyncLine sync={sync} />
            </div>
          </div>

          {groups.length === 0 ? (
            <Empty icon={<Search />} title="No match" action={<button type="button" className="btn" onClick={() => { setQ(""); setColor(0); setNotesOnly(false); }}>Clear filters</button>}>Nothing among your highlights matches these filters.</Empty>
          ) : (
            <div className="space-y-8">
              {shown.map((g) => (
                <section key={g.path} aria-label={g.title} className="[contain-intrinsic-size:auto_320px] [content-visibility:auto]">
                  <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
                    <h2 className="min-w-0 font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl"><Link to={g.path} className="hover:text-accent">{g.title}</Link></h2>
                    <span className="truncate text-xs text-faint">{g.path}</span>
                    <span className="ml-auto text-xs tabular-nums text-muted">{nf(g.items.length)} {g.items.length === 1 ? "highlight" : "highlights"}</span>
                  </header>
                  <ul className="grid gap-3">
                    {g.items.map((h) => <Item key={h.id} h={h} onRemove={remove} say={say} />)}
                  </ul>
                </section>
              ))}
              {filtered.length > limit && (
                <div className="flex justify-center"><button type="button" className="btn" onClick={() => setLimit((l) => l + PAGE_SIZE)}>Show {nf(Math.min(PAGE_SIZE, filtered.length - limit))} more <span className="text-faint">· {nf(filtered.length - limit)} left</span></button></div>
              )}
            </div>
          )}

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-faint">
            <span>Highlights and notes are private. {sync.signedIn ? "They follow your account to every device you sign in on." : "They are stored in this browser — export a JSON copy to back them up or move them."}</span>
            {confirmClear
              ? <span className="flex items-center gap-2"><button type="button" onClick={clearAll} className="btn btn-sm !border-danger/50 !text-danger">Yes, delete all {nf(items.length)}</button><button type="button" onClick={() => setConfirmClear(false)} className="btn btn-sm btn-ghost">Keep them</button></span>
              : <button type="button" onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-faint hover:text-danger"><Trash2 className="size-3.5" />Delete all highlights</button>}
          </div>
        </>
      )}

      <AnimatePresence>
        {msg && (
          <motion.div key={msg.id} role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }}
            className="pointer-events-none fixed inset-x-0 z-[65] flex justify-center px-4" style={{ bottom: "calc(var(--tabbar-h, 0px) + 1.25rem)" }}>
            <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-line-strong bg-raised py-2 pl-4 pr-2 text-sm text-ink shadow-e3">
              <span className={msg.undo ? "" : "pr-2"}>{msg.text}</span>
              {msg.undo && <button type="button" onClick={() => { msg.undo?.(); setMsg(null); }} className="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent"><Undo2 className="size-3.5" />Undo</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}

function SyncLine({ sync }: { sync: { configured: boolean; signedIn: boolean; syncing: boolean; lastSyncAt: number | null; error: string | null } }) {
  if (!sync.configured) return <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-faint"><HardDrive className="size-3.5" />Kept in this browser</span>;
  if (!sync.signedIn) return <Link to={to.login()} className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted hover:text-accent"><CloudOff className="size-3.5" />Sign in to sync across devices</Link>;
  return (
    <button type="button" onClick={() => void syncHighlights({ pull: true })} disabled={sync.syncing} title={sync.error ? `Last sync failed: ${sync.error}` : "Sync now"}
      className={cn("ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs hover:text-accent", sync.error ? "text-danger" : "text-muted")}>
      {sync.syncing ? <RefreshCw className="size-3.5 animate-spin" /> : <Cloud className="size-3.5" />}
      {sync.syncing ? "Syncing…" : sync.error ? "Sync failed — retry" : sync.lastSyncAt ? `Synced ${new Date(sync.lastSyncAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Synced to your account"}
    </button>
  );
}

function Item({ h, onRemove, say }: { h: Highlight; onRemove: (h: Highlight) => void; say: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(h.note);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (editing) { setDraft(h.note); requestAnimationFrame(() => { const el = area.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { useHighlights.getState().update(h.id, { note: draft.trim() }); setEditing(false); };
  const copy = async () => {
    if (!(await copyText(citation(h)))) { say("Could not reach the clipboard"); return; }
    setCopied(true); window.setTimeout(() => setCopied(false), 1400);
  };
  const act = "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted transition-colors hover:bg-[var(--hover)] hover:text-ink";
  return (
    <li className="card relative overflow-hidden py-3.5 pl-5 pr-3.5 sm:py-4 sm:pl-6 sm:pr-5">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: `var(--vani-hl-s${h.color})` }} />
      <blockquote className="font-serif text-[1.05rem] leading-relaxed text-ink">
        <span className="rounded-[0.2em] box-decoration-clone px-0.5" style={{ background: `var(--vani-hl-${h.color})` }}>{h.quote}</span>
      </blockquote>
      {!editing && h.note && (
        <p className="mt-3 flex gap-2 whitespace-pre-wrap rounded-xl bg-raised px-3 py-2 text-sm leading-relaxed text-ink"><StickyNote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-accent" /><span className="min-w-0 break-words">{h.note}</span></p>
      )}
      {editing && (
        <div className="mt-3">
          <label className="sr-only" htmlFor={`note-${h.id}`}>Your private note</label>
          <textarea ref={area} id={`note-${h.id}`} value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={8000} placeholder="Add a private note…"
            onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(false); } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save(); }}
            className="input font-serif !text-[15px]" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Highlight colour" className="flex items-center">
              {HL_COLORS.map(({ c, name }) => (
                <button key={c} type="button" aria-label={name} aria-pressed={h.color === c} title={name} onClick={() => useHighlights.getState().update(h.id, { color: c })} className="grid size-8 place-items-center rounded-lg">
                  <span className={cn("size-4 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)]", h.color === c && "ring-2 ring-ink/70 ring-offset-2 ring-offset-surface")} style={{ background: `var(--vani-hl-s${c})` }} />
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <button type="button" onClick={() => setEditing(false)} className="btn btn-sm btn-ghost"><X className="size-3.5" />Cancel</button>
            <button type="button" onClick={save} className="btn btn-sm btn-primary"><Check className="size-3.5" />Save</button>
          </div>
        </div>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1">
        <Link to={hlHref(h)} state={{ vaniHl: h.id }} className="inline-flex h-8 items-center gap-1 rounded-full pr-2 text-xs font-medium text-accent hover:underline">
          Open in context{h.anchor ? <span className="font-normal tabular-nums text-faint">#{h.anchor}</span> : null}<ArrowUpRight className="size-3.5" />
        </Link>
        <span className="text-xs tabular-nums text-faint">· {day(h.createdAt)}</span>
        <span className="flex-1" />
        {!editing && <button type="button" onClick={() => setEditing(true)} className={act}><NotebookPen className="size-3.5" />{h.note ? "Edit" : "Add note"}</button>}
        <button type="button" onClick={() => void copy()} className={cn(act, copied && "text-accent")} aria-label="Copy with citation" title="Copy with citation">{copied ? <Check className="size-3.5" /> : <Quote className="size-3.5" />}<span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span></button>
        <button type="button" onClick={() => onRemove(h)} className={cn(act, "hover:text-danger")} aria-label="Delete this highlight" title="Delete"><Trash2 className="size-3.5" /><span className="hidden sm:inline">Delete</span></button>
      </div>
    </li>
  );
}
