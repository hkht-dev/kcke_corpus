import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Loader2, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <main className={cn("mx-auto w-full px-4 sm:px-6 py-8", wide ? "max-w-[1400px]" : "max-w-6xl", className)}>{children}</main>;
}
export function PageHeader({ eyebrow, title, lede, actions, crumbs }: { eyebrow?: ReactNode; title: ReactNode; lede?: ReactNode; actions?: ReactNode; crumbs?: { label: string; to?: string }[] }) {
  return (
    <header className="mb-8">
      {crumbs && (
        <nav className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-faint" />}
              {c.to ? <Link to={c.to} className="hover:text-accent">{c.label}</Link> : <span className="text-ink">{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      {eyebrow && <div className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent">{eyebrow}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-ink">{title}</h1>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {lede && <p className="mt-3 max-w-3xl text-lg text-muted">{lede}</p>}
    </header>
  );
}
export const Loading = ({ label = "Loading…" }: { label?: string }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-muted"><Loader2 className="size-4 animate-spin" />{label}</div>
);
export const ErrorState = ({ error }: { error: unknown }) => (
  <div className="card p-6 text-sm text-muted">Could not load this content. <span className="text-faint">{String((error as Error)?.message ?? error)}</span></div>
);
export const Empty = ({ children }: { children: ReactNode }) => <div className="py-16 text-center text-muted">{children}</div>;
export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("card p-4", className)}>
      <div className="text-xs uppercase tracking-wider text-faint">{label}</div>
      <div className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}
export const Chip = ({ children, className, ...p }: React.HTMLAttributes<HTMLSpanElement>) => <span className={cn("chip", className)} {...p}>{children}</span>;
export const nf = (n: number | undefined | null) => (n ?? 0).toLocaleString("en-US");
export const compact = (n: number | undefined | null) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n ?? 0);
