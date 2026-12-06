/**
 * "Continue where you stopped" (roadmap U9, part 2): the last place in every book, talk, letter and song — on this
 * device or another of the reader's — with when and where. Also a one-line card for other pages: the newest place,
 * when it was left on another device.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MonitorSmartphone } from "lucide-react";
import { useManifest } from "@/lib/data";
import { cn } from "@/lib/cn";
import { useTime } from "@/features/me/store";
import { otherDevices } from "./account";
import { onDevice, useDevice } from "./device";
import { ago, isScripture, localPlaces, mergePlaces, placeLabel, unitId, unitKind, useAccountPlaces, workTitle, type Place } from "./places";

/** The collection colour of a place (design rule R2). */
function colorOf(p: Place): string {
  switch (unitKind(p.unit)) {
    case "talk": return "var(--c-lectures)";
    case "letter": return "var(--c-letters)";
    case "song": return "var(--c-songs)";
    default: return isScripture(unitId(p.unit).split("_")[0]) ? "var(--c-verses)" : "var(--c-books)";
  }
}
const KIND_WORD: Record<string, string> = { talk: "Talk", letter: "Letter", song: "Song" };

/** "on this computer" / "on your Mac" / "on Kitchen tablet" */
export const deviceWords = (p: Place) => onDevice(p.device);

/** Ticks once a minute, so that "5 minutes ago" stays true while the page is open. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(t); }, []);
  return now;
}

/** Every place the reader has, the newest per unit, newest first (other devices not heard from for half a year left out). */
export function usePlaces(): Place[] {
  const items = useTime((s) => s.items);
  const devices = useAccountPlaces((s) => s.devices);
  return useMemo(() => mergePlaces(localPlaces(items), Object.fromEntries(otherDevices(devices))), [items, devices]);
}

/** Where in the text: "Bg. 2.13, paragraph 3 of the purport" for a scripture; the text's name and the place for the rest. */
function whereIn(p: Place): string {
  const label = placeLabel(p.href);
  const kind = unitKind(p.unit);
  if (kind === "book" && isScripture(unitId(p.unit))) return label || p.title;
  if (!label || p.title.includes(label)) return p.title;
  return kind === "book" ? `${p.title}, ${label}` : label;
}

const SHOWN = 8;
export function ContinueList({ className }: { className?: string }) {
  const places = usePlaces();
  const now = useMinute();
  const proseTitles = useProseTitles();
  const [all, setAll] = useState(false);
  // one line per book, talk, letter and song (a chapter's place is part of its book's)
  const rows = places.filter((p) => unitKind(p.unit) !== "ch");
  if (!rows.length) {
    return (
      <p className={cn("card p-5 text-sm text-muted", className)}>
        Nothing read yet. Open a verse, a chapter of a book, a talk, a letter or a song: the place you reach is kept here, on
        every device you sign in on.
      </p>
    );
  }
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <div className={className}>
      <ul className="card divide-y divide-line">
        {shown.map((p) => {
          const kind = unitKind(p.unit);
          const work = kind === "book" ? workTitle(p.unit, p.title, proseTitles) : p.title;
          const where = kind === "book" ? whereIn(p) : placeLabel(p.href);
          return (
            <li key={p.unit}>
              <Link to={p.href} className="group flex min-h-14 items-center gap-3 px-4 py-3 no-underline transition-colors hover:bg-raised">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(p) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-sans text-base font-semibold text-ink">{work}</span>
                  <span className="block truncate text-xs text-muted">
                    {KIND_WORD[kind] ? `${KIND_WORD[kind]}${where ? ` · ${where}` : ""}` : where}
                    <span className="text-faint"> · {deviceWords(p)}, {ago(p.at, now)}</span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-accent">
                  <span className="max-sm:sr-only">Continue</span><ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {rows.length > SHOWN && (
        <button type="button" className="btn btn-sm mt-3 max-sm:h-11" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}

/** The names of the prose books, from the manifest (small; loaded by most pages already). */
function useProseTitles(): Record<string, string> | undefined {
  const m = useManifest().data;
  return useMemo(() => (m ? Object.fromEntries(m.proseBooks.map((b) => [b.code, b.title])) : undefined), [m]);
}

/**
 * One card: the newest place of all, when it was left on ANOTHER device and is newer than anything read here — "You
 * stopped on your Mac, 2 hours ago: Bg. 2.13 · Continue". Nothing otherwise.
 */
export function ContinueElsewhere({ className }: { className?: string }) {
  const places = usePlaces();
  const now = useMinute();
  const proseTitles = useProseTitles();
  const p = places.find((x) => unitKind(x.unit) !== "ch");
  if (!p || !p.device || p.device.id === useDevice.getState().id) return null;
  const kind = unitKind(p.unit);
  const work = kind === "book" ? workTitle(p.unit, p.title, proseTitles) : p.title;
  const where = kind === "book" ? whereIn(p) : placeLabel(p.href);
  return (
    <Link to={p.href} className={cn("card group flex items-center gap-4 p-4 no-underline transition-colors hover:border-accent/60", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-ink"><MonitorSmartphone aria-hidden className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="label block">You stopped {deviceWords(p)}, {ago(p.at, now)}</span>
        <span className="block truncate font-sans text-base font-semibold text-ink">{work}</span>
        {where && where !== work && <span className="block truncate text-xs text-muted">{where}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-accent">
        <span className="max-sm:sr-only">Continue here</span><ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
