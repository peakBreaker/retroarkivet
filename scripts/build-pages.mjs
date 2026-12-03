// Generates the static parts of the site from the fetched data:
//   site/<slug>/index.html          show page (from templates/show.html)
//   site/<slug>/<episode-path>/     one page per episode (templates/episode-page.mjs)
//   site/sitemap.xml, site/robots.txt
// Run after fetch-data:  npm run pages

import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import vm from "node:vm";
import { renderEpisodePage } from "../templates/episode-page.mjs";
import { SITE_URL } from "../templates/page.mjs";

const root = new URL("../", import.meta.url);
const site = new URL("site/", root);
const now = new Date();

/** Run one of the generated data scripts and return what it put on `window`. */
async function loadData(file, ctx = { window: {} }) {
  vm.runInNewContext(await readFile(new URL(file, site), "utf8"), ctx);
  return ctx.window;
}

const attr = (text) =>
  String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const showTemplate = await readFile(new URL("templates/show.html", root), "utf8");
const { shows } = (await loadData("data/shows.js")).RETRO_SHOWS;
const sitemap = [`${SITE_URL}/`, `${SITE_URL}/julekalender/`, `${SITE_URL}/stott/`, `${SITE_URL}/om.html`, `${SITE_URL}/personvern/`, `${SITE_URL}/vilkar/`];
let episodePages = 0;

for (const summary of shows) {
  const show = (await loadData(`data/shows/${summary.slug}.js`)).RETRO_SHOW[summary.slug];
  const dir = new URL(`${summary.slug}/`, site);
  await mkdir(dir, { recursive: true });

  // Show page.
  const values = { slug: show.slug, title: show.title, description: show.description, image: show.image ?? "" };
  await writeFile(new URL("index.html", dir), showTemplate.replace(/\{\{(\w+)\}\}/g, (_, k) => attr(values[k])));
  sitemap.push(`${SITE_URL}/${show.slug}/`);
  if (show.about) sitemap.push(`${SITE_URL}/${show.slug}/${show.about}`);

  // Episode pages.
  const list = show.seasons.flatMap((season) => season.episodes.map((ep) => ({ ep, season })));
  const keep = new Set(list.map((x) => x.ep.path));
  for (const [i, { ep, season }] of list.entries()) {
    const epDir = new URL(`${ep.path}/`, dir);
    await mkdir(epDir, { recursive: true });
    await writeFile(new URL("index.html", epDir), renderEpisodePage({ show, season, ep, prev: list[i - 1], next: list[i + 1], now }));
    sitemap.push(`${SITE_URL}/${show.slug}/${ep.path}/`);
    episodePages++;
  }

  // Remove pages for episodes that no longer exist (and the old episode.html).
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ((entry.isDirectory() && !keep.has(entry.name)) || entry.name === "episode.html") {
      await rm(new URL(entry.name, dir), { recursive: true, force: true });
    }
  }
}

const today = now.toISOString().slice(0, 10);
await writeFile(
  new URL("sitemap.xml", site),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
    .map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`
);
await writeFile(new URL("robots.txt", site), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

// Short tracking links from go-links.json: /go/<path>/ forwards to a page with UTM tags,
// so PostHog shows which platform, post or ad brought the visitor.
const goLinks = JSON.parse(await readFile(new URL("go-links.json", root), "utf8"));
await rm(new URL("go/", site), { recursive: true, force: true });
for (const link of goLinks) {
  const params = new URLSearchParams({ utm_source: link.source, utm_medium: link.medium });
  if (link.campaign) params.set("utm_campaign", link.campaign);
  const target = `${link.to}?${params}`;
  const dir = new URL(`go/${link.path}/`, site);
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL("index.html", dir),
    `<!doctype html><html lang="nb"><head><meta charset="utf-8"><meta name="robots" content="noindex">` +
      `<title>Retroarkivet</title><meta http-equiv="refresh" content="0; url=${target}">` +
      `<link rel="canonical" href="${SITE_URL}${link.to}"></head>` +
      `<body><script>location.replace(${JSON.stringify(target)})</script><a href="${target}">Til Retroarkivet</a></body></html>\n`
  );
}

console.log(`${shows.length} show pages, ${episodePages} episode pages, ${goLinks.length} go-links, sitemap with ${sitemap.length} URLs.`);
