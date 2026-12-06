/* The door of a concept chip: is it a link, and what happens when the reader chooses it.
   (Why not every chip is a link: see `conceptPage` in kgview.ts — review finding A5a-05.)

     "open"  the page knows the concept has a record            → a real link (an <a href>), followed inside the app
     "none"  the page knows it has none                         → an <a> without href: by the HTML standard "a placeholder
                                                                  for where a link might otherwise have been" — no role,
                                                                  not in the tab order, nothing to follow
     "ask"   the digest does not say (an older file)            → the chip asks first: it reads the ONE shard file the
                                                                  concept page itself would read (same query key, so
                                                                  nothing is fetched twice), then goes there — or stays
                                                                  and becomes "none"
   What was learned by asking is kept for the session and shared by every chip and map dot of that concept.
   One element (<a>) in all three states: only its attributes change, so the focus and the pointer stay where they are
   while the answer arrives. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from "react";
import { useHref, useLinkClickHandler, useNavigate } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getJSON } from "@/lib/data";
import { conceptShard, kgTo, kgUrl, type ConceptShard } from "@/lib/kg";
import type { HasPage } from "./kgview";

export type Door = "open" | "none" | "ask";

/* ---------- what asking has taught us (this session) ---------- */
const learned = new Map<string, boolean>();
const listeners = new Set<() => void>();
let version = 0;
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
function learn(id: string, has: boolean) {
  if (learned.get(id) === has) return;
  learned.set(id, has);
  version++;
  for (const fn of [...listeners]) fn();
}
const doorOf = (flag: HasPage, known: boolean | undefined): Door => {
  const has = flag ?? known ?? null;        // the digest's own mark counts first
  return has === true ? "open" : has === false ? "none" : "ask";
};

/** Has this concept a record? true / false — or null when the digest could not be read just now (offline, a server fault). */
export async function lookUpConcept(qc: QueryClient, id: string): Promise<boolean | null> {
  const known = learned.get(id);
  if (known !== undefined) return known;
  const p = `concepts/shard/${conceptShard(id)}.json`;
  try {
    // the query of useConcept(id) in src/lib/kg.ts: what is read here is there for the concept page
    const shard = await qc.fetchQuery({ queryKey: ["kg", p], queryFn: () => getJSON<ConceptShard>(kgUrl(p)), staleTime: Infinity, retry: 0 });
    const has = !!shard && typeof shard === "object" && Object.prototype.hasOwnProperty.call(shard, id);
    learn(id, has);
    return has;
  } catch (e) {
    // getJSON throws "404 <address>" when there is no such shard file at all: then there is no record either
    if (e instanceof Error && /^404\b/.test(e.message)) { learn(id, false); return false; }
    return null;
  }
}

/** For a list of chips (legends, counts): the door of any chip, re-read whenever something is learned. */
export function useDoors(): (id: string, flag: HasPage) => Door {
  useSyncExternalStore(subscribe, () => version, () => version);
  return (id, flag) => doorOf(flag, learned.get(id));
}

/** One chip (or one dot of the concept map). Spread `props` on an <a>; `door` and `busy` are for its look.
    onAnswer: the answer of a look-up started from this chip — false: no page · null: could not be read. */
export function useConceptDoor<E extends Element = HTMLAnchorElement>(id: string, flag: HasPage, onAnswer?: (has: boolean | null) => void) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const known = useSyncExternalStore(subscribe, () => learned.get(id), () => undefined);
  const door = doorOf(flag, known);
  const to = kgTo.concept(id);
  const href = useHref(to);
  const follow = useLinkClickHandler<E>(to);          // in-app navigation of a real link; ⌘/Ctrl-click and the middle button stay the browser's
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);          // the reader asked from THIS chip: it keeps the focus when the answer is "no page"
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  const ask = useCallback(async () => {
    if (busy) return;
    setAsked(true); setBusy(true);
    const has = await lookUpConcept(qc, id);
    if (!here.current) return;                        // the reader has moved on: do not pull them to the concept page
    setBusy(false);
    onAnswer?.(has);
    if (has) navigate(to);
  }, [busy, qc, id, onAnswer, navigate, to]);

  const props =
    door === "open" ? { href, onClick: follow }
    : door === "ask" ? {
        role: "link" as const, tabIndex: 0, "aria-busy": busy || undefined,
        onClick: (e: MouseEvent<E>) => { e.preventDefault(); void ask(); },
        onKeyDown: (e: KeyboardEvent<E>) => { if (e.key === "Enter") { e.preventDefault(); void ask(); } },
      }
    : asked ? { tabIndex: -1 } : {};
  return { door, busy, props };
}
