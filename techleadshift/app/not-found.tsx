import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <section className="work-page">
      <div className="container">
        <h1 className="section-headline" style={{ textWrap: "balance" }}>
          This page could not be found.
        </h1>
        <p className="work-lede" style={{ textWrap: "pretty" }}>
          The link may have moved or been mistyped. Every published essay is in the archive, and current advisory inquiries are on the work page.
        </p>
        <div className="work-series-links">
          <Link href="/" className="text-link">
            Latest issue
          </Link>
          <Link href="/archive" className="text-link">
            Archive
          </Link>
          <Link href="/work" className="text-link">
            Work with Charles
          </Link>
        </div>
      </div>
    </section>
  );
}
