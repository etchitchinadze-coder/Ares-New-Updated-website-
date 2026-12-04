import type { Metadata } from "next";
import { Crumbs } from "@/components/PageBits";
import ObjectForm from "@/components/ObjectForm";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "განაცხადი ობიექტზე",
  description: "მოგვიყევით თქვენს ობიექტზე: ტიპი, ფართობი, ეტაპი და საჭირო სისტემები. უფასო შეფასება და პასუხი სამუშაო დღის განმავლობაში.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <Crumbs items={[{ href: "/contact", label: "კონტაქტი" }]} />
          <h1 className="h1">მოგვიყევით თქვენს ობიექტზე</h1>
          <p>შეავსეთ განაცხადი და ინჟინერი დაგიკავშირდებათ. შეფასება და პირველი კონსულტაცია უფასოა.</p>
        </div>
      </section>
      <section className="sec bg-white contact-sec">
        <div className="wrap contact-grid">
          <ObjectForm />
          <aside className="contact-aside">
            <div className="k">ტელეფონი</div>
            <a className="tel" href={SITE.phoneHref}>
              {SITE.phone}
            </a>
            <div className="k">ელფოსტა</div>
            <a className="mail" href={`mailto:${SITE.email}`}>
              {SITE.email}
            </a>
            <ol className="contact-steps">
              <li>
                <b>განაცხადი</b>
                <span>ავსებთ ფორმას ან გვირეკავთ.</span>
              </li>
              <li>
                <b>ზარი ინჟინერთან</b>
                <span>ვაზუსტებთ ობიექტს და საჭირო სისტემებს, სამუშაო დღის განმავლობაში.</span>
              </li>
              <li>
                <b>შეფასება</b>
                <span>ვამზადებთ წინასწარ ხარჯთაღრიცხვას და ვადებს, უფასოდ.</span>
              </li>
            </ol>
          </aside>
        </div>
      </section>
    </>
  );
}
