// Shared helpers for all pages. Plain script (no modules) so the site
// also works when opened straight from disk. Reads window.FLEKSNES_DATA
// from data/episodes.js and exposes window.Fleksnes.

/**
 * @typedef {{ name: string, role: string }} Contributor
 * @typedef {{
 *   id: string, season: number, number: number, title: string, synopsis: string,
 *   year: number|null, firstAired: string|null, durationMin: number,
 *   image: string|null, imageLarge: string|null, cast: Contributor[],
 *   nrkUrl: string, embeddable: boolean, geoBlocked: boolean
 * }} Episode
 * @typedef {{ number: number, title: string, label: string|null, years: number[], episodes: Episode[] }} Season
 */

(function () {
  const data = window.FLEKSNES_DATA || { seasons: [], art: {} };

  /** @type {Season[]} */
  const seasons = data.seasons;
  /** @type {Episode[]} */
  const episodes = seasons.flatMap((s) => s.episodes);

  const esc = (text) =>
    String(text ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );

  const episodeUrl = (ep) => `episode.html?id=${encodeURIComponent(ep.id)}`;
  const episodeCode = (ep) => `S${ep.season} · E${ep.number}`;
  const nrkEmbedUrl = (id) =>
    `https://static.nrk.no/ludo/latest/video-embed.html#id=${encodeURIComponent(id)}`;

  /** Short season name for pills: "1", "2" … "1988", "Ekstra". */
  const seasonShort = (s) => (s.number === 6 ? "1988" : s.number === 7 ? "Ekstra" : String(s.number));

  function seasonName(s) {
    if (s.label) return s.label;
    const years = [...s.years].sort();
    return `${s.title}${years.length ? ` · ${years.join("–")}` : ""}`;
  }

  function formatDate(iso) {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
  }

  /** The same episode for everyone all week, from the original 1972–82 seasons. */
  function episodeOfTheWeek() {
    const pool = episodes.filter((e) => e.season <= 5);
    const week = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
    return pool[week % pool.length];
  }

  function episodeCard(ep) {
    const img = ep.image
      ? `<img src="${esc(ep.image)}" alt="" loading="lazy">`
      : `<span class="card-noimg">Fleksnes</span>`;
    return `
      <a class="card" href="${episodeUrl(ep)}">
        <div class="card-screen">
          ${img}
          <span class="card-play" aria-hidden="true"></span>
          <span class="card-time">${ep.durationMin} min</span>
        </div>
        <div class="card-body">
          <div class="card-meta"><span class="code">${episodeCode(ep)}</span>${ep.year ? `<span>${ep.year}</span>` : ""}</div>
          <h3>${esc(ep.title)}</h3>
          <p>${esc(ep.synopsis)}</p>
        </div>
      </a>`;
  }

  window.Fleksnes = {
    art: data.art || {},
    seasons,
    episodes,
    esc,
    episodeUrl,
    episodeCode,
    nrkEmbedUrl,
    seasonShort,
    seasonName,
    formatDate,
    episodeOfTheWeek,
    episodeCard,
  };
})();
