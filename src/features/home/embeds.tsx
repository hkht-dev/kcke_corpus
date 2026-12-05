import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";

/** Swallows render/load errors of an embedded widget so a broken or half-written neighbour never takes the home page down. */
export class Boundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { if (import.meta.env.DEV) console.warn("[home] embedded widget failed:", error); }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children; }
}

type Loader = () => Promise<unknown>;
const Nothing = () => null;

/**
 * Lazy-load a named export from a file owned by another feature.
 * `import.meta.glob` yields an empty record when the file does not exist (yet), so — unlike a literal
 * `import()` — neither the type-checker nor Vite's import analysis fails while that file is still being written.
 */
type Widget = ComponentType<{ className?: string }>;
function lazyNamed(mods: Record<string, Loader>, name: string): Widget | null {
  const loader = Object.values(mods)[0];
  if (!loader) return null;
  return lazy(async () => {
    try {
      const m = (await loader()) as Record<string, Widget | undefined>;
      return { default: m[name] ?? m.default ?? Nothing };
    } catch (e) {
      if (import.meta.env.DEV) console.warn(`[home] could not load ${name}:`, e);
      return { default: Nothing };
    }
  });
}

const OnThisDayLazy = lazyNamed(import.meta.glob("../timeplace/OnThisDay.{ts,tsx}"), "OnThisDay");
const CorpusPulseLazy = lazyNamed(import.meta.glob("../explore/CorpusPulse.{ts,tsx}"), "CorpusPulse");
const SongsTeaserLazy = lazyNamed(import.meta.glob("../songs/SongsTeaser.{ts,tsx}"), "SongsTeaser");
const PipelineTeaserLazy = lazyNamed(import.meta.glob("../pipeline/index.{ts,tsx}"), "PipelineTeaser");

const Skeleton = ({ h }: { h: string }) => <div aria-hidden className={`card animate-pulse bg-raised/40 ${h}`} />;

/** Holds a widget back until its place comes near the viewport: blocks far down the page then cost no code and no data on
 *  arrival. `label`: the region name the widget gives itself, kept by the placeholder (a busy region of that name), so the
 *  page's regions are all there from the start and a reader or test that looks for one finds it (and scrolls it in). */
function WhenNear({ h, label, children }: { h: string; label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (near) return <>{children}</>;
  return label
    ? <section ref={ref} aria-label={label} aria-busy="true"><Skeleton h={h} /></section>
    : <div ref={ref}><Skeleton h={h} /></div>;
}

type Frame = (widget: ReactNode) => ReactNode;
/** The optional `frame` (heading, card…) lives inside the boundary, so a missing or crashing widget leaves no empty shell behind. */
function Embed({ C, h, frame, className, deferred, label }: { C: Widget | null; h: string; frame?: Frame; className?: string; deferred?: boolean; label?: string }) {
  if (!C) return null;
  const lazyWidget = <Suspense fallback={<Skeleton h={h} />}><C className={className} /></Suspense>;
  const widget = deferred ? <WhenNear h={h} label={label}>{lazyWidget}</WhenNear> : lazyWidget;
  return <Boundary>{frame ? frame(widget) : widget}</Boundary>;
}

/** `OnThisDay` from the timeplace feature — renders nothing if that file is missing or throws. Far down the page and it
 *  reads the day, talk and letter indexes (about 0.6 MB): it waits until it is nearly in view. Its placeholder is the
 *  region it names itself ("On this day"). */
export const OnThisDayEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={OnThisDayLazy} h="h-64" deferred label="On this day" {...p} />;
/** `CorpusPulse` from the explore feature — renders nothing if that file is missing or throws. A chart (d3) over the talk
 *  and letter indexes, far down the page: it waits until it is nearly in view. */
export const CorpusPulseEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={CorpusPulseLazy} h="h-40" deferred {...p} />;
/** `SongsTeaser` from the songs feature (three songs at random). Its index is large, so it waits until it is nearly in view. */
export const SongsTeaserEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={SongsTeaserLazy} h="h-56" deferred {...p} />;
/** `PipelineTeaser` from the pipeline feature (stage 3 → stage 4 coverage) — renders nothing while that feature does not exist. */
export const PipelineTeaserEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={PipelineTeaserLazy} h="h-80" deferred {...p} />;
