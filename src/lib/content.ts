import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import type { BlogCategory, SystemKey } from "./site";

const ROOT = path.join(process.cwd(), "content");
const showDrafts = process.env.NODE_ENV !== "production" || process.env.SHOW_DRAFTS === "true";

function readDir(dir: string) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(full, f), "utf8"));
      return { slug: f.replace(/\.md$/, ""), data, content };
    })
    .filter((e) => showDrafts || !e.data.draft);
}

export type Project = {
  slug: string;
  title: string;
  city: string;
  year?: string;
  clientType?: string;
  types: string[];
  systems: SystemKey[];
  cover: string;
  gallery: string[];
  order: number;
  html: string;
};

export function getProjects(): Project[] {
  return readDir("projects")
    .map(({ slug, data, content }) => ({
      slug,
      title: String(data.title),
      city: String(data.city ?? ""),
      year: data.year ? String(data.year) : undefined,
      clientType: data.clientType ? String(data.clientType) : undefined,
      types: (data.types ?? []) as string[],
      systems: (data.systems ?? []) as SystemKey[],
      cover: String(data.cover ?? ""),
      gallery: (data.gallery ?? []) as string[],
      order: Number(data.order ?? 999),
      html: content.trim() ? (marked.parse(content) as string) : "",
    }))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getProject(slug: string) {
  return getProjects().find((p) => p.slug === slug);
}

export type Heading = { id: string; text: string; level: 2 | 3 };
export type Post = {
  slug: string;
  title: string;
  category: BlogCategory;
  date: string;
  readTime: number;
  excerpt: string;
  cover: string;
  featured: boolean;
  metaTitle?: string;
  metaDescription?: string;
  systems: SystemKey[];
  html: string;
  headings: Heading[];
};

function slugifyHeading(text: string, used: Set<string>) {
  let base = text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  if (!base) base = "section";
  let id = base, n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

function renderPost(md: string) {
  const headings: Heading[] = [];
  const used = new Set<string>();
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const id = slugifyHeading(text, used);
    if (depth === 2 || depth === 3) headings.push({ id, text: text.replace(/<[^>]+>/g, ""), level: depth });
    return `<h${depth} id="${id}">${text}</h${depth}>`;
  };
  renderer.image = function ({ href, title, text }) {
    const cap = title ? `<figcaption>${title}</figcaption>` : "";
    return `<figure><img src="${href}" alt="${text ?? ""}" loading="lazy" />${cap}</figure>`;
  };
  renderer.table = function (token) {
    return `<div class="table-wrap">${marked.Renderer.prototype.table.call(this, token)}</div>`;
  };
  const html = marked.parse(md, { renderer }) as string;
  return { html, headings };
}

function readingTime(md: string) {
  return Math.max(1, Math.round(md.split(/\s+/).filter(Boolean).length / 180));
}

export function getPosts(): Post[] {
  return readDir("blog")
    .map(({ slug, data, content }) => {
      const { html, headings } = renderPost(content);
      const date = data.date instanceof Date ? data.date.toISOString().slice(0, 10) : String(data.date);
      return {
        slug,
        title: String(data.title),
        category: (data.category ?? "general") as BlogCategory,
        date,
        readTime: Number(data.readTime ?? readingTime(content)),
        excerpt: String(data.excerpt ?? ""),
        cover: String(data.cover ?? ""),
        featured: Boolean(data.featured),
        metaTitle: data.metaTitle ? String(data.metaTitle) : undefined,
        metaDescription: data.metaDescription ? String(data.metaDescription) : undefined,
        systems: (data.systems ?? []) as SystemKey[],
        html,
        headings,
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string) {
  return getPosts().find((p) => p.slug === slug);
}

export function getCareers() {
  return readDir("careers").map(({ slug, data, content }) => ({
    slug,
    title: String(data.title),
    location: String(data.location ?? ""),
    type: String(data.type ?? ""),
    html: marked.parse(content) as string,
  }));
}
