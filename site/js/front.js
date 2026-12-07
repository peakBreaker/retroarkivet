// Front page: a landing page for the Retroarkivet catalogue (owner's decision 7 Dec 2026). It does not
// list the whole archive; it reminds people what they grew up with and offers the catalogue.
// Wording rules:
//  - The membership is for the catalogue and its features. The episodes are always free, and nothing
//    here may say you pay to watch (legal note).
//  - Few words. The page says "norske klassikere" and does not lean on NRK's name (owner, 7 Dec 2026);
//    the one place it says where episodes play is the last question under "Greit å vite".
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

  const num = (n) => n.toLocaleString("nb-NO");
  const kr = (text) => parseInt(String(text).replace(/\s/g, ""), 10) || 0;
  const pic = (s) => s.thumb || s.image;
  const totalEpisodes = shows.reduce((sum, s) => sum + (s.episodeCount || 0), 0);
  const totalHours = Math.round(shows.reduce((sum, s) => sum + (s.minutes || 0), 0) / 60);
  const firstYear = Math.min(...shows.map((s) => s.years?.[0] || 9999));
  const cheapest = plans.map((p) => p.price).sort((a, b) => kr(a) - kr(b))[0];
  const categoryName = (id) => R.CATEGORIES.find((c) => c.id === id)?.name || "";

  // Shows by the decade they started in, oldest first.
  const decadeOf = (s) => Math.floor((s.years?.[0] || 0) / 10) * 10;
  const decades = [...new Set(shows.map(decadeOf).filter(Boolean))].sort();
  const decadeLabel = (d) => `${d < 2000 ? d % 100 : d}-tallet`;
  const startDecade = decades.includes(1980) ? 1980 : decades[0];

  // Poster wall behind the headline: four rows that drift slowly, each repeated once so the loop has no seam.
  // Two posters are nearly black and look like holes in the wall, so they are left out of it.
  const posters = shows.filter((s) => pic(s) && !["kjaere-kollega", "blindpassasjer"].includes(s.slug));
  const wallRows = [0, 1, 2, 3].map((r) => posters.filter((_, i) => i % 4 === r).slice(0, 7)).filter((row) => row.length);
  const wallImg = (s) => `<img src="${R.esc(pic(s))}" alt="" decoding="async">`;

  // The episode-guide preview shows the start of one well-known show's guide.
  const guideShow = shows.find((s) => s.slug === "fleksnes") || shows.find((s) => !s.collection) || null;

  const join = `${R.root}medlem/?next=${encodeURIComponent("/katalog/")}`;
  const openCatalogue = `${R.root}katalog/`;
  const offerFor = (slug) => `${R.root}katalog/?serie=${encodeURIComponent(slug)}`;
  const planUrl = (p) => `${R.root}medlem/?plan=${encodeURIComponent(p.key)}&next=${encodeURIComponent("/katalog/")}`;
  const ctaText = locked ? `Få hele katalogen${cheapest ? ` – fra ${cheapest}` : ""}` : "Åpne katalogen";
  const cta = (name, text = ctaText, cls = "btn") =>
    `<a class="${cls}" data-cta="${name}" href="${locked ? join : openCatalogue}">${R.esc(text)}</a>`;

  // Plans: subscriptions as cards; the one-off passes are an answer under "Greit å vite".
  const subs = plans.filter((p) => !p.key.startsWith("pass_")).sort((a, b) => !!b.featured - !!a.featured);
  const passes = plans.filter((p) => p.key.startsWith("pass_"));
  const monthly = subs.find((p) => p.key === "monthly");
  const yearly = subs.find((p) => p.key === "yearly");
  const saving = monthly && yearly ? kr(monthly.price) * 12 - kr(yearly.price) : 0;
  const perMonth = yearly ? Math.round(kr(yearly.price) / 12) : 0;
  const payWith = cfg.membership?.vipps ? "Vipps eller kort" : "kort";
  // The badge on the yearly plan gives the saving in kroner, so the note leaves out its "months free" sentence.
  const planNote = (p) => p.note.replace("{pay}", payWith).replace(/\S+ måneder gratis\.\s*/i, "");

  const icon = {
    search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
    book: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5c2.5-1 5.5-1 8 .5v13c-2.5-1.5-5.5-1.5-8-.5zM20 5.5c-2.5-1-5.5-1-8 .5v13c2.5-1.5 5.5-1.5 8-.5z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
  };

  app.innerHTML = `
    <section class="lp-hero">
      <div class="lp-wall" aria-hidden="true">${wallRows.map((row, i) =>
        `<div class="lp-wall-row${i % 2 ? " rev" : ""}">${[...row, ...row].map(wallImg).join("")}</div>`).join("")}</div>
      <div class="lp-hero-shade"></div>
      <div class="lp-hero-content wrap">
        <p class="eyebrow">Norske klassikere</p>
        <h1>TV-en du vokste opp med, <em>samlet på ett sted</em></h1>
        <p class="lead">Finn igjen Fleksnes, Brødrene Dal og julekalenderne du husker. Søk og bla i ${num(totalEpisodes)} episoder.</p>
        <div class="hero-actions" id="hero-actions">
          ${cta("hero", ctaText, "btn btn-lg")}
          <a class="btn btn-ghost" href="#tiar">Se hva som er der</a>
        </div>
        <p class="hero-note">Episodene er alltid gratis å se. Medlemskapet gir deg katalogen.</p>
        <ul class="lp-facts">
          <li><strong>${shows.length}</strong> serier</li>
          <li><strong>${num(totalEpisodes)}</strong> episoder</li>
          <li><strong>${num(totalHours)}</strong> timer</li>
          <li>fra <strong>${firstYear}</strong></li>
        </ul>
      </div>
    </section>

    ${advent ? `
      <a class="lp-advent" href="julekalender/">
        <span class="wrap lp-advent-in">
          <span class="advent-day">${today.day}</span>
          <span class="lp-advent-text"><strong>Luke ${today.day} er åpnet</strong> Dagens julekalender-luke er gratis for alle.</span>
          <span class="lp-advent-go">Åpne luka <span aria-hidden="true">→</span></span>
        </span>
      </a>` : ""}

    <section class="wrap lp-section" id="tiar">
      <div class="lp-head">
        <div>
          <p class="eyebrow">Husker du?</p>
          <h2>Hvilket tiår var ditt?</h2>
        </div>
        <div class="lp-tabs" role="group" aria-label="Tiår">${decades.map((d) =>
          `<button type="button" data-decade="${d}" aria-pressed="${d === startDecade}">${decadeLabel(d)}</button>`).join("")}</div>
      </div>
      <div class="lp-rail-wrap">
        <button type="button" class="lp-rail-btn prev" aria-label="Forrige serier">‹</button>
        <div class="lp-rail" id="rail" aria-live="polite"></div>
        <button type="button" class="lp-rail-btn next" aria-label="Flere serier">›</button>
      </div>
    </section>

    <section class="lp-band" id="katalogen">
      <div class="wrap">
        <div class="lp-head">
          <div>
            <p class="eyebrow">Dette får du som medlem</p>
            <h2>Finn igjen akkurat den episoden</h2>
          </div>
          ${cta("perks", locked ? "Få hele katalogen" : "Åpne katalogen", "btn lp-head-cta")}
        </div>
        <div class="lp-features">
          <div class="lp-feature">
            <p class="lp-feature-cap">${icon.search}<span><strong>Søk og bla</strong> Tittel, skuespiller, år, sjanger eller tiår.</span></p>
            <div class="lp-demo">
              <div class="lp-demo-bar" aria-hidden="true"><i></i><i></i><i></i><span>retroarkivet.no/katalog</span></div>
              <label class="lp-demo-search">${icon.search}<span class="sr-only">Søk etter en serie</span>
                <input type="search" id="demo-q" placeholder="Prøv: Fleksnes, Monsen, jul …" autocomplete="off" enterkeyhint="search"></label>
              <div class="lp-demo-chips" id="demo-chips">${R.CATEGORIES.map((c) =>
                `<button type="button" data-cat="${R.esc(c.id)}" aria-pressed="false">${R.esc(c.name)}</button>`).join("")}</div>
              <ul class="lp-demo-results" id="demo-results" aria-live="polite"></ul>
              <p class="lp-demo-note">En smakebit. Medlemmer søker i alle ${num(totalEpisodes)} episodene.</p>
            </div>
          </div>
          ${guideShow ? `
          <div class="lp-feature">
            <p class="lp-feature-cap">${icon.book}<span><strong>Episodeguider</strong> Hver sesong med år, lengde og handling.</span></p>
            <div class="lp-demo lp-guide">
              <div class="lp-demo-bar" aria-hidden="true"><i></i><i></i><i></i><span>retroarkivet.no/${R.esc(guideShow.slug)}</span></div>
              <div class="lp-guide-head">
                ${pic(guideShow) ? `<img src="${R.esc(pic(guideShow))}" alt="" loading="lazy">` : ""}
                <div><strong>${R.esc(guideShow.title)}</strong><small id="guide-meta">${guideShow.episodeCount} episoder · ${R.years(guideShow)}</small></div>
              </div>
              <div class="lp-guide-body" id="guide-body">
                <ol class="lp-guide-list" aria-hidden="true">${[1, 2, 3, 4, 5].map(() => `<li class="skeleton"><span></span><span></span></li>`).join("")}</ol>
              </div>
            </div>
          </div>` : ""}
        </div>
      </div>
    </section>

    ${canSell ? `
    <section class="wrap lp-section" id="medlemskap">
      <div class="lp-pricing">
        <div class="lp-included">
          <p class="eyebrow">Medlemskap</p>
          <h2>Hele katalogen${cheapest ? `, fra ${R.esc(cheapest)}` : ""}</h2>
          <ul class="lp-checks">
            <li>${icon.check}Alle ${shows.length} seriene, på tiår og sjanger</li>
            <li>${icon.check}Søk i alle ${num(totalEpisodes)} episodene</li>
            <li>${icon.check}Episodeguide for hver serie</li>
            <li>${icon.check}Avslutt når du vil</li>
          </ul>
        </div>
        ${subs.map((p) => `
          <article class="tier lp-plan${p.featured ? " featured-tier" : ""}">
            ${p.featured && saving > 0 ? `<span class="lp-badge">Spar ${saving} kr</span>` : ""}
            <h3>${R.esc(p.name)}</h3>
            <p class="price">${R.esc(p.price)} <small>${R.esc(p.per)}</small></p>
            <p class="lp-plan-sub">${p === yearly && perMonth ? `Ca. ${perMonth} kr i måneden` : "&nbsp;"}</p>
            <a class="btn btn-block" href="${planUrl(p)}" data-plan="${R.esc(p.key)}">Velg ${R.esc(p.name.toLowerCase())}</a>
            <p class="lp-plan-note">${R.esc(planNote(p))}</p>
          </article>`).join("")}
      </div>
      <p class="lp-safe">Sikker kortbetaling via Stripe · Avslutt når du vil · 14 dagers angrerett</p>
      <p class="member-legal">Medlemskapet gjelder katalogen og funksjonene. Episodene er gratis for alle og er ikke en del av det du betaler for. Retroarkivet er et uoffisielt <a href="om.html">fanprosjekt</a>.</p>
    </section>` : ""}

    <section class="wrap lp-section lp-faq">
      <h2>Greit å vite</h2>
      <div class="lp-faq-list">
        <details><summary>Må jeg betale for å se episodene?</summary><p>Nei. Episodene er alltid gratis. Den første ser du med en gang, og fra den andre ber vi bare om e-postadressen din.</p></details>
        <details><summary>Kan jeg avslutte når jeg vil?</summary><p>Ja. Du avslutter selv på medlemssiden, og du har 14 dagers angrerett.</p></details>
        ${canSell && passes.length ? `<details><summary>Kan jeg betale én gang, uten abonnement?</summary><p>Ja, uten fornyelse: ${passes.map((p) =>
          `<a href="${planUrl(p)}" data-plan="${R.esc(p.key)}">${R.esc(p.name.toLowerCase())} for ${R.esc(p.price)}</a>`).join(" eller ")}.</p></details>` : `<details><summary>Hva får jeg som medlem?</summary><p>Hele katalogen: ${shows.length} serier sortert på tiår og sjanger, søk i alle episodene og en episodeguide for hver serie.</p></details>`}
        <details><summary>Hvor spilles episodene av?</summary><p>I NRKs egen avspiller. Retroarkivet er et uoffisielt fanprosjekt uten tilknytning til NRK.</p></details>
      </div>
    </section>

    <section class="lp-final">
      <div class="wrap lp-final-in">
        <h2>Klar for et gjensyn?</h2>
        <p>${shows.length} serier og ${num(totalEpisodes)} episoder venter.</p>
        ${cta("final", ctaText, "btn btn-lg")}
        <div class="lp-news" id="nyhetsbrev" hidden></div>
      </div>
    </section>

    ${locked ? `<div class="lp-sticky" id="sticky" hidden>${cta("sticky", ctaText, "btn btn-block")}</div>` : ""}`;

  // ---- Decade rail: the shows of one decade, side by side. ----
  let member = !locked;
  let decade = startDecade;
  const hrefFor = (s) => (member ? R.showUrl(s.slug) : offerFor(s.slug));
  const rail = document.getElementById("rail");
  const tabs = [...app.querySelectorAll("[data-decade]")];
  const railButtons = () => {
    app.querySelector(".lp-rail-btn.prev").disabled = rail.scrollLeft < 8;
    app.querySelector(".lp-rail-btn.next").disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  };
  function renderRail() {
    const ds = shows.filter((s) => decadeOf(s) === decade);
    rail.innerHTML = ds.map((s) => R.showCard(s).replace(`href="${R.showUrl(s.slug)}"`, `href="${hrefFor(s)}"`)).join("");
    rail.scrollLeft = 0;
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(Number(t.dataset.decade) === decade)));
    railButtons();
  }
  tabs.forEach((t) => t.addEventListener("click", () => {
    decade = Number(t.dataset.decade);
    renderRail();
    R.track?.("landing_decade", { decade });
  }));
  app.querySelectorAll(".lp-rail-btn").forEach((b) => b.addEventListener("click", () =>
    rail.scrollBy({ left: (b.classList.contains("next") ? 1 : -1) * rail.clientWidth * 0.85, behavior: "smooth" })));
  rail.addEventListener("scroll", railButtons, { passive: true });
  window.addEventListener("resize", railButtons);
  renderRail();

  // ---- Search taster: looks up show titles only. The real search (all episodes) is in the catalogue. ----
  const demoQ = document.getElementById("demo-q");
  const demoResults = document.getElementById("demo-results");
  const chips = [...app.querySelectorAll("[data-cat]")];
  const favourites = ["fleksnes", "brodrene-dal", "jul-i-skomakergata", "lille-lordag"]
    .map((slug) => shows.find((s) => s.slug === slug)).filter(Boolean);
  const plain = (text) => String(text).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  let demoCat = "";
  let demoUsed = false;
  function renderDemo() {
    const q = plain(demoQ.value.trim());
    let hits = shows;
    if (demoCat) hits = hits.filter((s) => s.category === demoCat);
    if (q) hits = hits.filter((s) => plain(s.title).includes(q));
    if (!q && !demoCat) hits = favourites;
    const rows = window.matchMedia("(max-width: 720px)").matches ? 3 : 4;
    const shown = Math.min(hits.length, rows);
    const more = (!q && !demoCat ? shows.length : hits.length) - shown;
    demoResults.innerHTML = hits.length
      ? hits.slice(0, rows).map((s) => `
          <li><a href="${hrefFor(s)}">
            ${pic(s) ? `<img src="${R.esc(pic(s))}" alt="" loading="lazy">` : "<span></span>"}
            <span class="lp-demo-title"><strong>${R.esc(s.title)}</strong><small>${R.esc([R.years(s), categoryName(s.category)].filter(Boolean).join(" · "))}</small></span>
            <span class="lp-demo-count">${s.episodeCount || ""} ${s.collection ? "send." : "ep."}</span>
          </a></li>`).join("") + (more > 0 ? `<li class="lp-demo-more">+ ${more} ${more === 1 ? "serie" : "serier"} til i katalogen</li>` : "")
      : `<li class="lp-demo-more">Ingen serie med det navnet ennå.</li>`;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.cat === demoCat)));
  }
  const demoTouched = (how) => { if (!demoUsed) { demoUsed = true; R.track?.("landing_demo_used", { how }); } };
  demoQ.addEventListener("input", () => { demoTouched("search"); renderDemo(); });
  chips.forEach((c) => c.addEventListener("click", () => {
    demoCat = demoCat === c.dataset.cat ? "" : c.dataset.cat;
    demoTouched("genre");
    renderDemo();
  }));
  renderDemo();

  // ---- Episode-guide preview: the first episodes of one show, the rest behind the offer. ----
  // The show's data file is big, so it is fetched only when the section is about to scroll into view.
  const guideBody = document.getElementById("guide-body");
  function renderGuide() {
    const show = R.loadedShow(guideShow.slug);
    const season = show?.seasons?.[0];
    if (!season?.episodes?.length) { guideBody.innerHTML = `<p class="lp-demo-more">Sesonger, år, lengde og handling for hver episode.</p>`; return; }
    document.getElementById("guide-meta").textContent = `${show.seasons.length} sesonger · ${guideShow.episodeCount} episoder`;
    guideBody.innerHTML = `
      <p class="lp-guide-season">${R.esc(R.seasonName(season))}</p>
      <ol class="lp-guide-list">${season.episodes.slice(0, 5).map((e, i) => `
        <li${i > 2 ? ' class="locked" aria-hidden="true"' : ""}>
          <span class="lp-guide-n">${e.number}</span>
          <span class="lp-guide-t"><strong>${R.esc(e.title)}</strong><small>${R.esc(e.synopsis || "")}</small></span>
          <span class="lp-guide-m">${e.durationMin ? `${e.durationMin} min` : ""}</span>
        </li>`).join("")}</ol>
      <a class="lp-guide-more" data-cta="guide" href="${member ? R.showUrl(guideShow.slug) : locked ? join : openCatalogue}">${member || !locked ? "Åpne hele guiden" : "Hele episodeguiden for medlemmer"}</a>`;
    guideBody.querySelector("[data-cta]").addEventListener("click", () => R.track?.("landing_cta_click", { cta: "guide" }));
  }
  if (guideBody) {
    const load = () => {
      const tag = document.createElement("script");
      tag.src = `${R.root}data/shows/${guideShow.slug}.js`;
      tag.onload = tag.onerror = renderGuide;
      document.head.append(tag);
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "800px" });
      io.observe(guideBody);
    } else load();
  }

  // ---- Clicks we count ----
  app.querySelectorAll("[data-plan]").forEach((a) => a.addEventListener("click", () => R.track?.("landing_plan_click", { plan: a.dataset.plan })));
  app.querySelectorAll("[data-cta]").forEach((a) => a.addEventListener("click", () => R.track?.("landing_cta_click", { cta: a.dataset.cta })));

  // ---- Phones: keep the offer within reach once the hero button has scrolled away. ----
  const sticky = document.getElementById("sticky");
  if (sticky && "IntersectionObserver" in window) {
    const seen = new Map();
    const watch = [app.querySelector(".lp-hero"), document.getElementById("medlemskap"), app.querySelector(".lp-final"), document.getElementById("site-footer"),
      ...app.querySelectorAll('[data-cta]:not([data-cta="sticky"])')].filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting));
      sticky.hidden = [...seen.values()].some(Boolean);
    });
    watch.forEach((el) => io.observe(el));
  }

  // Members get the catalogue straight away instead of the offer.
  if (locked && R.hasSession()) {
    R.whenMember().then((m) => m.status()).then((st) => {
      if (!st.active) return;
      member = true;
      renderRail();
      renderDemo();
      if (guideBody && R.loadedShow(guideShow.slug)) renderGuide();
      document.getElementById("medlemskap")?.remove();
      sticky?.remove();
      app.querySelectorAll('[data-cta]:not([data-cta="guide"])').forEach((a) => { a.href = openCatalogue; a.textContent = "Åpne katalogen"; });
    });
  }

  // Newsletter signup (when membership/login is switched on): just an e-mail address, saved at once.
  // The sentence under the button is the consent text that is stored with it.
  const nl = document.getElementById("nyhetsbrev");
  R.whenMember().then((M) => {
    if (!M.enabled) return;
    nl.hidden = false;
    nl.innerHTML = `<p class="lp-news-lead"><strong>Ikke klar ennå?</strong> Få ukens klassiker på e-post. Gratis.</p>
        <form class="member-form" id="nl-form">
          <label class="sr-only" for="nl-email">E-post</label>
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
        form.outerHTML = `<p><strong>Takk! Du er påmeldt «Ukens klassiker».</strong> Hvert nyhetsbrev har en lenke for å melde seg av.</p>`;
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("beforeend", `<p class="member-msg member-msg-error">${R.esc(err.message)}</p>`);
      }
    });
  });
})();
