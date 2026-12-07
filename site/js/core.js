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
    { id: "underholdning", name: "Underholdning" },
    { id: "natur", name: "Natur og friluftsliv" },
    { id: "historie", name: "Historiske øyeblikk" },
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
          <div class="card-meta">${code ? `<span class="code">${esc(code)}</span>` : ""}${ep.year && !String(code || "").includes(ep.year) ? `<span>${ep.year}</span>` : ""}</div>
          <h3>${esc(ep.title)}</h3>
          <p>${esc(ep.synopsis)}</p>
        </div>
      </a>`;
  }

  /** @param {Show} show */
  function showCard(show) {
    const pic = show.thumb || show.image;
    const img = pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : "";
    return `
      <a class="show-card" href="${showUrl(show.slug)}">
        <div class="show-card-img">${img}</div>
        <div class="show-card-body">
          <h3>${esc(show.title)}</h3>
          <p class="show-card-meta">${years(show)}${show.episodeCount ? ` · ${show.episodeCount} ${show.collection ? (show.episodeCount === 1 ? "sending" : "sendinger") : show.episodeCount === 1 ? "episode" : "episoder"}` : ""}${show.norwayOnly ? " · kun i Norge" : ""}</p>
        </div>
      </a>`;
  }

  // Opt-out from analytics, set on /ikke-spor/ (for the owner and testers). This localStorage item
  // is only written when someone presses the button there; analytics itself stores nothing.
  const OPT_OUT_KEY = "retro-no-tracking";
  function trackingOptedOut() {
    try { return localStorage.getItem(OPT_OUT_KEY) === "1"; } catch { return false; }
  }
  function setTrackingOptOut(off) {
    try { off ? localStorage.setItem(OPT_OUT_KEY, "1") : localStorage.removeItem(OPT_OUT_KEY); } catch { /* blocked */ }
  }

  // ---- NRK player slots ----
  // Pages render <div class="player-slot" data-embed="<NRK id>"> instead of the iframe itself.
  // mountPlayers() puts NRK's player in. Payment NEVER decides whether a player shows (owner's
  // decision 7 Dec 2026, see docs/payments.md). member.js may set Retro.beforePlayer to show a
  // free-side nudge first (a skippable membership screen, or a free login from the second
  // episode); it must call play() to show the player, and any error here shows the player.
  const playerSlot = (id, title, kids = false) =>
    `<div class="player-slot" data-embed="${esc(id)}" data-title="${esc(title)}"${kids ? ' data-kids="1"' : ""}></div>`;

  const iframeFor = (slot) =>
    `<iframe src="${esc(nrkEmbedUrl(slot.dataset.embed))}" title="${esc(slot.dataset.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;

  function mountPlayers(scope = document) {
    scope.querySelectorAll(".player-slot:not([data-state])").forEach((slot) => {
      slot.dataset.state = "intro";
      const play = () => {
        if (slot.dataset.state === "open") return;
        slot.dataset.state = "open";
        slot.innerHTML = iframeFor(slot);
      };
      const intro = window.Retro.beforePlayer;
      if (!intro) return play();
      Promise.resolve().then(() => intro(slot, play)).catch(play);
    });
  }
  // Runs after every synchronous script (member.js included) has set things up.
  document.addEventListener("DOMContentLoaded", () => mountPlayers());

  // ---- Catalogue lock (config.membership.scope = "catalogue") ----
  const membershipCfg = () => (window.RETRO_CONFIG || {}).membership || {};
  /** Is the catalogue (show pages, cross-show search, /katalog/) for members only? */
  const catalogueLocked = () => {
    const m = membershipCfg();
    return !!(m.supabaseUrl && m.supabaseKey) && m.scope === "catalogue";
  };
  /** A login is stored in this browser (no network; says nothing about payment). */
  const hasSession = () => { try { return !!JSON.parse(localStorage.getItem("retro.session")); } catch { return false; } };
  /** Resolves with Retro.member once member.js has loaded (layout.js adds it to every page). */
  const whenMember = () => new Promise((resolve) => {
    if (window.Retro.member) return resolve(window.Retro.member);
    document.addEventListener("retro:member", () => resolve(window.Retro.member), { once: true });
  });

  window.Retro = {
    root, CATEGORIES, esc, allShows, loadedShow, episodesOf, showUrl, episodeUrl, nrkEmbedUrl,
    years, seasonName, playableNow, formatDate, osloToday, episodeCard, showCard,
    trackingOptedOut, setTrackingOptOut,
    playerSlot, mountPlayers, beforePlayer: null, catalogueLocked, hasSession, whenMember,
  };
})();
