import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, CtaBlock } from "@/components/PageBits";
import { BimBand, ServiceCards } from "@/components/home/Sections";
import ProcessSteps from "@/components/home/ProcessSteps";

export const metadata: Metadata = {
  title: "სერვისები",
  description: "გათბობა და ვენტილაცია, წყალი და კანალიზაცია, ელექტროობა, სახანძრო სისტემები და BIM კოორდინაცია. პროექტირებიდან ექსპლუატაციაში მიღებამდე.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/services", label: "სერვისები" }]} />
          <h1 className="h1">საინჟინრო სისტემები</h1>
          <p>
            ოთხი მიმართულება და BIM კოორდინაცია ერთ გუნდში. თითოეულ სისტემას ვაპროექტებთ, მოდელში ვაკოორდინირებთ, ვამონტაჟებთ და
            ვაბარებთ დოკუმენტაციით.
          </p>
        </div>
      </section>
      <section className="sec bg-black" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <ServiceCards />
          <BimBand />
        </div>
      </section>
      <section className="sec bg-cream">
        <div className="wrap">
          <div className="sec-head">
            <h2 className="h2">როგორ ვმუშაობთ</h2>
            <p style={{ color: "var(--black-70)" }}>
              ოთხი ეტაპი, ერთი გუნდი და ერთი საკონტაქტო პირი მთელი პროექტის განმავლობაში.{" "}
              <Link href="/contact" style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>
                განაცხადი ობიექტზე →
              </Link>
            </p>
          </div>
          <ProcessSteps />
        </div>
      </section>
      <CtaBlock title="შეავსეთ განაცხადი ობიექტზე →" />
    </>
  );
}
