import { ArrowRight, BookOpen, FileSpreadsheet, Landmark } from "lucide-react";
import { Link } from "wouter";
import { SiteLayout } from "@/components/SiteLayout";

const upcomingNotes = [
  {
    icon: Landmark,
    category: "Financial Close",
    title: "Where month-end close days actually go in commercial real estate",
    desc: "Breaking down bank reconciliation, utility bill collection, and pre-posting prep work across multi-entity portfolios.",
  },
  {
    icon: FileSpreadsheet,
    category: "ERP Workflows",
    title: "Building custom automation around Yardi without replacing your stack",
    desc: "How accounting teams keep full review and posting control while eliminating repetitive file formatting and ledger matching.",
  },
  {
    icon: BookOpen,
    category: "Implementation",
    title: "Why we start by interviewing your team instead of a generic platform demo",
    desc: "What we look for when mapping an accounting team's real close process before writing a single line of software.",
  },
];

export function Articles() {
  return (
    <SiteLayout showBookCta>

      <article className="at-doc">
        <div className="at-doc-header">
          <div className="at-eyebrow">Notes & Articles</div>
          <h1>Field notes from real estate accounting workflows.</h1>
          <p className="at-doc-lead">
            We’re writing up what we’ve learned working directly with commercial real estate finance
            and accounting teams. New essays will be published here soon.
          </p>
        </div>

        <div className="at-doc-sections">
          {upcomingNotes.map(({ icon: Icon, category, title, desc }) => (
            <section className="at-doc-card" key={title}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
                <div className="at-highlight-icon" style={{ marginBottom: 0 }}>
                  <Icon aria-hidden="true" />
                </div>
                <div className="at-eyebrow" style={{ marginBottom: 0 }}>
                  {category} · Upcoming
                </div>
              </div>
              <h2 style={{ marginBottom: 10 }}>{title}</h2>
              <p>{desc}</p>
            </section>
          ))}
        </div>

        <section className="at-doc-contact" aria-labelledby="articles-cta">
          <div>
            <h2 id="articles-cta">Want to talk through your close process?</h2>
            <p>Book a call and we’ll walk through where the manual work adds up.</p>
          </div>
          <Link href="/book" className="at-cta-btn">
            Book a call <ArrowRight aria-hidden="true" />
          </Link>
        </section>
      </article>
    </SiteLayout>
  );
}
