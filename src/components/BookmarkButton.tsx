/** Save/unsave any item, with an optional private note. Owned by the "me" feature. kind: verse | lecture | letter | chapter | qa | word | place | person */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, NotebookPen } from "lucide-react";
import { cn } from "@/lib/cn";
import { useSaved } from "@/features/me/store";

export interface BookmarkTarget { kind: string; id: string; title: string; href: string }

export function BookmarkButton({ kind, id, title, href, className }: BookmarkTarget & { className?: string }) {
  const saved = useSaved((s) => s.items.find((i) => i.kind === kind && i.id === id));
  const toggle = useSaved((s) => s.toggle);
  const setNote = useSaved((s) => s.setNote);
  const reduce = useReducedMotion();
  const phone = typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 639.98px)").matches;   // R12: 44 px targets
  const [pulse, setPulse] = useState(0);
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const isSaved = !!saved;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    area.current?.focus();
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const onToggle = () => { const now = toggle({ kind, id, title, href }); setPulse((p) => p + 1); if (!now) setOpen(false); };
  const onNote = () => {
    const r = wrap.current?.getBoundingClientRect();
    setAlignLeft(!!r && r.right < 304); // not enough room to open leftwards
    setOpen((o) => !o);
  };

  return (
    <span ref={wrap} className={cn("relative inline-flex", className)} data-bookmark-href={href} data-bookmark-title={title}>
      <span className={cn("inline-flex h-9 items-stretch overflow-hidden rounded-full border text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring max-sm:h-[46px]", isSaved ? "border-accent/50 bg-accent-soft text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
        <motion.button type="button" onClick={onToggle} aria-pressed={isSaved} whileTap={reduce ? undefined : { scale: 0.94 }}
          // the name begins with the word the button shows, so that "click Save" works by voice (WCAG 2.5.3, finding A9b-12);
          // aria-pressed says whether it is saved
          aria-label={`${isSaved ? "Saved" : "Save"}: ${title}`} title={isSaved ? "Saved — click to remove" : "Save to your bookmarks"}
          className="flex items-center gap-1.5 pl-3 pr-3 outline-none focus-visible:bg-raised">
          <motion.span key={pulse} className="grid" initial={pulse === 0 || reduce ? false : { scale: 0.4, rotate: -18 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 520, damping: 14 }}>
            <Bookmark className={cn("size-4", isSaved && "fill-accent text-accent")} />
          </motion.span>
          <span>{isSaved ? "Saved" : "Save"}</span>
        </motion.button>
        <AnimatePresence initial={false}>
          {isSaved && (
            <motion.button key="note" type="button" onClick={onNote} aria-expanded={open} aria-label={saved?.note ? "Edit your note" : "Add a note"} title={saved?.note ? "Edit your note" : "Add a note"}
              initial={reduce ? false : { width: 0, opacity: 0 }} animate={{ width: phone ? 44 : 36, opacity: 1 }} exit={reduce ? { opacity: 0 } : { width: 0, opacity: 0 }} transition={{ duration: 0.18 }}
              className="relative grid shrink-0 place-items-center border-l border-accent/30 text-muted outline-none hover:text-ink focus-visible:bg-raised">
              <NotebookPen className="size-4" />
              {saved?.note && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent" />}
            </motion.button>
          )}
        </AnimatePresence>
      </span>
      <AnimatePresence>
        {open && isSaved && (
          <motion.div role="dialog" aria-label={`Note on ${title}`}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.16 }}
            className={cn("absolute top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface p-3 text-left shadow-xl", alignLeft ? "left-0" : "right-0")}>
            <label className="label block" htmlFor={`note-${kind}-${id}`}>Your note</label>
            <p className="mt-0.5 truncate text-sm text-muted">{title}</p>
            <textarea ref={area} id={`note-${kind}-${id}`} rows={4} maxLength={4000} value={saved?.note ?? ""} onChange={(e) => setNote(kind, id, e.target.value)}
              placeholder="What struck you here?"
              className="mt-2 w-full resize-y rounded-xl border border-line bg-bg p-2.5 font-serif text-[15px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent" />
            <div className="mt-2 flex items-center justify-between gap-2 text-xs text-faint">
              <span>Saved as you type · private to you</span>
              <button type="button" onClick={() => setOpen(false)} className="btn btn-primary btn-sm">Done</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
