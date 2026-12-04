"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV, SITE } from "@/lib/site";

export default function Header() {
  const path = usePathname();
  const isHome = path === "/";
  const [solid, setSolid] = useState(!isHome);
  const [overHero, setOverHero] = useState(isHome);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const hero = document.getElementById("sec-hero");
      if (hero) {
        const end = hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.5;
        const past = window.scrollY > end;
        setSolid(past);
        setOverHero(!past);
      } else {
        setSolid(true);
        setOverHero(false);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [path]);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isCurrent = (href: string) => (href.startsWith("/#") ? false : path === href || path.startsWith(href + "/"));

  return (
    <>
      <header className={`site-header${solid || open ? " solid" : ""}${overHero && !open ? " over-hero" : ""}`}>
        <div className="wrap bar">
          <Link href="/" className="logo" aria-label="ARES Holding, მთავარი გვერდი">
            <img src="/brand/ares_h.png" alt="ARES" width={132} height={26} />
          </Link>
          <nav aria-label="მთავარი მენიუ">
            <ul>
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} aria-current={isCurrent(n.href) ? "page" : undefined}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="right">
            <a className="btn btn-orange btn-sm call" href={SITE.phoneHref}>
              დაგვირეკეთ
            </a>
            <button
              className="burger"
              aria-label={open ? "მენიუს დახურვა" : "მენიუს გახსნა"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((o) => !o)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>
      <div id="mobile-menu" className={`mobile-menu${open ? " open" : ""}`} aria-hidden={!open} inert={!open}>
        <ul>
          {NAV.map((n) => (
            <li key={n.href}>
              <Link href={n.href} onClick={() => setOpen(false)}>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div>
          <div className="contact">
            <a href={SITE.phoneHref}>{SITE.phone}</a>
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </div>
          <div className="stripe4" aria-hidden>
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </>
  );
}
