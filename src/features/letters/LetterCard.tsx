import { memo } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { to } from "@/lib/refs";
import type { LetterStub } from "@/lib/types";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import { KnowledgeBadge } from "@/components/Guarded";
import { NoLayerMark, type LayerState } from "./layer";
import { MONTHS, dateParts, isFullDate, niceDate, plural, snippet, tint } from "./lib";

/** The airmail edge of an envelope, in the letters colour alone (R2: one colour per collection): full and pale by turns. */
const AIRMAIL = `repeating-linear-gradient(135deg, var(--c-letters) 0 10px, transparent 10px 20px, ${tint("var(--c-letters)", 38)} 20px 30px, transparent 30px 40px)`;

/** One letter as a small envelope: addressee, opening words, and the date once, as the stamp. The whole card opens the
 *  letter; the stamp of a fully dated letter opens its day. `toName`: the addressee's name as the People pages spell it,
 *  when the list knows that the letter's own spelling differs from it only in diacritics or capitals (one spelling for
 *  one person on a screen); the letter's own line then shows on hover, and in full on the letter's page. */
export const LetterCard = memo(function LetterCard({ l, hideRecipient, layer, toName }: { l: LetterStub; hideRecipient?: boolean; layer?: LayerState; toName?: string }) {
  const p = dateParts(l.d);
  const stampBox = "m-3 ml-0 flex h-[4.25rem] w-14 shrink-0 flex-col items-center justify-center rounded-md border border-dashed border-letters/50 bg-letters/10 text-letters";
  const stamp = p ? (
    <span aria-hidden className="contents">
      {p.d !== null && <span className="font-display text-xl font-semibold leading-none tabular-nums">{p.d}</span>}
      {p.m !== null && <span className="mt-0.5 text-xs font-semibold uppercase leading-4 tracking-widest">{MONTHS[p.m - 1]}</span>}
      <span className={p.m === null ? "font-display text-base font-semibold tabular-nums" : "text-xs leading-4 tabular-nums"}>{p.y}</span>
    </span>
  ) : <span aria-hidden className="text-center text-xs font-semibold uppercase leading-tight tracking-widest">No<br />date</span>;
  return (
    <div role="listitem" className="h-full min-w-0"><article className="group relative flex h-full min-w-0 overflow-hidden rounded-2xl border border-line bg-surface transition-[transform,box-shadow,border-color] duration-200 focus-within:border-accent hover:-translate-y-0.5 hover:border-letters/50 hover:shadow-e2">
      {/* first in the document, last on the envelope */}
      {isFullDate(l.d)
        ? <Link to={to.day(l.d)} title={`${niceDate(l.d)}: everything from this day`} className={cn(stampBox, "relative z-10 order-last transition-colors hover:border-letters hover:bg-letters/20")}><span className="sr-only">{niceDate(l.d)}</span>{stamp}</Link>
        : <div className={cn(stampBox, "order-last")} title={niceDate(l.d)}><span className="sr-only">{niceDate(l.d)}</span>{stamp}</div>}
      <div className="flex min-w-0 flex-1 flex-col p-4 pb-5">
        <h3 className="font-sans text-base font-semibold leading-snug text-ink">
          <Link to={to.letter(l.id)} title={!hideRecipient && toName && toName !== l.to ? `As written in the letter: ${l.to}` : undefined} className="block truncate outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-accent">
            {hideRecipient ? niceDate(l.d) : <>To {toName ?? l.to}</>}
          </Link>
        </h3>
        <div className="mt-0.5 flex min-h-4 min-w-0 items-center gap-1 text-xs text-muted">
          {l.loc && <MapPin className="size-3 shrink-0 text-faint" aria-hidden />}
          {l.loc && (l.place
            ? <Link to={to.place(l.place)} className="relative z-10 -my-1 truncate py-1 hover:text-accent">{l.loc}</Link>
            : <span className="truncate">{l.loc}</span>)}
        </div>
        {snippet(l.sn)
          ? <p className="mt-1.5 line-clamp-2 font-serif text-[15px] leading-snug text-muted">{snippet(l.sn)}</p>
          : <p className="mt-1.5 text-sm text-faint">The opening line is not in the index. Open the letter to read it.</p>}
        <div className="mt-auto flex items-center gap-3 pt-2 text-xs text-faint">
          <span className="tabular-nums">{nf(l.wc)} words</span>
          {l.refs.length > 0 && <span className="tabular-nums">{plural(l.refs.length, "verse")} cited</span>}
          {/* sparkle + number of key points when the letter has a knowledge layer (kg feature); asks only once the card rests in view.
              The few letters without a knowledge layer carry the hollow mark instead, and are never asked for. */}
          {layer === "none" ? <NoLayerMark id={l.id} /> : layer === "wait" ? null : <KnowledgeBadge kind="t" id={l.id} />}
        </div>
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 opacity-50" style={{ background: AIRMAIL }} />
    </article></div>
  );
});
