import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQaIndex } from "@/lib/data";
import { kgTo, useCatalogIndex, useKgAskedIndex } from "@/lib/kg";
import { to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { cn } from "@/lib/cn";
import { catGroup } from "./lib";

/* =====================================================================================
   The three lists of questions, told apart and one step from each other (design rules, "Questions": three things keep
   three names). It stands under the title of each of the three pages:
     /qa                   the exchanges in the exact words of the talks
     /knowledge/asked      the questions of the same talks as the knowledge layer mapped them
     /knowledge/questions  questions that passages of every collection answer — nobody asked them
   The two knowledge-layer lists carry the one AI notice of the site and no other wording about it (design rule R8).
   What the reader has chosen travels with the link where the other page can take it: one talk, the year, the kind of
   talk and the person between Q&A and the atlas, the search words to all three.
   Nothing in it changes size after the first paint: the totals of the other two lists arrive a moment later and take
   the room a placeholder kept for them.
   ===================================================================================== */
export type QuestionList = "qa" | "atlas" | "answered";
export interface QuestionCarry {
  /** a year, "1973" */ y?: string | number | null;
  /** search words */ q?: string | null;
  /** kind of talk: a category of the talk index (Q&A) or one of the named kinds (atlas) */ cat?: string | null;
  /** the asker's person slug, when the asker has a person page — the form both other pages take; anything else is dropped */ who?: string | null;
  /** one talk's id: only its questions (`?talk=`, review finding A10b-08). Its year goes with it, so no year is carried beside it. */ talk?: string | null;
}

const query = (pairs: [string, string | null | undefined][]) => {
  const p = new URLSearchParams();
  for (const [k, v] of pairs) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
};
const isSlug = (s: string | null | undefined): s is string => !!s && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);

export function QuestionSwitch({ here, carry, className }: { here: QuestionList; carry?: QuestionCarry; className?: string }) {
  // three files of a few hundred bytes to 3 KB; each page has already read its own
  const qa = useQaIndex(), atlas = useKgAskedIndex(), answered = useCatalogIndex("questions");
  const talk = carry?.talk?.trim() || null;
  const y = !talk && carry?.y != null && /^\d{4}$/.test(String(carry.y)) ? String(carry.y) : null;
  const q = carry?.q?.trim() || null;
  const slug = isSlug(carry?.who) ? carry.who : null;
  // both pages know the five named kinds of talk; the smaller occasions are one group in the atlas and several on Q&A
  const kind = carry?.cat && catGroup(carry.cat) !== "other" ? catGroup(carry.cat) : null;
  const lists: { key: QuestionList; name: string; what: string; href: string; total: number | undefined; ai: boolean }[] = [
    {
      key: "qa", name: "Questions people asked Śrīla Prabhupāda", what: "Each question and his answer, in the exact words of the talks.",
      href: `${to.qa()}${query([["talk", talk], ["y", y], ["cat", kind], ["who", slug], ["q", q]])}`, total: qa.data?.total, ai: false,
    },
    {
      key: "atlas", name: "Question atlas", what: "The questions of the talks, mapped by year, kind, theme and asker.",
      href: `${kgTo.asked()}${query([["talk", talk], ["y", y], ["cat", kind], ["who", slug], ["q", q]])}`, total: atlas.data?.total, ai: true,
    },
    {
      key: "answered", name: "Questions the teachings answer", what: "Questions that passages of every collection answer. Nobody asked them: they are written from the texts.",
      href: `${kgTo.catalog("questions")}${query([["q", q]])}`, total: answered.data?.total, ai: true,
    },
  ];
  // on a phone the three stand in one row that scrolls sideways: begin with the list the reader is on
  const row = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = row.current, cur = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && cur && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, cur.offsetLeft - el.offsetLeft - 16);
  }, [here]);
  return (
    <nav ref={row} aria-label="The three lists of questions"
      className={cn("no-print scrollbar-thin -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 font-sans md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0", className)}>
      {lists.map((l) => {
        const on = l.key === here;
        const body = (
          <>
            <div className={cn("text-sm font-semibold", on ? "text-accent" : "text-ink group-hover:text-accent")}>{l.name}</div>
            <div className="mt-0.5 text-xs leading-snug text-muted">{l.what}</div>
            <div className="mt-1.5 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {on
                ? <span>This page</span>
                : <span className={cn("tabular-nums", !l.total && "invisible")}>{nf(l.total ?? 10000)} questions</span>}
              {l.ai && <KgNotice compact className="!px-2 !py-0.5" />}
            </div>
          </>
        );
        const box = "block w-[17rem] shrink-0 snap-start rounded-2xl border px-3.5 py-2.5 md:w-auto";
        return on
          ? <div key={l.key} aria-current="page" className={cn(box, "border-accent/40 bg-accent-soft")}>{body}</div>
          : <Link key={l.key} to={l.href} className={cn(box, "group border-line bg-surface transition-colors hover:border-accent")}>{body}</Link>;
      })}
    </nav>
  );
}
