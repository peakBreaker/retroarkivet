// Shared pieces for pages generated at build time (episode pages).
// Kept small and plain so the markup is easy to edit.

export const SITE_URL = "https://retroarkivet.no";

export const esc = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

/** <head> with SEO and share-preview tags. `root` is the relative path to the site root. */
export function head({ title, description, image, url, root, type = "website", jsonLd = [] }) {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(url)}">
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="Retroarkivet">
  <meta property="og:locale" content="nb_NO">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  ${image ? `<meta property="og:image" content="${esc(image)}">` : ""}
  <meta property="og:url" content="${esc(url)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,400..900,100,1;1,9..144,400..900,100,1&family=Inter:wght@400;500;600;700&display=swap">
  <link rel="stylesheet" href="${root}css/style.css">
  ${jsonLd.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, "\\u003c")}</script>`).join("\n  ")}
</head>`;
}

/** Header/footer placeholders and the shared scripts (layout.js fills them in). */
export const shell = (root, page, body) => `<body data-page="${page}">
  <header id="site-header"></header>
${body}
  <footer id="site-footer"></footer>
  <script src="${root}js/config.js"></script>
  <script src="${root}js/core.js"></script>
  <script src="${root}js/layout.js"></script>
  <script src="${root}js/member.js"></script>
</body>`;

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Oslo" }) : null;
