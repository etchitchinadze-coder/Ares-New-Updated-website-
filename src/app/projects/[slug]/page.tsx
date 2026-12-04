import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getProject, getProjects } from "@/lib/content";
import { PROJECT_TYPES, SYSTEMS } from "@/lib/site";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import Sym from "@/components/Sym";
import ProjectTile, { systemsLine } from "@/components/ProjectTile";
import Gallery from "./Gallery";

export function generateStaticParams() {
  return getProjects().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = getProject((await params).slug);
  if (!p) return {};
  const description = `${p.title}, ${p.city}: ${systemsLine(p.systems)}. ARES Holding-ის პროექტი.`;
  return {
    title: `${p.title}, ${p.city}`,
    description,
    alternates: { canonical: `/projects/${p.slug}` },
    openGraph: { title: `${p.title} | ARES Holding`, description, images: p.cover ? [{ url: p.cover }] : undefined },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProject((await params).slug);
  if (!p) notFound();
  const all = getProjects();
  const similar = all
    .filter((x) => x.slug !== p.slug)
    .map((x) => ({ x, score: x.systems.filter((s) => p.systems.includes(s)).length + (x.types.some((t) => p.types.includes(t)) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.x);
  const typeLabel = p.types.map((t) => PROJECT_TYPES.find((x) => x.key === t)?.label).filter(Boolean).join(", ");

  return (
    <>
      <section className="prj-hero">
        {p.cover && <Image src={p.cover} alt={`${p.title}, ${p.city}`} fill priority sizes="100vw" className="photo" />}
        <div className="wrap">
          <div style={{ marginBottom: 26 }}>
            <Crumbs items={[{ href: "/projects", label: "პროექტები" }, { href: `/projects/${p.slug}`, label: p.title }]} />
          </div>
          <div className="city-label">{p.city}</div>
          <h1 className="h1" style={{ marginTop: 8 }}>
            {p.title}
          </h1>
        </div>
      </section>
      <section className="sec bg-black">
        <div className="wrap">
          <dl className="facts">
            <div>
              <dt>ქალაქი</dt>
              <dd>{p.city}</dd>
            </div>
            {p.year && (
              <div>
                <dt>წელი</dt>
                <dd>{p.year}</dd>
              </div>
            )}
            {(p.clientType || typeLabel) && (
              <div>
                <dt>ობიექტის ტიპი</dt>
                <dd>{p.clientType || typeLabel}</dd>
              </div>
            )}
            <div>
              <dt>სისტემები</dt>
              <dd className="sys-chips">
                {p.systems.map((s) => (
                  <span key={s}>
                    <Sym k={s} color={SYSTEMS[s].color} />
                    {SYSTEMS[s].name}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
          {p.html && (
            <div className="two-col" style={{ marginTop: 90 }}>
              <h2 className="h2">სამუშაოს მოცულობა</h2>
              <div className="prose" dangerouslySetInnerHTML={{ __html: p.html }} />
            </div>
          )}
          {p.gallery.length > 0 && (
            <div style={{ marginTop: 90 }}>
              <h2 className="h3" style={{ marginBottom: 28 }}>
                ფოტოები
              </h2>
              <Gallery images={p.gallery} title={p.title} />
            </div>
          )}
        </div>
      </section>
      {similar.length > 0 && (
        <section className="sec bg-black" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              მსგავსი პროექტები
            </h2>
            <div className="prj-grid">
              {similar.map((x) => (
                <ProjectTile key={x.slug} p={x} sizes="(max-width: 820px) 100vw, 33vw" />
              ))}
            </div>
          </div>
        </section>
      )}
      <CtaBlock />
    </>
  );
}
