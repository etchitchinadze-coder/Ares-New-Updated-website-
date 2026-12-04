// Replaces the first slogan line on the hero end card, which is baked into the video,
//   „თქვენი საიმედო პარტნიორი“ → „თქვენი საიმედო საინჟინრო პარტნიორი“
// in public/hero/d (and the last-frame poster).
// Run it once, right after `npm run frames`. It refuses to run twice.
//
// The end card fades in over the 3D scene (frames ~337–347), so the change is applied as a signed
// difference (new card − old card) scaled by the card's opacity in each frame. The fade therefore
// stays exactly as it was in the video.
import fs from "node:fs";
import sharp from "sharp";
import { ImageResponse } from "next/og.js";

const OLD = "თქვენი საიმედო პარტნიორი";
const NEW = "თქვენი საიმედო საინჟინრო პარტნიორი";
const SIZE = 41.7; // matches the video's Nino line exactly (measured: 562×31 px at 1600×900)
const TOP = 399; // canvas offset so the rendered glyph tops land on y=438 like the video's
const W = 1600, H = 900, COUNT = 360;
const CLEAR = { x0: 500, x1: 1100, y0: 430, y1: 477 }; // old line 1 (line 2 starts at y≈487)

const font = fs.readFileSync("src/fonts/nino-bold.otf");
async function renderLine(text) {
  const res = new ImageResponse(
    { type: "div", props: { style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: "Nino", fontSize: SIZE }, children: text } },
    { width: W, height: 120, fonts: [{ name: "Nino", data: font, weight: 700, style: "normal" }] },
  );
  // white text on black, as greyscale coverage
  return sharp(Buffer.from(await res.arrayBuffer())).flatten({ background: "#000" }).greyscale().raw().toBuffer();
}
const rgb = (f) => sharp(f).removeAlpha().raw().toBuffer();
const pad = (i) => String(i).padStart(3, "0");

const oldCard = await rgb(`public/hero/d/${COUNT - 1}.webp`);
const [oldLine, newLine] = [await renderLine(OLD), await renderLine(NEW)];

// guard: the old text must still be there
let diffOld = 0, diffNew = 0;
for (let y = TOP; y < TOP + 120; y++)
  for (let x = 0; x < W; x++) {
    if (y >= 487) continue; // line 2
    const v = oldCard[(y * W + x) * 3];
    diffOld += Math.abs(v - oldLine[(y - TOP) * W + x]);
    diffNew += Math.abs(v - newLine[(y - TOP) * W + x]);
  }
if (diffNew <= diffOld) {
  console.log("end card already shows the new line: nothing done.");
  process.exit(0);
}

// signed delta, full frame (non-zero only around line 1)
const D = new Int16Array(W * H * 3);
for (let y = TOP; y < TOP + 120; y++)
  for (let x = 0; x < W; x++) {
    const inClear = y >= CLEAR.y0 && y < CLEAR.y1 && x >= CLEAR.x0 && x < CLEAR.x1;
    const base = (y * W + x) * 3;
    const nv = newLine[(y - TOP) * W + x];
    for (let c = 0; c < 3; c++) {
      const o = oldCard[base + c];
      const cleared = inClear ? 0 : o;
      D[base + c] = Math.max(cleared, nv) - o;
    }
  }

// card opacity per frame from how close the card area is to the final frame
const box = { left: 330, top: 300, width: 940, height: 300 };
const refBox = await sharp(`public/hero/d/${COUNT - 1}.webp`).extract(box).greyscale().raw().toBuffer();
async function dist(i) {
  const b = await sharp(`public/hero/d/${pad(i)}.webp`).extract(box).greyscale().raw().toBuffer();
  let d = 0;
  for (let k = 0; k < b.length; k++) d += Math.abs(b[k] - refBox[k]);
  return d / b.length;
}
const d0 = ((await dist(330)) + (await dist(334))) / 2;
const tv = [];
for (let i = 330; i < COUNT; i++) {
  let t = 1 - (await dist(i)) / d0;
  t = t < 0.04 ? 0 : t > 0.97 ? 1 : t;
  tv[i] = t;
}

// desktop frames
for (let i = 330; i < COUNT; i++) {
  if (!tv[i]) continue;
  const f = `public/hero/d/${pad(i)}.webp`;
  const px = await rgb(f);
  for (let k = 0; k < px.length; k++) if (D[k]) px[k] = Math.max(0, Math.min(255, px[k] + tv[i] * D[k]));
  const img = sharp(px, { raw: { width: W, height: H, channels: 3 } });
  await img.clone().webp({ quality: 72 }).toFile(f + ".tmp");
  fs.renameSync(f + ".tmp", f);
  if (i === COUNT - 1) await img.clone().jpeg({ quality: 78, mozjpeg: true }).toFile("public/hero/poster-d-last.jpg");
}

console.log("end card patched:", tv.map((t, i) => (t ? `${i}:${t.toFixed(2)}` : "")).filter(Boolean).join(" "));
