// Front page: a landing page for the Retroarkivet catalogue (owner's decision 7 Dec 2026). It does not
// list the whole archive; it reminds people what they grew up with and offers the catalogue.
// Wording rule (legal note): the membership is for the catalogue and its features. The episodes are
// always free in NRK's player, and nothing here may say you pay to watch.
// Everything about the archive (decades, titles, counts) comes from data/shows.js, so it stays true.
(function () {
  const R = window.Retro;
  const shows = R.allShows();
  const app = document.getElementById("app");
  const today = R.osloToday();
  const advent = today.month === 12 && today.day <= 24;
  const locked = R.catalogueLocked();
  const cfg = window.RETRO_CONFIG || {};
  const plans = cfg.plans || [];
  const seller = cfg.seller || {};
  const canSell = locked && !!(seller.name && seller.address);

  const totalEpisodes = shows.reduce((sum, s) => sum + (s.episodeCount || 0), 0);
  const totalHours = Math.round(shows.reduce((sum, s) => sum + (s.minutes || 0), 0) / 60);
  const firstYear = Math.min(...shows.map((s) => s.years?.[0] || 9999));
  const mosaic = shows.filter((s) => s.image).slice(0, 12);
  const cheapest = plans.map((p) => p.price).sort((a, b) => parseInt(a) - parseInt(b))[0];
  const calendarCount = shows.filter((s) => s.category === "julekalender").length;

  // Shows by the decade they started in, oldest first.
  const decades = [...new Set(shows.map((s) => Math.floor((s.years?.[0] || 0) / 10) * 10).filter(Boolean))].sort();
  const byDecade = (d) => shows.filter((s) => Math.floor((s.years?.[0] || 0) / 10) * 10 === d);
  const list = (titles) => titles.length > 1 ? `${titles.slice(0, -1).join(", ")} og ${titles.at(-1)}` : titles[0] || "";

  // A small taste of the archive: one or two from each kind, never the full list.
  const teaser = ["fleksnes", "brodrene-dal", "jul-i-skomakergata", "portveien-2", "lille-lordag", "pelle-parafin"]
    .map((slug) => shows.find((s) => s.slug === slug)).filter(Boolean);

  const join = `${R.root}medlem/?next=${encodeURIComponent("/katalog/")}`;
  const openCatalogue = `${R.root}katalog/`;
  const offerFor = (slug) => `${R.root}katalog/?serie=${encodeURIComponent(slug)}`;

  app.innerHTML = `
    <section class="hero hero-front hero-landing">
      <div class="mosaic" aria-hidden="true">${mosaic.map((s) => `<img src="${R.esc(s.image)}" alt="">`).join("")}</div>
      <div class="hero-shade"></div>
      <div class="hero-content wrap">
        <p class="eyebrow">Norske TV-klassikere fra NRK-arkivet</p>
        <h1>TV-en du vokste opp med, <em>samlet på ett sted</em></h1>
        <p class="lead">Fleksnes, Brødrene Dal, Lille Lørdag, Lars Monsen og julekalenderne du telte ned til jul med.
          Retroarkivet-katalogen samler ${shows.length} serier og ${totalEpisodes} episoder fra NRK-arkivet.</p>
        <div class="hero-actions" id="hero-actions">
          <a class="btn" href="${locked ? join : openCatalogue}">${locked ? `Få hele katalogen${cheapest ? ` – fra ${R.esc(cheapest)}` : ""}` : "Åpne katalogen"}</a>
          ${advent ? `<a class="btn btn-light" href="julekalender/">🎄 Dagens luke er gratis</a>` : `<a class="btn btn-light" href="#katalogen">Se hva du får</a>`}
        </div>
        <p class="hero-note">Episodene er alltid gratis i NRKs avspiller. Medlemskapet gir deg katalogen.</p>
      </div>
    </section>

    <div class="stats-band">
      <dl class="stats wrap">
        <div><dt>${shows.length}</dt><dd>serier</dd></div>
        <div><dt>${totalEpisodes}</dt><dd>episoder</dd></div>
        <div><dt>${totalHours} t</dt><dd>å se</dd></div>
        <div><dt>${firstYear}</dt><dd>eldste opptak</dd></div>
      </dl>
    </div>

    ${advent ? `
      <a class="advent-banner wrap" href="julekalender/">
        <span class="advent-day">${today.day}</span>
        <span class="advent-text">
          <strong>Luke ${today.day} er åpnet!</strong>
          <span>${calendarCount} klassiske julekalendere. Dagens og alle tidligere luker er gratis for alle.</span>
        </span>
        <span class="btn">Åpne dagens luke</span>
      </a>` : ""}

    <section class="wrap landing-section">
      <p class="eyebrow">Husker du?</p>
      <h2>Tiår for tiår</h2>
      <p class="lead">Fra svart-hvitt-TV på ${decades[0]}-tallet til ${decades.at(-1)}-tallet.</p>
      <div class="decades">${decades.map((d) => {
        const ds = byDecade(d);
        const pics = ds.filter((s) => s.image).slice(0, 3);
        return `
          <a class="decade-card" href="${openCatalogue}">
            <div class="decade-pics">${pics.map((s) => `<img src="${R.esc(s.image)}" alt="" loading="lazy">`).join("")}</div>
            <div class="decade-body">
              <h3>${d}-tallet</h3>
              <p>${R.esc(ds.length > 5 ? `${ds.slice(0, 5).map((s) => s.title).join(", ")} og ${ds.length - 5} til` : list(ds.map((s) => s.title)))}</p>
            </div>
          </a>`;
      }).join("")}</div>
    </section>

    <section class="landing-band" id="katalogen">
      <div class="wrap landing-section">
        <p class="eyebrow">Retroarkivet-katalogen</p>
        <h2>Alt på ett sted, lett å finne igjen</h2>
        <div class="perks">
          <div class="perk"><span class="perk-icon" aria-hidden="true">🔍</span><h3>Søk på tvers av arkivet</h3><p>Finn episoden du husker etter tittel, skuespiller eller år, i alle seriene samtidig.</p></div>
          <div class="perk"><span class="perk-icon" aria-hidden="true">📺</span><h3>Sjanger og tiår</h3><p>${R.CATEGORIES.length} sjangre, fra humor og barne-TV til natur og historiske øyeblikk, sortert fra ${firstYear} og fremover.</p></div>
          <div class="perk"><span class="perk-icon" aria-hidden="true">📖</span><h3>Episodeguidene</h3><p>Hver serie med sesonger, år og lengde, samlet på én side.</p></div>
        </div>
      </div>
    </section>

    <section class="wrap landing-section">
      <p class="eyebrow">Fra arkivet</p>
      <h2>Et lite utvalg</h2>
      <div class="show-grid" id="teaser"></div>
      <p class="landing-more">… og ${Math.max(shows.length - teaser.length, 0)} serier til i katalogen.</p>
    </section>

    ${canSell ? `
    <section class="landing-band" id="medlemskap">
      <div class="wrap landing-section">
        <p class="eyebrow">Medlemskap</p>
        <h2>Velg det som passer deg</h2>
        <div class="tiers member-plans">${plans.map((p) => `
          <article class="tier${p.featured ? " featured-tier" : ""}">
            <h3>${R.esc(p.name)}</h3>
            <p class="price">${R.esc(p.price)} <small>${R.esc(p.per)}</small></p>
            <p>${R.esc(p.note.replace("{pay}", cfg.membership?.vipps ? "Vipps eller kort" : "kort"))}</p>
            <a class="btn btn-block" href="${R.root}medlem/?plan=${encodeURIComponent(p.key)}&next=${encodeURIComponent("/katalog/")}" data-plan="${R.esc(p.key)}">Velg</a>
          </article>`).join("")}</div>
        <p class="member-legal">Medlemskapet gjelder katalogen og funksjonene. Episodene spilles av i NRKs avspiller og er ikke en del av det du betaler for. Avslutt når du vil, og du har 14 dagers angrerett.</p>
      </div>
    </section>` : ""}

    <section class="wrap landing-section landing-free">
      <h2>Episodene er gratis. Alltid.</h2>
      <p>Alle episodene spilles av i NRKs egen avspiller, uten at du betaler noe. Den første episoden krever ingenting, og fra den andre ber vi bare om e-postadressen din.
        Det du betaler for, er katalogen: oversikten, søket og guidene som gjør det lett å finne frem.</p>
    </section>

    <section class="wrap newsletter" id="nyhetsbrev" hidden></section>`;

  // Teaser cards: the catalogue offer for that show, or the show guide for members.
  const teaserEl = document.getElementById("teaser");
  const card = (s, member) => member ? R.showCard(s) : R.showCard(s).replace(`href="${R.showUrl(s.slug)}"`, `href="${offerFor(s.slug)}"`);
  const renderTeaser = (member) => { teaserEl.innerHTML = teaser.map((s) => card(s, member)).join(""); };
  renderTeaser(!locked);

  app.querySelectorAll("[data-plan]").forEach((a) => a.addEventListener("click", () => R.track?.("landing_plan_click", { plan: a.dataset.plan })));
  app.querySelector(".hero-actions .btn")?.addEventListener("click", () => R.track?.("landing_cta_click", { cta: "hero" }));

  // Members get the catalogue straight away instead of the offer.
  if (locked && R.hasSession()) {
    R.whenMember().then((m) => m.status()).then((st) => {
      if (!st.active) return;
      renderTeaser(true);
      document.getElementById("medlemskap")?.remove();
      const cta = document.querySelector("#hero-actions .btn");
      if (cta) { cta.href = openCatalogue; cta.textContent = "Åpne katalogen"; }
    });
  }

  // Newsletter signup (when membership/login is switched on): just an e-mail address, saved at once.
  // The sentence under the button is the consent text that is stored with it.
  const nl = document.getElementById("nyhetsbrev");
  R.whenMember().then((M) => {
    if (!M.enabled) return;
    nl.hidden = false;
    nl.innerHTML = `<p class="eyebrow">Nyhetsbrev</p>
        <h2>Ukens klassiker på e-post</h2>
        <p class="lead">Én gammel favoritt i uka, med litt historie rundt. Gratis, og du kan melde deg av når som helst.</p>
        <form class="member-form" id="nl-form">
          <label for="nl-email">E-post</label>
          <div class="member-row">
            <input id="nl-email" type="email" required autocomplete="email" placeholder="navn@eksempel.no">
            <button class="btn" type="submit">Meld meg på</button>
          </div>
          <p class="newsletter-small">Når du trykker «Meld meg på», sier du: ${R.esc(M.NEWSLETTER_TEXT)} Les om <a href="personvern/">personvern</a>.</p>
        </form>`;
    const form = document.getElementById("nl-form");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true;
      const email = document.getElementById("nl-email").value.trim();
      try {
        await M.subscribeNewsletter(email, "front");
        form.outerHTML = `<p class="lead"><strong>Takk! Du er påmeldt «Ukens klassiker».</strong> Hvert nyhetsbrev har en lenke for å melde seg av.</p>`;
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("beforeend", `<p class="member-msg member-msg-error">${R.esc(err.message)}</p>`);
      }
    });
  });
})();
