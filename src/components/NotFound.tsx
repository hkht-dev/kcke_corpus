import { Link, useRouteError } from "react-router-dom";
import { Page } from "./ui";
export const NotFound = () => (
  <Page><div className="py-24 text-center"><div className="font-display text-6xl text-accent">404</div><p className="mt-4 text-muted">This page is not in the corpus.</p><Link to="/" className="mt-6 inline-block text-accent underline">Go home</Link></div></Page>
);
export const ComingUp = ({ name }: { name: string }) => <Page><div className="py-24 text-center text-muted">{name} is being built…</div></Page>;

/** Shown when a page throws: keeps the reader oriented and offers a way back. */
export function RouteError({ standalone }: { standalone?: boolean }) {
  const err = useRouteError() as Error | undefined;
  const stale = /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(err?.message ?? ""));
  const body = (
    <Page><div className="py-24 text-center">
      <div className="font-display text-4xl text-accent">Something went wrong</div>
      <p className="mx-auto mt-4 max-w-xl text-muted">{stale ? "The site was updated while this tab was open. Reload to get the latest version." : "This page could not be shown."}</p>
      {err?.message && <p className="mx-auto mt-2 max-w-xl break-words text-xs text-faint">{err.message}</p>}
      <div className="mt-6 flex justify-center gap-4">
        <button onClick={() => window.location.reload()} className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink">Reload</button>
        <a href="/" className="rounded-full border border-line px-4 py-2 text-sm text-muted hover:text-ink">Go home</a>
      </div>
    </div></Page>
  );
  return standalone ? <div className="min-h-dvh bg-bg text-ink">{body}</div> : body;
}
