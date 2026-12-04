import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import Sym from "@/components/Sym";
import { SYSTEMS, SYSTEM_ORDER } from "@/lib/site";

export const metadata: Metadata = {
  title: "კომპანია",
  description: "ARES Holding საინჟინრო სისტემებს აპროექტებს, BIM მოდელში აკოორდინირებს და ობიექტზე ამონტაჟებს.",
  alternates: { canonical: "/company" },
};

// Team, licences and partners are shown only when real data is provided (see README → "Company page").
const TEAM: { name: string; role: string; photo?: string }[] = [];
const LICENCES: { title: string; file: string }[] = [];

export default function CompanyPage() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/company", label: "კომპანია" }]} />
          <h1 className="h1">ერთი პასუხისმგებლობა ოთხ სისტემაზე</h1>
          <p>თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე.</p>
        </div>
      </section>
      <section className="sec bg-white">
        <div className="wrap two-col">
          <h2 className="h2">ჩვენ შესახებ</h2>
          <div className="lead" style={{ color: "var(--black-70)" }}>
            <p style={{ marginTop: 0 }}>
              ARES Holding საინჟინრო სისტემებს აპროექტებს, BIM მოდელში აკოორდინირებს და ობიექტზე ამონტაჟებს. დეველოპერი და
              გენერალური კონტრაქტორი იღებენ ერთ პარტნიორს, რომელიც პასუხს აგებს შედეგზე ჩაბარებამდე.
            </p>
            <p>
              ვმუშაობთ ოთხ მიმართულებაზე: გათბობა და ვენტილაცია, წყალი და კანალიზაცია, ელექტროობა და სახანძრო სისტემები. ოთხი
              ეტაპი, ერთი გუნდი და ერთი საკონტაქტო პირი მთელი პროექტის განმავლობაში.
            </p>
          </div>
        </div>
      </section>
      <section className="sec bg-black">
        <div className="wrap">
          <h2 className="h2" style={{ marginBottom: 44 }}>
            მიმართულებები
          </h2>
          <ul className="scope-list" style={{ borderTopColor: "var(--white)" }}>
            {SYSTEM_ORDER.map((k) => (
              <li key={k} style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <Sym k={k} color={SYSTEMS[k].color} style={{ width: 60, height: 28, aspectRatio: "auto" }} />
                <Link href={`/services/${SYSTEMS[k].slug}`} className="head" style={{ fontSize: 22 }}>
                  {SYSTEMS[k].name}
                </Link>
              </li>
            ))}
            <li style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <span style={{ width: 60 }} className="label" aria-hidden>
                BIM
              </span>
              <Link href="/services/bim" className="head" style={{ fontSize: 22 }}>
                BIM კოორდინაცია
              </Link>
            </li>
          </ul>
        </div>
      </section>
      {TEAM.length > 0 && (
        <section className="sec bg-white">
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              გუნდი
            </h2>
            <div className="card-grid">
              {TEAM.map((m) => (
                <div key={m.name}>
                  {m.photo && (
                    <div style={{ position: "relative", aspectRatio: "4/5", marginBottom: 16 }}>
                      <Image src={m.photo} alt={m.name} fill className="photo" sizes="33vw" />
                    </div>
                  )}
                  <div className="head" style={{ fontSize: 20 }}>
                    {m.name}
                  </div>
                  <div style={{ color: "var(--black-70)" }}>{m.role}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {LICENCES.length > 0 && (
        <section className="sec bg-cream">
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              ლიცენზიები და სერტიფიკატები
            </h2>
            <ul className="scope-list">
              {LICENCES.map((l) => (
                <li key={l.file}>
                  <a href={l.file} download>
                    {l.title} (PDF) ↓
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <CtaBlock />
    </>
  );
}
