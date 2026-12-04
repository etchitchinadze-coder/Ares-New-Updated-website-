import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { SERVICE_PAGES } from "@/lib/services";
import { SYSTEM_ORDER } from "@/lib/site";
import { getPosts, getProjects } from "@/lib/content";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import Sym from "@/components/Sym";
import ProjectTile from "@/components/ProjectTile";
import PostCard from "@/components/PostCard";
import ProcessSteps from "@/components/home/ProcessSteps";

export function generateStaticParams() {
  return SERVICE_PAGES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const sp = SERVICE_PAGES.find((x) => x.slug === slug);
  if (!sp) return {};
  return { title: sp.title, description: sp.lead, alternates: { canonical: `/services/${sp.slug}` } };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const s = SERVICE_PAGES.find((x) => x.slug === slug);
  if (!s) notFound();
  const projects = getProjects().filter((p) => (s.system ? p.systems.includes(s.system) : true)).slice(0, 3);
  const posts = getPosts().filter((p) => p.category === s.blogCategory || (s.system && p.systems.includes(s.system))).slice(0, 3);

  return (
    <>
      <section className="svc-hero" style={{ background: s.bg, color: s.fg }}>
        <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
          <Crumbs items={[{ href: "/services", label: "სერვისები" }, { href: `/services/${s.slug}`, label: s.title }]} />
          <div className="label" style={{ marginBottom: 18 }}>
            {s.latin}
          </div>
          <h1 className="h1">{s.title}</h1>
          <p className="lead">{s.lead}</p>
        </div>
        {s.system ? (
          <Sym k={s.system} color="var(--black)" />
        ) : (
          <div aria-hidden style={{ position: "absolute", right: "-2vw", bottom: 30, display: "flex", gap: 24, opacity: 1 }} className="bim-syms">
            {SYSTEM_ORDER.map((k) => (
              <Sym key={k} k={k} color="var(--black)" style={{ width: "min(14vw,180px)", height: "auto", position: "static" }} />
            ))}
          </div>
        )}
      </section>

      <section className="sec bg-white">
        <div className="wrap two-col">
          <div>
            <h2 className="h2">რას ვაკეთებთ</h2>
            <p className="lead" style={{ color: "var(--black-70)", marginTop: 24 }}>
              {s.what}
            </p>
          </div>
          <div>
            <h3 className="h3" style={{ marginBottom: 20, fontSize: 22 }}>
              სამუშაოს ტიპური მოცულობა
            </h3>
            <ul className="scope-list">
              {s.scope.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="sec bg-cream">
        <div className="wrap">
          <div className="sec-head">
            <h2 className="h2">როგორ ვმუშაობთ</h2>
            <p style={{ color: "var(--black-70)" }}>ოთხი ეტაპი, ერთი გუნდი და ერთი საკონტაქტო პირი მთელი პროექტის განმავლობაში.</p>
          </div>
          <ProcessSteps />
        </div>
      </section>

      <section className="bg-black" aria-hidden style={{ position: "relative", height: "min(56vw, 560px)" }}>
        <Image src={s.img} alt="" fill sizes="100vw" className="photo" style={{ filter: "grayscale(1) brightness(.7)" }} />
      </section>

      {projects.length > 0 && (
        <section className="sec bg-black">
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              პროექტები
            </h2>
            <div className="prj-grid">
              {projects.map((p) => (
                <ProjectTile key={p.slug} p={p} sizes="(max-width: 820px) 100vw, 33vw" />
              ))}
            </div>
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="sec bg-ink">
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              ბლოგიდან
            </h2>
            <div className="card-grid">
              {posts.map((p, i) => (
                <PostCard key={p.slug} post={p} i={i} />
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBlock />
    </>
  );
}
