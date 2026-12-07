"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Files are served with an immutable cache header: bump V whenever the hero videos change.
const V = 8;
/** Resting points in the film (seconds): intro, the four systems with all labels shown, the combined model, the end card. */
const STOPS = [1.8, 5.8, 10.4, 14.9, 19.5, 22.1, 23.95];
/** The phone cut (scripts/build-hero-mobile.mjs) ends before the end card, which phones get as text. */
const MOBILE_STOPS = [1.8, 5.8, 10.4, 14.9, 19.5, 22.1, 22.42];
/** Phones: the portrait film is a square, wider than the screen. On each resting point the view sweeps
 *  across it from `from` to `to` (0 = its left edge, 1 = its right edge), so every label is seen whole. */
const PAN: [number, number][] = [[0.5, 0.5], [0, 1], [0, 1], [0, 1], [0, 1], [0.6, 1], [1, 1]];
/** phones: one leg of the sweep (ms); while the film waits on a step, the view glides to and fro */
const SWEEP_MS = 4200;
const LABELS = ["ოთხი სისტემა", "გათბობა და ვენტილაცია", "წყალი და კანალიზაცია", "ელექტროობა", "სახანძრო სისტემები", "ერთი მოდელი", "ARES"];
const LAST = STOPS.length - 1;
/** Phones get a close-up cut of the film without its text: the captions are set as text instead. */
const CAPS: (null | { n: string; tag: string; title: string })[] = [
  { n: "", tag: "ARES Holding · MEP", title: "ოთხი სისტემა. ერთი შენობა. ერთი გუნდი." },
  { n: "01", tag: "Mechanical", title: "გათბობა და ვენტილაცია" },
  { n: "02", tag: "Plumbing", title: "წყალი და კანალიზაცია" },
  { n: "03", tag: "Electrical", title: "ელექტროობა" },
  { n: "04", tag: "Fire protection", title: "სახანძრო სისტემები" },
  { n: "", tag: "BIM", title: "ოთხი სისტემა ერთ მოდელში" },
  null, // the end card: .hero-end
];

/** The best codec this browser decodes smoothly at this size: HEVC, else H.264 (""). */
async function pickCodec(w: number, h: number): Promise<"" | "-hevc"> {
  const probe = document.createElement("video");
  const mc = navigator.mediaCapabilities;
  const ok = async (contentType: string) => {
    if (!probe.canPlayType(contentType)) return false;
    if (!mc?.decodingInfo) return true;
    try {
      const r = await mc.decodingInfo({ type: "file", video: { contentType, width: w, height: h, bitrate: 3_300_000, framerate: 30 } });
      return r.supported && r.smooth;
    } catch {
      return false;
    }
  };
  if (await ok('video/mp4; codecs="hvc1.1.6.L150.90"')) return "-hevc";
  return "";
}
/** playback speed of a move the visitor asked for with a scroll. Kept at 2: faster, the films drop
 *  frames (stutter); and the speed is set once per move, never changed mid-move (Safari hitches). */
const STEP_RATE = 2;
/** one scroll gesture is one step; a long, continuous scroll takes another step every this many px */
const STEP_PX = 1200;
/** wheel events closer together than this belong to the same gesture (trackpad momentum included) */
const GESTURE_GAP = 220;
/** while the film is still loading, the page waits this long for it before letting a scroll through */
const LOAD_HOLD_MAX = 9000;

declare global {
  interface Window {
    /** set by the inline script in the root layout: a scroll came before this code ran */
    __heroPre?: number;
    __heroPreOff?: () => void;
  }
}

type Vid = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };

/**
 * Hero film in steps: the intro, the four systems, the combined model, the end card. While the hero is
 * at the top of the page, scrolling does not move the page: each scroll (a wheel or trackpad gesture,
 * a swipe, a key press) plays the film on to the next step, and only after the end card does the page
 * scroll on. The film moves only when scrolled: from the first moment (an inline script holds the page
 * even before this code runs). "გამოტოვება" skips straight down; the dots cut straight to a step.
 * Once seen to the end, the film does not pull a visitor back in when they scroll up again;
 * "ხელახლა ნახვა" (or a dot) replays it, and then the page waits for it again. Portrait screens
 * (phones) play their own square cut of the film, swept across on each step (PAN), with the system
 * names set as text.
 */
export default function HeroSequence() {
  const stage = useRef<HTMLDivElement>(null);
  const fwdRef = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [idx, setIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [mobile, setMobile] = useState(false);
  const api = useRef<{ goTo: (i: number) => void; release: () => void } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    // the still picture (reduced motion, no autoplay): nothing to wait for
    if (reduced || failed) return void window.__heroPreOff?.();
    const st = stage.current!, vid = fwdRef.current as Vid;
    let dead = false;
    let pos = -1; // index of the resting point we are at (or heading to)
    let moving = false;
    let token = 0; // bumped to cancel a move in progress (a dot was clicked)
    let queued = 0; // steps the visitor asked for (scrolls) that the film has not started yet
    let lastInput = -1e9; // when the visitor last scrolled
    // the film must never hold the page while it is stuck (a stall, a browser that will not play):
    // after two stalls the page stops waiting for it
    let stalls = 0, lastMove = 0;
    // the page is held until the film reaches its end card (or the visitor skips it), once per visit
    let hold = true;
    let loadHoldFrom = 0; // when a scroll was first held while the film was still loading
    const release = () => {
      hold = false;
      queued = 0;
    };
    let D = 24;

    // pick the film: the portrait cut on phones, otherwise by the pixels the frame covers
    const portrait = innerHeight > innerWidth;
    setMobile(portrait);
    const need = Math.max(innerWidth, (innerHeight * 16) / 9) * Math.min(devicePixelRatio || 1, 3);
    const res = portrait ? "m" : need <= 1400 ? "720" : "1440";
    const stops = portrait ? MOBILE_STOPS : STOPS;
    let codec: "" | "-hevc" = "";

    // ── layout. Portrait: the square film covers the screen's height and its extra width is swept
    // across (setPan). Landscape: "cover", but never cropping more than a small margin at the sides
    // (captions and the 01–04 indicator sit near the frame's edges); any band left above and below
    // takes the colour of the frame's top edge.
    const probe = document.createElement("canvas");
    probe.width = 8;
    probe.height = 1;
    const pctx = probe.getContext("2d", { willReadFrequently: true })!;
    let letterbox = false;
    // phones: where the view is across the square film (0 = left edge, 1 = right edge)
    let panW = 0, panP = 0.5;
    function setPan(p: number, ms: number) {
      if (!portrait) return;
      panP = Math.max(0, Math.min(1, p));
      vid.style.transition = ms > 0 ? `opacity 0.16s linear, transform ${Math.round(ms)}ms cubic-bezier(0.45, 0, 0.55, 1)` : "opacity 0.16s linear";
      vid.style.transform = `translate3d(${(-panW * panP).toFixed(1)}px, 0, 0)`;
    }
    const panOf = (i: number) => PAN[i] ?? [0.5, 0.5];
    function layout() {
      const w = st.clientWidth, h = st.clientHeight;
      if (portrait) {
        const VW = vid.videoWidth || 2160, VH = vid.videoHeight || 2160;
        const sc = Math.max(w / VW, h / VH);
        const dw = VW * sc, dh = VH * sc;
        panW = Math.max(0, dw - w);
        Object.assign(vid.style, { width: `${dw}px`, height: `${dh}px`, left: "0px", top: `${(h - dh) / 2}px`, objectFit: "fill" });
        setPan(panP, 0);
        return;
      }
      const iw = 1600, ih = 900, safe = 40;
      const s = Math.min(Math.max(w / iw, h / ih), w / (iw - 2 * safe));
      const dw = iw * s, dh = ih * s, dx = (w - dw) / 2, dy = (h - dh) / 2;
      Object.assign(vid.style, { width: `${dw}px`, height: `${dh}px`, left: `${dx}px`, top: `${dy}px` });
      letterbox = dy > 0.5;
      sample();
    }
    function sample() {
      if (!letterbox || vid.readyState < 2) return;
      try {
        pctx.drawImage(vid, 0, 0, vid.videoWidth, 2, 0, 0, 8, 1);
        const d = pctx.getImageData(4, 0, 1, 1).data;
        st.style.setProperty("--band", `rgb(${d[0]},${d[1]},${d[2]})`);
      } catch {
        /* not ready */
      }
    }
    let sampler = 0;
    const startSampler = () => {
      if (sampler || !letterbox) return;
      // a few times a second is enough for the band colour, and spares the decoder
      const loop = () => {
        sample();
        sampler = window.setTimeout(loop, 200);
      };
      sampler = window.setTimeout(loop, 200);
    };
    const stopSampler = () => {
      clearTimeout(sampler);
      sampler = 0;
      sample();
    };

    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const ready = () =>
      new Promise<void>((resolve) => {
        if (vid.readyState >= 2) return resolve();
        vid.addEventListener("loadeddata", () => resolve(), { once: true });
      });
    const seek = (t: number) =>
      new Promise<void>((resolve) => {
        if (Math.abs(vid.currentTime - t) < 0.01) return resolve();
        const done = () => (clearTimeout(tm), resolve());
        const tm = window.setTimeout(() => (vid.removeEventListener("seeked", done), resolve()), 1500);
        vid.addEventListener("seeked", done, { once: true });
        vid.currentTime = t;
      });
    let stalled = false;
    /** play until time `to`; there, pause unless `through` says the film goes straight on (no
     *  stop-start). Frame-accurate via requestVideoFrameCallback where it runs; timeupdate and a timer
     *  back it up. Ends early (false) when `token` changes, or when the film stops moving (a stall). */
    const playTo = (to: number, through: () => boolean) =>
      new Promise<boolean>((resolve) => {
        const my = token;
        let done = false, timer = 0;
        let lastT = vid.currentTime;
        lastMove = performance.now();
        stalled = false;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          if (!(ok && through())) vid.pause();
          clearTimeout(timer);
          vid.removeEventListener("timeupdate", check);
          vid.removeEventListener("ended", check);
          resolve(ok);
        };
        function check() {
          if (done) return;
          if (dead || my !== token) return finish(false);
          const r = vid.playbackRate || 1, now = performance.now();
          if (vid.currentTime >= to - (0.5 / 30) * r || vid.ended) return finish(true);
          if (vid.currentTime !== lastT) {
            lastT = vid.currentTime;
            lastMove = now;
          } else if (now - lastMove > 1500) {
            stalled = true;
            return finish(false);
          }
          if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(check);
          clearTimeout(timer);
          timer = window.setTimeout(check, Math.min(250, Math.max(16, ((to - vid.currentTime) / r) * 1000 - 8)));
        }
        vid.addEventListener("timeupdate", check);
        vid.addEventListener("ended", check);
        timer = window.setTimeout(check, 250);
        vid.play().then(check, () => finish(false));
      });

    let releaseUntil = 0;
    /** play on to the next resting point */
    async function advance() {
      if (moving || pos < 0 || pos >= LAST) return;
      moving = true;
      setBusy(true);
      startSampler();
      stopSweep();
      // the speed is set once, never changed mid-move
      if (vid.playbackRate !== STEP_RATE) vid.playbackRate = STEP_RATE;
      let target = pos, ok = true;
      // more steps asked for: the film runs on through each resting point without stopping, all in
      // this one loop, so it never plays on with nothing watching it
      for (;;) {
        target = pos + 1;
        pos = target;
        setIdx(target);
        {
          // phones: during the move, glide to where this step's sweep starts (mid-way when steps follow on)
          const [a, b] = panOf(target);
          const moveMs = (Math.max(0.2, stops[target] - vid.currentTime) / vid.playbackRate) * 1000;
          setPan(queued > 0 ? (a + b) / 2 : a, moveMs);
        }
        const t = target;
        ok = await playTo(stops[t], () => t < LAST && queued > 0 && visible && !dead);
        if (ok && !vid.paused && t < LAST && queued > 0) {
          queued--;
          continue;
        }
        break;
      }
      if (!vid.paused) vid.pause();
      stopSampler();
      if (!ok && !dead && vid.error) setFailed(true);
      else if (!ok && stalled && !dead) {
        // stuck: cut to the resting point instead, and stop holding the page once it happens again
        stalls++;
        await seek(stops[target]);
        sample();
      }
      moving = false;
      setBusy(false);
      if (ok && vid.paused && !dead) sweep(target);
      if (pos >= LAST && ok) {
        // the end card: from now on the page scrolls; a scroll still under way (trackpad momentum)
        // must not carry the visitor past it at once
        releaseUntil = performance.now() + 700;
        release();
      }
    }
    /** a dot: cut to that step straight away (a short fade), whatever the film is doing */
    async function jumpTo(i: number) {
      if (pos < 0 || dead) return;
      token++;
      queued = 0;
      clearTimeout(autoTimer);
      stopSweep();
      vid.pause();
      // going back into the film (replay, a dot): the page waits for it again
      if (i < LAST) {
        hold = true;
        releaseUntil = 0;
        loadHoldFrom = 0;
        if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
      }
      pos = i;
      setIdx(i);
      st.classList.add("cut");
      await sleep(160);
      while (moving) await sleep(16); // the cancelled move unwinds
      setPan(panOf(i)[0], 0);
      await seek(stops[i]);
      sample();
      st.classList.remove("cut");
      sweep(i);
    }

    // ── the film moves on only for a step the visitor asked for (a scroll), and only while in view
    /** is the film downloaded from where it is up to time t? */
    function bufferedTo(t: number) {
      const b = vid.buffered, now = vid.currentTime;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= now + 0.1 && b.end(i) >= Math.min(t, D - 0.1)) return true;
      return false;
    }
    let autoTimer = 0, visible = true, waited = 0;
    // phones: while the film waits on a step, the view glides across the square film and back, so
    // every label is seen whole
    let sweepTimer = 0;
    function stopSweep() {
      clearTimeout(sweepTimer);
    }
    function sweep(i: number) {
      stopSweep();
      if (!portrait) return;
      const [a, b] = panOf(i);
      if (a === b) return setPan(a, 900);
      let toB = true;
      const leg = () => {
        setPan(toB ? b : a, SWEEP_MS);
        toB = !toB;
        sweepTimer = window.setTimeout(leg, SWEEP_MS + 700);
      };
      leg();
    }
    function scheduleNext(delay = 0) {
      clearTimeout(autoTimer);
      if (dead || pos < 0 || pos >= LAST || !visible || queued <= 0) return;
      autoTimer = window.setTimeout(async () => {
        if (dead || !visible) return;
        if (moving) return scheduleNext(120);
        if (queued <= 0) return;
        // wait for the next part to download, at most 1.5 s (the page is held meanwhile)
        if (vid.paused && !bufferedTo(stops[pos + 1] + 0.3) && waited < 1500) {
          waited += 150;
          return scheduleNext(150);
        }
        waited = 0;
        queued--;
        await advance();
        scheduleNext();
      }, delay);
    }
    /** the visitor asked for the next step */
    function step() {
      if (pos >= LAST) return;
      // at most one step waits behind the one under way
      queued = Math.min(queued + 1, LAST - Math.max(pos, 0), moving ? 1 : 2);
      // a move the film was making by itself speeds up to the visitor's pace (one change, once)
      if (moving && !vid.paused && vid.playbackRate < STEP_RATE) vid.playbackRate = STEP_RATE;
      if (pos >= 0 && !moving) scheduleNext(0);
    }
    api.current = { goTo: jumpTo, release };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.intersectionRatio > 0.35;
        if (visible) scheduleNext();
        else clearTimeout(autoTimer);
      },
      { threshold: [0, 0.35, 0.7] },
    );
    io.observe(st);

    // ── the page waits for the film: while the hero is at the top and the film has not reached the end
    // card, a scroll does not move the page but plays the next step. This holds from the first moment,
    // also while the film is still loading (up to LOAD_HOLD_MAX), so nobody scrolls past it unseen.
    const engaged = () => window.scrollY < 4 && visible && stalls < 2 && hold;
    /** should a scroll now be kept from moving the page? */
    function holding(now: number) {
      if (!hold) return now < releaseUntil; // just reached the end card: let a running scroll fade first
      if (pos < 0) {
        if (!loadHoldFrom) loadHoldFrom = now;
        if (now - loadHoldFrom > LOAD_HOLD_MAX) return false;
      }
      // the film is not moving although it should: let the page go rather than freeze it
      if (moving && now - lastMove > 1200) return false;
      return true;
    }
    let lastWheel = -1e9, acc = 0;
    function onWheel(e: WheelEvent) {
      if (e.ctrlKey || e.deltaY <= 0 || window.scrollY >= 4 || !visible) return;
      const now = performance.now();
      if (!hold || stalls >= 2) {
        if (now < releaseUntil) e.preventDefault();
        return;
      }
      if (!holding(now)) return;
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
      // a new gesture is one step; a long, continuous one takes another step every STEP_PX
      if (now - lastWheel > GESTURE_GAP) {
        acc = 0;
        step();
      } else if ((acc += px) >= STEP_PX) {
        acc = 0;
        step();
      }
      lastWheel = now;
      lastInput = now;
    }
    // touch: every move is held while the film holds the page (iPhone Safari commits to scrolling the
    // page on the first move it is allowed); a swipe up, once the finger lifts, is one step
    let y0 = 0, swiped = false;
    const onTouchStart = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
      swiped = false;
    };
    function onTouchMove(e: TouchEvent) {
      if (window.scrollY >= 4 || !visible || !e.cancelable) return;
      const now = performance.now();
      if (!hold || stalls >= 2) {
        if (now < releaseUntil) e.preventDefault();
        return;
      }
      if (!holding(now)) return;
      e.preventDefault();
      if (y0 - e.touches[0].clientY > 30) swiped = true;
    }
    function onTouchEnd() {
      if (!swiped || !engaged()) return;
      swiped = false;
      lastInput = performance.now();
      step();
    }
    function onKey(e: KeyboardEvent) {
      if (!engaged() || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,button,a,[contenteditable]")) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)) {
        if (!holding(performance.now())) return;
        e.preventDefault();
        lastInput = performance.now();
        step();
      }
    }
    // from here on these listeners hold the page; the inline script that held it until now steps down
    window.__heroPreOff?.();
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);

    const ro = new ResizeObserver(layout);
    ro.observe(st);
    layout();
    const onErr = () => {
      if (dead) return;
      // a newer codec that claimed support but fails to decode: fall back to H.264 once
      if (codec && pos < 0) {
        codec = "";
        vid.src = `/hero/hero-${res}.mp4?v=${V}`;
        vid.load();
        return;
      }
      console.warn("[hero] video error", vid.error);
      setFailed(true);
    };
    vid.addEventListener("error", onErr);
    // loading bar: how much of the first move has arrived
    const onProgress = () => {
      if (pos >= 0) return;
      const bf = vid.buffered, end = stops[1] + 0.3;
      st.style.setProperty("--load", String(bf.length ? Math.min(1, bf.end(0) / end) : 0));
    };
    vid.addEventListener("progress", onProgress);

    (async () => {
      if (res !== "720") codec = await pickCodec(portrait ? 2160 : 2560, portrait ? 2160 : 1440);
      if (dead) return;
      vid.src = `/hero/hero-${res}${codec}.mp4?v=${V}`;
      vid.load();
      await ready();
      if (dead) return;
      if (isFinite(vid.duration)) D = vid.duration;
      layout();
      // open on the intro's resting frame: the poster shows the same frame, so the switch is invisible
      await seek(stops[0]);
      if (dead) return;
      // autoplay check (refused e.g. in low-power mode): fall back to the static picture
      const ok = await vid.play().then(
        () => (vid.pause(), true),
        () => false,
      );
      if (dead) return;
      if (!ok) {
        setFailed(true);
        return;
      }
      if (Math.abs(vid.currentTime - stops[0]) > 0.05) await seek(stops[0]);
      pos = 0;
      setIdx(0);
      setPan(panOf(0)[0], 0);
      sweep(0);
      st.classList.add("ready"); // the film now shows the poster's frame: drop the poster
      st.style.setProperty("--load", "1");
      sample();
      // scrolls made while it loaded (also before this code ran: the inline script counted them)
      if (window.__heroPre && !queued) queued = 1;
      scheduleNext(0);
    })();

    return () => {
      dead = true;
      token++;
      api.current = null;
      ro.disconnect();
      io.disconnect();
      clearTimeout(sampler);
      clearTimeout(autoTimer);
      stopSweep();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      vid.removeEventListener("error", onErr);
      vid.removeEventListener("progress", onProgress);
      vid.pause();
    };
  }, [reduced, failed]);

  const skip = useCallback(() => {
    api.current?.release();
    document.getElementById("sec-intro")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  if (reduced || failed) {
    return (
      <section id="sec-hero" className="hero-static" aria-label="ARES 3D ანიმაცია">
        <picture>
          <source media="(orientation: portrait)" srcSet={`/hero/poster-m-last.jpg?v=${V}`} />
          <img src={`/hero/poster-last.jpg?v=${V}`} alt="ARES — თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე" />
        </picture>
      </section>
    );
  }

  return (
    <section id="sec-hero" className="hero-film" aria-label="ARES 3D ანიმაცია: ოთხი სისტემა ერთ შენობაში">
      <div ref={stage} className="hero-stage">
        <picture>
          <source media="(orientation: portrait)" srcSet={`/hero/poster-m-first.jpg?v=${V}`} />
          <img className="hero-poster" src={`/hero/poster-first.jpg?v=${V}`} alt="" fetchPriority="high" />
        </picture>
        <video ref={fwdRef} muted playsInline preload="auto" disableRemotePlayback aria-hidden tabIndex={-1} />
        {mobile && <div className="hero-scrim" aria-hidden />}
        {mobile &&
          CAPS.map(
            (c, i) =>
              c && (
                <div key={i} className={`hero-cap${(i === idx || (i === 0 && idx < 0)) && !busy ? " on" : ""}`} aria-hidden={i !== Math.max(0, idx)}>
                  {c.n && <b>{c.n}</b>}
                  <small>{c.tag}</small>
                  <span>{c.title}</span>
                </div>
              ),
          )}
        {mobile && (
          <div className={`hero-end${idx === LAST && !busy ? " on" : ""}`} aria-hidden={idx !== LAST}>
            <img src="/brand/ares_h.png" alt="ARES" width={200} height={39} />
            <p>თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე</p>
          </div>
        )}
        <div className="hero-load" aria-hidden />
        <div className={`hero-ui${idx < 0 ? " wait" : ""}`}>
          <button type="button" className="hero-hint" onClick={skip}>
            <span>ჩვენი სისტემების შესახებ</span>
            <i aria-hidden />
          </button>
          <ol className="hero-steps" aria-label="ანიმაციის ეტაპები">
            {STOPS.map((_, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-label={LABELS[i]}
                  aria-current={i === idx ? "step" : undefined}
                  className={i <= idx ? "on" : undefined}
                  onClick={() => api.current?.goTo(i)}
                />
              </li>
            ))}
          </ol>
          {idx === LAST && !busy ? (
            <button type="button" className="hero-skip" onClick={() => api.current?.goTo(0)}>
              ხელახლა ნახვა
            </button>
          ) : (
            <button type="button" className="hero-skip" onClick={skip}>
              გამოტოვება <span aria-hidden>↓</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
