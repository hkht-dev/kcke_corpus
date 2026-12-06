/**
 * /meaning/map — the map by meaning. Every passage that has neighbours is one dot in the colour of its collection,
 * placed near the passages that share its words (public/index/sem/map.bin: UMAP over the neighbour graph, computed by
 * scripts/sem/build_sem.py); 100 regions (k-means on the map, clusters.json), each named by the words that are frequent
 * in it. The names are made by a program from the texts — the page says so; they are not headings of the texts and
 * nothing here is a quotation. The list of regions beside the picture does everything the picture does, so nothing is
 * told by the picture alone. Loads the manifest, the map (0.26 MB) and the regions; the table of passages (labels.json)
 * only when a region is opened.
 */
import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ErrorState, Page, PageHeader, Spinner, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { usePageTitle } from "@/features/shell/title";
import { withMark } from "./arrive";
import { KINDS, type Manifest, type SemKind } from "./core";
import { describe, isMissing, loadClusters, loadLeads, loadManifest, loadMap, loadUnits, type MapData, type Neighbour, type Region, type Regions } from "./engine";
import { KIND_META, NeighbourList, NeighbourSkeleton } from "./ui";

const GRID = 180;          // cells per side of the grid that answers "which region is under the pointer"
const STEP = 24;           // passages of a region shown at a time
const SWATCH: Record<SemKind, string> = { verse: "text-verses", talk: "text-lectures", letter: "text-letters", book: "text-books" };

interface MapAll { man: Manifest; map: MapData; regions: Regions; kind: Uint8Array; grid: Int16Array }

async function loadAll(): Promise<MapAll> {
  const [man, map, regions] = await Promise.all([loadManifest(), loadMap(), loadClusters()]);
  const n = man.counts.units;
  const kind = new Uint8Array(n);
  KINDS.forEach((k, j) => { const [a, b] = man.ranges[k]; kind.fill(j, a, b); });
  const grid = new Int16Array(GRID * GRID).fill(-1);
  for (let i = 0; i < n; i++) {
    const x = map.xy[2 * i], y = map.xy[2 * i + 1];
    if (x === 65535) continue;
    grid[Math.min(GRID - 1, Math.floor((y / regions.height) * GRID)) * GRID + Math.min(GRID - 1, Math.floor((x / regions.width) * GRID))] = map.cluster[i];
  }
  return { man, map, regions, kind, grid };
}

/** The region under a point of the map (0–1 on both axes): its own cell, else the nearest filled cell within two. */
function regionAt(d: MapAll, fx: number, fy: number): number {
  const cx = Math.floor(fx * GRID), cy = Math.floor(fy * GRID);
  for (let r = 0; r <= 2; r++) {
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= GRID || y >= GRID || Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        const c = d.grid[y * GRID + x];
        if (c >= 0) return c;
      }
    }
  }
  return -1;
}

export default function MapPage() {
  usePageTitle("Map by meaning");
  const [sp, setSp] = useSearchParams();
  const all = useQuery({ queryKey: ["sem", "map"], queryFn: loadAll, staleTime: Infinity, retry: (n, e) => !isMissing(e) && n < 1 });
  const [hidden, setHidden] = useState<SemKind[]>([]);
  const k = all.data?.regions.k ?? 0;
  const raw = Number(sp.get("region") ?? "");
  const sel = sp.get("region") !== null && Number.isInteger(raw) && raw >= 1 && raw <= k ? raw - 1 : -1;
  const pick = (c: number) => setSp((prev) => {
    const n = new URLSearchParams(prev);
    if (c < 0 || c === sel) n.delete("region"); else n.set("region", String(c + 1));
    return n;
  }, { replace: true, preventScrollReset: true });

  const header = (
    <PageHeader eyebrow="Discover" title="Map by meaning"
      crumbs={[{ label: "Search by meaning", to: to.meaning() }, { label: "Map" }]}
      lede="Every passage of the verses and purports, the talks, the letters and the books as one dot, placed near the passages that share its words. A statistical picture computed from the texts, not an interpretation." />
  );
  if (isMissing(all.error)) {
    return <Page wide>{header}<div role="status" className="card p-5 text-sm text-muted" data-map-missing><p className="font-medium text-ink">The map is being prepared.</p></div></Page>;
  }
  if (all.isError) return <Page wide>{header}<ErrorState error={all.error} title="The map could not be loaded." onRetry={() => void all.refetch()} /></Page>;
  if (!all.data) return <Page wide>{header}<div role="status" className="flex items-center gap-2.5 py-10 text-sm text-muted"><Spinner />Loading the map…</div></Page>;

  const d = all.data;
  const region = sel >= 0 ? d.regions.clusters[sel] : null;
  const sorted = [...d.regions.clusters].sort((a, b) => b.size - a.size || a.id - b.id);
  return (
    <Page wide>
      {header}
      <div role="group" aria-label="Collections shown" className="scrollbar-thin -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {KINDS.map((kd) => {
          const on = !hidden.includes(kd);
          return (
            <button key={kd} type="button" aria-pressed={on} data-map-kind={kd}
              onClick={() => setHidden((h) => (on ? (h.length === KINDS.length - 1 ? h : [...h, kd]) : h.filter((x) => x !== kd)))}
              className={cn("flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent sm:h-9",
                on ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-faint line-through")}>
              <span aria-hidden className={cn("size-2 rounded-full", KIND_META[kd].dot, !on && "opacity-40")} />{KIND_META[kd].plural}
              <span className="tabular-nums text-faint">{nf(d.man.counts[kd])}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <MapCanvas d={d} sel={sel} hidden={hidden} onPick={pick} />
          <p className="measure mt-2 text-xs text-faint" data-map-note>
            {nf(d.man.counts.on_map)} passages in {d.regions.k} regions. Each region is named by words that are frequent in it and
            rare elsewhere — names made by a program, not headings of the texts. Passages with nothing to compare (a talk
            without a transcript, the title page of a book) and the second file of a recording are not on the map.
          </p>
        </div>

        <div className="min-w-0">
          {region
            ? <RegionPanel key={region.id} d={d} region={region} onClose={() => pick(-1)} />
            : (
              <section aria-labelledby="map-regions" data-map-regions>
                <h2 id="map-regions" className="label mb-2">The {d.regions.k} regions, largest first</h2>
                <ul className="scrollbar-thin grid max-h-[70dvh] grid-cols-1 gap-1 overflow-y-auto pr-1">
                  {sorted.map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => pick(r.id)} data-region={r.id + 1}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-lg border border-transparent px-2 py-1.5 text-left text-sm outline-none transition-colors hover:border-line hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent">
                        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", KIND_META[r.dominant].dot)} />
                        <span className="min-w-0 flex-1 text-ink">{r.label}</span>
                        <span className="shrink-0 tabular-nums text-xs text-faint">{nf(r.size)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
        </div>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------------------------------------ the picture */
function MapCanvas({ d, sel, hidden, onPick }: { d: MapAll; sel: number; hidden: SemKind[]; onPick: (c: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const swatch = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(0);
  const [theme, setTheme] = useState(0);
  const [hover, setHover] = useState<{ c: number; x: number; y: number } | null>(null);
  const h = Math.max(1, Math.round((w * d.regions.height) / d.regions.width));

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setW(Math.round(el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // the colours follow the theme: draw again when the root's class changes
    const mo = new MutationObserver(() => setTheme((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);

  useEffect(() => {
    const c = canvas.current, sw = swatch.current;
    if (!c || !sw || w < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const colour = KINDS.map((_, j) => getComputedStyle(sw.children[j]).color);
    const ink = getComputedStyle(sw).color, ground = getComputedStyle(document.body).backgroundColor;
    const sx = w / d.regions.width, sy = h / d.regions.height;
    const { xy, cluster } = d.map, n = d.kind.length;
    const size = w < 520 ? 1 : 1.35;
    const off = new Set(hidden.map((kd) => KINDS.indexOf(kd)));
    for (const front of sel >= 0 ? [false, true] : [true]) {
      const s = front && sel >= 0 ? size + 0.9 : size;
      ctx.globalAlpha = sel < 0 ? 0.8 : front ? 1 : 0.13;
      for (let j = 0; j < KINDS.length; j++) {
        if (off.has(j)) continue;
        ctx.fillStyle = colour[j];
        for (let i = 0; i < n; i++) {
          if (d.kind[i] !== j || xy[2 * i] === 65535) continue;
          if (sel >= 0 && (cluster[i] === sel) !== front) continue;
          ctx.fillRect(xy[2 * i] * sx - s / 2, xy[2 * i + 1] * sy - s / 2, s, s);
        }
      }
    }
    // names of the regions: the largest first, as many as fit without touching each other; the chosen one always
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const placed: [number, number, number, number][] = [];
    const order = [...d.regions.clusters].sort((a, b) => (b.id === sel ? 1 : 0) - (a.id === sel ? 1 : 0) || b.size - a.size);
    for (const r of order) {
      const chosen = r.id === sel;
      if (sel >= 0 && !chosen) continue;
      ctx.font = `${chosen ? 700 : 600} ${w < 520 ? 10 : 11.5}px Inter, system-ui, sans-serif`;
      const text = r.label.split(" · ").slice(0, w < 520 ? 1 : 2).join(" · ");
      const tw = ctx.measureText(text).width + 8, th = 16;
      const x = Math.min(w - tw / 2, Math.max(tw / 2, r.x * sx)), y = Math.min(h - th / 2, Math.max(th / 2, r.y * sy));
      const box: [number, number, number, number] = [x - tw / 2, y - th / 2, x + tw / 2, y + th / 2];
      if (!chosen && placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
      placed.push(box);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ground;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = ink;
      ctx.fillText(text, x, y);
    }
  }, [d, w, h, sel, hidden, theme]);

  const at = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { c: regionAt(d, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height), x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const hov = hover && hover.c >= 0 ? d.regions.clusters[hover.c] : null;
  return (
    <div ref={wrap} className="relative overflow-hidden rounded-2xl border border-line bg-surface" data-map>
      <span ref={swatch} aria-hidden className="pointer-events-none absolute size-0 overflow-hidden text-ink">
        {KINDS.map((kd) => <i key={kd} className={SWATCH[kd]} />)}
      </span>
      <canvas ref={canvas} role="img" style={{ width: "100%", height: w ? h : undefined, display: "block", cursor: "pointer" }}
        aria-label={`Map of ${d.man.counts.on_map} passages in ${d.regions.k} regions. The list of regions beside the map gives the same regions as text.`}
        onClick={(e) => onPick(at(e).c)} onMouseMove={(e) => setHover(at(e))} onMouseLeave={() => setHover(null)} data-map-canvas={w ? `${w}x${h}` : ""} />
      {hov && hover && (
        <div aria-hidden className="pointer-events-none absolute z-10 max-w-56 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs text-ink shadow-e1"
          style={{ left: Math.min(Math.max(8, hover.x + 12), Math.max(8, w - 232)), top: Math.max(8, hover.y - 40) }}>
          <b className="font-semibold">{hov.label}</b> <span className="tabular-nums text-faint">· {nf(hov.size)}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------ one region */
function RegionPanel({ d, region, onClose }: { d: MapAll; region: Region; onClose: () => void }) {
  const units = useQuery({ queryKey: ["sem", "units"], queryFn: loadUnits, staleTime: Infinity, retry: (n, e) => !isMissing(e) && n < 1 });
  const [shown, setShown] = useState(STEP);
  // the passages of the region, those in its middle first
  const members = useMemo(() => {
    const out: { i: number; far: number }[] = [];
    const { xy, cluster } = d.map;
    for (let i = 0; i < cluster.length; i++) {
      if (cluster[i] !== region.id) continue;
      const dx = xy[2 * i] - region.x, dy = xy[2 * i + 1] - region.y;
      out.push({ i, far: dx * dx + dy * dy });
    }
    return out.sort((a, b) => a.far - b.far || a.i - b.i);
  }, [d, region]);
  const page = useMemo(() => (units.data ? members.slice(0, shown).map((m): Neighbour => ({ ...describe(units.data.table, m.i), score: 0 })) : []), [units.data, members, shown]);
  const leads = useQuery({ queryKey: ["sem", "leads"], queryFn: loadLeads, enabled: page.some((p) => p.kind === "book"), staleTime: Infinity, retry: 0 });
  const items = useMemo(() => (leads.data ? page.map((p) => (p.kind === "book" ? { ...p, href: withMark(p.href, leads.data!.lead[p.i - leads.data!.first]) } : p)) : page), [page, leads.data]);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);
  return (
    <section aria-labelledby="map-region" className="rounded-2xl border border-line p-4 sm:p-5" data-map-region={region.id + 1}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="label">Region {region.id + 1} of {d.regions.k}</p>
          <h2 id="map-region" ref={head} tabIndex={-1} className="h-card mt-0.5 outline-none">{region.label}</h2>
        </div>
        <button type="button" onClick={onClose} className="btn btn-sm min-h-11 shrink-0 sm:min-h-8" data-map-close>All regions</button>
      </div>
      <p className="mt-2 text-xs text-faint">
        Named by a program from its frequent words ({region.terms.join(", ")}) — not a heading of the texts.
      </p>
      <p className="mt-2 text-sm text-muted">
        {nf(region.size)} passages: {KINDS.filter((kd) => region.kinds[kd]).map((kd, j) => (
          <span key={kd}>{j > 0 && ", "}{nf(region.kinds[kd]!)} {(region.kinds[kd] === 1 ? KIND_META[kd].label : KIND_META[kd].plural).toLowerCase()}</span>
        ))}
      </p>
      <div className="mt-2" aria-busy={!units.isSuccess}>
        {units.isError
          ? <ErrorState error={units.error} title="The passages could not be loaded." onRetry={() => void units.refetch()} />
          : units.isSuccess ? <NeighbourList items={items} /> : <NeighbourSkeleton rows={8} />}
      </div>
      {units.isSuccess && shown < members.length && (
        <button type="button" className="btn mt-2 h-11 w-full" onClick={() => setShown((s) => s + STEP)} data-map-more>
          Show {Math.min(STEP, members.length - shown)} more of {nf(members.length - shown)}
        </button>
      )}
      <Link to={to.meaning()} className="mt-3 inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline sm:min-h-0">Search by meaning →</Link>
    </section>
  );
}
