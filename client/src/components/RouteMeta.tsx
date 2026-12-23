import { useEffect } from "react";
import { useLocation } from "wouter";
import { getPageMeta } from "@/lib/seo";

function setTag(selector: string, attr: "content" | "href", value: string) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

/** Keeps the document title and meta tags in sync during client-side navigation. */
export function RouteMeta() {
  const [path] = useLocation();

  useEffect(() => {
    const meta = getPageMeta(path);
    document.title = meta.title;
    setTag('meta[name="description"]', "content", meta.description);
    setTag('meta[property="og:title"]', "content", meta.title);
    setTag('meta[property="og:description"]', "content", meta.description);
    setTag('meta[property="og:url"]', "content", meta.url);
    setTag('meta[property="og:image"]', "content", meta.image);
    setTag('meta[name="twitter:title"]', "content", meta.title);
    setTag('meta[name="twitter:description"]', "content", meta.description);
    setTag('meta[name="twitter:image"]', "content", meta.image);
    setTag('link[rel="canonical"]', "href", meta.url);
    setTag('meta[name="robots"]', "content", meta.indexable ? "index, follow" : "noindex");
  }, [path]);

  return null;
}
