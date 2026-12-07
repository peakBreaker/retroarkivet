// One static page per episode: /<show>/<episode-path>/
// Rendered at build time so search engines see the full content.

import { SITE_URL, esc, head, shell, formatDate } from "./page.mjs";

const ROOT = "../../";
const nrkEmbedUrl = (id) => `https://static.nrk.no/ludo/latest/video-embed.html#id=${encodeURIComponent(id)}`;

function seasonName(season) {
  if (season.label) return season.label;
  const y = [...new Set(season.episodes.map((e) => e.year).filter(Boolean))].sort().join("–");
  return y && y !== season.title ? `${season.title} · ${y}` : season.title;
}

function card(show, ep, code) {
  return `
      <a class="card" href="../${ep.path}/">
        <div class="card-screen">
          ${ep.image ? `<img src="${esc(ep.image)}" alt="" loading="lazy">` : `<span class="card-noimg">▶</span>`}
          <span class="card-play" aria-hidden="true"></span>
          ${ep.durationMin ? `<span class="card-time">${ep.durationMin} min</span>` : ""}
        </div>
        <div class="card-body">
          <div class="card-meta"><span class="code">${esc(code)}</span>${ep.year && !code.includes(ep.year) ? `<span>${ep.year}</span>` : ""}</div>
          <h3>${esc(ep.title)}</h3>
          <p>${esc(ep.synopsis)}</p>
        </div>
      </a>`;
}

/** "10. oktober 1969" when NRK knows the date and it fits the production year, otherwise the year. */
const airDate = (ep) =>
  ep.firstAired && Number(ep.firstAired.slice(0, 4)) === ep.year
    ? new Date(`${ep.firstAired}T12:00:00Z`).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" })
    : String(ep.year ?? "");

/**
 * @param {{ show: any, season: any, ep: any, prev?: {ep:any, season:any}, next?: {ep:any, season:any}, now: Date }} p
 */
export function renderEpisodePage({ show, season, ep, prev, next, now }) {
  const multiSeason = show.seasons.length > 1;
  const isCalendar = show.category === "julekalender";
  const code = (s, e) => (show.collection ? airDate(e) : multiSeason ? `S${s.number} · E${e.number}` : isCalendar ? `Luke ${e.number}` : `Episode ${e.number}`);
  const url = `${SITE_URL}/${show.slug}/${ep.path}/`;
  const genericTitle = /^(episode|del)\s*\d*$/i.test(ep.title);
  const heading = genericTitle ? `${show.title} – ${code(season, ep).replace(" · ", ", ")}` : ep.title;
  const playable = ep.embeddable || (ep.availableFrom && new Date(ep.availableFrom) <= now);

  const title = `${heading}${genericTitle ? "" : ` – ${show.title}`}${ep.year ? ` (${ep.year})` : ""} | Retroarkivet`;
  const description = ep.synopsis
    ? `${ep.synopsis.slice(0, 150)}${ep.synopsis.length > 150 ? "…" : ""} Se episoden fra NRK.`
    : `Se ${show.title}, ${code(season, ep).toLowerCase()}, fra NRK-arkivet.`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "TVEpisode",
      name: heading,
      episodeNumber: ep.number,
      ...(ep.synopsis && { description: ep.synopsis }),
      ...(ep.firstAired && { datePublished: ep.firstAired }),
      ...(ep.image && { image: ep.imageLarge || ep.image }),
      ...(ep.durationMin && { timeRequired: `PT${ep.durationMin}M` }),
      ...(ep.cast.length && { actor: ep.cast.map((name) => ({ "@type": "Person", name })) }),
      inLanguage: "nb",
      url,
      partOfSeries: { "@type": "TVSeries", name: show.title, url: `${SITE_URL}/${show.slug}/` },
      ...(multiSeason && { partOfSeason: { "@type": "TVSeason", seasonNumber: season.number, name: seasonName(season) } }),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Retroarkivet", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: show.title, item: `${SITE_URL}/${show.slug}/` },
        { "@type": "ListItem", position: 3, name: heading, item: url },
      ],
    },
  ];

  // The slot gets NRK's player from js/core.js. It is never behind payment; member.js may show a
  // skippable membership screen or a free login first. data-kids makes those address adults.
  // data-cal-day: a Christmas calendar episode, free of every step once its door is open (member.js).
  const kids = show.category === "barn" || show.category === "julekalender";
  const calDay = show.category === "julekalender" && ep.number ? ` data-cal-day="${ep.number}"` : "";
  const player = playable
    ? `<div class="player-slot" data-embed="${esc(ep.id)}" data-title="${esc(heading)}"${kids ? ' data-kids="1"' : ""}${calDay}><noscript><div class="player-off"><a class="btn" href="${esc(nrkEmbedUrl(ep.id))}">Spill av hos NRK</a></div></noscript></div>`
    : `<div class="player-off"><p>${ep.availableFrom && new Date(ep.availableFrom) > now
        ? `Episoden kommer på NRK ${esc(formatDate(ep.availableFrom))}.`
        : "NRK tillater ikke innbygging av denne episoden."}</p></div>`;

  const fact = (label, value) => (value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : "");
  const neighbour = (x, label, cls) =>
    x ? `<a class="neighbour ${cls}" href="../${x.ep.path}/"><small>${label} · ${esc(code(x.season, x.ep))}</small><span>${esc(x.ep.title)}</span></a>` : "<span></span>";
  const more = season.episodes.filter((e) => e.id !== ep.id).slice(0, 4);

  const body = `
  <main>
    <section class="stage">
      <div class="wrap stage-inner">
        <nav class="crumbs"><a href="${ROOT}">Retroarkivet</a> › <a href="../">${esc(show.title)}</a>${multiSeason ? ` › <a href="../#sesong-${season.number}">${esc(seasonName(season))}</a>` : ""}</nav>
        <p class="eyebrow">${show.collection ? esc(`${season.title} · ${airDate(ep)}`) : `${esc(code(season, ep))}${ep.year ? ` · ${ep.year}` : ""}`}</p>
        <h1>${esc(heading)}</h1>
        <div class="cabinet">
          <div class="cabinet-screen">${player}</div>
          <div class="cabinet-panel" aria-hidden="true">
            <span class="brand">${esc(show.title)}</span><span class="knob"></span><span class="knob"></span>
          </div>
        </div>
        <p class="credit">Video: NRK</p>
      </div>
    </section>

    <section class="wrap episode-body">
      <div class="episode-text">
        ${ep.synopsis ? `<p class="synopsis">${esc(ep.synopsis)}</p>` : ""}
        ${ep.cast.length ? `<h2>Medvirkende</h2><ul class="cast">${ep.cast.map((c, i) => `<li${i === 0 ? ' class="lead-actor"' : ""}>${esc(c)}</li>`).join("")}</ul>` : ""}
        <p class="show-blurb"><strong>Om ${esc(show.title)}:</strong> ${esc(show.description)} <a href="../">Se alle ${show.collection ? "sendingene" : "episodene"} →</a></p>
      </div>
      <aside class="factbox">
        <h2>Fakta</h2>
        <dl>
          ${fact(show.collection ? "Samling" : "Serie", show.title)}
          ${multiSeason ? fact(show.collection ? "Tiår" : "Sesong", seasonName(season)) : ""}
          ${show.collection ? "" : fact(isCalendar ? "Luke" : "Episode", String(ep.number))}
          ${fact("Produsert", ep.year && String(ep.year))}
          ${fact("Først vist", show.collection && airDate(ep) === String(ep.year ?? "") ? null : formatDate(ep.firstAired))}
          ${fact("Lengde", ep.durationMin ? `${ep.durationMin} minutter` : null)}
          ${fact("Kanal", "NRK")}
        </dl>
        <a class="btn btn-block" href="../">Alle ${show.collection ? "sendingene" : "episodene"}</a>
        <button class="btn btn-light btn-block share-btn" type="button" data-share data-share-title="${esc(heading)} – ${esc(show.title)}">↗ Del ${show.collection ? "sendingen" : "episoden"}</button>
      </aside>
    </section>

    <nav class="wrap neighbours">${neighbour(prev, "← Forrige", "prev")}${neighbour(next, "Neste →", "next")}</nav>

    ${more.length ? `
    <section class="wrap more">
      <p class="eyebrow">Flere ${show.collection ? "sendinger" : "episoder"}</p>
      <h2>${esc(multiSeason ? seasonName(season) : show.title)}</h2>
      <div class="grid">${more.map((e) => card(show, e, code(season, e))).join("")}</div>
    </section>` : ""}
  </main>`;

  return `<!doctype html>
<html lang="nb" data-root="${ROOT}">
${head({ title, description, image: ep.imageLarge || ep.image || show.image, url, root: ROOT, type: "video.episode", jsonLd })}
${shell(ROOT, "episode", body)}
</html>
`;
}
