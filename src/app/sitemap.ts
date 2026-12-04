import type { MetadataRoute } from "next";
import { getPosts, getProjects } from "@/lib/content";
import { SERVICE_PAGES } from "@/lib/services";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const u = (p: string) => `${SITE.url}${p}`;
  return [
    { url: u("/"), changeFrequency: "weekly", priority: 1 },
    { url: u("/services"), changeFrequency: "monthly", priority: 0.9 },
    { url: u("/projects"), changeFrequency: "weekly", priority: 0.8 },
    { url: u("/contact"), changeFrequency: "yearly", priority: 0.7 },
    { url: u("/blog"), changeFrequency: "weekly", priority: 0.8 },
    { url: u("/company"), changeFrequency: "monthly", priority: 0.6 },
    { url: u("/career"), changeFrequency: "monthly", priority: 0.3 },
    ...SERVICE_PAGES.map((s) => ({ url: u(`/services/${s.slug}`), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...getProjects().map((p) => ({ url: u(`/projects/${p.slug}`), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...getPosts().map((p) => ({ url: u(`/blog/${p.slug}`), lastModified: p.date, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
