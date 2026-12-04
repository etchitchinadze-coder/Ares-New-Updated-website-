import { ImageResponse } from "next/og";
import fs from "node:fs/promises";
import path from "node:path";
import { getPost, getPosts } from "@/lib/content";
import type { SystemKey } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "ARES Holding ბლოგი";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

const CAT_SYS: Record<string, SystemKey> = { bim: "fire", ventilation: "mech", water: "plumb", electrical: "elec", fire: "fire", general: "fire" };

/** 1200×630 share image: post title on black + the system symbol (official mask, recoloured). */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  const root = process.cwd();
  const [font, logo] = await Promise.all([
    fs.readFile(path.join(root, "src/fonts/nino-bold.otf")),
    fs.readFile(path.join(root, "public/brand/ares_h.png")),
  ]);
  const sys = (post?.systems[0] ?? CAT_SYS[post?.category ?? "general"]) as SystemKey;
  const symPng = await fs.readFile(path.join(root, `public/brand/tinted/sym_${sys}.png`));
  const symUrl = `data:image/png;base64,${symPng.toString("base64")}`;
  const title = post?.title ?? "ARES Holding";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#000", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px 0", position: "relative" }}>
        <img src={`data:image/png;base64,${logo.toString("base64")}`} width={190} height={38} alt="" />
        <img src={symUrl} alt="" width={380} height={175} style={{ position: "absolute", right: -24, bottom: 70, objectFit: "contain" }} />
        <div style={{ display: "flex", fontFamily: "Nino", fontSize: title.length > 60 ? 54 : 64, lineHeight: 1.12, color: "#fff", maxWidth: 780, marginBottom: 60 }}>{title}</div>
        <div style={{ display: "flex", height: 12, marginLeft: -72, marginRight: -72 }}>
          <div style={{ flex: 1, background: "#733634" }} />
          <div style={{ flex: 1, background: "#A0C9CB" }} />
          <div style={{ flex: 1, background: "#EBECDB" }} />
          <div style={{ flex: 1, background: "#F0532F" }} />
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Nino", data: font, weight: 700, style: "normal" }] },
  );
}
