import { useEffect, useRef } from "react";

interface Star { x: number; y: number; vx: number; vy: number; r: number; c: number; tw: number }

const VARS = ["--c-verses", "--c-lectures", "--c-letters", "--c-books", "--c-convo"] as const;
/** Share of stars per collection ≈ their share of the corpus (verses, talks, letters, books, conversations). */
const WEIGHTS = [0.42, 0.14, 0.22, 0.08, 0.14];

function pickColour(): number {
  let r = Math.random();
  for (let i = 0; i < WEIGHTS.length; i++) { r -= WEIGHTS[i]; if (r <= 0) return i; }
  return 0;
}

/**
 * Hero background: a slowly drifting constellation — every star a text, every line a cross-reference.
 * Theme-aware (re-reads the CSS variables when the theme class changes), DPR-aware, pauses when off-screen or
 * when the tab is hidden, and renders a single still frame for `prefers-reduced-motion`.
 */
export function Constellation({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0, h = 0, raf = 0, visible = true, last = 0;
    let stars: Star[] = [];
    let colours: string[] = [];
    let ink = "#888";
    const pointer = { x: -9999, y: -9999 };

    const readTheme = () => {
      const cs = getComputedStyle(document.documentElement);
      colours = VARS.map((v) => cs.getPropertyValue(v).trim() || "#c2740c");
      ink = cs.getPropertyValue("--ink").trim() || "#888";
    };

    const seed = () => {
      const n = Math.round(Math.min(150, Math.max(36, (w * h) / 11000)));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.12, vy: (Math.random() - 0.5) * 0.12,
        r: 0.6 + Math.random() * 1.7, c: pickColour(), tw: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(1, Math.round(rect.width)), nh = Math.max(1, Math.round(rect.height));
      const first = w === 0;
      const grew = nw * nh > w * h * 1.4 || nw * nh < w * h * 0.6;
      w = nw; h = nh;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (first || grew) seed();
      else for (const s of stars) { s.x = Math.min(s.x, w); s.y = Math.min(s.y, h); }
      draw(performance.now(), 0);
    };

    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      const link = Math.min(150, Math.max(90, w / 9));
      const link2 = link * link;
      // drift
      for (const s of stars) {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < -10) s.x = w + 10; else if (s.x > w + 10) s.x = -10;
        if (s.y < -10) s.y = h + 10; else if (s.y > h + 10) s.y = -10;
      }
      // cross-reference lines
      ctx.lineWidth = 1;
      for (let i = 0; i < stars.length; i++) {
        const a = stars[i];
        for (let j = i + 1; j < stars.length; j++) {
          const b = stars[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > link2) continue;
          const k = 1 - d2 / link2;
          ctx.globalAlpha = 0.16 * k;
          ctx.strokeStyle = a.c === b.c ? colours[a.c] : ink;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        // the reader's pointer briefly joins the constellation
        const px = a.x - pointer.x, py = a.y - pointer.y, pd2 = px * px + py * py;
        if (pd2 < link2 * 1.6) {
          ctx.globalAlpha = 0.34 * (1 - pd2 / (link2 * 1.6));
          ctx.strokeStyle = colours[a.c];
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(pointer.x, pointer.y); ctx.stroke();
        }
      }
      // stars
      for (const s of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(t / 1400 + s.tw);
        ctx.fillStyle = colours[s.c];
        ctx.globalAlpha = 0.1 * twinkle;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5 + 0.4 * twinkle;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (t: number) => {
      const dt = last ? Math.min(48, t - last) / 16.67 : 1;
      last = t;
      draw(t, dt);
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const sync = () => {
      const shouldRun = visible && !document.hidden && !reduce.matches;
      if (shouldRun && !raf) raf = requestAnimationFrame(frame);
      else if (!shouldRun) { stop(); draw(performance.now(), 0); }
    };

    readTheme();
    resize();

    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }); io.observe(canvas);
    const mo = new MutationObserver(() => { readTheme(); draw(performance.now(), 0); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    };
    const onLeave = () => { pointer.x = pointer.y = -9999; };
    const host = canvas.parentElement;
    host?.addEventListener("pointermove", onMove);
    host?.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    sync();

    return () => {
      stop(); ro.disconnect(); io.disconnect(); mo.disconnect();
      host?.removeEventListener("pointermove", onMove);
      host?.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={className} />;
}
