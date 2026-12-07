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
const RATE = 1.15; // playback speed between stops
/** How long the film rests on each point before moving on (ms): intro, the four systems, the combined model. */
const HOLD = [2200, 2600, 2600, 2600, 2600, 2400];

type Vid = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };

/**
 * Hero film, played system by system on its own: it rests on each system for a moment (HOLD), then
 * plays on, and stops on the end card. Until then the page waits: scrolling down makes the film go
 * on faster instead of moving the page. The dots cut straight to a system; the film carries on
 * from there. Portrait screens (phones) play their own 1080×2160 cut of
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
  const api = useRef<{ goTo: (i: number) => void; step: (d: number) => void } | null>(null);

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
    let fast = false; // the visitor scrolled: shorter rests, quicker moves, then the page is theirs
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
      const loop = () => {
        sample();
        sampler = requestAnimationFrame(loop);
      };
      sampler = requestAnimationFrame(loop);
    };
    const stopSampler = () => {
      cancelAnimationFrame(sampler);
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
        vid.addEventListener("seeked", () => resolve(), { once: true });
        vid.currentTime = t;
      });
    /** play from where it is until time `to`, then pause. Frame-accurate via requestVideoFrameCallback
     *  where it runs; timeupdate and a timer back it up. Ends early (false) when `token` changes. */
    const playTo = (to: number, rate: number) =>
      new Promise<boolean>((resolve) => {
        const my = token;
        let done = false, timer = 0;
        const half = (0.5 / 30) * rate;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          vid.pause();
          clearTimeout(timer);
          vid.removeEventListener("timeupdate", check);
          vid.removeEventListener("ended", check);
          resolve(ok);
        };
        function check() {
          if (done) return;
          if (dead || my !== token) return finish(false);
          if (vid.currentTime >= to - half || vid.ended) return finish(true);
          if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(check);
          clearTimeout(timer);
          timer = window.setTimeout(check, Math.max(16, ((to - vid.currentTime) / rate) * 1000 - 8));
        }
        vid.addEventListener("timeupdate", check);
        vid.addEventListener("ended", check);
        vid.playbackRate = rate;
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
      const ok = await playTo(stops[target], fast ? RATE * 1.6 : RATE);
      stopSampler();
      if (!ok && !dead && vid.error) setFailed(true);
      moving = false;
      setBusy(false);
      // reached the end card: a scroll still under way (trackpad momentum) must not carry past it
      if (pos >= LAST) releaseUntil = performance.now() + 500;
    }
    /** a dot: cut to that system straight away (a short fade), whatever the film is doing */
    async function jumpTo(i: number) {
      if (pos < 0 || dead) return;
      token++;
      clearTimeout(autoTimer);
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
    function scheduleNext(delay = fast ? 700 : (HOLD[pos] ?? 2600)) {
      clearTimeout(autoTimer);
      if (dead || pos < 0 || pos >= LAST || !visible) return;
      autoTimer = window.setTimeout(async () => {
        if (dead || !visible) return;
        if (moving) return scheduleNext(200);
        // on a slow connection, wait until the next part has loaded so the film never freezes mid-way
        // (give up waiting after ~8 s: some browsers stop buffering ahead of a paused video)
        if (!bufferedTo(stops[pos + 1] + 0.3) && waited < 8000) {
          waited += 300;
          return scheduleNext(300);
        }
        waited = 0;
        await advance();
        scheduleNext();
      }, delay);
    }
    api.current = { goTo: jumpTo, step: (d: number) => jumpTo(Math.max(0, Math.min(LAST, pos + d))) };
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
    // end card, scrolling down does not move the page; it makes the film go on faster instead. After
    // the end card the page scrolls as usual. ("გამოტოვება" skips straight down.)
    const engaged = () => window.scrollY < 4 && pos >= 0 && visible;
    function downIntent(e: Event) {
      const now = performance.now();
      if (pos >= LAST && !moving) {
        if (now < releaseUntil) {
          releaseUntil = now + 250;
          e.preventDefault();
        }
        return;
      }
      e.preventDefault();
      if (!fast) {
        fast = true;
        if (!moving) scheduleNext(120);
      }
    }
    function onWheel(e: WheelEvent) {
      if (engaged() && !e.ctrlKey && e.deltaY > 0) downIntent(e);
    }
    let y0 = 0;
    const onTouchStart = (e: TouchEvent) => (y0 = e.touches[0].clientY);
    function onTouchMove(e: TouchEvent) {
      if (engaged() && y0 - e.touches[0].clientY > 6) downIntent(e);
    }
    function onKey(e: KeyboardEvent) {
      if (!engaged() || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest("input,textarea,select,button,a,[contenteditable]")) return;
      if (["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey)) downIntent(e);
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

    (async () => {
      if (res !== "720") codec = await pickCodec(portrait ? 1080 : 2560, portrait ? 2160 : 1440);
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
      st.classList.add("ready"); // the film now shows the poster's frame: drop the poster
      sample();
      // starts only while the hero is in view (see the observer): a visitor who scrolled on before the
      // film loaded sees it from the start when they come back
      scheduleNext();
    })();

    return () => {
      dead = true;
      token++;
      api.current = null;
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(sampler);
      clearTimeout(autoTimer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
      vid.removeEventListener("error", onErr);
      vid.pause();
    };
  }, [reduced, failed]);

  const skip = useCallback(() => {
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
        {mobile &&
          CAPS.map(
            (c, i) =>
              c && (
                <div key={i} className={`hero-cap${c.dark ? " dark" : ""}${(i === idx || (i === 0 && idx < 0)) && !busy ? " on" : ""}`} aria-hidden={i !== Math.max(0, idx)}>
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
          <button type="button" className="hero-skip" onClick={skip}>
            გამოტოვება
          </button>
        </div>
      </div>
    </section>
  );
}
