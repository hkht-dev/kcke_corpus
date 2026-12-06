/**
 * /login — the sign-in form of a copy of the site where signing in is optional (Supabase configured and
 * VITE_REQUIRE_ACCESS=0). That is the only reader this page serves; there it is linked from the header, from
 * My Atlas and from the highlights page.
 * Everyone else goes to My Atlas, whose account bar holds what this page used to repeat (name, role, sync, sign out,
 * the administrators' page): a signed-in reader; every reader of the locked site (where the gate's landing page is
 * the sign-in, and a reader without a session here is offline); and a copy without sign-in at all.
 */
import { Navigate } from "react-router-dom";
import { Loading, Page, PageHeader } from "@/components/ui";
import { to } from "@/lib/refs";
import { accessRequired } from "./access";
import { SignInPanel } from "./Landing";
import { useSession } from "./supabase";

export default function LoginPage() {
  const { user, loading, configured } = useSession();
  if (!configured || accessRequired || (!loading && user)) return <Navigate to={to.me()} replace />;
  return (
    // the page keeps the site's column (its title sits where every other title sits); the form keeps a short line
    <Page>
      <PageHeader eyebrow="Optional" title="Sign in" crumbs={[{ label: "My Atlas", to: to.me() }, { label: "Sign in" }]}
        lede="The whole site works without an account. Signing in only keeps your reading time, streak, bookmarks, notes and highlights in step across your devices." />
      <div className="max-w-xl">
        {loading ? <Loading /> : <SignInPanel lede="Sign in to keep your reading time, bookmarks and notes in step across your devices." />}
      </div>
    </Page>
  );
}
