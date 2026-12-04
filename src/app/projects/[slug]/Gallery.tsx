"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % images.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + images.length) % images.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, images.length]);
  return (
    <>
      <div className="gallery">
        {images.map((src, i) => (
          <button key={src} onClick={() => setOpen(i)} aria-label={`ფოტო ${i + 1}: გადიდება`}>
            <Image src={src} alt={`${title}, ფოტო ${i + 1}`} width={600} height={400} className="photo" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${title}, ფოტო ${open + 1}`} onClick={() => setOpen(null)}>
          <img src={images[open]} alt={`${title}, ფოტო ${open + 1}`} onClick={(e) => e.stopPropagation()} />
          <button className="btn btn-outline btn-sm x" onClick={() => setOpen(null)} autoFocus>
            დახურვა ✕
          </button>
          {images.length > 1 && (
            <>
              <button
                className="btn btn-outline btn-sm nav prev"
                aria-label="წინა"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((open - 1 + images.length) % images.length);
                }}
              >
                ←
              </button>
              <button
                className="btn btn-outline btn-sm nav next"
                aria-label="შემდეგი"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((open + 1) % images.length);
                }}
              >
                →
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
