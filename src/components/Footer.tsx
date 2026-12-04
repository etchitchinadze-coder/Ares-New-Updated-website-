import Link from "next/link";
import { SITE, SYSTEMS, SYSTEM_ORDER } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Link href="/" className="logo" aria-label="ARES Holding, მთავარი გვერდი">
              <img src="/brand/ares_h.png" alt="ARES" width={220} height={44} loading="lazy" />
            </Link>
            <p className="about">{SITE.slogan}</p>
          </div>
          <div className="foot-col">
            <h2>კომპანია</h2>
            <ul>
              <li>
                <Link href="/company">ჩვენ შესახებ</Link>
              </li>
              <li>
                <Link href="/projects">პროექტები</Link>
              </li>
              <li>
                <Link href="/blog">ბლოგი</Link>
              </li>
              <li>
                <Link href="/career">კარიერა</Link>
              </li>
            </ul>
          </div>
          <div className="foot-col">
            <h2>სერვისები</h2>
            <ul>
              {SYSTEM_ORDER.map((k) => (
                <li key={k}>
                  <Link href={`/services/${SYSTEMS[k].slug}`}>{SYSTEMS[k].name}</Link>
                </li>
              ))}
              <li>
                <Link href="/services/bim">BIM კოორდინაცია</Link>
              </li>
            </ul>
          </div>
          <div className="foot-col">
            <h2>კონტაქტი</h2>
            <ul>
              <li>
                <a href={SITE.phoneHref}>{SITE.phone}</a>
              </li>
              <li>
                <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
              </li>
              <li>
                <a href={SITE.social.facebook} target="_blank" rel="noopener">
                  Facebook
                </a>{" "}
                ·{" "}
                <a href={SITE.social.instagram} target="_blank" rel="noopener">
                  Instagram
                </a>{" "}
                ·{" "}
                <a href={SITE.social.linkedin} target="_blank" rel="noopener">
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© 2026 ARES Holding</span>
          <span>ares.ge</span>
        </div>
      </div>
      <div className="stripe4" aria-hidden>
        <span />
        <span />
        <span />
        <span />
      </div>
    </footer>
  );
}
