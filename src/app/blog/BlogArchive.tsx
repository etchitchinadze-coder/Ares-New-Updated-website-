"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { Post } from "@/lib/content";
import { BLOG_CATEGORIES } from "@/lib/site";
import PostCard from "@/components/PostCard";

const PER_PAGE = 12;
type Lite = Omit<Post, "html" | "headings">;

export default function BlogArchive({ posts }: { posts: Lite[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const cat = sp.get("category") ?? "all";
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const [q, setQ] = useState(sp.get("q") ?? "");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return posts.filter(
      (p) => (cat === "all" || p.category === cat) && (!needle || `${p.title} ${p.excerpt}`.toLowerCase().includes(needle)),
    );
  }, [posts, cat, q]);
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const href = (c: string, p = 1) => {
    const s = new URLSearchParams();
    if (c !== "all") s.set("category", c);
    if (p > 1) s.set("page", String(p));
    if (q) s.set("q", q);
    const str = s.toString();
    return `/blog${str ? `?${str}` : ""}`;
  };
  const used = BLOG_CATEGORIES.filter((c) => posts.some((p) => p.category === c.key));

  return (
    <>
      <div className="blog-tools">
        <nav className="cat-links" aria-label="ბლოგის კატეგორიები">
          <Link href={href("all")} aria-current={cat === "all" ? "true" : undefined} style={cat !== "all" ? { color: "var(--white-70)" } : undefined}>
            ყველა სტატია
          </Link>
          {used.map((c) => (
            <Link key={c.key} href={href(c.key)} aria-current={cat === c.key ? "true" : undefined}>
              {c.label}
            </Link>
          ))}
        </nav>
        <div className="search">
          <label htmlFor="blog-q" className="sr-only">
            ძებნა ბლოგში
          </label>
          <input
            id="blog-q"
            type="search"
            placeholder="ძებნა…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              if (page > 1) router.replace(href(cat), { scroll: false });
            }}
          />
        </div>
      </div>
      {shown.length ? (
        <div className="card-grid">
          {shown.map((p, i) => (
            <PostCard key={p.slug} post={p as Post} i={i % 3} />
          ))}
        </div>
      ) : (
        <p className="muted">სტატია ვერ მოიძებნა.</p>
      )}
      {pages > 1 && (
        <nav className="pager" aria-label="გვერდები">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={href(cat, n)} aria-current={n === page ? "page" : undefined}>
              {n}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
