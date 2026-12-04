import Link from "next/link";
import Sym from "@/components/Sym";

export const metadata = { title: "გვერდი ვერ მოიძებნა", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="nf bg-black">
      <div>
        <Sym k="fire" color="var(--orange)" />
        <h1 className="h1">გვერდი ვერ მოიძებნა</h1>
        <p className="muted" style={{ margin: "20px 0 36px" }}>
          ბმული შეიძლება შეიცვალა ან წაიშალა.
        </p>
        <Link className="btn btn-orange" href="/">
          მთავარ გვერდზე →
        </Link>
      </div>
    </section>
  );
}
