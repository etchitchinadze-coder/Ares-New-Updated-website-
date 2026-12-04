// Builds the portrait (phone) hero sequence from the 16:9 4K source.
// A plain centre crop would cut the captions and the end card, so every portrait frame is composed:
//   1. a blurred cover copy of the frame as background (keeps colour fields and wipes full-bleed),
//   2. the 3D scene (right part of the frame) at the top, with any caption text removed from it,
//   3. the caption text of the current phase (intro / system / finale), enlarged, below the scene,
//      keeping only text pixels so no part of the building is repeated,
//   4. for the closing frames, a crossfade into the centred end card fitted to the phone width.
// Usage: npm run frames:mobile -- [video]      (ONLY=0,120,359 to render a few frames for checking)
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const FRAMES = 360;
const src = process.argv[2] ?? "ares-v2-assets/source/ARES_MEP_4_sistema_branded_4K.mp4";
const W = 900, H = 1600;
const SW = 2400, SH = 1350, S = SW / 1600; // regions below are written in 1600×900 space
const END_START = 334, END_FULL = 344;

// Caption regions per phase, with frame windows [fadeInStart, fullFrom, fullTo, fadeOutEnd]
const PHASES = [
  { name: "intro", win: [-1, 0, 40, 50], r: { x: 30, y: 250, w: 620, h: 380 }, scale: 1.25, x: 30, y: 860 },
  { name: "system", win: [40, 50, 296, 306], r: { x: 30, y: 440, w: 410, h: 385 }, scale: 1.55, x: 30, y: 830 },
  { name: "finale", win: [296, 306, 340, 345], r: { x: 50, y: 722, w: 700, h: 120 }, scale: 1.22, x: 25, y: 1170, near: [110, 55] },
];
const scene = { r: { x: 330, y: 130, w: 1270, h: 770 }, w: 900, h: 546, x: 0, y: 250 };
const indicator = { r: { x: 1228, y: 40, w: 324, h: 58 }, w: 405, h: 72, x: 470, y: 168 };
const card = { r: { x: 300, y: 290, w: 1000, h: 320 }, w: 860, h: 275, x: 20, y: 640 };

const R = (r) => {
  const left = Math.round(r.x * S), top = Math.round(r.y * S);
  const right = Math.min(SW, Math.round((r.x + r.w) * S)), bottom = Math.min(SH, Math.round((r.y + r.h) * S));
  return { left, top, width: right - left, height: bottom - top };
};
const clamp = (v) => Math.max(0, Math.min(1, v));
const ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const weight = ([a, b, c, d], i) => (i < b ? clamp((i - a) / (b - a)) : i <= c ? 1 : clamp((d - i) / (d - c)));

function feather(w, h, f) {
  const a = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 1;
      if (f.l) v = Math.min(v, x / f.l);
      if (f.r) v = Math.min(v, (w - 1 - x) / f.r);
      if (f.t) v = Math.min(v, y / f.t);
      if (f.b) v = Math.min(v, (h - 1 - y) / f.b);
      a[y * w + x] = clamp(v);
    }
  return a;
}

function over(dst, src, w, h, ox, oy, alpha, k = 1) {
  for (let y = 0; y < h; y++) {
    const dy = oy + y;
    if (dy < 0 || dy >= H) continue;
    for (let x = 0; x < w; x++) {
      const dx = ox + x;
      if (dx < 0 || dx >= W) continue;
      const a = alpha[y * w + x] * k;
      if (a <= 0) continue;
      const si = (y * w + x) * 3, di = (dy * W + dx) * 3;
      dst[di] += (src[si] - dst[di]) * a;
      dst[di + 1] += (src[si + 1] - dst[di + 1]) * a;
      dst[di + 2] += (src[si + 2] - dst[di + 2]) * a;
    }
  }
}

// Text mask over the whole working frame, limited to the caption regions of the active phases.
async function textMask(raw, i) {
  const blur = await sharp(raw, { raw: { width: SW, height: SH, channels: 3 } }).blur(16).raw().toBuffer();
  const m = Buffer.alloc(SW * SH);
  for (const p of PHASES) {
    if (weight(p.win, i) <= 0) continue;
    const { left, top, width, height } = R(p.r);
    const a0 = new Float32Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const k = ((top + y) * SW + left + x) * 3;
        const r = raw[k], g = raw[k + 1], b = raw[k + 2];
        const near = Math.min(
          Math.max(255 - r, 255 - g, 255 - b),
          Math.max(r, g, b),
          Math.max(Math.abs(r - 240), Math.abs(g - 83), Math.abs(b - 47)),
        );
        const diff = Math.max(Math.abs(r - blur[k]), Math.abs(g - blur[k + 1]), Math.abs(b - blur[k + 2]));
        const [n0, n1] = p.near ?? [75, 25];
        a0[y * width + x] = ss(n0, n1, near) * ss(28, 70, diff);
      }
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let v = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < height && xx >= 0 && xx < width) v = Math.max(v, a0[yy * width + xx]);
          }
        const k = (top + y) * SW + left + x;
        m[k] = Math.max(m[k], Math.round(v * 255));
      }
  }
  return m;
}

async function cut(raw, channels, r, w, h) {
  let s = sharp(raw, { raw: { width: SW, height: SH, channels } }).extract(R(r)).resize(w, h);
  if (channels === 1) s = s.extractChannel(0); // sharp would otherwise return 3 channels
  return s.raw().toBuffer();
}
const mix = (a, b, t) => (t <= 0 ? a : t >= 1 ? b : Float32Array.from(a, (v, k) => v + (b[k] - v) * t));
const toAlpha = (buf, f) => Float32Array.from(buf, (v, k) => (v / 255) * (f ? f[k] : 1));

const aScene = feather(scene.w, scene.h, { t: 60, b: 150, l: 260 });
// During the intro the caption sits over the scene's left part and fades in dim, so the colour-based
// text mask misses it: hide that corner of the scene outright while the intro caption is on screen.
const aSceneIntro = Float32Array.from(aScene, (v, k) => {
  const x = k % scene.w, y = Math.floor(k / scene.w);
  return v * Math.max(ss(245, 310, x), ss(370, 420, y));
});
const aInd = feather(indicator.w, indicator.h, { l: 8, r: 8, t: 8, b: 8 });
const aCard = feather(card.w, card.h, { l: 10, r: 10, t: 10, b: 10 });

const tmp = mkdtempSync(path.join(tmpdir(), "ares-mob-"));
execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-i", src, "-vf", `fps=${FRAMES / 24},scale=${SW}:${SH}`, "-frames:v", String(FRAMES), "-q:v", "2", path.join(tmp, "%03d.jpg")], { stdio: "inherit" });
const files = readdirSync(tmp).filter((f) => f.endsWith(".jpg")).sort();

const outDir = "public/hero/m";
const only = process.env.ONLY ? process.env.ONLY.split(",").map(Number) : null;
if (!only) rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

async function compose(i) {
  const f = path.join(tmp, files[i]);
  const raw = await sharp(f).raw().toBuffer();
  const t = clamp((i - END_START) / (END_FULL - END_START));
  let A = null, B = null;
  if (t < 1) {
    A = await sharp(f).resize(W, H, { fit: "cover" }).blur(40).raw().toBuffer();
    // dark scenes: dim the blurred backdrop so grey captions stay legible
    let sum = 0;
    for (let k = 0; k < A.length; k += 30) sum += A[k];
    const mean = sum / (A.length / 30);
    if (mean < 70) {
      const dim = 0.35 + (0.65 * mean) / 70 * 0.5;
      for (let k = 0; k < A.length; k++) A[k] *= dim;
    }
    const mask = await textMask(raw, i);
    const inv = Buffer.from(mask.map((v) => 255 - v));
    // scene without caption text
    over(A, await cut(raw, 3, scene.r, scene.w, scene.h), scene.w, scene.h, scene.x, scene.y,
      toAlpha(await cut(inv, 1, scene.r, scene.w, scene.h), mix(aScene, aSceneIntro, weight(PHASES[0].win, i))));
    over(A, await cut(raw, 3, indicator.r, indicator.w, indicator.h), indicator.w, indicator.h, indicator.x, indicator.y, aInd);
    // caption text of the active phase(s), enlarged
    for (const p of PHASES) {
      const k = weight(p.win, i);
      if (k <= 0) continue;
      const w = Math.round(p.r.w * p.scale), h = Math.round(p.r.h * p.scale);
      over(A, await cut(raw, 3, p.r, w, h), w, h, p.x, p.y, toAlpha(await cut(mask, 1, p.r, w, h)), k);
    }
  }
  if (t > 0) {
    B = Buffer.alloc(W * H * 3, 0);
    over(B, await cut(raw, 3, card.r, card.w, card.h), card.w, card.h, card.x, card.y, aCard);
    over(B, await cut(raw, 3, { x: 0, y: 888, w: 1600, h: 12 }, W, 16), W, 16, 0, H - 16, new Float32Array(W * 16).fill(1));
  }
  let out = A ?? B;
  if (A && B) {
    out = Buffer.alloc(W * H * 3);
    for (let k = 0; k < out.length; k++) out[k] = A[k] * (1 - t) + B[k] * t;
  }
  const img = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().webp({ quality: 72 }).toFile(path.join(outDir, String(i).padStart(3, "0") + ".webp"));
  if (i === 0) await img.clone().jpeg({ quality: 78, mozjpeg: true }).toFile("public/hero/poster-m-first.jpg");
  if (i === files.length - 1) await img.clone().jpeg({ quality: 78, mozjpeg: true }).toFile("public/hero/poster-m-last.jpg");
}

const list = only ?? files.map((_, i) => i);
for (let k = 0; k < list.length; k += 6) await Promise.all(list.slice(k, k + 6).map(compose));
rmSync(tmp, { recursive: true, force: true });
console.log(`m: ${list.length} frames → ${outDir}`);
