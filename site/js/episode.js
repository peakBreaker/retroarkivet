// Episode page: NRK player in a TV cabinet, facts, cast, more from the season.
(function () {
  const R = window.Retro;
  const slug = document.body.dataset.show;
  const show = R.loadedShow(slug);
  const app = document.getElementById("app");
  const id = new URLSearchParams(location.search).get("id");

  const notFound = () => {
    app.innerHTML = `<div class="wrap empty-page"><h1>Fant ikke episoden</h1><p><a class="btn" href="./">Til serien</a></p></div>`;
  };
  if (!show) return notFound();

  const list = show.seasons.flatMap((s) => s.episodes.map((ep) => ({ ep, season: s })));
  const index = list.findIndex((x) => x.ep.id === id);
  if (index === -1) return notFound();

  const { ep, season } = list[index];
  const prev = list[index - 1];
  const next = list[index + 1];
  const multiSeason = show.seasons.length > 1;
  const code = (s, e) => (multiSeason ? `S${s.number} · E${e.number}` : `Episode ${e.number}`);

  document.title = `${ep.title} – ${show.title} | Retroarkivet`;

  function player() {
    if (R.playableNow(ep)) {
      return `<iframe src="${R.esc(R.nrkEmbedUrl(ep.id))}" title="${R.esc(ep.title)}"
        allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    }
    const when = ep.availableFrom && new Date(ep.availableFrom) > new Date()
      ? `Episoden kommer på NRK ${R.formatDate(ep.availableFrom)}.`
      : "NRK tillater ikke innbygging av denne episoden.";
    return `<div class="player-off"><p>${when}</p><a class="btn" href="${R.esc(ep.nrkUrl)}">Se på NRK TV</a></div>`;
  }

  const factRow = (label, value) => (value ? `<div><dt>${label}</dt><dd>${R.esc(value)}</dd></div>` : "");
  const neighbour = (x, label, cls) =>
    x
      ? `<a class="neighbour ${cls}" href="${R.episodeUrl(slug, x.ep)}"><small>${label} · ${code(x.season, x.ep)}</small><span>${R.esc(x.ep.title)}</span></a>`
      : "<span></span>";
  const more = season.episodes.filter((e) => e.id !== ep.id).slice(0, 4);

  app.innerHTML = `
    <section class="stage">
      <div class="wrap stage-inner">
        <a class="back" href="./#sesong-${season.number}">← ${R.esc(show.title)}${multiSeason ? ` · ${R.esc(R.seasonName(season))}` : ""}</a>
        <p class="eyebrow">${code(season, ep)}${ep.year ? ` · ${ep.year}` : ""}</p>
        <h1>${R.esc(ep.title)}</h1>
        <div class="cabinet">
          <div class="cabinet-screen">${player()}</div>
          <div class="cabinet-panel" aria-hidden="true">
            <span class="brand">${R.esc(show.title)}</span><span class="knob"></span><span class="knob"></span>
          </div>
        </div>
        <p class="credit">Video: NRK${ep.geoBlocked ? " · kan bare ses i Norge" : ""} · <a href="${R.esc(ep.nrkUrl)}">Åpne på NRK TV ↗</a></p>
      </div>
    </section>

    <section class="wrap episode-body">
      <div class="episode-text">
        ${ep.synopsis ? `<p class="synopsis">${R.esc(ep.synopsis)}</p>` : ""}
        ${ep.cast.length ? `<h2>Medvirkende</h2><ul class="cast">${ep.cast.map((c, i) => `<li${i === 0 ? ' class="lead-actor"' : ""}>${R.esc(c)}</li>`).join("")}</ul>` : ""}
      </div>
      <aside class="factbox">
        <h2>Fakta</h2>
        <dl>
          ${factRow("Serie", show.title)}
          ${multiSeason ? factRow("Sesong", R.seasonName(season)) : ""}
          ${factRow("Episode", String(ep.number))}
          ${factRow("Produsert", ep.year && String(ep.year))}
          ${factRow("Først vist", R.formatDate(ep.firstAired))}
          ${factRow("Lengde", ep.durationMin ? `${ep.durationMin} minutter` : null)}
        </dl>
        <a class="btn btn-block" href="./">Alle episodene</a>
      </aside>
    </section>

    <nav class="wrap neighbours">${neighbour(prev, "← Forrige", "prev")}${neighbour(next, "Neste →", "next")}</nav>

    ${more.length ? `
      <section class="wrap more">
        <p class="eyebrow">Flere episoder</p>
        <h2>${R.esc(multiSeason ? R.seasonName(season) : show.title)}</h2>
        <div class="grid">${more.map((e) => R.episodeCard(slug, e, code(season, e))).join("")}</div>
      </section>` : ""}`;
})();
