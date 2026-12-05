import { useId } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";

/** The Vāṇī Atlas mark: a lotus-flame (the spoken word, a lamp) rising over an atlas grid of meridians and parallels. */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 64 64" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#23264a" /><stop offset="1" stopColor="#07080f" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#fff0c4" /><stop offset="0.5" stopColor="#f6b94c" /><stop offset="1" stopColor="#ee8433" /></linearGradient>
        <radialGradient id={`${id}h`} cx="0.5" cy="0.62" r="0.5"><stop offset="0" stopColor="#f6b94c" stopOpacity="0.4" /><stop offset="1" stopColor="#f6b94c" stopOpacity="0" /></radialGradient>
        <clipPath id={`${id}c`}><circle cx="32" cy="32" r="22" /></clipPath>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id}t)`} />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="1.5" />
      <circle cx="32" cy="36" r="24" fill={`url(#${id}h)`} />
      <g fill="none" stroke="#93abff" strokeOpacity="0.5" strokeWidth="1.25" clipPath={`url(#${id}c)`}>
        <circle cx="32" cy="32" r="21.4" />
        <ellipse cx="32" cy="32" rx="10.5" ry="21.4" />
        <path d="M10 32h44M10 21.5h44M10 42.5h44" />
      </g>
      <path d="M32 53c-9.600-.7-16.600-6.400-18.200-16.500 7.300.9 14.200 5.900 18.200 16.500z" fill={`url(#${id}g)`} opacity="0.62" />
      <path d="M32 53c9.600-.7 16.600-6.400 18.200-16.500-7.300.9-14.200 5.900-18.200 16.500z" fill={`url(#${id}g)`} opacity="0.62" />
      <path d="M32 9.500c5.200 8.300 10.400 13.700 10.400 22.300 0 8-4.300 14.900-10.400 19.700-6.100-4.800-10.400-11.700-10.400-19.700 0-8.600 5.200-14 10.400-22.300z" fill={`url(#${id}g)`} />
      <path d="M32 27.500c2.400 3.700 4.600 6.200 4.600 9.900a4.600 4.600 0 0 1-9.200 0c0-3.700 2.200-6.200 4.600-9.900z" fill="#0b0c17" fillOpacity="0.9" />
    </svg>
  );
}

/** Mark + wordmark, linking home. */
export function Brand({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" viewTransition aria-label="Vāṇī Atlas — home" className={cn("group flex items-center gap-2.5 rounded-xl", compact ? "min-w-8 shrink" : "shrink-0", className)}>
      <BrandMark className="size-8 shrink-0 rounded-[9px] shadow-e1 transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-3" />
      {/* compact: when the header runs out of room the wordmark gives way (clipped) before any control does */}
      <span className={cn("py-1 font-display text-[1.2rem] font-semibold leading-none tracking-tight text-ink", compact && "min-w-0 overflow-hidden whitespace-nowrap max-[339px]:hidden")}>
        Vāṇī <span className="gradient-text">Atlas</span>
      </span>
    </Link>
  );
}
