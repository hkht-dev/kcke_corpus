import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl } from "@/lib/data";
import type { LetterStub, PersonDetail, PersonStub } from "@/lib/types";
import { addressParts, isJointAddress, nameKeys } from "./lib";

/* =====================================================================================
   Who a letter is addressed to, when the address names several people.
   letters.json files each letter under its first-named recipient only (`toSlug`); people/{slug}.json lists it under
   every person the generator could tell apart. Here the names of an address are matched against the people list, and a
   match counts only when that person's own record lists the letter — so nothing is shown that the index does not say.
   ===================================================================================== */

const OPTS = { staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 } as const;
// The same cache entries as usePeople() and usePerson() in @/lib/data, with an on/off switch.
const peopleQuery = (enabled: boolean) => ({ queryKey: ["index", "people.json"], queryFn: () => getJSON<PersonStub[]>(indexUrl("people.json")), enabled, ...OPTS });
const personQuery = (slug: string) => ({ queryKey: ["index", `people/${slug}.json`], queryFn: () => getJSON<PersonDetail>(indexUrl(`people/${slug}.json`)), ...OPTS });

/** The people list, fetched only when asked for (people.json is not needed for most letters). */
export const usePeopleWhen = (enabled: boolean) => useQuery(peopleQuery(enabled));

const KEYMAPS = new WeakMap<PersonStub[], Map<string, string[]>>();
/** name key → slugs of the people who carry it, built once per people list. */
export function peopleByKey(people: PersonStub[]): Map<string, string[]> {
  let m = KEYMAPS.get(people);
  if (!m) {
    m = new Map();
    const add = (k: string, slug: string) => { const a = m!.get(k); if (!a) m!.set(k, [slug]); else if (!a.includes(slug)) a.push(slug); };
    for (const p of people) { for (const k of nameKeys(p.name)) add(k, p.slug); add(p.slug.replace(/-/g, ""), p.slug); }
    KEYMAPS.set(people, m);
  }
  return m;
}

export interface Recipient { slug: string; name: string; letters: number; first: boolean }
export interface Recipients {
  /** the address names several people or a group */
  joint: boolean;
  /** everyone whose record lists this letter, first-named recipient first */
  list: Recipient[];
  /** name in the address (as written) → slug of the person it was confirmed for */
  byPart: Map<string, string>;
  /** the record of the first-named recipient (its letterIds make the thread) */
  first: PersonDetail | undefined;
  /** that record has answered (it is there, or it could not be read) */
  firstIn: boolean;
  /** every lookup has answered */
  settled: boolean;
}

export function useRecipients(letter: Pick<LetterStub, "id" | "to" | "toSlug"> | undefined): Recipients {
  const joint = !!letter && isJointAddress(letter.to);
  const people = usePeopleWhen(joint);
  const plan = useMemo(() => {
    const slugs: string[] = []; const parts: { text: string; slugs: string[] }[] = [];
    if (!letter) return { slugs, parts };
    slugs.push(letter.toSlug);
    if (joint && people.data) {
      const map = peopleByKey(people.data);
      for (const text of addressParts(letter.to)) {
        const found: string[] = [];
        for (const k of nameKeys(text)) for (const slug of map.get(k) ?? []) if (!found.includes(slug)) found.push(slug);
        parts.push({ text, slugs: found });
        for (const s of found) if (!slugs.includes(s)) slugs.push(s);
      }
    }
    return { slugs, parts };
  }, [letter, joint, people.data]);
  const details = useQueries({ queries: plan.slugs.map((s) => personQuery(s)) });

  const has = new Map<string, PersonDetail>();
  details.forEach((q) => { const d = q.data; if (d && letter && (d.letterIds ?? []).includes(letter.id)) has.set(d.slug, d); });
  const list: Recipient[] = plan.slugs.flatMap((slug, i) => { const d = has.get(slug); return d ? [{ slug, name: d.name, letters: d.letterIds?.length ?? d.letters, first: i === 0 }] : []; });
  const byPart = new Map<string, string>();
  for (const p of plan.parts) { const s = p.slugs.find((x) => has.has(x)); if (s) byPart.set(p.text, s); }
  return {
    joint, list, byPart,
    first: details[0]?.data,
    firstIn: !!letter && !!details[0] && !details[0].isLoading,
    settled: !!letter && (!joint || !people.isLoading) && details.every((q) => !q.isLoading),
  };
}
