// Front page: mosaic hero, Christmas calendar banner, all shows by category.
(function () {
  const R = window.Retro;
  const shows = R.allShows();
  const app = document.getElementById("app");
  const today = R.osloToday();
  const advent = today.month === 12 && today.day <= 24;

  const totalEpisodes = shows.reduce((sum, s) => sum + (s.episodeCount || 0), 0);
  const totalHours = Math.round(shows.reduce((sum, s) => sum + (s.minutes || 0), 0) / 60);
  const mosaic = shows.filter((s) => s.image).slice(0, 12);

  // Christmas calendars first during advent, last the rest of the year.
  const categories = advent
    ? R.CATEGORIES
    : [...R.CATEGORIES.filter((c) => c.id !== "julekalender"), R.CATEGORIES[0]];

  app.innerHTML = `
    <section class="hero hero-front">
      <div class="mosaic" aria-hidden="true">${mosaic.map((s) => `<img src="${R.esc(s.image)}" alt="">`).join("")}</div>
      <div class="hero-shade"></div>
      <div class="hero-content wrap">
        <p class="eyebrow">Norske TV-klassikere · rett fra NRK</p>
        <h1>Retro<em>arkivet</em></h1>
        <p class="lead">Fleksnes, Brødrene Dal, Portveien 2, Lille Lørdag og julekalenderne du husker. Gamle norske TV-serier, samlet på ett sted.</p>
        <div class="hero-actions">
          <a class="btn" href="#serier">Se alle seriene</a>
          <a class="btn btn-light" href="julekalender/">🎄 Julekalenderen</a>
        </div>
      </div>
    </section>

    <div class="stats-band">
      <dl class="stats wrap">
        <div><dt>${shows.length}</dt><dd>serier</dd></div>
        <div><dt>${totalEpisodes}</dt><dd>episoder</dd></div>
        <div><dt>${totalHours} t</dt><dd>å se</dd></div>
        <div><dt>1962–2005</dt><dd>fra NRK-arkivet</dd></div>
      </dl>
    </div>

    ${advent ? `
      <a class="advent-banner wrap" href="julekalender/">
        <span class="advent-day">${today.day}</span>
        <span class="advent-text">
          <strong>Luke ${today.day} er åpnet!</strong>
          <span>${shows.filter((s) => s.category === "julekalender").length} klassiske julekalendere – én ny luke hver dag frem til jul.</span>
        </span>
        <span class="btn">Åpne dagens luke</span>
      </a>` : ""}

    <section class="wrap shows" id="serier">
      <div class="section-head row">
        <div>
          <p class="eyebrow">Arkivet</p>
          <h2>Alle seriene</h2>
        </div>
        <label class="search">
          <span class="sr-only">Søk etter serie</span>
          <input id="search" type="search" placeholder="Søk: «Brødrene Dal», «Bård og Harald» …" autocomplete="off">
        </label>
      </div>
      <div id="categories"></div>
    </section>`;

  const listEl = document.getElementById("categories");

  function render(query) {
    const q = (query || "").trim().toLowerCase();
    const match = (s) => !q || `${s.title} ${s.description} ${R.years(s)}`.toLowerCase().includes(q);
    const html = categories
      .map((c) => {
        const list = shows.filter((s) => s.category === c.id && match(s));
        if (!list.length) return "";
        const more = c.id === "julekalender" ? `<a class="section-link" href="julekalender/">Åpne julekalenderen →</a>` : "";
        return `<section class="category"><div class="category-head"><h3>${c.name}</h3>${more}</div><div class="show-grid">${list.map(R.showCard).join("")}</div></section>`;
      })
      .join("");
    listEl.innerHTML = html || `<p class="empty">Fant ingen serier som passet «${R.esc(query)}».</p>`;
  }

  render("");
  const search = document.getElementById("search");
  search.addEventListener("input", () => render(search.value));
})();
