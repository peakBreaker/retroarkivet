// The catalogue: every show and episode in one place, with search across the whole archive and
// filters (browse.js). For members when config.membership.scope is "catalogue" (open to all with
// "none"); everyone else gets the offer below. Shows only facts (titles, seasons, years, cast,
// length), our own poster art and links: no NRK descriptions or pictures in the paid view.
// The episode pages it links to are free for everyone.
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
        <li><strong>Bla i hyllene</strong>: åpne en serie og se sesonger, år, lengde og hvem som var med, uten å lete.</li>
        <li><strong>På denne dagen</strong>: episodene som gikk på TV samme dato for mange år siden, og «Overrask meg» når du ikke vet hva du vil se.</li>
      </ul>
      <div class="paywall-actions catalogue-actions">
        <a class="btn" href="${join}">Bli medlem${cheapest ? ` – fra ${R.esc(cheapest)}` : ""}</a>
        ${st.loggedIn ? "" : `<a class="btn btn-light" href="${join}&login=1">Logg inn</a>`}
      </div>
      ${back ? `<p><a class="link-back" href="${R.esc(back)}">← Tilbake til episoden</a></p>` : ""}
      <p class="member-legal">${R.esc(LEGAL)} Avslutt når du vil. Retroarkivet er et uoffisielt prosjekt og er ikke tilknyttet NRK.</p>`;
  }

  // ---------------------------------------------------------------- catalogue (members)
  // The browsing itself (shelves, filters, search, quick look) lives in browse.js.
  const renderCatalogue = () => R.renderBrowse(app, { legal: LEGAL });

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
