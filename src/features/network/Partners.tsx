import { useMemo } from "react";
import { Link } from "react-router-dom";
import { to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { SectionTitle } from "@/features/letters/parts";
import { useRecordingNet } from "./lib";

const SHOWN = 5;

/** On a person's page: the people they most often spoke beside — the ties of the people network, each recording counted
 *  once, so every number here is the length of the list the network shows for that tie. Each name opens that person's page;
 *  each number opens the network on the two of them, with the talks in which both speak. Nothing is shown for someone with
 *  fewer than two talks, nor while the network loads, nor when they share two or more talks with no one. The network's
 *  years are whole years, so with the time lens on the card counts all years and says so. (Finding A2b-36.) */
export function NetworkPartners({ slug, talks, lensOn = false }: { slug: string; talks: number; lensOn?: boolean }) {
  const net = useRecordingNet(talks >= 2);
  const rows = useMemo(() => {
    if (!net.data) return [];
    const name = new Map(net.data.nodes.map((n) => [n.id, n.name]));
    if (!name.has(slug)) return [];
    return net.data.links
      .flatMap((l) => (l.s === slug || l.t === slug ? [{ id: l.s === slug ? l.t : l.s, w: l.w }] : []))
      .map((r) => ({ ...r, name: name.get(r.id) ?? r.id }))
      .sort((a, b) => b.w - a.w || a.name.localeCompare(b.name));
  }, [net.data, slug]);
  if (talks < 2 || !rows.length) return null;
  const tie = (other: string) => `${to.network()}?p=${encodeURIComponent(slug)}&with=${encodeURIComponent(other)}`;
  return (
    <section aria-label="Most often in the same talks" className="card mt-3 p-4">
      <SectionTitle aside={lensOn ? "in all years" : "each recording counted once"}>Most often in the same talks</SectionTitle>
      <ol className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        {rows.slice(0, SHOWN).map((r) => (
          <li key={r.id} className="inline-flex items-baseline gap-2">
            <Link to={to.person(r.id)} className="text-ink underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{r.name}</Link>
            <Link to={tie(r.id)} aria-label={`${nf(r.w)} talks shared with ${r.name}`} title={`The ${nf(r.w)} talks in which both speak, in the network`}
              className="tabular-nums text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{nf(r.w)} talks</Link>
          </li>
        ))}
      </ol>
      {rows.length > SHOWN && (
        <p className="mt-2 text-xs text-faint">
          and {nf(rows.length - SHOWN)} more {rows.length - SHOWN === 1 ? "person" : "people"} in two or more of the same talks — <Link to={`${to.network()}?p=${encodeURIComponent(slug)}`} className="text-muted underline decoration-line underline-offset-4 hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">all of them in the network</Link>
        </p>
      )}
    </section>
  );
}
