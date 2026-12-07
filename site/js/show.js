// Show page: hero, stats, and the full episode guide with search.
(function () {
  const R = window.Retro;
  const slug = document.body.dataset.show;
  const show = R.loadedShow(slug);
  const app = document.getElementById("app");

  if (!show) {
    app.innerHTML = `<div class="wrap empty-page"><h1>Fant ikke serien</h1><p><a class="btn" href="${R.root}">Til forsiden</a></p></div>`;
    return;
  }

  // With the catalogue locked (config.membership.scope = "catalogue"), the show guide is for
  // members; everyone else gets the catalogue offer for this show, so links from episode pages
  // ("Alle episodene", the breadcrumb) are not a dead end (owner's decision 7 Dec 2026, funnel
  // change the same day). Episode pages themselves stay free and are never checked.
  let offer = `${R.root || "./"}katalog/?serie=${encodeURIComponent(slug)}`;
  // Remember the episode the visitor came from, so the offer can link back to it.
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === location.origin && /^\/[^/]+\/[^/]+\/$/.test(ref.pathname)) offer += `&fra=${encodeURIComponent(ref.pathname)}`;
  } catch { /* no referrer */ }
  if (R.catalogueLocked()) {
    if (!R.hasSession()) return location.replace(offer);
    app.innerHTML = `<div class="wrap empty-page"><p class="lead">Laster …</p></div>`;
    R.whenMember().then((m) => m.status()).then((st) => {
      if (st.active) return render();
      if (st.error) {
        app.innerHTML = `<div class="wrap empty-page"><p class="lead">Fikk ikke kontakt med medlemsserveren. Last siden på nytt om litt.</p></div>`;
        return;
      }
      location.replace(offer);
    });
    return;
  }
  render();

  function render() {
  const episodes = R.episodesOf(show);
  const multiSeason = show.seasons.length > 1;
  const code = (season, ep) => (show.collection ? (ep.firstAired && Number(ep.firstAired.slice(0, 4)) === ep.year ? R.formatDate(ep.firstAired) : String(ep.year ?? "")) : multiSeason ? `S${season.number} · E${ep.number}` : `Episode ${ep.number}`);
  const decades = show.collection && show.seasons.every((s) => /tallet$/.test(s.title));
  const groupWord = decades ? ["tiår", "tiår"] : show.collection ? ["del", "deler"] : ["sesong", "sesonger"];
  const hours = Math.round(episodes.reduce((sum, e) => sum + e.durationMin, 0) / 60);
  const category = R.CATEGORIES.find((c) => c.id === show.category);

  app.innerHTML = `
    <section class="hero">
      ${show.image ? `<img class="hero-img" src="${R.esc(show.image)}" alt="">` : ""}
      <div class="hero-shade"></div>
      <div class="hero-content wrap">
        <p class="eyebrow">${R.esc(category ? category.name : "NRK")} · ${R.years(show)}</p>
        <h1>${R.esc(show.title)}</h1>
        <p class="lead">${R.esc(show.description)}</p>
        <div class="hero-actions">
          <a class="btn" href="#episoder">Se ${show.collection ? "sendingene" : "episodene"}</a>
          <a class="btn btn-light" id="random-episode" href="#">🎲 Tilfeldig episode</a>
          ${show.about ? `<a class="btn btn-light" href="${R.esc(show.about)}">Les historien</a>` : ""}
        </div>
      </div>
    </section>

    <div class="stats-band">
      <dl class="stats wrap">
        <div><dt>${episodes.length}</dt><dd>${show.collection ? "sendinger" : "episoder"}</dd></div>
        <div><dt>${show.seasons.length}</dt><dd>${show.seasons.length === 1 ? groupWord[0] : groupWord[1]}</dd></div>
        <div><dt>${hours ? `${hours} t` : `${episodes.reduce((s, e) => s + e.durationMin, 0)} min`}</dt><dd>å se</dd></div>
        <div><dt>${R.years(show)}</dt><dd>på NRK</dd></div>
      </dl>
    </div>

    <section class="episodes" id="episoder">
      <div class="toolbar">
        <div class="wrap toolbar-inner">
          <div class="season-pills">${multiSeason ? show.seasons.map((s) => `<a href="#sesong-${s.number}">${show.collection ? R.esc(s.title) : s.number}</a>`).join("") : `<strong>${episodes.length} episoder</strong>`}</div>
          <label class="search">
            <span class="sr-only">Søk i episodene</span>
            <input id="search" type="search" placeholder="Søk i ${R.esc(show.title)} …" autocomplete="off">
          </label>
        </div>
      </div>
      <div class="wrap" id="seasons"></div>
    </section>

    <p class="wrap credit-line">${show.collection ? `Alle sendingene spilles av i NRKs avspiller. <a href="${R.esc(show.nrkUrl)}">NRK TV ↗</a>` : `Alle episoder spilles av i NRKs avspiller. <a href="${R.esc(show.nrkUrl)}">${R.esc(show.title)} på NRK TV ↗</a>`}</p>`;

  const seasonsEl = document.getElementById("seasons");

  function matches(ep, q) {
    return `${ep.title} ${ep.synopsis} ${ep.year ?? ""} ${ep.cast.join(" ")}`.toLowerCase().includes(q);
  }

  function renderSeasons(query) {
    const q = (query || "").trim().toLowerCase();
    const html = show.seasons
      .map((s) => {
        const eps = q ? s.episodes.filter((e) => matches(e, q)) : s.episodes;
        if (!eps.length) return "";
        const head = multiSeason
          ? `<header class="season-head"><span class="season-badge">${decades ? `’${s.title.slice(2, 4)}` : s.number}</span><div><h3>${R.esc(R.seasonName(s))}</h3><p>${eps.length} ${show.collection ? "sendinger" : "episoder"}</p></div></header>`
          : "";
        return `<section class="season" id="sesong-${s.number}">${head}<div class="grid">${eps.map((e) => R.episodeCard(slug, e, code(s, e))).join("")}</div></section>`;
      })
      .join("");
    seasonsEl.innerHTML = html || `<p class="empty">Ingen episoder passet «${R.esc(query)}».</p>`;
  }

  renderSeasons("");
  const search = document.getElementById("search");
  search.addEventListener("input", () => renderSeasons(search.value));
  document.getElementById("random-episode").addEventListener("click", (event) => {
    event.preventDefault();
    location.href = R.episodeUrl(slug, episodes[Math.floor(Math.random() * episodes.length)]);
  });
  }
})();
