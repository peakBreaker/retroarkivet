// Front page: hero art, stats, episode of the week, season guide with search.
(function () {
  const F = window.Fleksnes;
  const $ = (id) => document.getElementById(id);

  function renderArt() {
    if (F.art.image) $("hero-img").src = F.art.image;
    if (F.art.backdrop) $("teaser-img").src = F.art.backdrop;
  }

  function renderStats() {
    const hours = Math.round(F.episodes.reduce((sum, e) => sum + e.durationMin, 0) / 60);
    const stats = [
      [F.episodes.length, "episoder"],
      [F.seasons.length, "sesonger"],
      [`${hours} timer`, "med Fleksnes"],
      ["1972–2002", "på NRK"],
    ];
    $("stats").innerHTML = stats
      .map(([value, label]) => `<div><dt>${value}</dt><dd>${label}</dd></div>`)
      .join("");
  }

  function renderFeatured() {
    const ep = F.episodeOfTheWeek();
    if (!ep) return;
    $("featured").innerHTML = `
      <a class="tv" href="${F.episodeUrl(ep)}" aria-label="Se ${F.esc(ep.title)}">
        <div class="tv-screen">
          ${ep.imageLarge ? `<img src="${F.esc(ep.imageLarge)}" alt="">` : ""}
          <span class="tv-play" aria-hidden="true"></span>
        </div>
        <div class="tv-panel" aria-hidden="true">
          <span class="knob"></span><span class="knob"></span><span class="grille"></span>
        </div>
      </a>
      <div class="featured-text">
        <p class="eyebrow">Ukens episode</p>
        <h2>${F.esc(ep.title)}</h2>
        <p class="featured-meta">${F.episodeCode(ep)} · ${ep.year ?? ""} · ${ep.durationMin} min</p>
        <p class="featured-synopsis">${F.esc(ep.synopsis)}</p>
        <a class="btn" href="${F.episodeUrl(ep)}">▶ Se episoden</a>
      </div>`;
  }

  function renderPills() {
    $("season-pills").innerHTML = F.seasons
      .map((s) => `<a href="#sesong-${s.number}">${F.seasonShort(s)}</a>`)
      .join("");
  }

  function matches(ep, q) {
    const cast = ep.cast.map((c) => c.name).join(" ");
    return `${ep.title} ${ep.synopsis} ${ep.year ?? ""} ${cast}`.toLowerCase().includes(q);
  }

  function renderSeasons(query) {
    const q = (query || "").trim().toLowerCase();
    const html = F.seasons
      .map((s) => {
        const eps = q ? s.episodes.filter((e) => matches(e, q)) : s.episodes;
        if (!eps.length) return "";
        return `
          <section class="season" id="sesong-${s.number}">
            <header class="season-head">
              <span class="season-badge">${F.seasonShort(s)}</span>
              <div>
                <h3>${F.esc(F.seasonName(s))}</h3>
                <p>${eps.length} ${eps.length === 1 ? "episode" : "episoder"}</p>
              </div>
            </header>
            <div class="grid">${eps.map(F.episodeCard).join("")}</div>
          </section>`;
      })
      .join("");
    $("seasons").innerHTML =
      html || `<p class="empty">Ingen episoder passet «${F.esc(query)}». Prøv et annet ord.</p>`;
  }

  function wireRandom() {
    $("random-episode").addEventListener("click", (event) => {
      event.preventDefault();
      const ep = F.episodes[Math.floor(Math.random() * F.episodes.length)];
      location.href = F.episodeUrl(ep);
    });
  }

  if (!F.episodes.length) {
    $("seasons").innerHTML = `<p class="empty">Fant ingen episoder. Kjør <code>npm run fetch</code>.</p>`;
    return;
  }
  renderArt();
  renderStats();
  renderFeatured();
  renderPills();
  renderSeasons("");
  wireRandom();
  const search = $("search");
  search.addEventListener("input", () => renderSeasons(search.value));
})();
