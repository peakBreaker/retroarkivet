// Shared helpers for every page. Plain script (no modules) so the site also
// works opened from disk. Pages set <html data-root="../"> to say how deep they are.

/**
 * @typedef {{
 *   id: string, number: number, title: string, synopsis: string, year: number|null,
 *   firstAired: string|null, durationMin: number, image: string|null, imageLarge: string|null,
 *   cast: string[], availableFrom: string|null, availableTo: string|null,
 *   nrkUrl: string, embeddable: boolean, geoBlocked: boolean
 * }} Episode
 * @typedef {{ number: number, title: string, label: string|null, episodes: Episode[] }} Season
 * @typedef {{
 *   slug: string, title: string, description: string, category: string, about: string|null,
 *   image: string|null, backdrop: string|null, years: [number, number]|null, nrkUrl: string,
 *   episodeCount?: number, minutes?: number, norwayOnly?: boolean, seasons?: Season[]
 * }} Show
 */

(function () {
  const root = document.documentElement.dataset.root || "";

  const CATEGORIES = [
    { id: "julekalender", name: "Julekalendere" },
    { id: "humor", name: "Humor" },
    { id: "barn", name: "Barne-TV" },
    { id: "drama", name: "Drama" },
  ];

  const esc = (text) =>
    String(text ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );

  /** @returns {Show[]} */
  const allShows = () => (window.RETRO_SHOWS && window.RETRO_SHOWS.shows) || [];
  /** @returns {Show|null} full show with seasons, if its data file is loaded */
  const loadedShow = (slug) => (window.RETRO_SHOW && window.RETRO_SHOW[slug]) || null;
  const episodesOf = (show) => (show.seasons || []).flatMap((s) => s.episodes);

  const showUrl = (slug) => `${root}${slug}/`;
  const episodeUrl = (slug, ep) => `${root}${slug}/${ep.path}/`;
  const nrkEmbedUrl = (id) => `https://static.nrk.no/ludo/latest/video-embed.html#id=${encodeURIComponent(id)}`;
  const years = (show) => (show.years ? [...new Set(show.years)].join("–") : "");

  function seasonName(season) {
    if (season.label) return season.label;
    const y = [...new Set(season.episodes.map((e) => e.year).filter(Boolean))].sort().join("–");
    return y && y !== season.title ? `${season.title} · ${y}` : season.title;
  }

  /** Can this episode be played in NRK's embedded player right now? */
  function playableNow(ep) {
    if (ep.embeddable) return true;
    return !!ep.availableFrom && new Date(ep.availableFrom) <= new Date();
  }

  function formatDate(iso) {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
  }

  /** Today's date in Norway as { year, month (1-12), day }. */
  function osloToday() {
    const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo" })
      .format(new Date()).split("-").map(Number);
    return { year, month, day };
  }

  function episodeCard(slug, ep, code) {
    const img = ep.image ? `<img src="${esc(ep.image)}" alt="" loading="lazy">` : `<span class="card-noimg">▶</span>`;
    return `
      <a class="card" href="${episodeUrl(slug, ep)}">
        <div class="card-screen">
          ${img}
          <span class="card-play" aria-hidden="true"></span>
          ${ep.durationMin ? `<span class="card-time">${ep.durationMin} min</span>` : ""}
        </div>
        <div class="card-body">
          <div class="card-meta">${code ? `<span class="code">${esc(code)}</span>` : ""}${ep.year ? `<span>${ep.year}</span>` : ""}</div>
          <h3>${esc(ep.title)}</h3>
          <p>${esc(ep.synopsis)}</p>
        </div>
      </a>`;
  }

  /** @param {Show} show */
  function showCard(show) {
    const img = show.image ? `<img src="${esc(show.image)}" alt="" loading="lazy">` : "";
    return `
      <a class="show-card" href="${showUrl(show.slug)}">
        <div class="show-card-img">${img}</div>
        <div class="show-card-body">
          <h3>${esc(show.title)}</h3>
          <p class="show-card-meta">${years(show)}${show.episodeCount ? ` · ${show.episodeCount} episoder` : ""}${show.norwayOnly ? " · kun i Norge" : ""}</p>
        </div>
      </a>`;
  }

  // ---- NRK player slots ----
  // Pages render <div class="player-slot" data-embed="<NRK id>"> instead of the iframe itself.
  // mountPlayers() puts NRK's player in, unless member.js has set a paywall (Retro.playerGate)
  // and the visitor isn't a member; then the slot shows the paywall box instead.
  const playerSlot = (id, title) =>
    `<div class="player-slot" data-embed="${esc(id)}" data-title="${esc(title)}"></div>`;

  const iframeFor = (slot) =>
    `<iframe src="${esc(nrkEmbedUrl(slot.dataset.embed))}" title="${esc(slot.dataset.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;

  function mountPlayers(scope = document) {
    const slots = [...scope.querySelectorAll(".player-slot:not([data-state])")];
    if (!slots.length) return;
    slots.forEach((s) => (s.dataset.state = "checking"));
    const gate = window.Retro.playerGate;
    Promise.resolve(gate ? gate() : { ok: true })
      .catch(() => ({ ok: false, html: "" }))
      .then((result) => slots.forEach((slot) => {
        slot.dataset.state = result.ok ? "open" : "locked";
        slot.innerHTML = result.ok ? iframeFor(slot) : result.html;
      }));
  }
  // Runs after every synchronous script (member.js included) has set things up.
  document.addEventListener("DOMContentLoaded", () => mountPlayers());

  window.Retro = {
    root, CATEGORIES, esc, allShows, loadedShow, episodesOf, showUrl, episodeUrl, nrkEmbedUrl,
    years, seasonName, playableNow, formatDate, osloToday, episodeCard, showCard,
    playerSlot, mountPlayers, playerGate: null,
  };
})();
