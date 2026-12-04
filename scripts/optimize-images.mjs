// Copies the photos from ares-v2-assets/img into public/img, resized and recompressed.
import { readdirSync, mkdirSync } from "node:fs";
import sharp from "sharp";
const src = "ares-v2-assets/img", out = "public/img";
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src).filter((f) => f.endsWith(".jpg"))) {
  await sharp(`${src}/${f}`).resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 76, mozjpeg: true }).toFile(`${out}/${f}`);
}
console.log("ok");

// Recoloured copies of the official MEPF symbols for places where CSS masks are not available
// (share images). Shape and alpha are untouched; only the fill colour is set.
const TINT = { mech: [0x73, 0x36, 0x34], plumb: [0xa0, 0xc9, 0xcb], elec: [0xeb, 0xec, 0xdb], fire: [0xf0, 0x53, 0x2f] };
mkdirSync("public/brand/tinted", { recursive: true });
for (const [k, [r, g, b]] of Object.entries(TINT)) {
  const { data, info } = await sharp(`public/brand/sym_${k}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  await sharp(data, { raw: info }).png().toFile(`public/brand/tinted/sym_${k}.png`);
}
console.log("tinted ok");
