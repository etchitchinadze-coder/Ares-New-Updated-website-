import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Noto_Sans_Georgian } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Analytics from "@/components/Analytics";
import RevealObserver from "@/components/RevealObserver";
import JsonLd from "@/components/JsonLd";
import { SITE } from "@/lib/site";

const ninoBold = localFont({
  src: "../fonts/nino-bold.otf",
  variable: "--font-nino-bold",
  display: "swap",
  weight: "700",
  preload: true,
});
const ninoRegular = localFont({
  src: "../fonts/nino.ttf",
  variable: "--font-nino-regular",
  display: "swap",
  weight: "400",
  preload: false,
});
const noto = Noto_Sans_Georgian({
  subsets: ["georgian", "latin"],
  weight: ["400", "500"],
  variable: "--font-noto",
  display: "swap",
});

const title = "ARES Holding — საინჟინრო სისტემები: პროექტირება, BIM, მონტაჟი";
const description =
  "გათბობა-ვენტილაცია, წყალმომარაგება, ელექტროობა და სახანძრო სისტემები. პროექტირებიდან ექსპლუატაციაში მიღებამდე, ერთი გუნდით.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: title, template: "%s | ARES Holding" },
  description,
  alternates: { canonical: "/", languages: { ka: "/" } },
  openGraph: {
    type: "website",
    locale: "ka_GE",
    siteName: "ARES Holding",
    title,
    description,
    images: [{ url: "/og.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
  robots: SITE.live ? { index: true, follow: true } : { index: false, follow: false },
  
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

const org = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE.url}/#org`,
      name: SITE.name,
      url: SITE.url,
      logo: `${SITE.url}/brand/arsq_black.png`,
      email: SITE.email,
      telephone: "+995595555335",
      sameAs: Object.values(SITE.social),
    },
    {
      "@type": "LocalBusiness",
      "@id": `${SITE.url}/#business`,
      name: SITE.name,
      url: SITE.url,
      image: `${SITE.url}/og.jpg`,
      email: SITE.email,
      telephone: "+995595555335",
      address: { "@type": "PostalAddress", addressCountry: "GE" },
      areaServed: "GE",
      parentOrganization: { "@id": `${SITE.url}/#org` },
    },
  ],
};

/**
 * Holds the page still while the hero film has not started yet: from the first moment the page shows,
 * before React has run, a scroll down at the top of the home page must not carry a visitor past the
 * film. HeroSequence takes over (window.__heroPreOff) as soon as it runs; the hold gives up after 10 s.
 */
const HERO_PRE = `(function(){var t=Date.now(),k=["ArrowDown","PageDown"," "];function h(e){if(Date.now()-t>1e4||window.scrollY>4||!document.querySelector(".hero-film"))return;if(e.type==="wheel"&&e.deltaY<=0)return;if(e.type==="keydown"&&k.indexOf(e.key)<0)return;if(e.cancelable)e.preventDefault();window.__heroPre=1}var o={passive:false};addEventListener("wheel",h,o);addEventListener("touchmove",h,o);addEventListener("keydown",h);window.__heroPreOff=function(){removeEventListener("wheel",h,o);removeEventListener("touchmove",h,o);removeEventListener("keydown",h)}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className={`${ninoBold.variable} ${ninoRegular.variable} ${noto.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: HERO_PRE }} />
        <a className="skip-link" href="#main">
          მთავარ შიგთავსზე გადასვლა
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <JsonLd data={org} />
        <RevealObserver />
        <Analytics />
      </body>
    </html>
  );
}
