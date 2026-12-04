"use client";

import { useEffect, useRef } from "react";

const STEPS = [
  ["01", "კონსულტაცია და შეფასება", "ვეცნობით ობიექტს და ვამზადებთ წინასწარ ხარჯთაღრიცხვას."],
  ["02", "პროექტირება", "ოთხივე სისტემის პროექტი ნორმების და დატვირთვის მიხედვით."],
  ["03", "BIM კოორდინაცია", "სისტემების შეთანხმება არქიტექტურასთან და კონსტრუქციასთან."],
  ["04", "მონტაჟი და ჩაბარება", "მონტაჟი, ტესტირება, დოკუმენტაცია და ექსპლუატაციაში მიღება."],
];

/** The black top rules fill with orange in sequence as the section scrolls through (scroll-linked). */
export default function ProcessSteps() {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tracks = Array.from(el.querySelectorAll<HTMLElement>(".track"));
    if (reduced) {
      tracks.forEach((t) => t.style.setProperty("--p", "1"));
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the rules enter at 85% of the viewport, 1 when they reach 25%
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.6)));
      tracks.forEach((t, i) => {
        const local = Math.min(1, Math.max(0, p * tracks.length - i));
        t.style.setProperty("--p", local.toFixed(3));
      });
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <ol ref={ref} className="proc-grid" style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {STEPS.map(([n, t, d]) => (
        <li key={n} className="proc-step">
          <div className="track" aria-hidden>
            <i />
          </div>
          <div className="n" aria-hidden>
            {n}
          </div>
          <h3 className="head">{t}</h3>
          <p>{d}</p>
        </li>
      ))}
    </ol>
  );
}
