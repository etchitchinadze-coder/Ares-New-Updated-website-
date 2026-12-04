import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost, getPosts } from "@/lib/content";
import { SITE, formatDate } from "@/lib/site";
import { Crumbs } from "@/components/PageBits";
import PostCard, { CatTag } from "@/components/PostCard";
import JsonLd from "@/components/JsonLd";
import Share from "./Share";

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = getPost((await params).slug);
  if (!p) return {};
  const title = p.metaTitle || p.title;
  const description = p.metaDescription || p.excerpt;
  return {
    title,
    description,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: { type: "article", title, description, publishedTime: p.date, url: `/blog/${p.slug}` },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const related = getPosts()
    .filter((x) => x.slug !== p.slug)
    .sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category))
    .slice(0, 3);
  const url = `${SITE.url}/blog/${p.slug}`;

  return (
    <>
      <header className="post-head">
        <div className="wrap">
          <Crumbs items={[{ href: "/blog", label: "ბლოგი" }, { href: `/blog/${p.slug}`, label: p.title }]} />
          <div className="meta">
            <CatTag category={p.category} inline />
            <time dateTime={p.date}>{formatDate(p.date)}</time>
            <span>{p.readTime} წუთი</span>
          </div>
          <h1 className="h1">{p.title}</h1>
        </div>
      </header>
      {p.cover && (
        <div className="wrap">
          <div className="post-cover" style={{ position: "relative" }}>
            <Image src={p.cover} alt="" fill priority sizes="(max-width: 1440px) 100vw, 1320px" className="photo" />
          </div>
        </div>
      )}
      <div className="wrap post-layout">
        {p.headings.length > 1 && (
          <aside className="toc" aria-label="სარჩევი">
            <h2>სარჩევი</h2>
            <ol>
              {p.headings.map((h) => (
                <li key={h.id} className={h.level === 3 ? "l3" : undefined}>
                  <a href={`#${h.id}`}>{h.text}</a>
                </li>
              ))}
            </ol>
          </aside>
        )}
        <article>
          <div className="prose" dangerouslySetInnerHTML={{ __html: p.html }} />
          <Share url={url} title={p.title} />
          <div className="author">
            <img src="/brand/arsq_white.png" alt="" width={56} height={43} />
            <div>
              <div className="head" style={{ fontSize: 17 }}>
                ARES Holding საინჟინრო გუნდი
              </div>
              <div className="muted" style={{ fontSize: 14 }}>
                პროექტირება, BIM კოორდინაცია, მონტაჟი
              </div>
            </div>
          </div>
          <Link href="/#sec-cta" className="post-cta">
            გაქვთ ობიექტი? უფასო კონსულტაცია →
          </Link>
        </article>
      </div>
      {related.length > 0 && (
        <section className="sec bg-ink">
          <div className="wrap">
            <h2 className="h2" style={{ marginBottom: 44 }}>
              მსგავსი სტატიები
            </h2>
            <div className="card-grid">
              {related.map((r, i) => (
                <PostCard key={r.slug} post={r} i={i} />
              ))}
            </div>
          </div>
        </section>
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: p.title,
          description: p.metaDescription || p.excerpt,
          datePublished: p.date,
          dateModified: p.date,
          inLanguage: "ka",
          mainEntityOfPage: url,
          image: `${url}/opengraph-image`,
          author: { "@type": "Organization", name: "ARES Holding საინჟინრო გუნდი", url: SITE.url },
          publisher: { "@type": "Organization", name: "ARES Holding", logo: { "@type": "ImageObject", url: `${SITE.url}/brand/arsq_black.png` } },
        }}
      />
    </>
  );
}
