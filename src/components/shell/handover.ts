import type { MouseEvent } from "react";

/**
 * A link of the frame — the header, the tab bar, the footer — stays on screen after it has opened another page, and so
 * would keep the keyboard focus at the foot or the edge of the screen: the next Tab would go on from there, and a screen
 * reader would not hear where it has arrived. Put on the frame's container (`onClickCapture={handOver}`): a link inside
 * it that is about to open another page of the site lets go of the focus, and the new page takes it at its h1
 * (features/shell/title.ts, A9a-32). A link to the page already open, or one opened in a new tab, keeps it.
 * (Capture phase: the router navigates synchronously inside the link's own click handler, so afterwards the address
 * already is the new one.)
 */
export function handOver(e: MouseEvent<HTMLElement>) {
  const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!a || !e.currentTarget.contains(a) || document.activeElement !== a) return;
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  if (a.origin === window.location.origin && a.pathname !== window.location.pathname) a.blur();
}
