/* The authority tier of a source file — one badge for verses, talks, letters, prose chapters and songs.
 *
 *   <AuthorityBadge profile={raw.authority_profile} />
 *
 * Every file of the corpus carries an `authority_profile` saying how it is to be weighed (authority_code P0A / P0B / P0C /
 * P0D / D1 …, verification_status, siddhanta_weight, author_attribution …). The badge shows the code the file itself
 * carries and, when the file says so, that it is verified; the rest of the profile is in its tooltip — the site's own
 * Tooltip, shown on hover and on keyboard focus and read out as the link's description (a title attribute was for the
 * mouse only; finding A6a-26). Its values are written out (`profileWords`). It links to "Authority tiers" on the About
 * page, where each code is explained with the properties of a real file — what a tap on a phone opens.
 * Nothing is rendered for a file without a code. */
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { Tooltip } from "@/components/ui";

export interface Authority { code?: string; status?: string; family?: string; weight?: string; author?: string; edition?: string }

/** The fields of a raw `authority_profile` that the site shows, each only when it is a string. */
export function authorityOf(p: Record<string, unknown> | undefined | null): Authority {
  const s = (k: string) => (p && typeof p[k] === "string" ? (p[k] as string) : undefined);
  return { code: s("authority_code"), status: s("verification_status"), family: s("authority_family"), weight: s("siddhanta_weight"), author: s("author_attribution"), edition: s("source_edition") };
}
/** "SOME_DATA_VALUE" → "Some data value": a data value made readable, nothing added. Only the fall-back for a value the
 *  lists below do not know — an identifier has no diacritics, and a name must keep them (DESIGN_RULES, Names). */
export const humanize = (s?: string) => (s ?? "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase());

/** The values of the profiles in the corpus, written out (each list holds every value stage 3 uses, counted 6 Dec 2026:
 *  family 4, weight 6, status 3); the words are the identifier's own, with the diacritics of the names. */
const FAMILY_WORDS: Record<string, string> = {
  SRILA_PRABHUPADA_PRIMARY: "Śrīla Prabhupāda, primary",
  SASTRA_ACHARYA_REFERENCE: "Śāstra and ācāryas, reference",
  DISCIPLE_TRANSLATION: "Disciple translation",
  APPLICATION_DERIVATIVE: "Application, derivative",
};
const WEIGHT_WORDS: Record<string, string> = {
  highest_primary: "highest, primary", primary_doctrinal: "primary, doctrinal", primary_contextual: "primary, contextual",
  reference_only: "reference only", disciple_secondary: "disciple, secondary", contextual_academic: "contextual, academic",
};
const STATUS_WORDS: Record<string, string> = {
  verified: "verified", source_file_uploaded_and_parsed: "source file uploaded and parsed", translator_unnamed: "translator not named",
};
/** The profile in one line: "Śrīla Prabhupāda, primary · Weight: highest, primary · Status: verified · <author> · <edition>"
 *  (author and edition as the file records them). */
export function profileWords(a: Authority): string {
  return [
    a.family && (FAMILY_WORDS[a.family] ?? humanize(a.family)),
    a.weight && `Weight: ${WEIGHT_WORDS[a.weight] ?? humanize(a.weight).toLowerCase()}`,
    a.status && `Status: ${STATUS_WORDS[a.status] ?? humanize(a.status).toLowerCase()}`,
    a.author,
    a.edition,
  ].filter(Boolean).join(" · ");
}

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
    // real spaces between the words: the chip's flex gap is no space to an accessible name ("AuthorityP0A")
    const chip = <><ShieldCheck aria-hidden className="size-3.5 shrink-0 text-accent" /><span>Authority</span>{" "}<span className="font-semibold tabular-nums tracking-wide text-ink">{corrected.code}</span></>;
    const c = cn("chip text-muted", link && "touch-target hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", className);
    return link
      ? <Tooltip label={why}><Link to={AUTHORITY_HREF} aria-label={`Authority ${corrected.code}: by ${corrected.author}, not Śrīla Prabhupāda’s own words — what the authority tiers mean`} className={c}>{chip}</Link></Tooltip>
      : <span title={why} className={c}>{chip}</span>;
  }
  const verified = a.status === "verified";
  const tip = profileWords(a);
  const body = (
    <>
      <ShieldCheck aria-hidden className="size-3.5 shrink-0 text-accent" />
      <span>Authority</span>{" "}
      <span className="font-semibold tabular-nums tracking-wide text-ink">{a.code}</span>
      {verified && <>{" "}<span>· verified</span></>}
    </>
  );
  // as a link, a 44 px touch area on phones (index.css .touch-target, R12) around the small chip; its name begins with
  // the words it shows ("Authority P0A · verified …", WCAG 2.5.3 — finding A9b-12)
  const cls = cn("chip text-muted", link && "touch-target hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", className);
  if (!link) return <span title={tip || undefined} className={cls}>{body}</span>;
  const a11y = <Link to={AUTHORITY_HREF} aria-label={`Authority ${a.code}${verified ? " · verified" : ""} — what the authority tiers mean`} className={cls}>{body}</Link>;
  return tip ? <Tooltip label={tip}>{a11y}</Tooltip> : a11y;
}
