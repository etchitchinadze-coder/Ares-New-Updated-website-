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
 * plays on, and stops on the end card. It never holds the page's scroll. The dots jump to a system
 * (backwards via a reversed copy of the film), and the film carries on from there. Portrait screens (phones) play their own 1080×2160 cut of
 * the film, with the system captions set as text.
 */
export default function HeroSequence() {
  const stage = useRef<HTMLDivElement>(null);
  const fwdRef = useRef<HTMLVideoElement>(null);
  const revRef = useRef<HTMLVideoElement>(null);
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
    const st = stage.current!, fwd = fwdRef.current as Vid, rev = revRef.current as Vid;
    let dead = false;
    let pos = -1; // index of the resting point we are at (or heading to)
    let moving = false;
    let active: Vid = fwd;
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
        for (const v of [fwd, rev]) Object.assign(v.style, { width: "100%", height: "100%", left: "0px", top: "0px", objectFit: "cover" });
        return;
      }
      const iw = 1600, ih = 900, safe = 40;
      const s = Math.min(Math.max(w / iw, h / ih), w / (iw - 2 * safe));
      const dw = iw * s, dh = ih * s, dx = (w - dw) / 2, dy = (h - dh) / 2;
      for (const v of [fwd, rev]) Object.assign(v.style, { width: `${dw}px`, height: `${dh}px`, left: `${dx}px`, top: `${dy}px` });
      letterbox = dy > 0.5;
      sample();
    }
    function sample() {
      if (!letterbox || active.readyState < 2) return;
      try {
        pctx.drawImage(active, 0, 0, active.videoWidth, 2, 0, 0, 8, 1);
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

    const show = (v: Vid) => {
      active = v;
      fwd.style.visibility = v === fwd ? "visible" : "hidden";
      rev.style.visibility = v === rev ? "visible" : "hidden";
    };
    const ready = (v: Vid) =>
      new Promise<void>((resolve) => {
        if (v.readyState >= 2) return resolve();
        v.addEventListener("loadeddata", () => resolve(), { once: true });
      });
    const seek = (v: Vid, t: number) =>
      new Promise<void>((resolve) => {
        if (Math.abs(v.currentTime - t) < 0.01) return resolve();
        v.addEventListener("seeked", () => resolve(), { once: true });
        v.currentTime = t;
      });
    /** play v from where it is until time `to`, then pause. Frame-accurate via requestVideoFrameCallback
     *  where it runs; timeupdate and a timer back it up (both keep working in background tabs). */
    const playTo = (v: Vid, to: number, rate: number) =>
      new Promise<boolean>((resolve) => {
        let done = false, timer = 0;
        const half = (0.5 / 30) * rate;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          v.pause();
          clearTimeout(timer);
          v.removeEventListener("timeupdate", check);
          v.removeEventListener("ended", check);
          resolve(ok);
        };
        function check() {
          if (done) return;
          if (dead) return finish(false);
          if (v.currentTime >= to - half || v.ended) return finish(true);
          if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(check);
          clearTimeout(timer);
          timer = window.setTimeout(check, Math.max(16, ((to - v.currentTime) / rate) * 1000 - 8));
        }
        v.addEventListener("timeupdate", check);
        v.addEventListener("ended", check);
        v.playbackRate = rate;
        v.play().then(check, () => finish(false));
      });

    async function goTo(target: number) {
      target = Math.max(0, Math.min(LAST, target));
      if (moving || pos < 0 || target === pos) return;
      moving = true;
      setBusy(true);
      const from = pos;
      pos = target;
      setIdx(target);
      const rate = RATE * Math.min(3, Math.max(1, Math.abs(target - Math.max(0, from))));
      startSampler();
      let ok = true;
      if (target > from) {
        if (active === rev) {
          await seek(fwd, D - rev.currentTime);
          show(fwd);
        }
        ok = await playTo(fwd, stops[target], rate);
      } else {
        const t = D - fwd.currentTime;
        loadRev();
        if (rev.readyState >= 2 || (await Promise.race([ready(rev).then(() => true), new Promise((r) => setTimeout(() => r(false), 1500))]))) {
          if (active === fwd) {
            await seek(rev, t);
            show(rev);
          }
          ok = await playTo(rev, D - stops[target], rate);
        } else {
          // reversed film not loaded yet (slow connection): jump back instead
          await seek(fwd, stops[target]);
        }
      }
      stopSampler();
      if (!ok && !dead && fwd.error) setFailed(true);
      moving = false;
      setBusy(false);
    }

    // ── autoplay: the film moves on by itself, resting a moment on each system so its labels can be
    // read, and stops on the end card. The page scrolls normally the whole time; the film pauses
    // while the hero is out of view and carries on when it comes back.
    // the reversed film (only needed for the dots, going back) loads after the main film, so it
    // never takes bandwidth from it
    let revLoaded = false;
    function loadRev() {
      if (revLoaded || dead || pos < 0) return;
      revLoaded = true;
      rev.src = `/hero/hero-${res}-rev${codec}.mp4?v=${V}`;
      rev.load();
    }
    /** is the film downloaded from where it is up to time t? */
    function bufferedTo(t: number) {
      const b = fwd.buffered, now = fwd.currentTime;
      for (let i = 0; i < b.length; i++) if (b.start(i) <= now + 0.1 && b.end(i) >= Math.min(t, D - 0.1)) return true;
      return false;
    }
    const onProgress = () => bufferedTo(D) && loadRev();
    fwd.addEventListener("progress", onProgress);

    let autoTimer = 0, visible = true, waited = 0;
    function scheduleNext(delay = HOLD[pos] ?? 2600) {
      clearTimeout(autoTimer);
      if (dead || pos < 0 || pos >= LAST || !visible) return;
      autoTimer = window.setTimeout(async () => {
        if (dead || !visible) return;
        if (moving) return scheduleNext(300);
        // on a slow connection, wait until the next part has loaded so the film never freezes mid-way
        // (give up waiting after ~8 s: some browsers stop buffering ahead of a paused video)
        if (!bufferedTo(stops[pos + 1] + 0.3) && waited < 8000) {
          waited += 300;
          return scheduleNext(300);
        }
        waited = 0;
        await goTo(pos + 1);
        scheduleNext();
      }, delay);
    }
    const jump = async (i: number) => {
      clearTimeout(autoTimer);
      await goTo(i);
      scheduleNext();
    };
    api.current = { goTo: jump, step: (d: number) => jump((pos < 0 ? 0 : pos) + d) };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.intersectionRatio > 0.35;
        if (visible) scheduleNext();
        else clearTimeout(autoTimer);
      },
      { threshold: [0, 0.35, 0.7] },
    );
    io.observe(st);

    const ro = new ResizeObserver(layout);
    ro.observe(st);
    layout();
    show(fwd);
    const onErr = () => {
      if (dead) return;
      // a newer codec that claimed support but fails to decode: fall back to H.264 once
      if (codec && pos < 0) {
        codec = "";
        fwd.src = `/hero/hero-${res}.mp4?v=${V}`;
        fwd.load();
        return;
      }
      console.warn("[hero] video error", fwd.error);
      setFailed(true);
    };
    fwd.addEventListener("error", onErr);

    (async () => {
      if (res !== "720") codec = await pickCodec(portrait ? 1080 : 2560, portrait ? 2160 : 1440);
      if (dead) return;
      fwd.src = `/hero/hero-${res}${codec}.mp4?v=${V}`;
      fwd.load();
      await ready(fwd);
      if (dead) return;
      if (isFinite(fwd.duration)) D = fwd.duration;
      layout();
      {
        // open on the intro's resting frame: the poster shows the same frame, so the switch is invisible
        await seek(fwd, stops[0]);
        if (dead) return;
        // autoplay check (refused e.g. in low-power mode): fall back to the static picture
        const ok = await fwd.play().then(
          () => (fwd.pause(), true),
          () => false,
        );
        if (dead) return;
        if (!ok) {
          setFailed(true);
          return;
        }
        if (Math.abs(fwd.currentTime - stops[0]) > 0.05) await seek(fwd, stops[0]);
        pos = 0;
        setIdx(0);
      }
      st.classList.add("ready"); // the film now shows the poster's frame: drop the poster (letterbox bands take the frame's colour)
      sample();
      onProgress();
      // starts only while the hero is in view (see the observer): a visitor who scrolled on before the
      // film loaded sees it from the start when they come back
      scheduleNext();
    })();

    return () => {
      dead = true;
      api.current = null;
      ro.disconnect();
      cancelAnimationFrame(sampler);
      clearTimeout(autoTimer);
      io.disconnect();
      fwd.removeEventListener("error", onErr);
      fwd.removeEventListener("progress", onProgress);
      fwd.pause();
      rev.pause();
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
        <video ref={revRef} muted playsInline preload="none" disableRemotePlayback aria-hidden tabIndex={-1} />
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
                  disabled={busy}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
