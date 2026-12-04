// Extracts the hero scroll sequence from the source video.
// Usage: npm run frames -- [path/to/video.mp4]
// Output: public/hero/d/000.webp… (1600×900) and public/hero/m/000.webp… (900×1600, centre crop),
//         plus JPG posters for the first and last frame of each set.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";

const FRAMES = 360;
const src = process.argv[2] ?? "ares-v2-assets/source/ARES_MEP_4_sistema_branded_4K.mp4";
const out = "public/hero";

function duration(file) {
  const r = (() => {
    try {
      execFileSync(ffmpeg, ["-hide_banner", "-i", file], { stdio: "pipe" });
    } catch (e) {
      return String(e.stderr);
    }
    return "";
  })();
  const m = r.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!m) throw new Error("could not read duration");
  return +m[1] * 3600 + +m[2] * 60 + +m[3];
}

const dur = duration(src);
const fps = FRAMES / dur;
console.log(`source ${src}: ${dur.toFixed(2)}s → ${FRAMES} frames at ${fps.toFixed(3)} fps`);

const sets = [
  // desktop: cover-fit into 16:9
  { key: "d", w: 1600, h: 900, vf: "scale=1600:900:force_original_aspect_ratio=increase,crop=1600:900" },
  // mobile: centre crop to 9:16
  { key: "m", w: 900, h: 1600, vf: "scale=-2:1600,crop=900:1600" },
];

for (const s of sets) {
  const tmp = mkdtempSync(path.join(tmpdir(), "ares-frames-"));
  execFileSync(
    ffmpeg,
    ["-hide_banner", "-loglevel", "error", "-i", src, "-vf", `fps=${fps},${s.vf}`, "-frames:v", String(FRAMES), "-q:v", "2", path.join(tmp, "%03d.jpg")],
    { stdio: "inherit" },
  );
  const files = readdirSync(tmp).filter((f) => f.endsWith(".jpg")).sort();
  const dir = path.join(out, s.key);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  await Promise.all(
    files.map((f, i) =>
      sharp(path.join(tmp, f)).webp({ quality: 72 }).toFile(path.join(dir, String(i).padStart(3, "0") + ".webp")),
    ),
  );
  const last = files.length - 1;
  await sharp(path.join(tmp, files[0])).jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(out, `poster-${s.key}-first.jpg`));
  await sharp(path.join(tmp, files[last])).jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(out, `poster-${s.key}-last.jpg`));
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${s.key}: ${files.length} frames → ${dir}`);
  if (files.length !== FRAMES) console.warn(`WARNING: expected ${FRAMES} frames, got ${files.length}`);
}
