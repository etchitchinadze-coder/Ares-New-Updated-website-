export const SITE = {
  name: "ARES Holding",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://ares.ge").replace(/\/$/, ""),
  live: process.env.SITE_LIVE === "true",
  phone: "+995 595 555 335",
  phoneHref: "tel:+995595555335",
  email: "info@ares.ge",
  social: {
    facebook: "https://www.facebook.com/",
    instagram: "https://www.instagram.com/",
    linkedin: "https://www.linkedin.com/",
  },
  slogan: "თქვენი საიმედო საინჟინრო პარტნიორი პროექტირებიდან ექსპლუატაციაში მიღებამდე.",
};

export type SystemKey = "mech" | "plumb" | "elec" | "fire";

export const SYSTEMS: Record<
  SystemKey,
  { key: SystemKey; slug: string; latin: string; name: string; short: string; color: string; img: string; items: string[] }
> = {
  mech: {
    key: "mech",
    slug: "mechanical",
    latin: "MECHANICAL",
    name: "გათბობა და ვენტილაცია",
    short: "ვენტილაცია",
    color: "var(--bordeaux)",
    img: "/img/mech.jpg",
    items: ["ვენტილაცია და კონდიცირება", "გათბობის სისტემები", "კვამლგაწოვა"],
  },
  plumb: {
    key: "plumb",
    slug: "plumbing",
    latin: "PLUMBING",
    name: "წყალი და კანალიზაცია",
    short: "წყალი და კანალიზაცია",
    color: "var(--teal)",
    img: "/img/plumb.jpg",
    items: ["ცივი და ცხელი წყალი", "კანალიზაცია", "სატუმბი სისტემები"],
  },
  elec: {
    key: "elec",
    slug: "electrical",
    latin: "ELECTRICAL",
    name: "ელექტროობა",
    short: "ელექტრო",
    color: "var(--cream)",
    img: "/img/valve.jpg",
    items: ["ძალოვანი ქსელი და ფარები", "განათება", "საკაბელო ტრასები"],
  },
  fire: {
    key: "fire",
    slug: "fire-protection",
    latin: "FIRE PROTECTION",
    name: "სახანძრო სისტემები",
    short: "სახანძრო",
    color: "var(--orange)",
    img: "/img/fire.jpg",
    items: ["სპრინკლერული სისტემა", "ზონალური კვანძები", "სახანძრო კარადები"],
  },
};

export const SYSTEM_ORDER: SystemKey[] = ["mech", "plumb", "elec", "fire"];

export const NAV = [
  { href: "/services", label: "სერვისები" },
  { href: "/projects", label: "პროექტები" },
  { href: "/services/bim", label: "BIM" },
  { href: "/blog", label: "ბლოგი" },
  { href: "/company", label: "კომპანია" },
  { href: "/contact", label: "კონტაქტი" },
];

export const BLOG_CATEGORIES = [
  { key: "bim", label: "BIM", bg: "var(--orange)", fg: "var(--black)" },
  { key: "ventilation", label: "ვენტილაცია", bg: "var(--bordeaux)", fg: "var(--white)" },
  { key: "water", label: "წყალი", bg: "var(--teal)", fg: "var(--black)" },
  { key: "electrical", label: "ელექტრო", bg: "var(--cream)", fg: "var(--black)" },
  { key: "fire", label: "სახანძრო", bg: "var(--orange)", fg: "var(--black)" },
  { key: "general", label: "ზოგადი", bg: "var(--white)", fg: "var(--black)" },
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number]["key"];

export const PROJECT_TYPES = [
  { key: "residential", label: "საცხოვრებელი" },
  { key: "commercial", label: "კომერციული" },
  { key: "education", label: "საგანმანათლებლო" },
] as const;

const MONTHS = ["იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი", "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"];
export function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
