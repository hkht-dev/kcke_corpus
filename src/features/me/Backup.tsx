/**
 * My Atlas, "Your data, plainly" — three things about keeping the record (review findings A7b-37, A7b-07):
 *   · whether this browser keeps what is recorded (its storage may be full, or not allowed for this site);
 *   · when the record lives in this browser alone, when a copy was last exported;
 *   · "Restore from a file": a file made by "Export my data" read back, with a preview of what it adds.
 * Placed by MePage under the Export / Delete buttons: <Backup signedIn={…} />.
 */
import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { fmtDate } from "@/lib/refs";
import { applyRestore, lastExport, parseExport, previewRestore, restoresNothing, type RestoreCounts, type RestoreData } from "./mydata";
import { dayKey, fmtLong, useStorageHealth, useTime } from "./store";

const BTN = "btn btn-sm max-sm:h-11 max-sm:px-4";
const nf = (n: number) => n.toLocaleString("en");
/** a reader without an account is reminded once this much is held here and no copy is this recent */
const REMIND_AFTER_DAYS = 7;
const REMIND_EVERY_MS = 30 * 24 * 3600_000;

/** "reading time on 3 days (1 h 12 min) · 40 texts opened · 2 bookmarks (1 note)" */
function addedList(c: RestoreCounts): string {
  const plural = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;
  return [
    c.days ? `reading time on ${plural(c.days, "day", "days")} (${fmtLong(c.seconds)})` : null,
    c.pages ? `${plural(c.pages, "page", "pages")} in “Recently read”` : null,
    c.opened ? `${plural(c.opened, "text", "texts")} opened` : null,
    c.bookmarks ? plural(c.bookmarks, "bookmark", "bookmarks") : null,
    c.notes ? plural(c.notes, "note", "notes") : null,
    c.highlights ? plural(c.highlights, "highlight", "highlights") : null,
    c.goal ? "your daily goal" : null,
    c.places ? "the places you reached" : null,
  ].filter(Boolean).join(" · ");
}

export function Backup({ signedIn }: { signedIn: boolean }) {
  const blocked = useStorageHealth((s) => s.blocked);
  const full = useStorageHealth((s) => s.failing.length > 0);
  const dayCount = useTime((s) => Object.keys(s.days).length);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ data: RestoreData; counts: RestoreCounts } | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const choose = async (f: File | undefined) => {
    setFile(null); setSay(null);
    if (!f) return;
    const read = f.size > 20_000_000 ? { error: "This file is too large to be a copy of your data." } : parseExport(await f.text().catch(() => ""));
    if ("error" in read) { setSay(read.error); return; }
    const counts = previewRestore(read.data);
    if (restoresNothing(counts)) { setSay("Everything in this file is already here: nothing to add."); return; }
    setFile({ data: read.data, counts });
  };
  const restore = async () => {
    if (!file) return;
    setWorking(true);
    const done = await applyRestore(file.data);
    setWorking(false); setFile(null);
    const list = addedList(done);
    setSay(list ? `Added: ${list}.${signedIn ? " It goes to your account at the next sync." : ""}` : "Nothing was added: it was already here.");
  };

  const last = lastExport();
  const remind = !signedIn && dayCount >= REMIND_AFTER_DAYS && (!last || Date.now() - last > REMIND_EVERY_MS);
  const exported = file?.data.exportedAt ? fmtDate(file.data.exportedAt.slice(0, 10)) : null;

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
      {(blocked || full) && (
        <p role="status" className="rounded-lg border border-line bg-surface px-3 py-2 text-ink">
          {blocked
            ? "This browser does not let the site keep anything: what you read and save now is held in this window only"
            : "This browser’s storage for the site is full: the latest reading time, bookmarks or notes could not be kept on this device"}
          {signedIn ? ". It still goes to your account, as long as you stay signed in." : ", and is gone when the window closes. Export a copy to keep it."}
        </p>
      )}
      {remind && (
        <p className="text-muted">
          {last ? `Last copy exported on ${fmtDate(dayKey(new Date(last)))}.` : "No copy exported yet."} Everything here lives in this browser alone, and browsers clear what a site keeps when space runs short (Safari after seven days without a visit): export a copy now and then.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden
          onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className={BTN} onClick={() => input.current?.click()} disabled={working}><Upload className="size-4" />Restore from a file</button>
        <span className="text-xs text-faint">A file made by “Export my data” — what it holds is added; nothing here is removed or replaced.</span>
      </div>
      {file && (
        <div className="space-y-2" role="group" aria-label="Restore from a file">
          <p className="text-ink">This file{exported ? ` (exported ${exported})` : ""} adds: {addedList(file.counts)}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN} onClick={() => void restore()} disabled={working}>{working ? "Adding…" : "Add to this device"}</button>
            <button type="button" className={BTN} onClick={() => setFile(null)} disabled={working}>Cancel</button>
          </div>
        </div>
      )}
      {say && <p role="status" className="text-ink">{say}</p>}
    </div>
  );
}
