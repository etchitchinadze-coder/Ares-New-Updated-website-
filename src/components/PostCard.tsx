import Image from "next/image";
import Link from "next/link";
import { BLOG_CATEGORIES, formatDate } from "@/lib/site";
import type { Post } from "@/lib/content";

export function CatTag({ category, inline }: { category: string; inline?: boolean }) {
  const c = BLOG_CATEGORIES.find((x) => x.key === category) ?? BLOG_CATEGORIES[5];
  return (
    <span className={`cat-tag${inline ? " inline" : ""}`} style={{ background: c.bg, color: c.fg }}>
      {c.label}
    </span>
  );
}

export default function PostCard({ post, featured, i = 0 }: { post: Post; featured?: boolean; i?: number }) {
  return (
    <article className={`post-card${featured ? " featured" : ""}`} data-reveal style={{ ["--i" as string]: i }}>
      <Link href={`/blog/${post.slug}`} aria-label={post.title} tabIndex={-1}>
        <div className="img">
          <CatTag category={post.category} />
          {post.cover && (
            <Image src={post.cover} alt="" fill sizes={featured ? "(max-width: 820px) 100vw, 50vw" : "(max-width: 820px) 100vw, 25vw"} className="photo" />
          )}
        </div>
      </Link>
      <div className="date">
        <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readTime} წუთი
      </div>
      <h3 className="head">
        <Link href={`/blog/${post.slug}`}>{post.title}</Link>
      </h3>
      {featured && post.excerpt && <p>{post.excerpt}</p>}
      <Link href={`/blog/${post.slug}`} className="link-arrow more">
        წაკითხვა →<span className="sr-only">: {post.title}</span>
      </Link>
    </article>
  );
}
