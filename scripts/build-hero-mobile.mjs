// Builds the phone cut of the hero film: a 2160×2160 square taken pixel for pixel from the 4K source
// (no scaling), following the building with a slow pan between the resting points.
//   node scripts/build-hero-mobile.mjs [path/to/video.mp4]
//
// Output (public/hero/): hero-m[-hevc].mp4, poster-m-first.jpg, poster-m-last.jpg
// The square is wider than a phone screen: the site shows it at full screen height and sweeps across
// it on each system (HeroSequence: PAN), so every label of the film is seen whole without shrinking it.
// Each resting point's square is placed so that all of that system's labels lie inside it and the
// film's own large headlines (set for wide screens, at the left) stay outside; the 01–04 indicator in
// the top right corner is removed (phones get their own captions).
// The cut ends just before the end card (whose wide lettering does not fit a portrait frame): on
// phones the site sets the intro headline, the system names and the end card as text.
// Keep STOPS in step with MOBILE_STOPS in src/components/HeroSequence.tsx.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { encode, run } from "./hero-encode.mjs";

const src = process.argv[2] ?? "ares-v2-assets/source/ARES_MEP_4_sistema_branded_4K.mp4";
const SW = 3840, MW = 2160, MH = 2160, FPS = 30;
const N = 675; // frames 0–674: up to the end card's fade-in at 22.5 s
// resting points (s) and where the square is centred there (fraction of the frame's width)
const STOPS = [1.8, 5.8, 10.4, 14.9, 19.5, 22.1];
const CENTRE = [0.7, 0.57, 0.525, 0.685, 0.575, 0.72];
// the 01–04 indicator, top right of the 4K frame
const NAV = "delogo=x=2930:y=90:w=790:h=160";
const out = "public/hero";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ares-hero-m-"));
const pad = (i) => String(i).padStart(4, "0");

// pan: the square's left edge eases (smoothstep) from one resting point's place to the next
const px = (c) => Math.max(0, Math.min(SW - MW, Math.round(c * SW - MW / 2)));
let x = String(px(CENTRE[0]));
for (let i = 0; i + 1 < STOPS.length; i++) {
  const [a, b] = [STOPS[i], STOPS[i + 1]], d = px(CENTRE[i + 1]) - px(CENTRE[i]);
  if (d) x += `+${d}*(st(0,clip((t-${a})/${b - a},0,1))*0+ld(0)*ld(0)*(3-2*ld(0)))`;
}

fs.mkdirSync(path.join(tmp, "f"));
console.log("cutting frames…");
run(["-i", src, "-vf", `fps=${FPS},${NAV},crop=${MW}:${MH}:'trunc(${x})':0`, "-frames:v", String(N), "-q:v", "1", "-start_number", "0", path.join(tmp, "f", "%04d.jpg")]);

console.log("encoding hero-m");
encode({ input: path.join(tmp, "f", "%04d.jpg"), file: path.join(out, "hero-m"), seconds: N / FPS, level: "5.1", tmp });

const poster = (i, file) => sharp(path.join(tmp, "f", `${pad(i)}.jpg`)).resize(1080).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(out, file));
await poster(Math.round(STOPS[0] * FPS), "poster-m-first.jpg"); // the intro's resting frame, where the film starts
await poster(N - 1, "poster-m-last.jpg");
fs.rmSync(tmp, { recursive: true, force: true });
console.log("done");
