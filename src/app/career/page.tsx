import type { Metadata } from "next";
import { getCareers } from "@/lib/content";
import { Crumbs } from "@/components/PageBits";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "კარიერა",
  description: "ღია ვაკანსიები ARES Holding-ში.",
  alternates: { canonical: "/career" },
};

export default function CareerPage() {
  const jobs = getCareers();
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/career", label: "კარიერა" }]} />
          <h1 className="h1">კარიერა</h1>
          <p>ვეძებთ ინჟინრებს, რომლებსაც უყვართ ზუსტი სამუშაო.</p>
        </div>
      </section>
      <section className="bg-black" style={{ paddingBottom: "var(--sec)" }}>
        <div className="wrap">
          {jobs.length ? (
            <ul className="scope-list" style={{ borderTopColor: "var(--white)" }}>
              {jobs.map((j) => (
                <li key={j.slug}>
                  <details>
                    <summary className="head" style={{ fontSize: 22, cursor: "pointer" }}>
                      {j.title} <span className="muted" style={{ fontSize: 15, fontFamily: "var(--font-noto)" }}>{[j.location, j.type].filter(Boolean).join(" · ")}</span>
                    </summary>
                    <div className="prose" style={{ marginTop: 18 }} dangerouslySetInnerHTML={{ __html: j.html }} />
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lead muted" style={{ maxWidth: 640 }}>
              ამჟამად ღია ვაკანსიები არ არის. CV შეგიძლიათ გამოგვიგზავნოთ:{" "}
              <a href={`mailto:${SITE.email}`} style={{ color: "var(--orange)" }}>
                {SITE.email}
              </a>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
