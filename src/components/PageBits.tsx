import Link from "next/link";
import JsonLd from "./JsonLd";
import { SITE } from "@/lib/site";

export function Crumbs({ items }: { items: { href: string; label: string }[] }) {
  const all = [{ href: "/", label: "მთავარი" }, ...items];
  return (
    <>
      <nav className="crumbs" aria-label="ნავიგაციის ბილიკი">
        {all.map((c, i) => (
          <span key={c.href}>
            {i > 0 && " / "}
            {i < all.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </span>
        ))}
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: `${SITE.url}${c.href}` })),
        }}
      />
    </>
  );
}

export function CtaBlock({ title = "გაქვთ ობიექტი? უფასო კონსულტაცია →" }: { title?: string }) {
  return (
    <section className="sec bg-black">
      <div className="wrap">
        <div className="cta-block bg-orange on-orange">
          <h2 className="h3" style={{ fontSize: "clamp(26px,2.6vw,38px)" }}>
            გეგმავთ ან აშენებთ?
          </h2>
          <Link className="btn" style={{ background: "var(--black)", color: "var(--white)" }} href="/#sec-cta">
            {title}
          </Link>
        </div>
      </div>
    </section>
  );
}
