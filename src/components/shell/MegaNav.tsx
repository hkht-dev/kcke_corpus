import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { ShortcutKey } from "./keys";
import { NAV_GROUPS, TONE, activeChild, activeNav, noteText, type NavGroup } from "./nav";

/**
 * Desktop primary navigation: one disclosure button per group, each opening a mega-menu panel (hover, click or keyboard).
 * A panel closes when focus leaves it and its button (Tab past its last link included), on Escape — also when it was
 * opened by the mouse and focus is elsewhere on the page (WCAG 1.4.13) —, on a click outside and on a page change.
 * Panels enter with a CSS transition (`starting:`), so the header carries no animation library.
 */
export function MegaNav({ pathname, className }: { pathname: string; className?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const openedAt = useRef(0);
  const current = activeNav(pathname);
  const child = activeChild(pathname);
  const currentGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.to === current))?.id ?? null;

  const cancel = () => window.clearTimeout(timer.current);
  const show = (id: string | null) => { if (id) openedAt.current = performance.now(); setOpen(id); };
  const openSoon = (id: string) => { cancel(); timer.current = window.setTimeout(() => show(id), open ? 0 : 70); };
  const closeSoon = () => { cancel(); timer.current = window.setTimeout(() => setOpen(null), 200); };

  useEffect(() => { setOpen(null); }, [pathname]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    // Escape from anywhere: a panel opened by hovering covers the page while focus may be far from the header. Focus goes
    // back to the group's button only when it was inside the menu; otherwise it stays where it is.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const inside = root.current?.contains(document.activeElement) ?? false;
      setOpen(null);
      if (inside) trigger(open)?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const trigger = (id: string) => root.current?.querySelector<HTMLElement>(`[data-trigger="${id}"]`);
  const focusFirst = (id: string) => window.setTimeout(() => root.current?.querySelector<HTMLElement>(`[data-panel="${id}"] a`)?.focus(), 30);

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>, g: NavGroup, i: number) => {
    if (e.key === "ArrowDown") { e.preventDefault(); cancel(); show(g.id); focusFirst(g.id); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const n = NAV_GROUPS[(i + (e.key === "ArrowRight" ? 1 : -1) + NAV_GROUPS.length) % NAV_GROUPS.length];
      trigger(n.id)?.focus(); if (open) show(n.id);
    } else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(null); }
  };
  const onPanelKey = (e: KeyboardEvent<HTMLDivElement>, g: NavGroup) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(null); trigger(g.id)?.focus(); return; }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const links = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("a"));
    const idx = links.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    links[e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : (idx + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
  };
  // The open group keeps its panel while focus is on its button or inside its panel; focus anywhere else — another
  // group's button included (Tab past the last link) — closes it (disclosure pattern).
  const onBlur = (e: React.FocusEvent<HTMLElement>) => {
    const next = e.relatedTarget as HTMLElement | null;
    if (!next || !open) return;
    const own = next.closest<HTMLElement>("[data-group]")?.dataset.group;
    if (!e.currentTarget.contains(next) || own !== open) setOpen(null);
  };

  return (
    <nav ref={root} aria-label="Primary" className={cn("relative h-14 items-center", className)}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") cancel(); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") closeSoon(); }}
      onBlur={onBlur}>
      <ul className="flex items-center gap-0.5">
        {NAV_GROUPS.map((g, i) => {
          const isOpen = open === g.id; const here = currentGroup === g.id;
          return (
            <li key={g.id} data-group={g.id} onPointerEnter={(e) => { if (e.pointerType === "mouse") openSoon(g.id); }}>
              <button type="button" data-trigger={g.id} aria-expanded={isOpen} aria-controls={`mega-${g.id}`}
                onClick={() => { cancel(); if (isOpen && performance.now() - openedAt.current > 450) setOpen(null); else show(g.id); }}
                onKeyDown={(e) => onTriggerKey(e, g, i)}
                className={cn("relative flex h-9 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-sm font-medium transition-colors xl:px-3",
                  isOpen ? "bg-[var(--hover)] text-ink" : here ? "text-ink" : "text-muted hover:text-ink")}>
                {/* between lg and xl the header is tight: short label, no chevron */}
                {g.short === g.label ? g.label : <><span className="xl:hidden">{g.short}</span><span className="hidden xl:inline">{g.label}</span></>}
                {g.note && <span aria-hidden className="ml-0.5 rounded-[5px] border border-line-strong px-1 text-[0.625rem] font-semibold leading-[0.9375rem] tracking-[0.06em] text-muted">{g.note.tag}</span>}
                {g.note && <span className="sr-only"> ({noteText(g.note)})</span>}
                <ChevronDown aria-hidden className={cn("hidden size-3.5 opacity-60 transition-transform duration-200 xl:block", isOpen && "rotate-180")} />
                {here && <span aria-hidden className="absolute inset-x-2.5 -bottom-[10px] h-0.5 rounded-full bg-[image:var(--grad-accent)] shadow-[0_0_10px_var(--accent)] xl:inset-x-3" />}
                {here && <span className="sr-only"> (current section)</span>}
              </button>
              {isOpen && (
                <div id={`mega-${g.id}`} data-panel={g.id} role="group" aria-label={g.label} onKeyDown={(e) => onPanelKey(e, g)}
                  className="absolute left-0 top-full z-10 w-[min(47rem,calc(100vw-3rem))] origin-top-left pt-2 transition-[opacity,translate,scale] duration-[240ms] ease-[var(--ease)] starting:-translate-y-2 starting:scale-[0.985] starting:opacity-0">
                  <div className="popover grid grid-cols-[14rem_1fr] overflow-hidden rounded-3xl">
                    <div className="aurora relative flex flex-col justify-between gap-6 border-r border-line p-5">
                      <div aria-hidden className="grid-bg grid-fade pointer-events-none absolute inset-0 -z-10 [--grid-size:28px]" />
                      <div>
                        <div className="eyebrow">{String(i + 1).padStart(2, "0")} · Vāṇī Atlas</div>
                        <div className="mt-2 font-display text-2xl font-semibold leading-tight tracking-tight text-ink">{g.label}</div>
                        {g.note && (
                          <p role="note" className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-accent-soft/40 px-2.5 py-1.5 text-xs leading-tight text-muted">
                            <Sparkles aria-hidden className="size-3.5 shrink-0 text-accent" />
                            <span><span className="block font-semibold text-ink">{g.note.title}</span><span className="block first-letter:uppercase">{g.note.detail}</span></span>
                          </p>
                        )}
                        <p className="mt-2 text-[0.8125rem] leading-relaxed text-muted">{g.blurb}</p>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-faint"><ShortcutKey /> jumps anywhere</p>
                    </div>
                    <ul className={cn("grid content-start gap-1 p-2.5", g.items.length > 4 ? "grid-cols-2" : "grid-cols-1")}>
                      {g.items.map((it) => {
                        const on = current === it.to;
                        const kid = it.children?.find((c) => c.to === child)?.to;
                        return (
                          <li key={it.to} className={cn(it.children && "col-span-full")}>
                            <Link to={it.to} viewTransition aria-current={on && !kid ? "page" : undefined} onClick={() => setOpen(null)}
                              className={cn("group/item flex items-start gap-3 rounded-2xl p-2.5 transition-colors", !it.children && "h-full", on ? "bg-accent-soft/70" : "hover:bg-[var(--hover)]")}>
                              <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition-transform duration-200 group-hover/item:scale-105", TONE[it.tone].tile)}>
                                <it.icon aria-hidden className="size-[1.125rem]" />
                              </span>
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                                  {it.label}{on && <span aria-hidden className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />}
                                </span>
                                <span className="mt-0.5 block text-xs leading-snug text-muted">{it.desc}</span>
                              </span>
                            </Link>
                            {it.children && (
                              <ul aria-label={it.label} className="grid grid-cols-3 gap-1.5 pb-1.5 pl-[3.625rem] pr-2.5 pt-1">
                                {it.children.map((c) => (
                                  <li key={c.to}>
                                    <Link to={c.to} viewTransition aria-current={kid === c.to ? "page" : undefined} onClick={() => setOpen(null)}
                                      className={cn("flex h-7 items-center justify-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-colors",
                                        kid === c.to ? "border-accent/60 bg-accent-soft text-ink" : "border-line bg-bg/60 text-muted hover:border-accent/50 hover:text-ink")}>
                                      {c.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
