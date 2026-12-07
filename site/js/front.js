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
        <div id="search-slot"></div>
      </div>
      <p class="catalogue-note" id="catalogue-note" hidden>Denne siden er gratis. <a href="katalog/">Betal for å se hele Retroarkivet-katalogen</a>.</p>
      <div id="categories"></div>
    </section>
    <section class="wrap newsletter" id="nyhetsbrev" hidden></section>`;

  // Newsletter signup (when membership/login is switched on). The login link we send confirms the
  // address (double opt-in); member.js then saves the subscription with the consent text.
  const nl = document.getElementById("nyhetsbrev");
  const backFromLink = new URLSearchParams(location.search).get("nyhetsbrev") === "takk";
  R.whenMember().then((M) => {
    if (!M.enabled) return;
    // member.js has read the login tokens from the link by now.
    const thanks = backFromLink && R.hasSession();
    nl.hidden = false;
    if (backFromLink) {
      history.replaceState(null, "", location.pathname);
      setTimeout(() => nl.scrollIntoView({ behavior: "smooth" }), 300);
    }
    nl.innerHTML = thanks
      ? `<h2>Takk!</h2><p class="lead">Du er påmeldt «Ukens klassiker». Du kan melde deg av på <a href="medlem/">Min side</a>.</p>`
      : `<p class="eyebrow">Nyhetsbrev</p>
        <h2>Ukens klassiker på e-post</h2>
        <p class="lead">Én gammel favoritt i uka, med litt historie rundt. Gratis, og du kan melde deg av når som helst.</p>
        <form class="member-form" id="nl-form">
          <label for="nl-email">E-post</label>
          <div class="member-row">
            <input id="nl-email" type="email" required autocomplete="email" placeholder="navn@eksempel.no">
            <button class="btn" type="submit">Meld meg på</button>
          </div>
          <p class="newsletter-small">Vi sender deg en lenke for å bekrefte e-postadressen. Les om <a href="personvern/">personvern</a>.</p>
        </form>`;
    const form = document.getElementById("nl-form");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true;
      const email = document.getElementById("nl-email").value.trim();
      M.rememberNewsletter(email, "front");
      try {
        await M.sendLogin(email, null, `${R.root}?nyhetsbrev=takk`);
        R.track?.("newsletter_email_sent", { source: "front" });
        form.outerHTML = `<p class="lead"><strong>Sjekk e-posten din.</strong> Trykk på lenken fra Retroarkivet for å bekrefte påmeldingen.</p>`;
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("beforeend", `<p class="member-msg member-msg-error">${R.esc(err.message)}</p>`);
      }
    });
  });

  const listEl = document.getElementById("categories");
  const searchSlot = document.getElementById("search-slot");

  // With the catalogue locked, cross-show search and the show guides are for members. Others
  // see the shows, and a card opens the catalogue offer (owner's decision 7 Dec 2026).
  let member = !R.catalogueLocked();
  const card = (s) => member ? R.showCard(s) : R.showCard(s).replace(`href="${R.showUrl(s.slug)}"`, `href="katalog/?serie=${encodeURIComponent(s.slug)}"`);

  function render(query) {
    const q = (query || "").trim().toLowerCase();
    const match = (s) => !q || `${s.title} ${s.description} ${R.years(s)}`.toLowerCase().includes(q);
    const html = categories
      .map((c) => {
        const list = shows.filter((s) => s.category === c.id && match(s));
        if (!list.length) return "";
        const more = c.id === "julekalender" ? `<a class="section-link" href="julekalender/">Åpne julekalenderen →</a>` : "";
        return `<section class="category"><div class="category-head"><h3>${c.name}</h3>${more}</div><div class="show-grid">${list.map(card).join("")}</div></section>`;
      })
      .join("");
    listEl.innerHTML = html || `<p class="empty">Fant ingen serier som passet «${R.esc(query)}».</p>`;
  }

  function setMode(isMember) {
    member = isMember;
    document.getElementById("catalogue-note").hidden = member;
    searchSlot.innerHTML = member
      ? `<label class="search">
          <span class="sr-only">Søk etter serie</span>
          <input id="search" type="search" placeholder="Søk: «Brødrene Dal», «Bård og Harald» …" autocomplete="off">
        </label>`
      : `<a class="btn btn-light" href="katalog/">🔍 Søk i hele katalogen</a>`;
    const search = document.getElementById("search");
    search?.addEventListener("input", () => render(search.value));
    render("");
  }

  if (!R.catalogueLocked()) setMode(true);
  else if (!R.hasSession()) setMode(false);
  else {
    setMode(false);
    R.whenMember().then((m) => m.status()).then((st) => { if (st.active) setMode(true); });
  }
})();
