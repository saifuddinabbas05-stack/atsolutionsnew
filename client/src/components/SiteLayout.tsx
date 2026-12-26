import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import "@/styles/site.css";

interface SiteLayoutProps {
  children: ReactNode;
  showBookCta?: boolean;
}

const footerLinks = [
  { label: "Privacy", href: "/privacy" },
  { label: "Security", href: "/security" },
  { label: "Terms", href: "/terms" },
];

export function SiteLayout({ children, showBookCta = false }: SiteLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="at-page">
      <header className="at-header at-container">
        <Link href="/" className="at-logo" aria-label="A and T Solutions home">
          <span className="at-logo-mark">
            a<span>&</span>t
          </span>
          <span className="at-logo-wordmark">A&T Solutions</span>
        </Link>
        <div className="at-header-actions">
          <Link href="/" className="at-back-link">
            <ArrowLeft aria-hidden="true" />
            Back to home
          </Link>
          {showBookCta && (
            <Link href="/book" className="at-cta-btn">
              Book a call
            </Link>
          )}
        </div>
      </header>

      <main className="at-main">{children}</main>

      <footer className="at-footer at-container">
        <span>© {new Date().getFullYear()} A&T Solutions</span>
        <div className="at-footer-links">
          {footerLinks.map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={location === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
