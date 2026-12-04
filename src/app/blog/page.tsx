import type { Metadata } from "next";
import { Suspense } from "react";
import { getPosts } from "@/lib/content";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import BlogArchive from "./BlogArchive";

export const metadata: Metadata = {
  title: "ბლოგი",
  description: "საინჟინრო სისტემებზე მარტივად: რჩევები დეველოპერებისთვის და შენობის მფლობელებისთვის.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  const posts = getPosts().map(({ html: _h, headings: _hd, ...p }) => p);
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/blog", label: "ბლოგი" }]} />
          <h1 className="h1">ბლოგი</h1>
          <p>საინჟინრო სისტემებზე მარტივად: რჩევები დეველოპერებისთვის და შენობის მფლობელებისთვის.</p>
        </div>
      </section>
      <section className="bg-black" style={{ paddingBottom: "var(--sec)" }}>
        <div className="wrap">
          <Suspense>
            <BlogArchive posts={posts} />
          </Suspense>
        </div>
      </section>
      <CtaBlock />
    </>
  );
}
