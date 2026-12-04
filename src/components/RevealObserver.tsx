"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Adds `.in` once to every [data-reveal], .rule and .svc-grid entering the viewport (threshold 0.2). */
export default function RevealObserver() {
  const path = usePathname();
  useEffect(() => {
    const sel = "[data-reveal]:not(.in), .rule:not(.in), .svc-grid:not(.in)";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.2 },
    );
    const scan = () => document.querySelectorAll(sel).forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [path]);
  return null;
}
