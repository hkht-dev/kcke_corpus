import { useEffect, useState, type ComponentType } from "react";
import { useLocation, type RouteObject } from "react-router-dom";
import { RouteError } from "./components/RouteError";
import { SiteSplash } from "./components/shell/Splash";
import { applyTheme } from "./components/shell/theme";
import { usePrefs } from "./lib/store";
import { AccessGate } from "./features/me/AccessGate";
import { accessRequired } from "./features/me/access";
import { primeEmbedDocument } from "./features/embed/prime";
import { recoverFromStaleChunks } from "./features/shell/stale";

// The pages are listed in src/components/Site.tsx: each feature owns its folder and exports its own routes.tsx.

// Before anything renders — the gate's screens included — the reader's theme is on <html> (embed frames take theirs from
// their address), and a tab that is older than the current release reloads itself, once, when a lazily loaded piece
// is no longer on the server.
if (typeof window !== "undefined" && !/^\/embed\/./.test(window.location.pathname)) applyTheme(usePrefs.getState().theme);
recoverFromStaleChunks();
primeEmbedDocument();

/* The site — its layout and every page — is one lazily loaded part (components/Site.tsx), loaded when the gate lets the
   reader in: a visitor who is not signed in downloads the gate and the sign-in page only. It is fetched alongside the
   access check when nothing is locked (no sign-in configured) or when this device was let in before
   (features/me/access.ts keeps a note of an approval, "vani-access", until access ends). Fetching the code is not
   reading data: every data file stays behind the server's pass check either way. */
type SiteModule = { default: ComponentType };
let site: SiteModule | null = null;
let loading: Promise<SiteModule> | null = null;
const loadSite = () => (loading ??= import("./components/Site").then((m) => (site = m), (e: unknown) => { loading = null; throw e; }));
const letInBefore = () => { try { return localStorage.getItem("vani-access") !== null; } catch { return false; } };
if (typeof window !== "undefined" && (!accessRequired || letInBefore())) loadSite().catch(() => undefined);

/** The site, once its code is here; until then the gate's splash (nothing at all in an embed frame, which sits on
 *  someone else's page). A failed load is thrown to the error element below, which reloads a tab older than the release. */
function Site() {
  const { pathname } = useLocation();
  const [mod, setMod] = useState(site);
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  useEffect(() => {
    if (mod) return;
    let live = true;
    loadSite().then((m) => { if (live) setMod(m); }, (error: unknown) => { if (live) setFailed({ error }); });
    return () => { live = false; };
  }, [mod]);
  if (failed) throw failed.error;
  if (!mod) return /^\/embed\/./.test(pathname) ? null : <SiteSplash />;
  return <mod.default />;
}

// The site is closed: the access gate wraps EVERY route (bare embeds included), so nothing of the site is mounted — or
// loaded, for a visitor who is not signed in — and no corpus, index, knowledge or search request is made until a
// signed-in reader has been approved. Without a configured sign-in backend (plain local development) the gate lets
// everything through.
export const routes: RouteObject[] = [{ element: <AccessGate />, errorElement: <RouteError standalone />, children: [{ path: "*", element: <Site /> }] }];
