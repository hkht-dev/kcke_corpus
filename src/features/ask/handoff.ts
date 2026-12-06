/**
 * A question handed to the Ask page from elsewhere (the ⌘K palette), without putting it in the address, in storage or in
 * a list: it is held in this module's memory until the page takes it, once. Nothing else is kept.
 */
let pending: string | null = null;

/** Hand a question to the Ask page; navigate to it afterwards (to.ask()). */
export function passQuestion(q: string): void {
  const t = q.trim();
  pending = t ? t : null;
}

/** The question handed over, if any — and forget it. */
export function takeQuestion(): string | null {
  const q = pending;
  pending = null;
  return q;
}
