// Single source of truth for page titles and descriptions.
// Used at build time (prerender) and at runtime (client-side navigation).

export const SITE_URL = "https://atsolutionsai.com";
export const SITE_NAME = "A&T Solutions";
export const OG_IMAGE = `${SITE_URL}/opengraph.jpg`;

export type PageMeta = { title: string; description: string; image?: string };

export const pages: Record<string, PageMeta> = {
  "/": {
    title: "A&T Solutions | Save your accounting team 23 hours per property, every close",
    description:
      "AI and custom software for commercial real estate investment firms. We measure where your month-end close hours go, then build software that takes the manual work off your accounting team's plate.",
  },
  "/book": {
    title: "Get a free assessment | A&T Solutions",
    description:
      "Walk us through your month-end close. We'll measure how long it takes today and how many hours AI and custom software could save your commercial real estate accounting team.",
  },
  "/articles": {
    title: "Notes & Articles | A&T Solutions",
    description:
      "Practical notes from A&T Solutions on cutting month-end close time for commercial real estate investment firms.",
  },
  "/privacy": {
    title: "Privacy Policy | A&T Solutions",
    description: "How A&T AI Solutions LLC collects, uses, and protects your information.",
  },
  "/security": {
    title: "Security & Data Processing | A&T Solutions",
    description: "Security practices and Data Processing Agreement for A&T AI Solutions LLC.",
  },
  "/terms": {
    title: "Terms of Service | A&T Solutions",
    description: "Terms of Service for A&T AI Solutions LLC.",
  },
  "/report-card": {
    title: "What grade does your month-end close get?",
    description:
      "Answer a few quick questions about how your team closes the books and get an A to F grade, a comparison with other commercial real estate firms, and the first thing worth fixing.",
    // No dedicated 1200x630 share image exists yet — falls back to OG_IMAGE.
    // Add `image: \`${SITE_URL}/report-card-og.jpg\`` here once that asset exists.
  },
};

export const notFoundMeta: PageMeta = {
  title: "Page Not Found | A&T Solutions",
  description: "The page you were looking for doesn't exist.",
};

export function getPageMeta(path: string): PageMeta & { url: string; image: string; indexable: boolean } {
  const clean = path.replace(/\/+$/, "") || "/";
  const meta = pages[clean];
  if (meta) {
    return { ...meta, url: clean === "/" ? `${SITE_URL}/` : `${SITE_URL}${clean}`, image: meta.image ?? OG_IMAGE, indexable: true };
  }
  return { ...notFoundMeta, url: `${SITE_URL}${clean}`, image: OG_IMAGE, indexable: false };
}
