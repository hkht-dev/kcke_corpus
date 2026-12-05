import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import * as d3 from "d3";
import { ArrowUpRight, Crosshair, Search } from "lucide-react";
import { useBooks, useCiteCounts, useLectureMap, useLetterMap, useStats, useVerseChapter, useXref } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionKey, divisionLabel, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import type { LectureStub, LetterStub, ProseBook, XrefEntry } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ExploreNav, Legend, Tip, TipHint, TipTitle, VizCard, useBox, usePalette, usePrefersReducedMotion, useTip, type Palette } from "./viz";

type NKind = "center" | "verse" | "talk" | "convo" | "letter" | "book";
interface GNode extends d3.SimulationNodeDatum { id: string; kind: NKind; ref: string; label: string; r: number; seg?: number | null; via?: string }
interface GLink extends d3.SimulationLinkDatum<GNode> { kind: "cite" | "ref" }
const MAX_SOURCES = 140, MAX_EXPAND = 28;
export const constellationPath = (id?: string) => `/explore/constellation${id ? `/${id}` : ""}`;
const kindColor = (k: NKind, pal: Palette) => (k === "center" || k === "verse" ? pal.verses : k === "talk" ? pal.lectures : k === "convo" ? pal.convo : k === "letter" ? pal.letters : pal.books);
const DIST: Record<NKind, number> = { center: 0, verse: 70, book: 100, talk: 135, convo: 175, letter: 215 };

function buildGraph(center: string, xref: XrefEntry[], expanded: string[], lec?: Map<string, LectureStub>, ltr?: Map<string, LetterStub>) {
  const nodes = new Map<string, GNode>();
  const links: GLink[] = [], seenLink = new Set<string>();
  const cid = `V:${center}`;
  nodes.set(cid, { id: cid, kind: "center", ref: center, label: verseLabel(center), r: 13 });
  const uniq = new Map<string, XrefEntry>();
  for (const e of xref) { const id = `${e[0]}:${e[1]}`; if (!uniq.has(id) && !(e[0] === "V" && e[1] === center)) uniq.set(id, e); }
  const all = [...uniq.values()];
  const shown = all.length > MAX_SOURCES ? Array.from({ length: MAX_SOURCES }, (_, i) => all[Math.floor((i * all.length) / MAX_SOURCES)]) : all;
  const link = (a: string, b: string, kind: GLink["kind"]) => { const k = `${a}>${b}`; if (!seenLink.has(k)) { seenLink.add(k); links.push({ source: a, target: b, kind }); } };
  for (const [k, sid, seg] of shown) {
    const id = k === "V" ? `V:${sid}` : `${k}:${sid}`;
    if (k === "L") { const l = lec?.get(sid); nodes.set(id, { id, kind: l?.col === "CONV" ? "convo" : "talk", ref: sid, label: l?.t ?? sid, r: 5.5, seg }); }
    else if (k === "T") { const l = ltr?.get(sid); nodes.set(id, { id, kind: "letter", ref: sid, label: l ? `Letter to ${l.to}` : sid, r: 4.5 }); }
    else if (k === "B") nodes.set(id, { id, kind: "book", ref: sid, label: sid.replace(/_/g, " "), r: 5.5 });
    else nodes.set(id, { id, kind: "verse", ref: sid, label: verseLabel(sid), r: 6 });
    link(cid, id, "cite");
  }
  for (const ex of expanded) {
    const n = nodes.get(ex);
    if (!n) continue;
    const refs = n.kind === "letter" ? ltr?.get(n.ref)?.refs : lec?.get(n.ref)?.refs;
    let added = 0;
    for (const v of refs ?? []) {
      const vid = `V:${v}`;
      if (vid === cid) continue;
      if (!nodes.has(vid)) { if (added >= MAX_EXPAND) continue; nodes.set(vid, { id: vid, kind: "verse", ref: v, label: verseLabel(v), r: 6, via: ex }); added++; }
      link(ex, vid, "ref");
    }
  }
  return { nodes: [...nodes.values()], links, total: all.length, shown: shown.length };
}

/** Accepts a canonical id ("BG_2_13", "SB_1_02_006", "CC_MADHYA_20_108") or a citation ("Bg. 2.13", "SB 1.2.6", "Cc. Madhya 20.108", "Īśo 1"). */
function parseVerse(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  const n = (t.match(/\d+/g) ?? []).map((x) => parseInt(x, 10));
  const p = (v: number, w: number) => String(v).padStart(w, "0");
  if (/^(bg|bhagavad)/i.test(t)) return n.length >= 2 ? `BG_${n[0]}_${p(n[1], 2)}` : null;
  if (/^(sb|bh[aā]g|[śs]r[īi]mad)/i.test(t)) return n.length >= 3 ? `SB_${n[0]}_${p(n[1], 2)}_${p(n[2], 3)}` : null;
  if (/^(cc|caitanya)/i.test(t)) {
    const l = t.match(/[āa]di|madhya|antya/i)?.[0].toLowerCase();
    return l && n.length >= 2 ? `CC_${l.startsWith("m") ? "MADHYA" : l.startsWith("an") ? "ANTYA" : "ADI"}_${p(n[0], 2)}_${p(n[1], 3)}` : null;
  }
  if (/^([īi][śs]o|iso)/i.test(t)) return /invoc/i.test(t) ? "ISO_00" : n.length ? `ISO_${p(n[0], 2)}` : null;
  if (/^(noi|nectar)/i.test(t)) return n.length ? `NOI_${p(n[0], 2)}` : null;
  return null;
}

interface DrawState { sel: string | null; hover: string | null; pal: Palette; W: number; H: number; expanded: Set<string> }
function drawGraph(c: HTMLCanvasElement, nodes: GNode[], links: GLink[], t: d3.ZoomTransform, s: DrawState) {
  const ctx = c.getContext("2d");
  if (!ctx || !s.W) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5), { pal } = s;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, s.W, s.H);
  ctx.translate(t.x, t.y); ctx.scale(t.k, t.k);
  const focus = s.hover ?? s.sel;
  ctx.lineCap = "round";
  for (const l of links) {
    const a = l.source as GNode, b = l.target as GNode;
    if (a.x == null || b.x == null || a.y == null || b.y == null) continue;
    const on = focus != null && (a.id === focus || b.id === focus);
    ctx.globalAlpha = on ? 0.85 : l.kind === "ref" ? 0.5 : 0.32;
    ctx.strokeStyle = on ? pal.ink : l.kind === "ref" ? pal.verses : pal.faint;
    ctx.lineWidth = (on ? 1.4 : 0.8) / Math.sqrt(t.k);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const verseCount = nodes.reduce((a, n) => a + (n.kind === "verse" ? 1 : 0), 0);
  for (const n of nodes) {
    if (n.x == null || n.y == null) continue;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 2, 0, 2 * Math.PI); ctx.fillStyle = pal.surface; ctx.fill();
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 2 * Math.PI); ctx.fillStyle = kindColor(n.kind, pal); ctx.fill();
    if (n.kind === "center") { ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 5, 0, 2 * Math.PI); ctx.strokeStyle = pal.verses; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1; }
    if (s.expanded.has(n.id)) { ctx.beginPath(); ctx.arc(n.x, n.y, 1.8, 0, 2 * Math.PI); ctx.fillStyle = pal.surface; ctx.fill(); }
    if (n.id === s.sel || n.id === s.hover) { ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 3.5, 0, 2 * Math.PI); ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5 / Math.sqrt(t.k); ctx.stroke(); }
  }
  ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  for (const n of nodes) {
    if (n.x == null || n.y == null) continue;
    const always = n.kind === "center" || n.id === s.sel || n.id === s.hover;
    if (!always && !(n.kind === "verse" && (verseCount <= 36 || t.k >= 1.5))) continue;
    const px = (n.kind === "center" ? 13 : 11) / t.k;
    ctx.font = `${n.kind === "center" ? 600 : 500} ${px}px "Inter Variable", ui-sans-serif, system-ui, sans-serif`;
    const text = n.label.length > 34 ? `${n.label.slice(0, 33)}…` : n.label;
    ctx.lineWidth = 3.5 / t.k; ctx.strokeStyle = pal.surface; ctx.strokeText(text, n.x, n.y + n.r + 4 / t.k);
    ctx.fillStyle = always ? pal.ink : pal.muted; ctx.fillText(text, n.x, n.y + n.r + 4 / t.k);
  }
}

/* ------------------------------------------------------------------ side panel */
function VersePanel({ id, isCenter, count }: { id: string; isCenter: boolean; count?: number }) {
  const ch = useVerseChapter(divisionKey(id));
  const v = ch.data?.verses.find((x) => x.id === id);
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-verses">{BOOK_TITLES[verseBook(id)] ?? "Verse"}</div>
      <h3 className="mt-1 font-display text-2xl font-semibold text-ink">{verseLabel(id)}</h3>
      <p className="mt-1 text-sm tabular-nums text-muted">{count ? `Cited in ${nf(count)} places` : "No citations recorded"} · {ch.data?.label ?? divisionLabel(divisionKey(id))}</p>
      {v?.iast && <p className="mt-3 whitespace-pre-line font-serif text-sm italic leading-relaxed text-muted">{v.iast.split("\n").slice(0, 4).join("\n")}</p>}
      {v?.tr && <p className="mt-2 font-serif text-[15px] leading-relaxed text-ink">{v.tr.length > 420 ? `${v.tr.slice(0, 420).trimEnd()}…` : v.tr}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={to.verse(id)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">Open verse <ArrowUpRight className="size-3.5" /></Link>
        {!isCenter && <Link to={constellationPath(id)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"><Crosshair className="size-3.5" />Centre here</Link>}
      </div>
    </div>
  );
}
function SourcePanel({ node, lec, ltr, books, expanded, onExpand }: { node: GNode; lec?: LectureStub; ltr?: LetterStub; books?: ProseBook[]; expanded: boolean; onExpand: () => void }) {
  if (node.kind === "letter") {
    return (
      <div>
        <div className="text-xs uppercase tracking-wider text-letters">Letter</div>
        <h3 className="mt-1 font-display text-xl font-semibold text-ink">{ltr ? `To ${ltr.to}` : node.ref}</h3>
        {ltr && <p className="mt-1 text-sm text-muted">{fmtDate(ltr.d)}{ltr.loc ? ` · ${ltr.loc}` : ""} · {nf(ltr.wc)} words</p>}
        {ltr?.sn && <p className="mt-3 font-serif text-[15px] leading-relaxed text-ink">{ltr.sn}…</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={to.letter(node.ref)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">Open letter <ArrowUpRight className="size-3.5" /></Link>
          {!expanded && (ltr?.refs.length ?? 0) > 1 && <button type="button" onClick={onExpand} className="rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">Show its {nf((ltr?.refs.length ?? 1) - 1)} other verses</button>}
        </div>
      </div>
    );
  }
  if (node.kind === "book") {
    const book = books?.find((b) => b.chapters.some((c) => c.id === node.ref));
    const chap = book?.chapters.find((c) => c.id === node.ref);
    return (
      <div>
        <div className="text-xs uppercase tracking-wider text-books">Book chapter</div>
        <h3 className="mt-1 font-display text-xl font-semibold text-ink">{chap?.title || node.label}</h3>
        {book && <p className="mt-1 text-sm text-muted">{book.title}{chap?.n != null ? ` · Chapter ${chap.n}` : ""}{chap ? ` · ${nf(chap.wc)} words` : ""}</p>}
        <div className="mt-4">
          {book ? <Link to={to.proseChapter(book.code, node.ref)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">Open chapter <ArrowUpRight className="size-3.5" /></Link>
            : <Link to={to.proseBooks()} className="text-sm text-accent hover:underline">Browse the books</Link>}
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className={cn("text-xs uppercase tracking-wider", node.kind === "convo" ? "text-convo" : "text-lectures")}>{lec ? catLabel(lec.cat) : node.kind === "convo" ? "Conversation" : "Talk"}</div>
      <h3 className="mt-1 font-display text-xl font-semibold leading-snug text-ink">{lec?.t ?? node.ref}</h3>
      {lec && <p className="mt-1 text-sm text-muted">{fmtDate(lec.d)}{lec.loc ? ` · ${lec.loc}` : ""} · {nf(lec.wc)} words</p>}
      {lec && <p className="mt-2 text-sm text-muted">Touches {nf(lec.refs.length)} {lec.refs.length === 1 ? "verse" : "verses"}{lec.qa ? " · includes questions and answers" : ""}.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={to.lecture(node.ref, node.seg)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">Open at the citation <ArrowUpRight className="size-3.5" /></Link>
        {!expanded && (lec?.refs.length ?? 0) > 1 && <button type="button" onClick={onExpand} className="rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-ink">Show its other verses</button>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ page */
export default function ConstellationPage() {
  const { id: paramId } = useParams<{ id?: string }>();
  const nav = useNavigate();
  const pal = usePalette();
  const reduced = usePrefersReducedMotion();
  const stats = useStats();
  const counts = useCiteCounts();
  const lecMap = useLectureMap();
  const ltrMap = useLetterMap();
  const books = useBooks();
  const center = paramId ?? stats.data?.topCited?.[0]?.[0];
  const xr = useXref(center);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [bad, setBad] = useState(false);
  const [ref, width] = useBox();
  const { tip, show, hide } = useTip();
  const H = Math.round(Math.max(380, Math.min(660, width * 0.74)));

  useEffect(() => { setExpanded([]); setSel(null); setHover(null); }, [center]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const entries = useMemo(() => xr.data ?? [], [xr.dataUpdatedAt, center]);
  const graph = useMemo(() => (center ? buildGraph(center, entries, expanded, lecMap.data, ltrMap.data) : null), [center, entries, expanded, lecMap.data, ltrMap.data]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<d3.Simulation<GNode, GLink> | null>(null);
  const nodesRef = useRef<GNode[]>([]);
  const linksRef = useRef<GLink[]>([]);
  const tRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const centerRef = useRef<string | undefined>(undefined);
  const stateRef = useRef<DrawState>({ sel, hover, pal, W: width, H, expanded: new Set(expanded) });
  stateRef.current = { sel, hover, pal, W: width, H, expanded: new Set(expanded) };
  const draw = useCallback(() => { if (canvasRef.current) drawGraph(canvasRef.current, nodesRef.current, linksRef.current, tRef.current, stateRef.current); }, []);

  /* canvas size + zoom/drag behaviour */
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    c.width = Math.round(width * dpr); c.height = Math.round(H * dpr);
    const selc = d3.select<HTMLCanvasElement, unknown>(c);
    const at = (ev: MouseEvent | Touch) => { const [mx, my] = d3.pointer(ev, c); return tRef.current.invert([mx, my]); };
    const find = (x: number, y: number) => {
      let best: GNode | undefined, bd = Infinity;
      for (const n of nodesRef.current) {
        if (n.x == null || n.y == null) continue;
        const d = Math.hypot(n.x - x, n.y - y), reach = Math.max(n.r + 5, 12 / tRef.current.k);
        if (d <= reach && d < bd) { best = n; bd = d; }
      }
      return best;
    };
    const drag = d3.drag<HTMLCanvasElement, unknown, GNode | undefined>()
      .subject((ev) => { const [x, y] = at(ev.sourceEvent.touches?.[0] ?? ev.sourceEvent); return find(x, y); })
      .on("start", (ev) => { if (!ev.active) simRef.current?.alphaTarget(0.25).restart(); })
      .on("drag", (ev) => { const n = ev.subject as GNode; const [x, y] = at(ev.sourceEvent.touches?.[0] ?? ev.sourceEvent.changedTouches?.[0] ?? ev.sourceEvent); if (n.kind !== "center") { n.fx = x; n.fy = y; } hide(); })
      .on("end", (ev) => { const n = ev.subject as GNode; if (!ev.active) simRef.current?.alphaTarget(0); if (n.kind !== "center") { n.fx = null; n.fy = null; } });
    const zoom = d3.zoom<HTMLCanvasElement, unknown>().scaleExtent([0.25, 6]).on("zoom", (ev) => { tRef.current = ev.transform; draw(); });
    selc.call(drag).call(zoom).on("dblclick.zoom", null);
    selc.call(zoom.transform, d3.zoomIdentity.translate(width / 2, H / 2).scale(width < 520 ? 0.62 : 0.9));
    (c as HTMLCanvasElement & { __find?: typeof find; __at?: typeof at }).__find = find;
    (c as HTMLCanvasElement & { __at?: typeof at }).__at = at;
    return () => { selc.on(".drag", null).on(".zoom", null); };
  }, [width, H, draw, hide]);

  /* simulation */
  useEffect(() => {
    if (!graph) return;
    const fresh = centerRef.current !== center;
    centerRef.current = center;
    const prev = fresh ? new Map<string, GNode>() : new Map(nodesRef.current.map((n) => [n.id, n]));
    for (const n of graph.nodes) {
      const p = prev.get(n.id) ?? (n.via ? prev.get(n.via) : undefined);
      if (p && p.x != null && p.y != null) { const j = prev.has(n.id) ? 0 : 14; n.x = p.x + (Math.random() - 0.5) * j; n.y = p.y + (Math.random() - 0.5) * j; }
      if (n.kind === "center") { n.fx = 0; n.fy = 0; n.x = 0; n.y = 0; }
    }
    nodesRef.current = graph.nodes; linksRef.current = graph.links;
    simRef.current?.stop();
    const sim = d3.forceSimulation<GNode>(graph.nodes)
      .force("link", d3.forceLink<GNode, GLink>(graph.links).id((d) => d.id)
        .distance((l) => (l.kind === "ref" ? 44 : DIST[(l.target as GNode).kind] ?? 120)).strength((l) => (l.kind === "ref" ? 0.55 : 0.3)))
      .force("charge", d3.forceManyBody<GNode>().strength((d) => (d.kind === "center" ? -260 : -34)).distanceMax(420))
      .force("collide", d3.forceCollide<GNode>().radius((d) => d.r + 3))
      .force("x", d3.forceX<GNode>(0).strength(0.02)).force("y", d3.forceY<GNode>(0).strength(0.02))
      .alpha(fresh ? 1 : 0.5).alphaDecay(0.03);
    simRef.current = sim;
    if (reduced) { sim.stop(); sim.tick(240); draw(); } else sim.on("tick", draw);
    return () => { sim.stop(); };
  }, [graph, center, reduced, draw]);
  useEffect(() => { draw(); }, [draw, sel, hover, pal, width, H, expanded]);

  const nodeAt = (e: { clientX: number; clientY: number }) => {
    const c = canvasRef.current as (HTMLCanvasElement & { __find?: (x: number, y: number) => GNode | undefined }) | null;
    if (!c || !c.__find) return undefined;
    const b = c.getBoundingClientRect(), [x, y] = tRef.current.invert([e.clientX - b.left, e.clientY - b.top]);
    return c.__find(x, y);
  };
  const expand = (id: string) => setExpanded((x) => (x.includes(id) ? x : [...x, id]));
  const onClick = (e: React.MouseEvent) => {
    const n = nodeAt(e);
    hide();
    if (!n) { setSel(null); return; }
    if (n.kind === "verse") { nav(constellationPath(n.ref)); return; }
    setSel(n.id);
    if (n.kind === "talk" || n.kind === "convo" || n.kind === "letter") expand(n.id);
  };
  const onMove = (e: React.PointerEvent) => {
    const n = nodeAt(e);
    setHover(n?.id ?? null);
    if (!n) { hide(); return; }
    const l = n.kind === "talk" || n.kind === "convo" ? lecMap.data?.get(n.ref) : undefined, t = n.kind === "letter" ? ltrMap.data?.get(n.ref) : undefined;
    show(e, <>
      <TipTitle>{n.label}</TipTitle>
      {l && <div className="text-muted">{catLabel(l.cat)} · {fmtDate(l.d)}{l.loc ? ` · ${l.loc}` : ""}</div>}
      {t && <div className="text-muted">{fmtDate(t.d)}{t.loc ? ` · ${t.loc}` : ""}</div>}
      {(n.kind === "verse" || n.kind === "center") && <div className="tabular-nums text-muted">Cited in {nf(counts.data?.[n.ref] ?? 0)} places</div>}
      <TipHint>{n.kind === "verse" ? "Click to centre the constellation here" : n.kind === "center" ? "The centre of this constellation" : n.kind === "book" ? "Click to select · drag to move" : "Click to reveal its other verses"}</TipHint>
    </>);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); const id = parseVerse(query); if (id) { setBad(false); setQuery(""); nav(constellationPath(id)); } else setBad(true); };

  const selNode = graph?.nodes.find((n) => n.id === sel) ?? graph?.nodes.find((n) => n.kind === "center");
  const topVerses = (stats.data?.topCited ?? []).slice(0, 12);
  const byKind = useMemo(() => { const m: Record<string, number> = {}; for (const n of graph?.nodes ?? []) m[n.kind] = (m[n.kind] ?? 0) + 1; return m; }, [graph]);

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Constellation" }]} eyebrow="The corpus in pictures" title="Constellation"
        lede="Start from one verse. Around it gather the talks, letters and chapters that quote it. Open a talk to see what else it quotes, step onto another verse, and keep walking." />
      <ExploreNav />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form onSubmit={submit} className="flex items-center gap-2" role="search">
          <label className="relative block">
            <span className="sr-only">Centre on a verse</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
            <input value={query} onChange={(e) => { setQuery(e.target.value); setBad(false); }} placeholder="Bg. 2.13, SB 1.2.6, Cc. Madhya 20.108…" aria-invalid={bad}
              className={cn("w-64 max-w-full rounded-full border bg-surface py-1.5 pl-9 pr-3 text-sm text-ink placeholder:text-faint focus:outline-2 focus:outline-accent", bad ? "border-accent" : "border-line")} />
          </label>
          <button type="submit" className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:text-ink">Centre</button>
        </form>
        {bad && <span className="text-xs text-accent" role="alert">Try a reference like “Bg. 2.13” or an id like BG_2_13.</span>}
      </div>
      {topVerses.length > 0 && (
        <div className="scrollbar-thin -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Most cited verses">
          <span className="shrink-0 self-center pr-1 text-xs text-faint">Most cited</span>
          {topVerses.map(([id, n]) => (
            <Link key={id} to={constellationPath(id)} className={cn("chip shrink-0 transition-colors hover:text-ink", id === center && "border-transparent bg-accent-soft text-accent")}>{verseLabel(id)}<span className="tabular-nums text-faint">{nf(n)}</span></Link>
          ))}
        </div>
      )}
      {!center ? (stats.isLoading ? <Loading label="Finding the most cited verse…" /> : <ErrorState error={stats.error ?? "stats.json is not available yet"} />) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <VizCard className="relative" title={<>Around {verseLabel(center)}</>}
            sub={graph && xr.data ? <span className="tabular-nums">{graph.total > graph.shown ? `Showing ${nf(graph.shown)} of ${nf(graph.total)} citing sources` : `${nf(graph.total)} citing ${graph.total === 1 ? "source" : "sources"}`}{expanded.length ? ` · ${nf(byKind.verse ?? 0)} neighbouring verses` : ""}</span> : undefined}
            footer="Drag a point to move it, scroll or pinch to zoom, drag the background to pan. Clicking a verse makes it the new centre.">
            <Legend shape="dot" className="mb-2" items={[
              { key: "verse", label: "Verse", color: pal.verses }, { key: "talk", label: "Lecture", color: pal.lectures, value: byKind.talk ? nf(byKind.talk) : undefined },
              { key: "convo", label: "Conversation", color: pal.convo, value: byKind.convo ? nf(byKind.convo) : undefined },
              { key: "letter", label: "Letter", color: pal.letters, value: byKind.letter ? nf(byKind.letter) : undefined }, { key: "book", label: "Book chapter", color: pal.books, value: byKind.book ? nf(byKind.book) : undefined },
            ]} />
            <div ref={ref} className="relative w-full overflow-hidden rounded-xl bg-bg/50" style={{ height: H }}>
              <canvas ref={canvasRef} role="img" aria-label={`Force-directed graph of the sources citing ${verseLabel(center)}. The selected source is described in the panel beside the graph.`}
                style={{ width: "100%", height: H, display: "block", touchAction: "none", cursor: hover ? "pointer" : "grab" }} onClick={onClick} onPointerMove={onMove} onPointerLeave={() => { setHover(null); hide(); }} />
              {xr.isLoading && <div className="absolute inset-0 grid place-items-center"><Loading label="Gathering citations…" /></div>}
              {xr.error ? <div className="absolute inset-x-4 top-4"><ErrorState error={xr.error} /></div> : null}
              {xr.data && graph && graph.total === 0 && <div className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-sm text-muted">No citations of {verseLabel(center)} are recorded in the index.</div>}
            </div>
            <Tip tip={tip} />
          </VizCard>
          <aside className="card h-fit p-5 lg:sticky lg:top-20" aria-live="polite">
            {selNode && (selNode.kind === "center" || selNode.kind === "verse"
              ? <VersePanel id={selNode.ref} isCenter={selNode.kind === "center"} count={counts.data?.[selNode.ref]} />
              : <SourcePanel node={selNode} lec={lecMap.data?.get(selNode.ref)} ltr={ltrMap.data?.get(selNode.ref)} books={books.data} expanded={expanded.includes(selNode.id)} onExpand={() => expand(selNode.id)} />)}
            {sel && <button type="button" onClick={() => setSel(null)} className="mt-5 text-xs text-faint hover:text-ink">← Back to {verseLabel(center)}</button>}
          </aside>
        </div>
      )}
    </Page>
  );
}
