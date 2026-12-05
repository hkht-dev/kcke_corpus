import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";

/** Swallows render/load errors of an embedded widget so a broken or half-written neighbour never takes the home page down. */
export class Boundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { if (import.meta.env.DEV) console.warn("[home] embedded widget failed:", error); }
  render() { return this.state.failed ? (this.props.fallback ?? null) : this.props.children; }
}

type Loader = () => Promise<unknown>;
const Nothing: ComponentType = () => null;

/**
 * Lazy-load a named export from a file owned by another feature.
 * `import.meta.glob` yields an empty record when the file does not exist (yet), so — unlike a literal
 * `import()` — neither the type-checker nor Vite's import analysis fails while that file is still being written.
 */
function lazyNamed(mods: Record<string, Loader>, name: string): ComponentType {
  const loader = Object.values(mods)[0];
  return lazy(async () => {
    if (!loader) return { default: Nothing };
    try {
      const m = (await loader()) as Record<string, ComponentType | undefined>;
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

function Embed({ C, h }: { C: ComponentType; h: string }) {
  return (
    <Boundary>
      <Suspense fallback={<Skeleton h={h} />}><C /></Suspense>
    </Boundary>
  );
}

/** `OnThisDay` from the timeplace feature — renders nothing if that file is missing or throws. */
export const OnThisDayEmbed = () => <Embed C={OnThisDayLazy} h="h-48" />;
/** `CorpusPulse` from the explore feature — renders nothing if that file is missing or throws. */
export const CorpusPulseEmbed = () => <Embed C={CorpusPulseLazy} h="h-56" />;
