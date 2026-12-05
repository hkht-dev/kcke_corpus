import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";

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

const Skeleton = ({ h }: { h: string }) => <div aria-hidden className={`card animate-pulse bg-raised/40 ${h}`} />;

type Frame = (widget: ReactNode) => ReactNode;
/** The optional `frame` (heading, card…) lives inside the boundary, so a missing or crashing widget leaves no empty shell behind. */
function Embed({ C, h, frame, className }: { C: Widget | null; h: string; frame?: Frame; className?: string }) {
  if (!C) return null;
  const widget = <Suspense fallback={<Skeleton h={h} />}><C className={className} /></Suspense>;
  return <Boundary>{frame ? frame(widget) : widget}</Boundary>;
}

/** `OnThisDay` from the timeplace feature — renders nothing if that file is missing or throws. */
export const OnThisDayEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={OnThisDayLazy} h="h-64" {...p} />;
/** `CorpusPulse` from the explore feature — renders nothing if that file is missing or throws. */
export const CorpusPulseEmbed = (p: { frame?: Frame; className?: string }) => <Embed C={CorpusPulseLazy} h="h-40" {...p} />;
