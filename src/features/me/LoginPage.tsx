/**
 * /login — the account page.
 * On the locked site nobody reaches a route without being signed in and approved (the gate shows the public
 * landing page instead), so this page only confirms who is signed in and offers to sign out. On a copy of the
 * site where sign-in is optional (VITE_REQUIRE_ACCESS=0) it is the sign-in form; without Supabase it says so.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, LogOut, ShieldCheck } from "lucide-react";
import { Loading, Page, PageHeader } from "@/components/ui";
import { accessRequired, signOut, useAccess } from "./access";
import { SignInPanel } from "./Landing";
import { displayName, useSession } from "./supabase";

const primary = "btn btn-primary btn-lg w-full";
const secondary = "btn btn-lg w-full";

export default function LoginPage() {
  const { user, loading, configured } = useSession();
  const isAdmin = useAccess((s) => s.isAdmin);
  const [leaving, setLeaving] = useState(false);

  return (
    // the page keeps the site's column (its title sits where every other title sits); the form keeps a short line
    <Page>
      <PageHeader eyebrow={accessRequired ? "Your account" : "Optional"} title={user ? "Your account" : "Sign in"} crumbs={[{ label: "My Atlas", to: "/me" }, { label: user ? "Account" : "Sign in" }]}
        lede={accessRequired
          ? "Vāṇī Atlas is open to approved members only. Your reading time, streak, bookmarks and notes are kept with your account and follow you to every device."
          : "The whole site works without an account. Signing in only keeps your reading time, streak, bookmarks and notes in step across your devices."} />
      <div className="max-w-xl">
      {!configured ? (
        <div className="card p-6">
          <h2 className="h-card">Not configured yet</h2>
          <p className="mt-2 text-muted">Sign-in has not been switched on for this copy of the site. Nothing is lost: your reading time, bookmarks and notes are kept on this device.</p>
          <Link to="/me" className={`${primary} mt-5`}>Open My Atlas</Link>
        </div>
      ) : loading ? <Loading /> : user ? (
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Check aria-hidden className="size-5" /></span>
            <div className="min-w-0">
              <h2 className="h-card truncate">Signed in as {displayName(user)}</h2>
              <p className="truncate text-sm text-muted">{user.email}{accessRequired && <> · {isAdmin ? "Administrator" : "Approved member"}</>}</p>
            </div>
          </div>
          <p className="mt-4 text-sm text-muted">
            {accessRequired
              ? "Signing out also removes what was saved for reading on this device (offline books and cached pages). Everything in your account stays."
              : "What you had read on this device has been merged into your account."}
          </p>
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link to="/me" className={primary}>Open My Atlas</Link>
            <button type="button" className={secondary} disabled={leaving} onClick={() => { setLeaving(true); void signOut().finally(() => setLeaving(false)); }}>
              <LogOut aria-hidden className="size-4" />{leaving ? "Signing out…" : "Sign out"}
            </button>
          </div>
          {accessRequired && isAdmin && (
            <Link to="/admin/access" className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-sm text-accent underline-offset-4 hover:underline">
              <ShieldCheck aria-hidden className="size-4" />Manage who may read the atlas
            </Link>
          )}
        </div>
      ) : accessRequired ? (
        // only reachable offline (the gate lets a known reader through without a session)
        <div className="card p-6">
          <h2 className="h-card">You are offline</h2>
          <p className="mt-2 text-muted">You are reading what is saved on this device. Signing in needs a connection.</p>
          <Link to="/me" className={`${primary} mt-5`}>Open My Atlas</Link>
        </div>
      ) : (
        <SignInPanel lede="Sign in to keep your reading time, bookmarks and notes in step across your devices." />
      )}
      </div>
    </Page>
  );
}
