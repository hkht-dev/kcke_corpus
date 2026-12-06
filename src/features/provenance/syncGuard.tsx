import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import type { SyncEntry } from "@/lib/types";

/** One thing a sync did that a sync is not expected to do, in plain words (scripts/changelog.py classify(): texts
 *  removed — `stop`, the release waits until it is acknowledged —, a verse file changed, a file outside the known
 *  folders or with a name its folder does not use) — review idea A6a-34. */
export interface Unexpected { kind: string; n: number; say: string; stop?: boolean; samples?: string[] }

/** A change-log entry (index/changelog.json, index/changelog_stage4.json). `byFolder`, `unexpected` and `before` (the
 *  watched coverage counts before the sync) are written from the sync of 6 December 2026 on; older entries have only
 *  the counts and the first 20 paths of each kind. */
export type GuardedEntry = SyncEntry & {
  byFolder?: Record<string, { added?: number; changed?: number; removed?: number }>;
  unexpected?: Unexpected[];
  before?: Record<string, number>;
  /** every path of the sync and the ids that changed inside the files: a file next to the change log, path relative to it
   *  (index/changes/{stage}-{time}.json, written by scripts/mirror_tool.py since 6 December 2026) */
  detail?: string;
};

/** The exceptions of one sync, as What's new shows them under the sync (also for the Technical details of /pipeline). */
export function NeedsALook({ items, className }: { items: Unexpected[]; className?: string }) {
  if (!items.length) return null;
  return (
    <div role="note" className={cn("mt-4 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm", className)}>
      <div className="flex items-center gap-2 font-medium text-ink"><CircleAlert aria-hidden className="size-4 text-warn" />Needs a look</div>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
        {items.map((u, i) => (
          <li key={i}><span data-fig-text={`unexpected.${u.kind}`} data-value={u.say}>{u.say}</span>{u.samples?.length ? <> — e.g. <code className="break-all font-mono text-xs text-ink" data-id="">{u.samples[0]}</code></> : null}{u.stop ? <span className="font-medium text-danger"> A release waits until this is acknowledged.</span> : null}</li>
        ))}
      </ul>
    </div>
  );
}
