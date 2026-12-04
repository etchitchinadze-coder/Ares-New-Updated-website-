"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/** Tall B&W site photo with a light scroll parallax (−6% → 6%), desktop only. */
export default function WhyPhoto() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce), (max-width: 820px)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const t = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      el.style.setProperty("--py", `${(-6 + 12 * t).toFixed(2)}%`);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="why-photo" ref={ref}>
      <Image src="/img/site.jpg" alt="ობიექტი: მიწისქვეშა პარკინგი დამონტაჟებული საინჟინრო სისტემებით" fill sizes="(max-width: 820px) 100vw, 50vw" className="photo" />
    </div>
  );
}
