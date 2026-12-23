// Prerenders each route to static HTML after `vite build`, so search engines and
// AI crawlers that don't run JavaScript see the full page text and correct meta tags.
// Usage: node <path>/prerender.mjs [vite-config-path]   (run from the project root)
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build, resolveConfig } from "vite";

const configFile = path.resolve(process.argv[2] ?? "vite.config.ts");
const resolved = await resolveConfig({ configFile, mode: "production" }, "build");
const root = resolved.root;
const outDir = path.resolve(root, resolved.build.outDir);
const ssrOutDir = path.resolve(outDir, "..", "prerender-server");

await build({
  configFile,
  mode: "production",
  logLevel: "warn",
  build: {
    ssr: path.join(root, "src/entry-server.tsx"),
    outDir: ssrOutDir,
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: { output: { format: "esm", entryFileNames: "entry-server.mjs" } },
  },
});

const { render, pages, getPageMeta, SITE_URL } = await import(
  pathToFileURL(path.join(ssrOutDir, "entry-server.mjs")).href
);

const template = await fs.readFile(path.join(outDir, "index.html"), "utf8");
const assetFiles = await fs.readdir(path.join(outDir, "assets"));
const allCss = assetFiles.filter(f => f.endsWith(".css"));

const esc = s =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function setAttr(html, selector, attr, value) {
  const re = new RegExp(`(<(?:meta|link)\\s[^>]*${selector}[^>]*\\s${attr}=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`Tag not found in template: ${selector}`);
  return html.replace(re, `$1${esc(value)}$2`);
}

function buildPage(routePath, body, metaPath = routePath) {
  const meta = getPageMeta(metaPath);
  let html = template.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(meta.title)}</title>`);
  html = setAttr(html, 'name="description"', "content", meta.description);
  html = setAttr(html, 'name="robots"', "content", meta.indexable ? "index, follow" : "noindex");
  html = setAttr(html, 'rel="canonical"', "href", meta.url);
  html = setAttr(html, 'property="og:url"', "content", meta.url);
  html = setAttr(html, 'property="og:title"', "content", meta.title);
  html = setAttr(html, 'property="og:description"', "content", meta.description);
  html = setAttr(html, 'property="og:image"', "content", meta.image);
  html = setAttr(html, 'name="twitter:title"', "content", meta.title);
  html = setAttr(html, 'name="twitter:description"', "content", meta.description);
  html = setAttr(html, 'name="twitter:image"', "content", meta.image);

  // Secondary pages load their CSS from lazy chunks; link it up front to avoid unstyled content.
  if (routePath !== "/") {
    const linked = new Set([...html.matchAll(/href="\/assets\/([^"]+\.css)"/g)].map(m => m[1]));
    const extra = allCss.filter(f => !linked.has(f)).map(f => `<link rel="stylesheet" crossorigin href="/assets/${f}">`);
    html = html.replace("</head>", `  ${extra.join("\n    ")}\n  </head>`);
  }

  if (body.includes("$RC") || body.includes('<template id="B:')) {
    throw new Error(`Route ${routePath} rendered with unresolved Suspense boundaries`);
  }
  return html.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

// Keep an empty shell for unknown routes.
const routes = Object.keys(pages);
for (const route of routes) {
  const body = await render(route);
  const file = route === "/" ? "index.html" : `${route.slice(1)}.html`;
  await fs.writeFile(path.join(outDir, file), buildPage(route, body));
  console.log(`prerendered ${route} -> ${file}`);
}

const notFoundBody = await render("/__not-found__");
await fs.writeFile(path.join(outDir, "404.html"), buildPage("/404", notFoundBody, "/404"));
console.log("prerendered 404 -> 404.html");

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(r => `  <url><loc>${r === "/" ? `${SITE_URL}/` : SITE_URL + r}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`)
  .join("\n")}
</urlset>
`;
await fs.writeFile(path.join(outDir, "sitemap.xml"), sitemap);
console.log("wrote sitemap.xml");

await fs.rm(ssrOutDir, { recursive: true, force: true });
