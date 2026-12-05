/**
 * The public face of the locked site: what a visitor sees before signing in. Nothing here reads the corpus —
 * the figures are fixed (LANDING_FIGURES), so not a single data request leaves the browser before approval.
 * <SignInPanel/> is shared with /login.
 */
import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { BookOpen, Bookmark, Globe2, Lock, Mail, Mic, Moon, ScrollText, Search, ShieldCheck, Sun, type LucideIcon } from "lucide-react";
import { BrandMark } from "@/components/shell/Brand";
import { THEME_ORDER } from "@/components/shell/theme";
import { cn } from "@/lib/cn";
import { usePrefs, type Theme } from "@/lib/store";
import { googleSignIn, sendSignInLink, signInLinkError, signInWithGoogle } from "./access";

/** Headline figures of the corpus (index manifest of 5 Dec 2026). Fixed on purpose: see the note above. */
export const LANDING_FIGURES: { value: string; label: string; dot: string }[] = [
  { value: "20,301", label: "Verses", dot: "bg-verses" },
  { value: "3,854", label: "Talks", dot: "bg-lectures" },
  { value: "6,582", label: "Letters", dot: "bg-letters" },
  { value: "402", label: "Book chapters", dot: "bg-books" },
  { value: "19.3M", label: "Words", dot: "bg-convo" },
  { value: "1947–77", label: "Thirty years", dot: "bg-accent" },
];

const INSIDE: { icon: LucideIcon; title: string; text: string; tone: string }[] = [
  { icon: BookOpen, title: "The books, verse by verse", text: "Bhagavad-gītā, Śrīmad-Bhāgavatam, Caitanya-caritāmṛta and more — Devanāgarī, word-for-word meanings, translation and purport side by side.", tone: "text-verses" },
  { icon: Mic, title: "Talks and conversations", text: "Lectures, morning walks and room conversations, arranged by date, place and subject.", tone: "text-lectures" },
  { icon: Mail, title: "Letters", text: "Three decades of correspondence, by recipient and by day.", tone: "text-letters" },
  { icon: Search, title: "One search for everything", text: "Search verses, talks, letters and books together — or jump straight to a reference.", tone: "text-books" },
  { icon: Globe2, title: "Time and place", text: "A timeline, a globe and day-by-day pages that follow the journey from 1947 to 1977.", tone: "text-convo" },
  { icon: Bookmark, title: "Your own study", text: "Reading time, bookmarks, notes and highlights, kept in step across your devices.", tone: "text-accent" },
];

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

/* ------------------------------------------------------------------ sign-in */

function GoogleGlyph() {
  return <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-current/15 text-[0.75rem] font-bold leading-none">G</span>;
}

/**
 * Sign in / ask for access. Google is the main action wherever it is available (it works at once and sends no
 * email); the emailed link is the second way — the built-in mailer only sends a few messages per hour.
 */
export function SignInPanel({ title = "Sign in", lede, className }: { title?: string; lede?: ReactNode; className?: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(signInLinkError);
  const google = googleSignIn !== null;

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

  return (
    <div className={cn("card p-5 shadow-e2 sm:p-6", className)}>
      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-1.5 text-sm text-muted">{lede ?? <>Members sign in here. New to the atlas? Signing in is also how you ask for access.</>}</p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-ink">{error}</p>
      )}

      {google && (
        <div className="mt-5">
          <button type="button" className="btn btn-primary btn-lg w-full" disabled={busy !== null} aria-busy={busy === "google" || undefined} onClick={() => void withGoogle()}>
            <GoogleGlyph />{busy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <p className="mt-2 text-center text-xs text-faint">Recommended — it works at once.</p>
          <div className="divider-ornament my-5">or by email</div>
        </div>
      )}

      {sent ? (
        <div role="status" className={cn("rounded-xl border border-line bg-accent-soft/50 p-4 text-sm text-ink", !google && "mt-5")}>
          <div className="flex items-center gap-2 font-semibold"><Mail aria-hidden className="size-4 text-accent" />Check your inbox</div>
          <p className="mt-1 text-muted">
            A sign-in link is on its way to <span className="break-all text-ink">{sent}</span>. Open it on this device to finish.{" "}
            <button type="button" className="text-accent underline-offset-4 hover:underline" onClick={() => setSent(null)}>Use another address</button>
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void withEmail(e)} className={cn("space-y-3", !google && "mt-5")}>
          <label className="block text-sm font-medium text-ink" htmlFor="signin-email">Email address</label>
          <input id="signin-email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" value={email}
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

      <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-xs text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
        <span>We keep your email address and whether you have been approved. Your reading time, bookmarks and notes can be read only by you.</span>
      </p>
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
      <div aria-hidden className="deva pointer-events-none absolute inset-x-0 top-10 -z-10 select-none text-center text-[34vw] font-semibold leading-none text-ink/[0.035] sm:top-2 sm:text-[22vw]">वाणी</div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[34rem] -z-10 h-40 bg-gradient-to-b from-transparent to-bg" />

      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Wordmark />
        <div className="flex items-center gap-1.5">
          <ThemeButton />
          <a href="#sign-in" className="btn btn-sm lg:hidden">Sign in</a>
        </div>
      </header>

      <main className="mx-auto grid grid-cols-1 max-w-6xl gap-x-14 gap-y-10 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:pt-16">
        <section className="min-w-0 lg:col-start-1 lg:row-start-1">
          <div style={rise(0)} className="rise-in inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted backdrop-blur sm:text-xs">
            <Lock aria-hidden className="size-3.5 text-accent" />A private library · by invitation
          </div>
          <h1 style={rise(0.05)} className="rise-in mt-6 bg-gradient-to-br from-ink via-ink to-accent bg-clip-text font-display text-6xl font-semibold leading-[0.95] tracking-tight text-transparent sm:text-7xl lg:text-8xl">
            Vāṇī Atlas
          </h1>
          <p style={rise(0.12)} className="rise-in mt-6 max-w-2xl text-balance font-serif text-xl leading-relaxed text-muted sm:text-2xl">
            Every verse, lecture, conversation and letter of <span className="whitespace-nowrap text-ink">Śrīla Prabhupāda</span> — connected.
          </p>
          <p style={rise(0.18)} className="rise-in mt-4 max-w-xl text-pretty text-muted">
            A place to read, search and study the whole body of teaching. It is open to members only: sign in, and an administrator lets you in.
          </p>
        </section>

        <aside style={rise(0.2)} id="sign-in" aria-label="Sign in" className="rise-in min-w-0 scroll-mt-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SignInPanel title="Sign in or ask for access" className="lg:sticky lg:top-6" />
        </aside>

        <section style={rise(0.26)} aria-label="The corpus in numbers" className="rise-in min-w-0 lg:col-start-1 lg:row-start-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
            {LANDING_FIGURES.map((f) => (
              <div key={f.label} className="flex flex-col">
                <dd className="font-display text-3xl font-semibold tabular-nums text-ink sm:text-4xl">{f.value}</dd>
                <dt className="mt-1 flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted"><span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", f.dot)} />{f.label}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="landing-inside" className="min-w-0 lg:col-span-2">
          <div className="eyebrow">Inside</div>
          <h2 id="landing-inside" className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">What members find here</h2>
          <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INSIDE.map((f) => (
              <li key={f.title} className="card flex gap-3.5 p-4">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-raised", f.tone)}><f.icon aria-hidden className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block font-display text-lg font-semibold leading-snug text-ink">{f.title}</span>
                  <span className="mt-1 block text-sm text-muted">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="landing-how" className="min-w-0 lg:col-span-2">
          <div className="eyebrow">Access</div>
          <h2 id="landing-how" className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">How you get in</h2>
          <ol className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-4">
                <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent-soft font-display text-base font-semibold text-accent">{i + 1}</span>
                <span className="mt-3 block font-display text-lg font-semibold text-ink">{s.title}</span>
                <span className="mt-1 block text-sm text-muted">{s.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-faint sm:px-6">
          <span>Vāṇī Atlas — The Prabhupāda Corpus</span>
          <span>Access is given by the administrators of this library.</span>
        </div>
      </footer>
    </div>
  );
}
