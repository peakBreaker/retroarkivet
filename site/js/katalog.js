// The catalogue: every show and episode in one place, with search across the whole archive and
// filters. For members when config.membership.scope is "catalogue" (open to all with "none").
// Shows only facts (titles, seasons, years, cast, length) and links: no NRK descriptions or
// pictures in the paid view. The episode pages it links to are free for everyone.
(function () {
  const R = window.Retro;
  const app = document.getElementById("catalogue-app");
  const shows = R.allShows();
  const params = new URLSearchParams(location.search);
  const wanted = shows.find((s) => s.slug === params.get("serie"));
  const totalEpisodes = shows.reduce((n, s) => n + (s.episodeCount || 0), 0);
  const LEGAL = "Medlemskapet gjelder katalogen og funksjonene. Episodene spilles av i NRKs avspiller og er ikke en del av det du betaler for.";

  // ---------------------------------------------------------------- offer (non-members)
  function renderOffer(st) {
    // Came here from an episode (for example "Alle episodene" on a show the visitor isn't a member for)?
    const episodePath = (path) => (/^\/[^/]+\/[^/]+\/$/.test(path || "") ? path : null);
    let back = episodePath(params.get("fra"));
    try {
      const ref = new URL(document.referrer);
      if (!back && ref.origin === location.origin) back = episodePath(ref.pathname);
    } catch { /* no referrer */ }
    R.track?.("catalogue_offer_shown", { show: wanted?.slug });
    const next = wanted ? `/${wanted.slug}/` : "/katalog/";
    const join = `${R.root}medlem/?next=${encodeURIComponent(next)}`;
    // Lowest price per month, as on the front page: the monthly plan, or the yearly plan divided by 12.
    const plans = R.member?.plans || [];
    const kr = (key) => parseInt((plans.find((p) => p.key === key) || {}).price, 10);
    const perMonth = [kr("monthly"), Math.round(kr("yearly") / 12)].filter((n) => n > 0);
    const cheapest = perMonth.length ? `${Math.min(...perMonth)} kr i måneden` : "";
    app.innerHTML = `
      <p class="lead">${wanted ? `Episodeguiden til <strong>${R.esc(wanted.title)}</strong> er en del av katalogen. ` : ""}Hele katalogen samler ${shows.length} serier og ${totalEpisodes} episoder på ett sted.</p>
      <ul class="catalogue-perks">
        <li><strong>Søk på tvers av arkivet</strong>: finn episoder etter tittel, skuespiller eller år, i alle seriene samtidig.</li>
        <li><strong>Filtrer på sjanger og tiår</strong>: humor, barne-TV, drama og julekalendere fra 1960-tallet og fremover.</li>
        <li><strong>Episodeguidene</strong>: hver serie med sesonger, år og lengde, samlet på én side.</li>
      </ul>
      <div class="paywall-actions catalogue-actions">
        <a class="btn" href="${join}">Bli medlem${cheapest ? ` – fra ${R.esc(cheapest)}` : ""}</a>
        ${st.loggedIn ? "" : `<a class="btn btn-light" href="${join}&login=1">Logg inn</a>`}
      </div>
      ${back ? `<p><a class="link-back" href="${R.esc(back)}">← Tilbake til episoden</a></p>` : ""}
      <p class="member-legal">${R.esc(LEGAL)} Avslutt når du vil. Retroarkivet er et uoffisielt prosjekt og er ikke tilknyttet NRK.</p>`;
  }

  // ---------------------------------------------------------------- catalogue (members)
  function loadAllShows() {
    return Promise.all(shows.map((s) => R.loadedShow(s.slug) ? null : new Promise((resolve) => {
      const tag = document.createElement("script");
      tag.src = `${R.root}data/shows/${s.slug}.js`;
      tag.onload = tag.onerror = resolve;
      document.body.appendChild(tag);
    })));
  }

  const decadeOf = (year) => (year ? Math.floor(year / 10) * 10 : null);

  async function renderCatalogue() {
    app.innerHTML = `<p class="lead">Henter hele arkivet …</p>`;
    await loadAllShows();
    const full = shows.map((s) => R.loadedShow(s.slug)).filter(Boolean);
    const rows = full.flatMap((show) => {
      const multi = show.seasons.length > 1;
      return show.seasons.flatMap((season) => season.episodes.map((ep) => ({
        show, ep,
        code: multi ? `S${season.number} · E${ep.number}` : `E${ep.number}`,
        year: ep.year || (show.years && show.years[0]) || null,
        text: `${ep.title} ${show.title} ${ep.year ?? ""} ${(ep.cast || []).join(" ")}`.toLowerCase(),
      })));
    });
    const decades = [...new Set(rows.map((r) => decadeOf(r.year)).filter(Boolean))].sort();

    app.innerHTML = `
      <p class="lead">${full.length} serier og ${rows.length} episoder. Søk i titler, skuespillere og år, eller filtrer på sjanger og tiår.</p>
      <div class="catalogue-controls">
        <label class="search"><span class="sr-only">Søk i hele katalogen</span>
          <input id="cat-search" type="search" placeholder="Søk: «Marve», «Rolv Wesenlund», «1978» …" autocomplete="off"></label>
        <div class="chips" role="group" aria-label="Sjanger">
          <button type="button" class="chip" data-cat="" aria-pressed="true">Alle</button>
          ${R.CATEGORIES.map((c) => `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="false">${R.esc(c.name)}</button>`).join("")}
        </div>
        <label class="catalogue-decade">Tiår
          <select id="cat-decade"><option value="">Alle</option>${decades.map((d) => `<option value="${d}">${d}-tallet</option>`).join("")}</select></label>
      </div>
      <div id="cat-results"></div>
      <p class="member-legal">${R.esc(LEGAL)}</p>`;

    const results = document.getElementById("cat-results");
    const search = document.getElementById("cat-search");
    const decade = document.getElementById("cat-decade");
    let category = "";
    if (wanted) search.value = wanted.title;

    function overview() {
      return R.CATEGORIES.map((c) => {
        const list = full.filter((s) => s.category === c.id && (!decade.value || (s.years || []).some((y) => decadeOf(y) === Number(decade.value))));
        if (!list.length || (category && category !== c.id)) return "";
        return `<section class="catalogue-group"><h2>${R.esc(c.name)}</h2><ul class="catalogue-shows">${list.map((s) => `
          <li><a href="${R.showUrl(s.slug)}">${R.esc(s.title)}</a> <span>${R.esc(R.years(s))} · ${R.episodesOf(s).length} episoder</span></li>`).join("")}</ul></section>`;
      }).join("") || `<p class="empty">Ingen serier passet.</p>`;
    }

    function update() {
      const q = search.value.trim().toLowerCase();
      if (!q) { results.innerHTML = overview(); return; } // no search: the shows, filtered
      const hits = rows.filter((r) => r.text.includes(q)
        && (!category || r.show.category === category)
        && (!decade.value || decadeOf(r.year) === Number(decade.value)));
      const shown = hits.slice(0, 200);
      results.innerHTML = hits.length ? `
        <p class="catalogue-count">${hits.length} ${hits.length === 1 ? "episode" : "episoder"}${hits.length > shown.length ? `, viser de ${shown.length} første` : ""}</p>
        <ul class="catalogue-rows">${shown.map((r) => `
          <li><a href="${R.episodeUrl(r.show.slug, r.ep)}"><strong>${R.esc(r.ep.title)}</strong></a>
            <span>${R.esc(r.show.title)} · ${R.esc(r.code)}${r.year ? ` · ${r.year}` : ""}${r.ep.durationMin ? ` · ${r.ep.durationMin} min` : ""}</span></li>`).join("")}</ul>`
        : `<p class="empty">Ingen episoder passet «${R.esc(search.value)}».</p>`;
    }

    search.addEventListener("input", update);
    decade.addEventListener("change", update);
    app.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => {
      category = b.dataset.cat;
      app.querySelectorAll("[data-cat]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      update();
    }));
    update();
  }

  // ---------------------------------------------------------------- who sees what
  if (!R.catalogueLocked()) renderCatalogue();
  else R.whenMember().then((m) => m.status()).then((st) => {
    if (st.active) return renderCatalogue();
    if (st.error) {
      app.innerHTML = `<p class="member-msg member-msg-error">Fikk ikke kontakt med medlemsserveren. Last siden på nytt om litt.</p>`;
      return;
    }
    renderOffer(st);
  });
})();
