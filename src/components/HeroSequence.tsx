"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Files are served with an immutable cache header: bump V whenever the hero videos change.
const V = 7;
/** Resting points in the film (seconds): intro, the four systems with all labels shown, the combined model, the end card. */
const STOPS = [1.8, 5.8, 10.4, 14.9, 19.5, 22.1, 23.95];
/** The phone cut (scripts/build-hero-mobile.mjs) ends before the end card, which phones get as text. */
const MOBILE_STOPS = [1.8, 5.8, 10.4, 14.9, 19.5, 22.1, 22.42];
const LABELS = ["ოთხი სისტემა", "გათბობა და ვენტილაცია", "წყალი და კანალიზაცია", "ელექტროობა", "სახანძრო სისტემები", "ერთი მოდელი", "ARES"];
const LAST = STOPS.length - 1;
/** Phones get a close-up cut of the film without its text: the captions are set as text instead. */
const CAPS: (null | { n: string; tag: string; title: string; dark?: boolean })[] = [
  { n: "", tag: "ARES Holding · MEP", title: "ოთხი სისტემა. ერთი შენობა. ერთი გუნდი." },
  { n: "01", tag: "Mechanical", title: "გათბობა და ვენტილაცია" },
  { n: "02", tag: "Plumbing", title: "წყალი და კანალიზაცია", dark: true },
  { n: "03", tag: "Electrical", title: "ელექტროობა", dark: true },
  { n: "04", tag: "Fire protection", title: "სახანძრო სისტემები", dark: true },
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
const RATE = 1.15; // playback speed between stops when nobody scrolls
/** speeds a scroll can drive the film at. Kept low: faster, a 1440p film drops frames (stutters) */
const RATES = [RATE, 1.6, 2];
/** scroll speed (px/s) that adds 1× to the playback speed */
const PX_PER_RATE = 500;
/** a visitor who has seen the film to its end is not held by it again for this long; a button replays it */
const SEEN_KEY = "ares-hero-seen";
const SEEN_FOR = 24 * 3600 * 1000;
/** How long the film rests on each point before moving on (ms): intro, the four systems, the combined model. */
const HOLD = [1200, 2600, 2600, 2600, 2600, 2400];
/** rests once the visitor has scrolled: they want to move on */
const HOLD_AFTER_SCROLL = 1100;
/** while the film is still loading, the page waits this long for it before letting a scroll through */
const LOAD_HOLD_MAX = 9000;

type Vid = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };

/**
 * Hero film, played system by system on its own: it rests on each system for a moment (HOLD), then
 * plays on, and stops on the end card. Until then the page waits (also while the film loads):
 * scrolling down drives the film instead of moving the page, faster the faster the scroll. The dots cut straight to a system; the film carries on
 * from there. Once seen to the end (or skipped), the film is remembered for a day: the hero then opens
 * on the end card, the page is not held, and "ხელახლა ნახვა" replays it. Portrait screens (phones) play their own 1080×2160 cut of
 * the film, with the system captions set as text.
 */
export default function HeroSequence() {
  const stage = useRef<HTMLDivElement>(null);
  const fwdRef = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(false);
  const [failed, setFailed] = useState(false);
  const [idx, setIdx] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [seen, setSeen] = useState(false);
  const api = useRef<{ goTo: (i: number) => void; step: (d: number) => void; seen: () => void } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    if (reduced || failed) return;
    const st = stage.current!, vid = fwdRef.current as Vid;
    let dead = false;
    let pos = -1; // index of the resting point we are at (or heading to)
    let moving = false;
    let token = 0; // bumped to cancel a move in progress (a dot was clicked)
    let scrolled = false; // the visitor has scrolled at least once: shorter rests
    // recent scroll pushes [time, px]: their speed drives the film's speed
    const pushes: [number, number][] = [];
    let lastPush = -1e9;
    function push(px: number) {
      const now = performance.now();
      pushes.push([now, px]);
      lastPush = now;
      scrolled = true;
    }
    /** scroll speed over the last 250 ms, px/s */
    function velocity() {
      const now = performance.now();
      while (pushes.length && now - pushes[0][0] > 250) pushes.shift();
      let sum = 0;
      for (const q of pushes) sum += q[1];
      return sum / 0.25;
    }
    // the film's speed follows the scroll in a few coarse steps. Mid-move it only speeds up, at most
    // once every 800 ms: each change of playback rate costs Safari a hitch
    const wanted = () => {
      const r = RATE + velocity() / PX_PER_RATE;
      let best = RATES[0];
      for (const x of RATES) if (r >= x - 0.25) best = x;
      return best;
    };
    let rateAt = 0, rater = 0;
    function rateLoop() {
      const now = performance.now();
      if (now - rateAt >= 800) {
        const want = wanted();
        if (want > vid.playbackRate + 0.01) {
          vid.playbackRate = want;
          rateAt = now;
        }
      }
      rater = window.setTimeout(rateLoop, 100);
    }
    // the film must never hold the page while it is stuck (a stall, a browser that will not play):
    // after two stalls the page stops waiting for it
    let stalls = 0, lastMove = 0;
    // seen to the end before (or skipped): open on the end card and never hold the page
    let hold = true;
    let seenBefore = false;
    try {
      seenBefore = Date.now() - Number(localStorage.getItem(SEEN_KEY) || 0) < SEEN_FOR;
    } catch {
      /* storage blocked */
    }
    if (seenBefore) {
      hold = false;
      setSeen(true);
    }
    const markSeen = () => {
      hold = false;
      try {
        localStorage.setItem(SEEN_KEY, String(Date.now()));
      } catch {
        /* storage blocked */
      }
    };
    let D = 24;

    // pick the film: the portrait cut on phones, otherwise by the pixels the frame covers
    const portrait = innerHeight > innerWidth;
    setMobile(portrait);
    const need = Math.max(innerWidth, (innerHeight * 16) / 9) * Math.min(devicePixelRatio || 1, 3);
    const res = portrait ? "m" : need <= 1400 ? "720" : "1440";
    const stops = portrait ? MOBILE_STOPS : STOPS;
    let codec: "" | "-hevc" = "";

    // ── layout. Portrait cut: plain "cover". Landscape: "cover", but never cropping more than a small
    // margin at the sides (captions and the 01–04 indicator sit near the frame's edges); any band left
    // above and below takes the colour of the frame's top edge.
    const probe = document.createElement("canvas");
    probe.width = 8;
    probe.height = 1;
    const pctx = probe.getContext("2d", { willReadFrequently: true })!;
    let letterbox = false;
    function layout() {
      const w = st.clientWidth, h = st.clientHeight;
      if (portrait) {
        Object.assign(vid.style, { width: "100%", height: "100%", left: "0px", top: "0px", objectFit: "cover" });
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
    /** play from where it is until time `to`, then pause. Frame-accurate via requestVideoFrameCallback
     *  where it runs; timeupdate and a timer back it up. Ends early (false) when `token` changes. */
    let stalled = false;
    /** play until time `to`; there, pause unless `through` says the film goes straight on (no stop-start) */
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
      const target = pos + 1;
      pos = target;
      setIdx(target);
      startSampler();
      const want = wanted();
      if (vid.paused || Math.abs(vid.playbackRate - want) > 0.01) {
        if (vid.playbackRate !== want) vid.playbackRate = want;
        rateAt = performance.now();
      }
      rateLoop();
      // while the visitor scrolls, the film runs on through the resting point without stopping
      const ok = await playTo(stops[target], () => target < LAST && performance.now() - lastPush < 450);
      clearTimeout(rater);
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
      // reached the end card: a scroll still under way (trackpad momentum) must not carry past it, but
      // only briefly; from now on the page is not held
      if (pos >= LAST && ok) {
        releaseUntil = performance.now() + 600;
        markSeen();
      }
    }
    /** a dot: cut to that system straight away (a short fade), whatever the film is doing */
    async function jumpTo(i: number) {
      if (pos < 0 || dead) return;
      token++;
      clearTimeout(autoTimer);
      vid.pause();
      pos = i;
      setIdx(i);
      st.classList.add("cut");
      await sleep(160);
      while (moving) await sleep(16); // the cancelled move unwinds
      await seek(stops[i]);
      sample();
      st.classList.remove("cut");
      scheduleNext();
    }

    // ── autoplay: the film moves on by itself, resting a moment on each system so its labels can be
    // read, and stops on the end card. It pauses while the hero is out of view.
    /** is the film downloaded from where it is up to time t? */
    function bufferedTo(t: number) {
      const b = vid.buffered, now = vid.currentTime;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= now + 0.1 && b.end(i) >= Math.min(t, D - 0.1)) return true;
      return false;
    }
    let autoTimer = 0, visible = true, waited = 0;
    /** the rest before the next move: none while the visitor is scrolling, short once they have */
    function rest() {
      if (performance.now() - lastPush < 400 || !vid.paused) return 0;
      return scrolled ? HOLD_AFTER_SCROLL : (HOLD[pos] ?? 2600);
    }
    function scheduleNext(delay = rest()) {
      clearTimeout(autoTimer);
      if (dead || pos < 0 || pos >= LAST || !visible) return;
      autoTimer = window.setTimeout(async () => {
        if (dead || !visible) return;
        if (moving) return scheduleNext(120);
        if (!vid.paused) {
          // ran on through the resting point: carry straight on
          waited = 0;
          await advance();
          return scheduleNext();
        }
        // on a slow connection, wait until the next part has loaded so the film never freezes mid-way
        // (give up waiting after ~8 s: some browsers stop buffering ahead of a paused video)
        // (a visitor who is scrolling waits at most 1.5 s: the page is held meanwhile)
        if (!bufferedTo(stops[pos + 1] + 0.3) && waited < (performance.now() - lastPush < 600 ? 1500 : 8000)) {
          waited += 150;
          return scheduleNext(150);
        }
        waited = 0;
        await advance();
        scheduleNext();
      }, delay);
    }
    api.current = { goTo: jumpTo, step: (d: number) => jumpTo(Math.max(0, Math.min(LAST, pos + d))), seen: markSeen };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.intersectionRatio > 0.35;
        if (visible) scheduleNext();
        else clearTimeout(autoTimer);
      },
      { threshold: [0, 0.35, 0.7] },
    );
    io.observe(st);

    // ── the page waits for the film: while the hero is at the top and the film has not reached the
    // end card, scrolling down does not move the page; it drives the film instead, faster the faster
    // the scroll. This holds from the first moment, also while the film is still loading (up to
    // LOAD_HOLD_MAX), so nobody scrolls past it unseen. After the end card the page scrolls as usual.
    // ("გამოტოვება" skips straight down.)
    let loadHoldFrom = 0;
    const engaged = () => window.scrollY < 4 && visible && stalls < 2 && hold;
    function downIntent(e: Event, px: number) {
      const now = performance.now();
      if (pos >= LAST && !moving) {
        if (now < releaseUntil) e.preventDefault();
        return;
      }
      if (pos < 0) {
        // still loading: hold the page, but not forever
        if (!loadHoldFrom) loadHoldFrom = now;
        if (now - loadHoldFrom > LOAD_HOLD_MAX) return;
      }
      // the film is not moving although it should: let the page go rather than freeze it
      if (moving && now - lastMove > 1200) return;
      e.preventDefault();
      push(px);
      if (pos >= 0 && !moving) scheduleNext(0);
    }
    function onWheel(e: WheelEvent) {
      if (!hold && performance.now() < releaseUntil && e.deltaY > 0 && window.scrollY < 4) return e.preventDefault();
      if (engaged() && !e.ctrlKey && e.deltaY > 0) downIntent(e, e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1));
    }
    let y0 = 0;
    let yLast = 0;
    const onTouchStart = (e: TouchEvent) => (y0 = yLast = e.touches[0].clientY);
    function onTouchMove(e: TouchEvent) {
      const y = e.touches[0].clientY;
      // a finger moves fewer pixels than a wheel for the same intent: weigh it up
      if (engaged() && y0 - y > 6) downIntent(e, Math.max(0, yLast - y) * 2.5);
      yLast = y;
    }
    function onKey(e: KeyboardEvent) {
      if (!engaged() || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,button,a,[contenteditable]")) return;
      if (e.key === "ArrowDown") downIntent(e, 160);
      else if (e.key === "PageDown" || (e.key === " " && !e.shiftKey)) downIntent(e, 500);
    }
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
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
      if (res !== "720") codec = await pickCodec(portrait ? 1080 : 2560, portrait ? 2160 : 1440);
      if (dead) return;
      vid.src = `/hero/hero-${res}${codec}.mp4?v=${V}`;
      vid.load();
      await ready();
      if (dead) return;
      if (isFinite(vid.duration)) D = vid.duration;
      layout();
      // open on the intro's resting frame (the end card if seen before): the poster shows the same
      // frame, so the switch is invisible
      const first = seenBefore ? stops[LAST] : stops[0];
      await seek(first);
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
      if (Math.abs(vid.currentTime - first) > 0.05) await seek(first);
      pos = seenBefore ? LAST : 0;
      setIdx(pos);
      st.classList.add("ready"); // the film now shows the poster's frame: drop the poster
      st.style.setProperty("--load", "1");
      sample();
      // starts only while the hero is in view (see the observer): a visitor who scrolled on before the
      // film loaded sees it from the start when they come back
      // a visitor who already scrolled while it loaded: go at once
      scheduleNext(performance.now() - lastPush < 1500 ? 0 : undefined);
    })();

    return () => {
      dead = true;
      token++;
      api.current = null;
      ro.disconnect();
      io.disconnect();
      clearTimeout(sampler);
      clearTimeout(autoTimer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
      vid.removeEventListener("error", onErr);
      vid.removeEventListener("progress", onProgress);
      clearTimeout(rater);
      vid.pause();
    };
  }, [reduced, failed]);

  const skip = useCallback(() => {
    api.current?.seen();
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
          <source media="(orientation: portrait)" srcSet={`/hero/poster-m-${seen ? "last" : "first"}.jpg?v=${V}`} />
          <img className="hero-poster" src={`/hero/poster-${seen ? "last" : "first"}.jpg?v=${V}`} alt="" fetchPriority="high" />
        </picture>
        <video ref={fwdRef} muted playsInline preload="auto" disableRemotePlayback aria-hidden tabIndex={-1} />
        {mobile &&
          CAPS.map(
            (c, i) =>
              c && (
                <div key={i} className={`hero-cap${c.dark ? " dark" : ""}${(i === idx || (i === 0 && idx < 0 && !seen)) && !busy ? " on" : ""}`} aria-hidden={i !== Math.max(0, idx)}>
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
              გამოტოვება
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
