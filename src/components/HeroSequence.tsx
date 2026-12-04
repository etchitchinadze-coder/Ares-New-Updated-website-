"use client";

import { useEffect, useRef, useState } from "react";

const COUNT = 360;
const LERP = 0.15;
const EAGER = 60;
// Frames are served with an immutable cache header: bump V whenever the frame files change.
const V = 3;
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
    // One set for every screen: the original video frames. Portrait screens show them at full width
// on the video's own background colour (see draw), so phones see exactly the same film.
let set: "d" | "m" = "d";
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const pctx = probe.getContext("2d", { willReadFrequently: true })!;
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
      const next = "d";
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
      // "cover", but never crop more than the safe margin at the sides: the captions and the
      // progress indicator sit close to the left/right edges of the frames.
      const safe = 40;
      const s = Math.min(Math.max(w / iw, h / ih), w / (iw - 2 * safe));
      const dw = iw * s, dh = ih * s, dx = (w - dw) / 2, dy = (h - dh) / 2;
      if (dy > 0.5) {
        // Portrait / tall screens: the frame sits in the middle at full width, on the video's own
        // background colour: flat above (the top rows of every frame are plain), a little darker
        // below (the video has a vignette), where the frame's bottom edge fades into it.
        pctx.drawImage(img, 0, 0, iw, 3, 0, 0, 1, 1);
        const [r, g, b] = pctx.getImageData(0, 0, 1, 1).data;
        const rgba = (k: number, a: number) => `rgba(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)},${a})`;
        const top = Math.ceil(dy), bot = Math.floor(dy + dh);
        ctx.fillStyle = rgba(1, 1);
        ctx.fillRect(0, 0, w, top + 1);
        ctx.fillStyle = rgba(0.86, 1);
        ctx.fillRect(0, bot - 1, w, h - bot + 1);
        ctx.drawImage(img, dx, dy, dw, dh);
        // no fade at the top: the logo and the 01–04 indicator sit right at the frame's top edge
        const fadeBot = Math.min(dh * 0.18, 70);
        const grad = ctx.createLinearGradient(0, dy + dh - fadeBot, 0, dy + dh);
        grad.addColorStop(0, rgba(0.86, 0));
        grad.addColorStop(1, rgba(0.86, 1));
        ctx.fillStyle = grad;
        ctx.fillRect(0, dy + dh - fadeBot, w, fadeBot + 1);
      } else {
        ctx.drawImage(img, dx, dy, dw, dh);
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
          <img src={`/hero/poster-d-last.jpg?v=${V}`} alt="ARES — თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე" />
        </picture>
      </section>
    );
  }

  return (
    <section id="sec-hero" ref={section} className="hero-seq" aria-label="ARES 3D ანიმაცია: ოთხი სისტემა ერთ შენობაში">
      <div className="hero-stage">
        <picture>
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
