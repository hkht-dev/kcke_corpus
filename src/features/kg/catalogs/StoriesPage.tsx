import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpenText, Users, X } from "lucide-react";
import { Inline } from "@/components/RichText";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ExplorerShell, ROW, useExplorer, type Explorer } from "./Explorer";
import { CardFoot, CardShell, CardTitle, Eyebrow, Facet, VirtualGrid, soft, useCatalogCtx, useLanes } from "./parts";
import { castAliases, isNodeId, tallyExtra, xkey, xkeys, xlabel, xwords, type Row } from "./lib";

/** who: the key of the chosen person's group; alias: castAliases(…).map, to know which names of the card belong to it */
export function StoryCard({ row, who, onWho, alias }: { row: Row; who?: string; onWho?: (key: string) => void; alias?: Map<string, string> }) {
  const { it } = row;
  const { domain, concept } = useCatalogCtx();
  // the characters as extracted; spellings of one name are shown once, under the first of them (see xkey); a node id
  // that stands where a name was expected is shown as the name it stands for
  const cast = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of it.extra ?? []) {
      const c = String(e ?? "").trim(); const k = c && xkey(c);
      if (!k || m.has(k)) continue;
      const l = xlabel(c);
      m.set(k, isNodeId(c) && l !== "Śrīla Prabhupāda" ? concept(c) : l);
    }
    return [...m];
  }, [it.extra, concept]);
  return (
    <CardShell>
      <Eyebrow><BookOpenText className="size-3.5 text-accent" />Story<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
      <CardTitle className="mt-2">{soft(it.title)}</CardTitle>
      {cast.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Users className="size-3.5 text-faint" aria-label="Who appears" />
          {cast.slice(0, 8).map(([k, c]) => {
            const on = !!who && (alias?.get(k) ?? k) === who;
            // people are not collections: neutral chips; the chosen one takes the one selected look (accent on accent-soft)
            const cls = cn("chip !py-0.5", on ? "!border-accent/50 !bg-accent-soft !text-accent" : "!bg-raised !text-muted");
            return onWho
              ? <button key={k} type="button" onClick={() => onWho(k)} aria-pressed={on} title={`Stories with ${c}`} className={cn(cls, "transition-colors hover:!border-accent/60 hover:!text-ink max-sm:min-h-11 max-sm:!px-3")}>{c}</button>
              : <span key={k} className={cls}>{c}</span>;
          })}
          {cast.length > 8 && <span className="text-xs text-faint">+{cast.length - 8}</span>}
        </div>
      )}
      {it.text && <p className="mt-3 font-serif text-base leading-relaxed text-muted"><Inline text={it.text} /></p>}
      <CardFoot row={row} cta="Read the telling in the source" />
    </CardShell>
  );
}

/** "Who appears": a name picked from the list filters to that name exactly (`?who=` its key); a part of a name typed
    into the box filters to every name that holds it (`?whoq=` the text as typed). The figures count the stories of the
    whole catalogue, so they are shown once every domain is read — never a figure counted from a part. */
function CastFilter({ ex, who, typed, cast }: { ex: Explorer; who: string; typed: string; cast: [string, string, number][] }) {
  const current = cast.find((c) => c[0] === who);
  const exact = ex.exact;
  return (
    <div className={ROW}>
      <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 label"><Users className="size-3.5" />Who appears</span>
      <label className="relative shrink-0">
        <span className="sr-only">Filter by character name</span>
        <input list="kg-cast" value={who ? (current ? current[1] : who) : typed} placeholder="Type a name…"
          onChange={(e) => {
            const v = e.target.value;
            const hit = v.trim() ? cast.find((c) => c[1] === v) : undefined;   // chosen from the list, or typed out in full
            ex.set(hit ? { who: hit[0], whoq: null } : { who: null, whoq: v || null });
          }}
          className="h-11 w-44 rounded-full border border-line bg-surface px-3 text-xs text-ink outline-none placeholder:text-faint focus:border-accent sm:h-8" />
        <datalist id="kg-cast">{cast.slice(0, 400).map((c) => <option key={c[0]} value={c[1]}>{exact ? nf(c[2]) : undefined}</option>)}</datalist>
      </label>
      {(who || typed) && <button type="button" onClick={() => ex.set({ who: null, whoq: null })} aria-label="Clear the character filter" className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-muted hover:text-ink sm:size-7"><X className="size-3.5" aria-hidden /></button>}
      {cast.slice(0, 10).map((c) => <Facet key={c[0]} active={who === c[0]} onClick={() => ex.set({ who: who === c[0] ? null : c[0], whoq: null })} count={exact ? c[2] : undefined}>{c[1]}</Facet>)}
    </div>
  );
}

const KEYS = ["who", "whoq"];
export default function StoriesPage() {
  const [params] = useSearchParams();
  const who0 = xkey(params.get("who") ?? "");
  const typed = who0 ? "" : params.get("whoq") ?? "";
  // names the data links to one record are one person (castAliases); the join grows as domains are read, so the filter
  // reads it through a ref and its signature changes with it
  const aliasRef = useRef<Map<string, string>>(new Map());
  const [joined, setJoined] = useState("");
  const extra = useMemo(() => {
    if (who0) return { sig: `=${who0}#${joined}`, keys: KEYS, test: (r: Row) => { const a = aliasRef.current, g = a.get(who0) ?? who0; return xkeys(r).some((k) => (a.get(k) ?? k) === g); } };
    const words = xwords(typed);
    return words.length
      ? { sig: `~${words.join(" ")}`, keys: KEYS, test: (r: Row) => xkeys(r).some((k) => words.every((w) => k.includes(w))) }
      : { sig: "", keys: KEYS, test: () => true };
  }, [who0, typed, joined]);
  const ex = useExplorer("stories", { extra });
  const aliases = useMemo(() => castAliases(ex.loaded.rows), [ex.loaded.rows]);
  useEffect(() => { aliasRef.current = aliases.map; setJoined(aliases.sig); }, [aliases]);
  const alias = aliases.map;
  const who = who0 && (alias.get(who0) ?? who0);
  const cast = useMemo(() => tallyExtra(ex.loaded.rows, alias), [ex.loaded.rows, alias]);
  // `?who=` of an older link may hold a part of a name: once everything is read and no name is exactly that, read it as typed text
  const { exact, set } = ex;
  const stale = !!who && exact && !cast.some((c) => c[0] === who);
  useEffect(() => { if (stale) set({ who: null, whoq: params.get("who") }); }, [stale, set, params]);
  const lanes = useLanes([[1000, 2]]);
  const onWho = (key: string) => set({ who: (alias.get(key) ?? key) === who ? null : alias.get(key) ?? key, whoq: null });
  return (
    <ExplorerShell ex={ex} card={(r) => <StoryCard row={r} who={who} alias={alias} />} placeholder="Filter stories… try “Prahlāda”, “Ajāmila”, “elephant”"
      filters={cast.length > 0 ? <CastFilter ex={ex} who={who} typed={typed} cast={cast} /> : undefined}>
      <VirtualGrid key={`${ex.viewKey}|${lanes}`} items={ex.view.list} lanes={lanes} gap={16} getKey={(r) => r.id}
        estimate={(r) => 290 + Math.ceil((r.it.text?.length ?? 0) / (lanes > 1 ? 62 : 48)) * 27} render={(r) => <StoryCard row={r} who={who} onWho={onWho} alias={alias} />} />
    </ExplorerShell>
  );
}
