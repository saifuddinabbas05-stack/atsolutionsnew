import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { SiteLayout } from "@/components/SiteLayout";

export default function NotFound() {
  return (
    <SiteLayout>
      <section className="at-doc" style={{ paddingBlock: "96px 112px" }}>
        <div className="at-doc-card" style={{ maxWidth: 560, marginInline: "auto", textAlign: "center" }}>
          <div className="at-eyebrow" style={{ justifyContent: "center" }}>
            404 · Page not found
          </div>
          <h1
            style={{
              fontSize: "clamp(32px, 4vw, 44px)",
              lineHeight: 1.15,
              letterSpacing: "-0.05em",
              marginBottom: 14,
            }}
          >
            We couldn’t find that page.
          </h1>
          <p style={{ marginBottom: 28 }}>
            The link may be outdated or moved. Head back to the homepage or book a call
            directly.
          </p>
          <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/" className="at-cta-btn">
              Back to home <ArrowRight aria-hidden="true" />
            </Link>
            <Link
              href="/book"
              className="at-back-link"
              style={{
                padding: "10px 18px",
                border: "1px solid var(--line)",
                borderRadius: 6,
                background: "var(--cream)",
              }}
            >
              Book a call
            </Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
