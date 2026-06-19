#!/usr/bin/env node
// seo-kit: zero-dependency programmatic-SEO static generator.
// Reads data/site.json, emits dist/*.html + sitemap.xml + robots.txt.
// Per niche: replace data/site.json (and tweak the template below). No framework.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const dist = resolve(root, "dist");

const site = JSON.parse(readFileSync(resolve(root, "data/site.json"), "utf8"));
const base = site.baseUrl.replace(/\/$/, "");

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const urlFor = (slug) => (slug === "index" ? `${base}/` : `${base}/${slug}.html`);

function render(page) {
  const desc = page.intro || site.description || "";
  const canonical = urlFor(page.slug);
  const graph = [
    {
      "@type": "WebPage",
      name: page.title,
      description: desc,
      url: canonical,
      isPartOf: { "@type": "WebSite", name: site.siteName, url: `${base}/` },
    },
  ];
  const faq = Array.isArray(page.faq) ? page.faq : [];
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }
  const jsonld = { "@context": "https://schema.org", "@graph": graph };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="${esc(site.themeColor || "#000")}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:type" content="website">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<style>
:root{--c:${esc(site.themeColor || "#0b5cff")}}
*{box-sizing:border-box}body{font:16px/1.6 system-ui,sans-serif;margin:0;color:#111;background:#fff}
header,main,footer{max-width:760px;margin:0 auto;padding:1rem 1.25rem}
header{border-bottom:1px solid #eee}a{color:var(--c)}h1{margin:.2em 0}
nav a{margin-right:1rem;font-size:.95rem}footer{color:#777;font-size:.85rem;border-top:1px solid #eee;margin-top:2rem}
.faq{margin-top:2rem}.faq details{border:1px solid #eee;border-radius:8px;padding:.6rem .9rem;margin:.5rem 0}
.faq summary{cursor:pointer;font-weight:600}
.mon{margin-top:1.5rem;padding:1rem;border:1px dashed var(--c);border-radius:8px;background:#f6f9ff;font-size:.95rem}
table{border-collapse:collapse;width:100%;margin:1rem 0;font-size:.95rem}
th,td{border:1px solid #eee;padding:.45rem .6rem;text-align:left}th{background:#f6f9ff}
h2{margin-top:1.8rem}
</style>
</head>
<body>
<header>
<strong>${esc(site.siteName)}</strong>
<nav>${site.pages.map((p) => `<a href="${esc(urlFor(p.slug))}">${esc(p.h1)}</a>`).join("")}</nav>
</header>
<main>
<h1>${esc(page.h1)}</h1>
<p>${esc(page.intro || "")}</p>
${page.body || ""}
${faq.length ? `<section class="faq"><h2>FAQ</h2>${faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>` : ""}
${page.cta || site.cta ? `<aside class="mon" data-slot="monetization">${page.cta || site.cta}</aside>` : ""}
</main>
<footer>${esc(site.tagline || "")} · ${esc(site.siteName)}</footer>
</body>
</html>`;
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

let written = 0;
for (const page of site.pages) {
  const file = page.slug === "index" ? "index.html" : `${page.slug}.html`;
  writeFileSync(resolve(dist, file), render(page));
  written++;
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${site.pages.map((p) => `  <url><loc>${esc(urlFor(p.slug))}</loc></url>`).join("\n")}
</urlset>
`;
writeFileSync(resolve(dist, "sitemap.xml"), sitemap);
writeFileSync(resolve(dist, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
// GitHub Pages: skip Jekyll processing.
writeFileSync(resolve(dist, ".nojekyll"), "");

console.log(`seo-kit: built ${written} page(s) + sitemap.xml + robots.txt → dist/`);
