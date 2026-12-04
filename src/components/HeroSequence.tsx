"use client";

import { useEffect, useRef, useState } from "react";

const COUNT = 360;
const LERP = 0.15;
const EAGER = 60;
// Frames are served with an immutable cache header: bump V whenever the frame files change.
const V = 2;
const src = (set: "d" | "m", i: number) => `/hero/${set}/${String(i).padStart(3, "0")}.webp?v=${V}`;

/**
 * Scroll-scrubbed 3D sequence. Native scroll only: a 700vh section with a sticky 100svh stage.
 * Scroll progress 0→1 maps to frame 0→359, smoothed with a lerp in one requestAnimationFrame loop.
 * Portrait viewports use the phone set (m, 900×1600), landscape the desktop set (d, 1600×900).
 */
export default function HeroSequence() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const sec = section.current!, cv = canvas.current!;
    const ctx = cv.getContext("2d", { alpha: false })!;
    const sets: Record<"d" | "m", (HTMLImageElement | null)[]> = { d: Array(COUNT).fill(null), m: Array(COUNT).fill(null) };
    const loading: Record<"d" | "m", boolean> = { d: false, m: false };
    let set: "d" | "m" = innerWidth / innerHeight < 1 ? "m" : "d";
    let current = 0, drawn = -1, drawnSet = "", w = 0, h = 0, raf = 0, active = true, dead = false;
    // rAF is paused in hidden/background pages; fall back to a slow timer there so the stage stays current
    const schedule = (fn: () => void) =>
      document.visibilityState === "hidden" ? (window.setTimeout(fn, 50) as unknown as number) : requestAnimationFrame(fn);
    const unschedule = (id: number) => {
      cancelAnimationFrame(id);
      clearTimeout(id);
    };

    const loadOne = (s: "d" | "m", i: number) =>
      new Promise<void>((res) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          sets[s][i] = img;
          if (s === set) {
            updateBar();
            if (Math.abs(i - Math.round(current * (COUNT - 1))) < 3) drawn = -1; // redraw with the better frame
          }
          res();
        };
        img.onerror = () => res();
        img.src = src(s, i);
      });

    async function pool(s: "d" | "m", idx: number[], n: number) {
      let k = 0;
      await Promise.all(
        Array.from({ length: n }, async () => {
          while (k < idx.length && !dead) await loadOne(s, idx[k++]);
        }),
      );
    }

    async function loadSet(s: "d" | "m") {
      if (loading[s]) return;
      loading[s] = true;
      await loadOne(s, 0);
      drawn = -1;
      await pool(s, Array.from({ length: EAGER - 1 }, (_, i) => i + 1), 6);
      await pool(s, Array.from({ length: COUNT - EAGER }, (_, i) => i + EAGER), 4);
    }

    function updateBar() {
      const n = sets[set].reduce((a, im) => a + (im ? 1 : 0), 0);
      if (bar.current) {
        bar.current.style.width = `${(n / COUNT) * 100}%`;
        bar.current.style.opacity = n >= COUNT ? "0" : "1";
      }
    }

    function nearest(i: number) {
      const arr = sets[set];
      if (arr[i]) return arr[i];
      for (let d = 1; d < COUNT; d++) {
        if (i - d >= 0 && arr[i - d]) return arr[i - d];
        if (i + d < COUNT && arr[i + d]) return arr[i + d];
      }
      return null;
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = "high";
      const next = w / h < 1 ? "m" : "d";
      if (next !== set) {
        set = next;
        loadSet(set);
        updateBar();
      }
      drawn = -1;
    }

    function draw(i: number) {
      const img = nearest(i);
      if (!img) return false;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      // "cover", but never crop more than the safe margin at the sides: the captions and the
      // progress indicator sit close to the left/right edges of the frames.
      const safe = set === "d" ? 40 : 20;
      let s = Math.min(Math.max(w / iw, h / ih), w / (iw - 2 * safe));
      let dy = (h - ih * s) / 2;
      if (set === "m") {
        // Portrait frames: on wider portrait screens (tablets) cover would crop the top and bottom,
        // pushing the system indicator under the header. Keep the band from just above the indicator
        // to below the captions (y 80..1440 of 1600) on screen; blurred side columns fill any gap.
        const top = (80 / 1600) * ih, band = (1360 / 1600) * ih;
        s = Math.min(s, h / band);
        dy = Math.min(0, Math.max(h - ih * s, h / 2 - (top + band / 2) * s));
      }
      const dw = iw * s, dh = ih * s, dx = (w - dw) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      if (dx > 0.5) {
        // side gaps: stretch the frame's edge columns (blurred backdrop there)
        ctx.drawImage(img, 0, 0, 2, ih, 0, dy, Math.ceil(dx) + 1, dh);
        ctx.drawImage(img, iw - 2, 0, 2, ih, Math.floor(dx + dw) - 1, dy, Math.ceil(dx) + 1, dh);
      }
      if (dy > 0.5) {
        // fill the thin top/bottom bands by stretching the frame's edge rows (flat background colour)
        ctx.drawImage(img, 0, 0, iw, 2, dx, 0, dw, Math.ceil(dy) + 1);
        ctx.drawImage(img, 0, ih - 2, iw, 2, dx, Math.floor(dy + dh) - 1, dw, Math.ceil(dy) + 1);
      }
      return img === sets[set][i];
    }

    function progress() {
      const r = sec.getBoundingClientRect();
      const len = sec.offsetHeight - cv.clientHeight;
      return Math.min(1, Math.max(0, -r.top / Math.max(1, len)));
    }

    function tick() {
      raf = 0;
      if (!active) return;
      const target = progress();
      current += (target - current) * LERP;
      if (Math.abs(target - current) < 0.0004) current = target;
      const i = Math.round(current * (COUNT - 1));
      if (i !== drawn || drawnSet !== set) {
        if (draw(i)) {
          drawn = i;
          drawnSet = set;
        }
      }
      if (hint.current) hint.current.style.opacity = target > 0.02 ? "0" : "1";
      raf = schedule(tick);
    }

    const io = new IntersectionObserver(([e]) => {
      active = e.isIntersecting;
      if (active && !raf) raf = schedule(tick);
    });
    io.observe(sec);
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    current = progress();
    loadSet(set);
    raf = schedule(tick);

    return () => {
      dead = true;
      unschedule(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [reduced]);

  if (reduced) {
    return (
      <section id="sec-hero" className="hero-static" aria-label="ARES 3D ანიმაცია">
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={`/hero/poster-m-last.jpg?v=${V}`} />
          <img src={`/hero/poster-d-last.jpg?v=${V}`} alt="ARES — თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე" />
        </picture>
      </section>
    );
  }

  return (
    <section id="sec-hero" ref={section} className="hero-seq" aria-label="ARES 3D ანიმაცია: ოთხი სისტემა ერთ შენობაში">
      <div className="hero-stage">
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/hero/poster-m-first.jpg" />
          <img className="hero-poster" src="/hero/poster-d-first.jpg" alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvas} aria-hidden />
        <div ref={bar} className="hero-load" style={{ width: 0 }} aria-hidden />
        <div ref={hint} className="hero-hint" aria-hidden>
          <span>სქროლი</span>
          <i />
        </div>
      </div>
    </section>
  );
}
