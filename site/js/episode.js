// Episode page: NRK player in a TV frame, facts, cast, more from the season.
(function () {
  const F = window.Fleksnes;
  const root = document.getElementById("episode");

  function player(ep) {
    if (!ep.embeddable) {
      return `
        <div class="player-off">
          <p>NRK tillater ikke innbygging av denne episoden.</p>
          <a class="btn" href="${F.esc(ep.nrkUrl)}">Se episoden på NRK TV</a>
        </div>`;
    }
    return `<iframe src="${F.esc(F.nrkEmbedUrl(ep.id))}" title="${F.esc(ep.title)}"
      allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  }

  function factRow(label, value) {
    return value ? `<div><dt>${label}</dt><dd>${F.esc(value)}</dd></div>` : "";
  }

  function neighbour(ep, label, cls) {
    if (!ep) return `<span></span>`;
    return `
      <a class="neighbour ${cls}" href="${F.episodeUrl(ep)}">
        <small>${label} · ${F.episodeCode(ep)}</small>
        <span>${F.esc(ep.title)}</span>
      </a>`;
  }

  function render(ep, season, prev, next) {
    document.title = `${ep.title} – Fleksnes-arkivet`;
    const more = season.episodes.filter((e) => e.id !== ep.id).slice(0, 4);
    const cast = ep.cast.length
      ? `<h2>Medvirkende</h2><ul class="cast">${ep.cast
          .map((c, i) => `<li${i === 0 ? ' class="lead-actor"' : ""}>${F.esc(c.name)}</li>`)
          .join("")}</ul>`
      : "";

    root.innerHTML = `
      <section class="stage">
        <div class="wrap stage-inner">
          <a class="back" href="index.html#sesong-${season.number}">← ${F.esc(F.seasonName(season))}</a>
          <p class="eyebrow">${F.episodeCode(ep)}${ep.year ? ` · ${ep.year}` : ""}</p>
          <h1>${F.esc(ep.title)}</h1>
          <div class="cabinet">
            <div class="cabinet-screen">${player(ep)}</div>
            <div class="cabinet-panel" aria-hidden="true">
              <span class="brand">Fleksnes</span>
              <span class="knob"></span><span class="knob"></span>
            </div>
          </div>
          <p class="credit">Video: NRK · <a href="${F.esc(ep.nrkUrl)}">Åpne på NRK TV ↗</a></p>
        </div>
      </section>

      <section class="wrap episode-body">
        <div class="episode-text">
          ${ep.synopsis ? `<p class="synopsis">${F.esc(ep.synopsis)}</p>` : ""}
          ${cast}
        </div>
        <aside class="factbox">
          <h2>Fakta</h2>
          <dl>
            ${factRow("Sesong", F.seasonName(season))}
            ${factRow("Episode", String(ep.number))}
            ${factRow("Produsert", ep.year && String(ep.year))}
            ${factRow("Først vist", F.formatDate(ep.firstAired))}
            ${factRow("Lengde", `${ep.durationMin} minutter`)}
            ${factRow("Kanal", "NRK")}
          </dl>
        </aside>
      </section>

      <nav class="wrap neighbours">
        ${neighbour(prev, "← Forrige", "prev")}
        ${neighbour(next, "Neste →", "next")}
      </nav>

      ${more.length ? `
        <section class="wrap more">
          <p class="eyebrow">Flere episoder</p>
          <h2>${F.esc(F.seasonName(season))}</h2>
          <div class="grid">${more.map(F.episodeCard).join("")}</div>
        </section>` : ""}`;
  }

  const id = new URLSearchParams(location.search).get("id");
  const index = F.episodes.findIndex((e) => e.id === id);
  if (index === -1) {
    root.innerHTML = `<div class="wrap empty-page"><h1>Fant ikke episoden</h1><p><a class="btn" href="index.html#episoder">Til alle episodene</a></p></div>`;
    return;
  }
  const ep = F.episodes[index];
  const season = F.seasons.find((s) => s.number === ep.season);
  render(ep, season, F.episodes[index - 1], F.episodes[index + 1]);
})();
