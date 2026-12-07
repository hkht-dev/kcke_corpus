/**
 * The public face of the locked site: what a visitor sees before signing in. By the owner's decision (6 Dec 2026)
 * it tells a visitor nothing about what is inside — no description, no figures, no list of what members find: only
 * the name, the sign-in card and how access is given. Members see all of that once they are let in (the home page).
 * Keep it that way, and keep the public page head just as plain (lovable/overlay/src/routes/__root.tsx, index.tsx,
 * index.html, public/manifest.webmanifest). Nothing here reads the corpus: not a single data request leaves the
 * browser before approval. <SignInPanel/> is shared with /login; <PrivacyNote/> also stands on the gate's screens.
 */
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Lock, Mail, Moon, ScrollText, ShieldCheck, Sun } from "lucide-react";
import { VaniWatermark } from "@/components/fonts/VaniWatermark";
import { BrandMark } from "@/components/shell/Brand";
import { THEME_ORDER } from "@/components/shell/theme";
import { cn } from "@/lib/cn";
import { usePrefs, type Theme } from "@/lib/store";
import { dismissNotice, googleSignIn, sendSignInLink, signInLinkError, signInWithGoogle, useAccess } from "./access";

const STEPS: { title: string; text: string }[] = [
  { title: "Sign in", text: `${googleSignIn ? "With Google, or with" : "With"} a link sent to your email. There is no password to remember.` },
  { title: "Wait for approval", text: "Your request goes to the administrators. You see a waiting page until they decide." },
  { title: "Read", text: "Once approved, the whole atlas opens — on every device where you sign in." },
];

const THEME_LABEL: Record<Theme, string> = { light: "Light", sepia: "Sepia", dark: "Dark" };

/** Small theme switch for the screens outside the app (the app's own display menu lives in its header). */
export function ThemeButton({ className }: { className?: string }) {
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];
  const Icon = theme === "dark" ? Moon : theme === "sepia" ? ScrollText : Sun;
  const label = `Theme: ${THEME_LABEL[theme]}. Switch to ${THEME_LABEL[next]}`;
  return (
    <button type="button" onClick={() => setTheme(next)} aria-label={label} title={label} className={cn("btn btn-ghost btn-icon", className)}>
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

/** The wordmark without a link (outside the app there is nowhere to go). */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <BrandMark className="size-8 shrink-0 rounded-[9px] shadow-e1" />
      <span className="whitespace-nowrap font-display text-[1.2rem] font-semibold leading-none tracking-tight text-ink">Vāṇī <span className="gradient-text">Atlas</span></span>
    </span>
  );
}

/* ------------------------------------------------------------------ privacy */

/**
 * What is kept about a person, in plain and exact words (findings A8b-06, A7b-32, A8b-07). It is public — shown
 * before sign-in — so it says nothing about what is inside the library: only what is stored about the visitor, who
 * can see it, and what the hosting records. If the owner has the hosting's statistics switched off (open decision 8),
 * the fourth item goes, here and in "Your data, plainly" on /me (src/features/me/MePage.tsx).
 * Still missing, by the owner's decision only: who runs the library and a contact (no address is written into the code).
 */
export function PrivacyNote({ className }: { className?: string }) {
  return (
    <details className={cn("group text-xs text-muted", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg font-medium text-ink sm:min-h-8 [&::-webkit-details-marker]:hidden">
        <ShieldCheck aria-hidden className="size-4 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">What is kept about you</span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">
        <li>Your email address (with Google sign-in also the name and picture of your Google account), whether you have been approved or blocked, when and by whom, and any note an administrator adds. The administrators can see this.</li>
        <li>Your sign-in is kept in this browser until you sign out or it runs out. On a shared computer, sign out when you finish: that removes your sign-in, and what the site kept for you once it is saved in your account, from this browser.</li>
        <li>Once you are approved, your reading record is kept in your account so that it can follow you to your other devices. No other reader and no administrator can read it through the site; whoever runs the database can, as with any hosted service.</li>
        <li>The hosting service (Lovable) adds its own visitor statistics to every page of this site: they record the address of each page opened, clicks, the time spent on a page, loading times and errors. The hosting also sets two cookies of its own that last up to a day. The site&apos;s own code has no advertising or analytics trackers.</li>
        <li>Nothing is deleted automatically. To have your account and its history removed, ask the person who invited you.</li>
      </ul>
    </details>
  );
}

/* ------------------------------------------------------------------ sign-in */

function GoogleGlyph() {
  return <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-current/15 text-[0.75rem] font-bold leading-none">G</span>;
}

/**
 * Sign in / ask for access. Google is the main action wherever it is available (it works at once and sends no
 * email); the emailed link is the second way — the built-in mailer only sends a few messages per hour.
 * The keyboard focus follows the card: to "Check your inbox" when the link is sent, back into the emptied field after
 * "Use another address" (finding A14-05).
 */
export function SignInPanel({ title = "Sign in", lede, className }: { title?: string; lede?: ReactNode; className?: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(signInLinkError);
  const [refocus, setRefocus] = useState(false);
  const notice = useAccess((s) => s.notice);
  const google = googleSignIn !== null;
  const sentRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (sent) sentRef.current?.focus(); }, [sent]);
  useEffect(() => { if (refocus && !sent) { fieldRef.current?.focus(); setRefocus(false); } }, [refocus, sent]);

  const withGoogle = async () => {
    setBusy("google"); setError(null);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
    if (!res.redirected) setBusy(null); // on a redirect the page is leaving: keep the button busy
  };
  const withEmail = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) return;
    setBusy("email"); setError(null); setSent(null);
    const res = await sendSignInLink(address);
    setBusy(null);
    if (res.error) setError(res.error); else setSent(address);
  };
  const another = () => { setSent(null); setEmail(""); setRefocus(true); dismissNotice(); };

  return (
    <div className={cn("card p-5 shadow-e2 sm:p-6", className)}>
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-1.5 text-sm text-muted">{lede ?? <>Members sign in here. New to the atlas? Signing in is also how you ask for access.</>}</p>

      {notice && !sent && (
        <p role="status" className="mt-4 rounded-xl border border-line bg-accent-soft/50 px-3.5 py-2.5 text-sm text-ink">{notice}</p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-ink">{error}</p>
      )}

      {google && (
        <div className="mt-5">
          <button type="button" className="btn btn-primary btn-lg w-full" disabled={busy !== null} aria-busy={busy === "google" || undefined} onClick={() => void withGoogle()}>
            <GoogleGlyph />{busy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <p className="mt-2 text-center text-xs text-faint">Recommended — it works at once.</p>
          <div className="divider-ornament my-5 text-xs">or by email</div>
        </div>
      )}

      {sent ? (
        <div ref={sentRef} tabIndex={-1} role="status" className={cn("rounded-xl border border-line bg-accent-soft/50 p-4 text-sm text-ink", !google && "mt-5")}>
          <div className="flex items-center gap-2 font-semibold"><Mail aria-hidden className="size-4 text-accent" />Check your inbox</div>
          <p className="mt-1 text-muted">
            A sign-in link is on its way to <span className="break-all text-ink">{sent}</span>. Open it on this device to finish.
          </p>
          <button type="button" className="mt-1 inline-flex min-h-11 items-center font-medium text-accent underline-offset-4 hover:underline sm:min-h-8" onClick={another}>Use another address</button>
        </div>
      ) : (
        <form onSubmit={(e) => void withEmail(e)} className={cn("space-y-3", !google && "mt-5")}>
          <label className="block text-sm font-medium text-ink" htmlFor="signin-email">Email address</label>
          <input ref={fieldRef} id="signin-email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" value={email}
            onChange={(e) => setEmail(e.target.value)} className="input h-11" />
          <button type="submit" className={cn("btn btn-lg w-full", !google && "btn-primary")} disabled={busy !== null} aria-busy={busy === "email" || undefined}>
            <Mail aria-hidden className="size-4" />{busy === "email" ? "Sending…" : "Email me a sign-in link"}
          </button>
          <p className="text-xs text-faint">
            No password: we send one link, and opening it signs you in. The site can only send a few of these emails per hour —{" "}
            {google ? "if yours does not arrive, use Google." : "if yours does not arrive, try again a little later."}
          </p>
        </form>
      )}

      <PrivacyNote className="mt-5 border-t border-line pt-3" />
    </div>
  );
}

/* ------------------------------------------------------------------ landing */

/** The first screen rises into place part by part (index.css `.rise-in`, a CSS animation: this page loads no animation
 *  library). Nothing moves for a reader who asked for less motion. */
const rise = (delay: number): CSSProperties => ({ animationDelay: `${delay}s` });

export function Landing() {

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip bg-bg text-ink">
      {/* observatory backdrop — decorative only */}
      <div aria-hidden className="aurora pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem]" />
      <div aria-hidden className="grid-bg grid-fade pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-10 -z-10 select-none text-center text-[34vw] leading-none text-ink/[0.035] sm:top-2 sm:text-[22vw]"><VaniWatermark className="mx-auto -my-[0.2775em] block h-[1.555em] w-auto" /></div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[34rem] -z-10 h-40 bg-gradient-to-b from-transparent to-bg" />

      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Wordmark />
        <div className="flex items-center gap-1.5">
          <ThemeButton />
          <a href="#sign-in" className="btn btn-sm lg:hidden">Sign in</a>
        </div>
      </header>

      {/* Two columns from lg: the name and "How you get in" on the left, the sign-in card beside them (spanning both
          rows). Below lg, one column in reading order: name, sign-in, how you get in. */}
      <main className="mx-auto grid grid-cols-1 max-w-6xl gap-x-14 gap-y-10 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:pt-16">
        <section className="min-w-0 lg:col-start-1 lg:row-start-1">
          <div style={rise(0)} className="rise-in inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-muted backdrop-blur">
            <Lock aria-hidden className="size-3.5 text-accent" />A private library · by invitation
          </div>
          <h1 style={rise(0.05)} className="rise-in mt-6 bg-gradient-to-br from-ink via-ink to-accent bg-clip-text font-display text-6xl font-semibold leading-[0.95] tracking-tight text-transparent sm:text-7xl lg:text-8xl">
            Vāṇī Atlas
          </h1>
        </section>

        <aside style={rise(0.12)} id="sign-in" aria-label="Sign in" className="rise-in min-w-0 scroll-mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SignInPanel title="Sign in or ask for access" className="lg:sticky lg:top-6" />
        </aside>

        <section style={rise(0.18)} aria-labelledby="landing-how" className="rise-in min-w-0 lg:col-start-1 lg:row-start-2">
          <div className="eyebrow">Access</div>
          <h2 id="landing-how" className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">How you get in</h2>
          {/* phones and wide screens: one step per row, number beside the words; tablets: three cards side by side */}
          <ol className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card flex items-start gap-4 p-4 sm:block lg:flex">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-base font-semibold text-accent">{i + 1}</span>
                <span className="block min-w-0">
                  <span className="block font-display text-lg font-semibold text-ink sm:mt-3 lg:mt-0">{s.title}</span>
                  <span className="mt-1 block text-sm text-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-faint sm:px-6">
          <span>Vāṇī Atlas</span>
          <span>Access is given by the administrators of this library.</span>
        </div>
      </footer>
    </div>
  );
}
