import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A thin progress ring (meter). The track is the same hue as the fill, at low strength. */
export function Ring({ value, size = 96, stroke = 8, color = "var(--accent)", children, className }: {
  value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; className?: string;
}) {
  const v = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity={0.2} strokeWidth={stroke} />
        {v > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${Math.max(c * v, 0.01)} ${c}`} style={{ transition: "stroke-dasharray .6s ease" }} />
        )}
      </svg>
      {children != null && <span className="absolute inset-0 grid place-items-center text-center">{children}</span>}
    </span>
  );
}
