/** /login — optional sign-in (email magic link or Google) through Supabase. Shows "not configured yet" when env vars are absent. */
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, LogOut, Mail, ShieldCheck } from "lucide-react";
import { Loading, Page, PageHeader } from "@/components/ui";
import { displayName, supabase, useSession } from "./supabase";

const input = "h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-ink outline-none placeholder:text-faint focus:border-accent";
const primary = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-semibold text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-50";
const secondary = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-ink transition-colors hover:bg-raised disabled:opacity-50";

export default function LoginPage() {
  const { user, loading, configured } = useSession();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const redirect = `${window.location.origin}/me`;

  const magic = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    setBusy(true); setError(null); setSent(null);
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect } });
    setBusy(false);
    if (err) setError(err.message); else setSent(email.trim());
  };
  const google = async () => {
    if (!supabase) return;
    setBusy(true); setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirect } });
    if (err) { setError(err.message); setBusy(false); }
  };

  return (
    <Page className="max-w-xl">
      <PageHeader eyebrow="Optional" title="Sign in" crumbs={[{ label: "My Atlas", to: "/me" }, { label: "Sign in" }]}
        lede="The whole site works without an account. Signing in only keeps your reading time, streak, bookmarks and notes in step across your devices." />
      {!configured ? (
        <div className="card p-6">
          <h2 className="font-display text-xl font-semibold text-ink">Not configured yet</h2>
          <p className="mt-2 text-muted">Sign-in has not been switched on for this site. Nothing is lost: your reading time, bookmarks and notes are already being kept on this device, and they will merge into your account the first time you sign in once it is available.</p>
          <Link to="/me" className={`${primary} mt-5`}>Go to my reading</Link>
        </div>
      ) : loading ? <Loading /> : user ? (
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Check className="size-5" /></span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-semibold text-ink">Signed in as {displayName(user)}</h2>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted">What you had read on this device has been merged into your account.</p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Link to="/me" className={primary}>Go to my reading</Link>
            <button type="button" className={secondary} onClick={() => void supabase?.auth.signOut()}><LogOut className="size-4" />Sign out</button>
          </div>
        </div>
      ) : (
        <div className="card p-6">
          <button type="button" className={secondary} disabled={busy} onClick={() => void google()}>
            <span aria-hidden="true" className="grid size-5 place-items-center rounded-full border border-line text-xs font-bold">G</span>Continue with Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-faint"><span className="h-px flex-1 bg-line" />or by email<span className="h-px flex-1 bg-line" /></div>
          {sent ? (
            <div className="rounded-xl border border-line bg-accent-soft/50 p-4 text-sm text-ink" role="status">
              <div className="flex items-center gap-2 font-semibold"><Mail className="size-4 text-accent" />Check your inbox</div>
              <p className="mt-1 text-muted">A sign-in link is on its way to <span className="text-ink">{sent}</span>. Open it on this device to finish. <button type="button" className="text-accent hover:underline" onClick={() => setSent(null)}>Use another address</button></p>
            </div>
          ) : (
            <form onSubmit={(e) => void magic(e)} className="space-y-3">
              <label className="block text-sm text-muted" htmlFor="login-email">Email address</label>
              <input id="login-email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
              <button type="submit" className={primary} disabled={busy || !email.trim()}><Mail className="size-4" />{busy ? "Sending…" : "Email me a sign-in link"}</button>
              <p className="text-xs text-faint">No password. We send one link; opening it signs you in.</p>
            </form>
          )}
          {error && <p className="mt-4 text-sm text-ink" role="alert">Could not sign in: <span className="text-muted">{error}</span></p>}
          <p className="mt-6 flex items-start gap-2 border-t border-line pt-4 text-xs text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>Your account stores only your reading time per day, what you opened, and your bookmarks and notes. Only you can read it, and you can delete it all from <Link to="/me" className="text-accent hover:underline">My Atlas</Link>.</span>
          </p>
        </div>
      )}
    </Page>
  );
}
