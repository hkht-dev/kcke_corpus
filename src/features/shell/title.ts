/**
 * The title of the browser tab — and, on arrival at a new page, where keyboard focus goes.
 *
 * A page may name itself — `usePageTitle("Open data")`, or a plain `document.title = …` in an effect — and that title is
 * kept for as long as the reader stays on that page. Every other page is named here:
 *   · a page of the site menu by its name in the menu ("Talks", "Globe"), so the tab says what the menu said;
 *   · any other page by its heading (`main h1`), which may arrive late and may change,
 *     followed by what places it: the date of a talk or a letter, otherwise the section its breadcrumb starts with
 *     ("Room Conversation · 9 December 1973", "Bg. 2.13 · Knowledge").
 * While a page has neither a name nor a heading, the tab shows the site's own title — never the previous page's.
 *
 * After a link inside the site has opened another page (not after Back or Forward, not for a link to a place on a
 * page), focus moves to the new page's heading as soon as it is there, so that a screen reader says where the reader
 * has arrived and the next Tab starts at the top of the new page (WCAG 2.4.3). Focus that the page or the reader has
 * already put somewhere (a search box, a link of the header that stays on screen) is left alone, and the new page is
 * announced instead (a polite live region, WCAG 4.1.3) — as it is after Back and Forward.
 *
 * The layout calls `useTabTitle(location.key)`; nothing else is needed.
 */
import { useEffect, useLayoutEffect } from "react";
import { useNavigationType } from "react-router-dom";
import { NAV_GROUPS } from "@/components/shell/nav";
import { fmtDate } from "@/lib/refs";

export const SITE = "Vāṇī Atlas";
/** The site's own title, inside the site only: the sign-in page has its own and says nothing about what is inside. */
export const SITE_TITLE = `${SITE} — The teachings of Śrīla Prabhupāda`;
/** pageTitle("Open data") → "Open data — Vāṇī Atlas" · pageTitle("“surrender”", "Search") → "“surrender” · Search — Vāṇī Atlas" */
export function pageTitle(...parts: (string | null | undefined | false)[]): string {
  const said = parts.filter(Boolean);
  return said.length ? `${said.join(" · ")} — ${SITE}` : SITE_TITLE;
}

/**
 * For a page that names itself: `usePageTitle("Open data")`, `usePageTitle(query && `“${query}”`, "Search")`.
 * The title holds until the reader leaves the page. (Set before the browser paints, so the heading's title never shows first.)
 */
export function usePageTitle(...parts: (string | null | undefined | false)[]) {
  const title = pageTitle(...parts);
  useLayoutEffect(() => {
    own = { path: currentPath(), title };
    if (document.title !== title) document.title = title;
  }, [title]);
}

/* ---------- what a page is called when it does not say ---------- */
/** path → [name in the menu, the group's name when the group carries a standing note (the knowledge layer)] */
const MENU = new Map<string, [string, string | null]>();
for (const g of NAV_GROUPS) {
  const group = g.note ? g.label : null;
  for (const it of g.items) {
    MENU.set(it.to, [it.label, group]);
    for (const c of it.children ?? []) MENU.set(c.to, [c.label, group]);
  }
}

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const within = (name: string, part: string) => name.toLowerCase().includes(part.toLowerCase());
const short = (s: string) => (s.length > 90 ? `${s.slice(0, 89).trimEnd()}…` : s);
const currentPath = () => window.location.pathname.replace(/\/+$/, "") || "/";

/** Talks and letters carry their date in their id (yymmdd… and LTR_yyyymmdd…; 00 = not known): 440 talks are called "Room Conversation". */
function dateOf(path: string): string | null {
  const m = /^\/lectures\/()(\d\d)(\d\d)(\d\d)_/.exec(path) ?? /^\/letters\/LTR_(\d\d)(\d\d)(\d\d)(\d\d)_/.exec(path);
  if (!m) return null;
  const year = `${m[1] || "19"}${m[2]}`;
  if (m[3] === "00") return year;
  return m[4] === "00" ? fmtDate(`${year}-${m[3]}-01`, { year: "numeric", month: "long" }) : fmtDate(`${year}-${m[3]}-${m[4]}`);
}

function derive(path: string): string {
  const menu = MENU.get(path);
  if (menu) return pageTitle(menu[0], menu[1] && !within(menu[0], menu[1]) && menu[1]);
  const name = clean(document.querySelector("main h1")?.textContent);
  if (!name || name === SITE) return SITE_TITLE;
  const when = dateOf(path);
  // the first step of the page's own breadcrumb is the part of the site it belongs to
  const section = when ? "" : clean(document.querySelector('main nav[aria-label="Breadcrumb" i]')?.querySelector("a, [aria-current]")?.textContent);
  return pageTitle(short(name), when ?? (section && section !== "Home" && !within(name, section) && section));
}

/* ---------- whose title is on the tab ---------- */
/** Titles written here, and every title seen while no page was on screen (the access gate's): never a page's own. */
const ours = new Set<string>([SITE_TITLE]);
/** A title somebody else wrote → the path it first appeared on. A page that leaves may put an older title back
 *  (`useDocTitle` in the reader does): that one first appeared elsewhere, and is not taken for the next page's own. */
const firstSeenAt = new Map<string, string>();
let own: { path: string; title: string } | null = null;
let layouts = 0;

function sync() {
  if (!layouts) return;
  const path = currentPath(), now = document.title;
  if (!ours.has(now)) {
    const first = firstSeenAt.get(now) ?? path;
    firstSeenAt.set(now, first);
    if (first === path) own = { path, title: now };
  }
  let want: string;
  if (own?.path === path) want = own.title;
  else { own = null; want = derive(path); ours.add(want); }
  if (now !== want) document.title = want;
  arrive();
}

if (typeof document !== "undefined") {
  ours.add(document.title);
  // Every change of the title, whoever makes it. (Not through requestAnimationFrame: a tab opened in the background
  // would keep the site's title until it is looked at — exactly when its title is needed.)
  new MutationObserver(() => { if (layouts) sync(); else ours.add(document.title); })
    .observe(document.head, { childList: true, subtree: true, characterData: true });
}

/* ---------- arriving at a new page ---------- */
/** The page a link has just opened, for 8 s: its heading takes focus when it is there — again when the page draws a new
 *  heading in place of its first one (a placeholder) — until the reader moves focus on. `h1`: the heading focused. */
let arriving: { path: string; until: number; h1: HTMLElement | null } | null = null;
let lastPath: string | null = null;
/** Nobody has put focus anywhere: it is on <body>, or on an element the old page took away with it. */
const focusIsLost = () => { const a = document.activeElement; return !a || a === document.body || !a.isConnected; };
function arrive() {
  const a = arriving;
  if (!a) return;
  if (currentPath() !== a.path || performance.now() > a.until) { arriving = null; return; }
  const h1 = document.querySelector<HTMLElement>("main h1");
  if (!h1) return;                                   // not there yet: the next change of the page calls again
  if (a.h1) {
    // the heading given focus is still there: done for good once the reader has moved on from it (Tab, a click)
    if (a.h1.isConnected) { if (document.activeElement !== a.h1) arriving = null; return; }
    // it was replaced (a placeholder's heading) — the new one takes focus, unless focus is somewhere already
    if (!focusIsLost()) { arriving = null; return; }
  } else if (!focusIsLost()) {
    // focus stayed where it was (a link of the header, which stays on screen) or the page put it somewhere itself (a
    // search box): it is not moved, and the page that opened is said instead
    arriving = null;
    window.setTimeout(() => announce(`${titleWithoutSite()} — page opened`), 300);
    return;
  }
  if (!h1.hasAttribute("tabindex")) {
    // focusable for this visit only, without a ring (it is not a control); both go again when focus moves on
    h1.setAttribute("tabindex", "-1");
    h1.style.outline = "none";
    h1.addEventListener("blur", () => { h1.removeAttribute("tabindex"); h1.style.outline = ""; }, { once: true });
  }
  h1.focus({ preventScroll: true });
  a.h1 = h1;
}
/** A polite live region (created on first use) that says which page Back or Forward has opened. */
function announce(text: string) {
  let region = document.getElementById("vani-page-announcer");
  if (!region) {
    region = Object.assign(document.createElement("div"), { id: "vani-page-announcer", className: "sr-only" });
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    document.body.appendChild(region);
  }
  const el = region;
  el.textContent = "";
  window.setTimeout(() => { el.textContent = text; }, 60);
}
const titleWithoutSite = () => document.title.replace(new RegExp(`\\s+—\\s+${SITE}.*$`), "").trim() || SITE;

/** Keeps the tab title right: at once on every navigation (back and forward included), and whenever the page changes. */
export function useTabTitle(locationKey: string) {
  const how = useNavigationType();
  useEffect(() => {
    layouts++;
    const page = new MutationObserver(sync);
    page.observe(document.getElementById("root") ?? document.body, { childList: true, subtree: true, characterData: true });
    return () => { layouts--; page.disconnect(); };
  }, []);
  useEffect(() => {
    const path = currentPath(), moved = lastPath !== null && path !== lastPath;
    lastPath = path;
    // a link to a place on a page (#…) is that page's business; a new page reached by Back or Forward is announced
    arriving = moved && how !== "POP" && !window.location.hash ? { path, until: performance.now() + 8000, h1: null } : null;
    sync();
    if (moved && how === "POP") {
      const t = window.setTimeout(() => announce(`${titleWithoutSite()} — page opened`), 700);
      return () => window.clearTimeout(t);
    }
  }, [locationKey]);      // eslint-disable-line react-hooks/exhaustive-deps -- `how` belongs to the same navigation
}
