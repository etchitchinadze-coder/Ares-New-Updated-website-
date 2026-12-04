import Image from "next/image";
import Link from "next/link";
import { SITE, SYSTEMS, SYSTEM_ORDER, BLOG_CATEGORIES } from "@/lib/site";
import type { Post, Project } from "@/lib/content";
import Sym from "@/components/Sym";
import ProjectsBento from "./ProjectsBento";
import ProcessSteps from "./ProcessSteps";
import WhyPhoto from "./WhyPhoto";
import LeadForm from "@/components/LeadForm";
import PostCard from "@/components/PostCard";

export function Intro() {
  return (
    <section id="sec-intro" className="sec bg-white">
      <div className="wrap">
        <div className="intro-ctas" data-reveal>
          <a className="btn btn-orange" href="#sec-cta">
            უფასო კონსულტაცია →
          </a>
          <a className="btn btn-outline-dark" href="#sec-prj">
            პროექტები
          </a>
        </div>
        <div className="intro-grid">
          <h2 className="h2" data-reveal>
            ერთი პასუხისმგებლობა ოთხ სისტემაზე
          </h2>
          <p className="lead" data-reveal style={{ ["--i" as string]: 1 }}>
            ARES Holding საინჟინრო სისტემებს აპროექტებს, BIM მოდელში აკოორდინირებს და ობიექტზე ამონტაჟებს. დეველოპერი და
            გენერალური კონტრაქტორი იღებენ ერთ პარტნიორს, რომელიც პასუხს აგებს შედეგზე ჩაბარებამდე.
          </p>
        </div>
        <div className="rule" aria-hidden />
        <ol className="pillars" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {[
            ["01", "პროექტირება", "ყველა სისტემა გათვლილია ობიექტის დატვირთვაზე და მოქმედ ნორმებზე."],
            ["02", "BIM კოორდინაცია", "სისტემები ერთმანეთს ხვდება მოდელში და არა ობიექტზე."],
            ["03", "მონტაჟი და ჩაბარება", "ტესტირება, დოკუმენტაცია და ექსპლუატაციაში მიღება."],
          ].map(([n, t, d], i) => (
            <li key={n} data-reveal style={{ ["--i" as string]: i }}>
              <span className="num" aria-hidden>
                {n}
              </span>
              <h3 className="head">{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ServiceCards() {
  return (
    <div className="svc-grid">
      {SYSTEM_ORDER.map((k, i) => {
        const s = SYSTEMS[k];
        return (
          <article key={k} className="svc-card" style={{ ["--i" as string]: i, ["--c" as string]: s.color }}>
            <div className="bgimg">
              <Image src={s.img} alt="" fill sizes="(max-width: 820px) 100vw, (max-width: 1023px) 50vw, 25vw" className="photo" />
            </div>
            <Sym k={k} color={s.color} />
            <div className="label" style={{ color: s.color }} aria-hidden>
              {s.latin}
            </div>
            <h3 className="head">{s.name}</h3>
            <ul>
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            <Link className="link-arrow cover-link" href={`/services/${s.slug}`}>
              დეტალურად →<span className="sr-only">: {s.name}</span>
            </Link>
            <span className="bar4" aria-hidden />
          </article>
        );
      })}
    </div>
  );
}

export function BimBand({ cta = { href: "/services/bim", label: "BIM კოორდინაცია →" } }: { cta?: { href: string; label: string } }) {
  return (
    <div className="bim-band" id="bim">
      <div className="txt">
        <div className="label" style={{ color: "var(--orange)" }}>
          BIM COORDINATION
        </div>
        <h3 className="h3" style={{ marginTop: 14, fontSize: "clamp(26px,2.4vw,34px)" }}>
          ოთხი სისტემა ერთ მოდელში
        </h3>
        <p>
          კოლიზიებს მოდელში ვპოულობთ, სანამ ობიექტზე გადაკეთებად იქცევა. დეველოპერი ხედავს, სად გადის ყოველი მილი, არხი და
          კაბელი, მონტაჟის დაწყებამდე.
        </p>
        <Link className="btn btn-orange" href={cta.href}>
          {cta.label}
        </Link>
      </div>
      <div className="media">
        <video muted autoPlay loop playsInline preload="none" poster="/video/bim-poster.jpg" aria-label="ARES MEP სისტემების 3D მოდელი">
          <source src="/video/ares-mep-1080p.mp4" type="video/mp4" />
        </video>
      </div>
    </div>
  );
}

export function Services() {
  return (
    <section id="sec-svc" className="sec bg-black">
      <div className="wrap">
        <div className="sec-head">
          <h2 className="h2" data-reveal>
            საინჟინრო სისტემები
          </h2>
          <p className="muted" data-reveal>
            ოთხი მიმართულება, თითოეული თავისი ფერით და სიმბოლოთი, როგორც ჩვენს ნახაზებზე.
          </p>
        </div>
        <ServiceCards />
        <BimBand />
      </div>
    </section>
  );
}

export function Process() {
  return (
    <section id="sec-proc" className="sec bg-cream">
      <div className="wrap">
        <div className="sec-head">
          <h2 className="h2" data-reveal>
            როგორ ვმუშაობთ
          </h2>
          <p style={{ color: "var(--black-70)" }} data-reveal>
            ოთხი ეტაპი, ერთი გუნდი და ერთი საკონტაქტო პირი მთელი პროექტის განმავლობაში.
          </p>
        </div>
        <ProcessSteps />
      </div>
    </section>
  );
}

export function Projects({ projects }: { projects: Project[] }) {
  return (
    <section id="sec-prj" className="sec bg-black">
      <div className="wrap">
        <div className="sec-head">
          <h2 className="h2" data-reveal>
            შერჩეული პროექტები
          </h2>
          <p className="muted" data-reveal>
            საცხოვრებელი, კომერციული და საგანმანათლებლო ობიექტები საქართველოს სხვადასხვა ქალაქში.
          </p>
        </div>
        <ProjectsBento projects={projects} />
      </div>
    </section>
  );
}

const WHY = [
  ["mech", "ერთი კონტრაქტორი ოთხ სისტემაზე", "არ გიწევთ ოთხი სხვადასხვა კომპანიის კოორდინაცია ობიექტზე."],
  ["plumb", "პრობლემა მოდელში და არა ობიექტზე", "BIM კოორდინაცია გამორიცხავს გადაკეთებას და ზოგავს დროს."],
  ["elec", "გამჭვირვალე ხარჯთაღრიცხვა", "წინასწარი შეფასება სამუშაოს დაწყებამდე, უფასოდ."],
  ["fire", "ჩაბარება დოკუმენტაციით", "ობიექტს ვაბარებთ ტესტირებულს და ექსპლუატაციისთვის მზადს."],
] as const;

export function Why() {
  return (
    <section id="sec-why" className="sec bg-white">
      <div className="wrap why-grid">
        <WhyPhoto />
        <div>
          <h2 className="h2" data-reveal>
            რატომ გვირჩევენ დეველოპერები
          </h2>
          <ul className="why-list">
            {WHY.map(([k, t, d], i) => (
              <li key={k} data-reveal style={{ ["--i" as string]: i }}>
                <Sym k={k} color="var(--black)" />
                <div>
                  <h3 className="head">{t}</h3>
                  <p>{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Blog({ posts }: { posts: Post[] }) {
  const featured = posts.find((p) => p.featured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured).slice(0, 2);
  if (!featured) return null;
  return (
    <section id="sec-blog" className="sec bg-ink">
      <div className="wrap">
        <div className="sec-head">
          <h2 className="h2" data-reveal>
            ბლოგი
          </h2>
          <p className="muted" data-reveal>
            საინჟინრო სისტემებზე მარტივად: რჩევები დეველოპერებისთვის და შენობის მფლობელებისთვის.
          </p>
        </div>
        <div className="blog-grid">
          <PostCard post={featured} featured />
          {rest.map((p, i) => (
            <PostCard key={p.slug} post={p} i={i + 1} />
          ))}
        </div>
        <div className="blog-foot">
          <nav className="cat-links" aria-label="ბლოგის კატეგორიები">
            <Link href="/blog">ყველა სტატია</Link>
            {BLOG_CATEGORIES.filter((c) => c.key !== "general").map((c) => (
              <Link key={c.key} href={`/blog?category=${c.key}`}>
                {c.label}
              </Link>
            ))}
          </nav>
          <Link className="btn btn-outline" href="/blog">
            ბლოგზე გადასვლა →
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Cta() {
  return (
    <section id="sec-cta" className="sec bg-orange on-orange">
      <div className="wrap cta-grid">
        <div className="intro">
          <h2 className="h2" style={{ fontSize: "clamp(36px,4vw,60px)" }}>
            გეგმავთ ან აშენებთ?
          </h2>
          <p className="lead">უფასო საინჟინრო კონსულტაცია და წინასწარი ხარჯთაღრიცხვა თქვენი ობიექტისთვის.</p>
          <div className="k">ტელეფონი</div>
          <a className="tel" href={SITE.phoneHref}>
            {SITE.phone}
          </a>
          <div className="k">ელფოსტა</div>
          <a className="mail" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
        </div>
        <LeadForm />
      </div>
    </section>
  );
}
