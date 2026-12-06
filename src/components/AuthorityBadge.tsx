/* The authority tier of a source file — one badge for verses, talks, letters, prose chapters and songs.
 *
 *   <AuthorityBadge profile={raw.authority_profile} />
 *
 * Every file of the corpus carries an `authority_profile` saying how it is to be weighed (authority_code P0A / P0B / P0C /
 * P0D / D1 …, verification_status, siddhanta_weight, author_attribution …). The badge shows the code the file itself
 * carries and, when the file says so, that it is verified; the rest of the profile is in its tooltip, word for word.
 * It links to "Authority tiers" on the About page, where each code is explained with the properties of a real file.
 * Nothing is rendered for a file without a code. */
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";

export interface Authority { code?: string; status?: string; family?: string; weight?: string; author?: string; edition?: string }

/** The fields of a raw `authority_profile` that the site shows, each only when it is a string. */
export function authorityOf(p: Record<string, unknown> | undefined | null): Authority {
  const s = (k: string) => (p && typeof p[k] === "string" ? (p[k] as string) : undefined);
  return { code: s("authority_code"), status: s("verification_status"), family: s("authority_family"), weight: s("siddhanta_weight"), author: s("author_attribution"), edition: s("source_edition") };
}
/** "SRILA_PRABHUPADA_PRIMARY" → "Srila prabhupada primary": a data value made readable, nothing added. */
export const humanize = (s?: string) => (s ?? "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase());

/** Where the tiers are explained. */
export const AUTHORITY_HREF = "/about#authority";

export function AuthorityBadge({ profile, className, link = true, corrected }: {
  profile: Record<string, unknown> | undefined | null;
  className?: string;
  /** false: a plain badge (inside another link, or on the About page itself) */
  link?: boolean;
  /** A piece somebody else wrote inside a book whose files all carry Śrīla Prabhupāda's code (a foreword signed by the
   *  publishers, a newspaper article …): the code to show instead and who wrote it — `tier`, `by`, `byNote` of the
   *  chapter in index/books.json, from the reviewed list scripts/overrides/authorship.json. The badge then shows that
   *  code and never "verified" (the file's status was given to the wrong code); the tooltip says what the file carries. */
  corrected?: { code: string; author: string; note?: string } | null;
}) {
  const a = authorityOf(profile);
  if (!a.code) return null;
  if (corrected) {
    const why = `By ${corrected.author} — not Śrīla Prabhupāda’s own words. ${corrected.note ?? ""} The source file carries ${a.code}, the code of the book as a whole.`.replace(/\s+/g, " ");
    const chip = <><ShieldCheck aria-hidden className="size-3.5 shrink-0 text-accent" /><span>Authority</span><span className="font-semibold tabular-nums tracking-wide text-ink">{corrected.code}</span></>;
    const c = cn("chip text-muted", link && "touch-target hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", className);
    return link
      ? <Link to={AUTHORITY_HREF} title={why} aria-label={`Authority ${corrected.code}: by ${corrected.author}, not Śrīla Prabhupāda’s own words — what the authority tiers mean`} className={c}>{chip}</Link>
      : <span title={why} className={c}>{chip}</span>;
  }
  const verified = a.status === "verified";
  const tip = [
    a.family && humanize(a.family),
    a.weight && `Weight: ${humanize(a.weight).toLowerCase()}`,
    a.status && `Status: ${humanize(a.status).toLowerCase()}`,
    a.author,
    a.edition,
  ].filter(Boolean).join(" · ");
  const body = (
    <>
      <ShieldCheck aria-hidden className="size-3.5 shrink-0 text-accent" />
      <span>Authority</span>
      <span className="font-semibold tabular-nums tracking-wide text-ink">{a.code}</span>
      {verified && <span>· verified</span>}
    </>
  );
  // as a link, a 44 px touch area on phones (index.css .touch-target, R12) around the small chip
  const cls = cn("chip text-muted", link && "touch-target hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", className);
  return link
    ? <Link to={AUTHORITY_HREF} title={tip || undefined} aria-label={`Authority ${a.code}${verified ? ", verified" : ""} — what the authority tiers mean`} className={cls}>{body}</Link>
    : <span title={tip || undefined} className={cls}>{body}</span>;
}
