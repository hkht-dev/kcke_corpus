import { Link } from "react-router-dom";
import { Page } from "./ui";
export const NotFound = () => (
  <Page><div className="py-24 text-center"><div className="font-display text-6xl text-accent">404</div><p className="mt-4 text-muted">This page is not in the corpus.</p><Link to="/" className="mt-6 inline-block text-accent underline">Go home</Link></div></Page>
);
export const ComingUp = ({ name }: { name: string }) => <Page><div className="py-24 text-center text-muted">{name} is being built…</div></Page>;
