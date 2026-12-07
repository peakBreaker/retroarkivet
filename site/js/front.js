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

  // A few shows most people remember: first in each decade's teaser, and the art on the "included" card.
  const favourites = ["fleksnes", "brodrene-dal", "jul-i-skomakergata", "lille-lordag"]
    .map((slug) => shows.find((s) => s.slug === slug)).filter(Boolean);
  // The search card is a picture of a search, not a working one: the front page teases the catalogue,
  // it does not stand in for it (owner, 7 Dec 2026).
  const searchWord = "jul";
  // Three hits can be read; the rows after them are blurred filler.
  const searchMatches = shows.filter((s) => s.title.toLowerCase().includes(searchWord));
  const searchHits = [...searchMatches, ...shows.filter((s) => !searchMatches.includes(s))].slice(0, 12);

  // "Snakk med Gunnar" is not built yet, so its card says "Kommer snart" and shows an example, not a
  // working chat. The example answers name real programmes in the archive; each shows only if its show is here.
  const has = (slug) => shows.some((s) => s.slug === slug);
  const gunnarTalk = [
    has("fleksnes") && ["Hvilken Fleksnes-episode var det der to biler møtes på en smal vei, og ingen vil rygge?",
      "Det må være «Trafikk og panikk» fra 1974. Fleksnes bak rattet, og ingen gir seg."],
    has("historiske-sendinger") && ["Har dere gamle nyheter om Berlinmuren?",
      "Ja visst. «Tre år ved muren» fra 1964 og «DDR fortsetter revolusjonen» fra 1990.",
      // Gunnar "sends" a picture of himself at the wall. It is AI-made (as he is) and says so.
      { img: "img/gunnar-berlin.jpg", text: "Jeg var der selv da den falt, forresten!", label: "KI-generert bilde" }],
  ].filter(Boolean);

  // Gunnar as Santa in a sled (AI picture, cut out, with an oversized head so the face reads on a phone)
  // glides along the calendar banner in December, off one side and back in on the other. The owner wants the
  // sled and the snow to move for everyone and no "KI-bilde" label on the banner (8 Dec 2026), so these carry
  // .lp-move, which the reduced-motion rule in style.css leaves alone.
  const sled = { w: 248, h: 300 };

  const join = `${R.root}medlem/?next=${encodeURIComponent("/katalog/")}`;
  const openCatalogue = `${R.root}katalog/`;
  const offerFor = (slug) => `${R.root}katalog/?serie=${encodeURIComponent(slug)}`;
  const planUrl = (p) => `${R.root}medlem/?plan=${encodeURIComponent(p.key)}&next=${encodeURIComponent("/katalog/")}`;
  // Plans: subscriptions as cards; the one-off passes are an answer under "Greit å vite".
  const subs = plans.filter((p) => !p.key.startsWith("pass_")).sort((a, b) => !!b.featured - !!a.featured);
  const passes = plans.filter((p) => p.key.startsWith("pass_"));
  const monthly = subs.find((p) => p.key === "monthly");
  const yearly = subs.find((p) => p.key === "yearly");
  const saving = monthly && yearly ? kr(monthly.price) * 12 - kr(yearly.price) : 0;
  const perMonth = yearly ? Math.round(kr(yearly.price) / 12) : 0;
  // The offer is given per month: the lower of the monthly plan and the yearly plan split over twelve months.
  const fromMonth = Math.min(...[monthly && kr(monthly.price), perMonth].filter(Boolean));
  const fromText = Number.isFinite(fromMonth) ? `fra ${fromMonth} kr/md` : cheapest ? `fra ${cheapest}` : "";
  const ctaText = locked ? `Få hele katalogen${fromText ? ` – ${fromText}` : ""}` : "Åpne katalogen";
  const cta = (name, text = ctaText, cls = "btn") =>
    `<a class="${cls}" data-cta="${name}" href="${locked ? join : openCatalogue}">${R.esc(text)}</a>`;

  const payWith = cfg.membership?.vipps ? "Vipps eller kort" : "kort";
  // The badge on the yearly plan gives the saving in kroner, so the note leaves out its own sentence about it.
  const planNote = (p) => p.note.replace("{pay}", payWith).replace(/(\S+ måneder gratis|Spar \d+ kr[^.]*)\.\s*/i, "");

  const icon = {
    search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
    chat: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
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
        <p class="hero-note">Episodene er alltid gratis å se. Medlemskapet gir deg katalogen: søk, tiår, sjangre og episodeguider.</p>
        <ul class="lp-facts">
          <li><strong>${shows.length}</strong> serier</li>
          <li><strong>${num(totalEpisodes)}</strong> episoder</li>
          <li>fra <strong>${firstYear}</strong></li>
        </ul>
      </div>
    </section>

    ${advent ? `
    <a class="lp-xmas" href="julekalender/">
      <span class="lp-snow" aria-hidden="true">${Array.from({ length: 14 }, (_, i) =>
        `<i class="lp-move" style="left:${(i * 53 + 7) % 100}%;top:${(i * 37) % 100}%;--s:${3 + (i % 3) * 2}px;--t:${8 + (i % 5) * 1.6}s;--d:-${(i * 1.7).toFixed(1)}s"></i>`).join("")}</span>
      <span class="lp-sled lp-move" aria-hidden="true"><img class="lp-move" src="${R.root}img/gunnar-sled.png" alt="" width="${sled.w}" height="${sled.h}"></span>
      <span class="wrap lp-xmas-in">
        <span class="lp-xmas-text"><strong>Luke ${today.day}</strong> – Gå til julekalenderen <span aria-hidden="true">→</span></span>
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
      <div class="lp-decade" id="rail" aria-live="polite"></div>
    </section>

    <section class="lp-band" id="katalogen">
      <div class="wrap">
        <div class="lp-head">
          <div>
            <p class="eyebrow">Dette får du som medlem</p>
            <h2>Finn igjen akkurat den episoden</h2>
          </div>
        </div>
        <div class="lp-features" id="features">
          ${searchHits.length ? `
          <div class="lp-feature">
            <p class="lp-feature-cap">${icon.search}<span><strong>Søk og bla</strong> Tittel, skuespiller, år, sjanger eller tiår.</span></p>
            <div class="lp-demo" role="img" aria-label="Eksempel på et søk i katalogen: «${searchWord}» finner blant annet ${R.esc(searchHits.slice(0, 3).map((h) => h.title).join(", "))}.">
              <p class="lp-demo-search">${icon.search}<span>${searchWord}</span></p>
              <ul class="lp-demo-results">${searchHits.map((h, i) => `
                <li${i > 2 ? ' class="locked"' : ""}>
                  ${pic(h) ? `<img src="${R.esc(pic(h))}" alt="" loading="lazy">` : "<span></span>"}
                  <span class="lp-demo-title"><strong>${R.esc(h.title)}</strong><small>${R.esc([R.years(h), categoryName(h.category)].filter(Boolean).join(" · "))}</small></span>
                  <span class="lp-demo-count">${h.episodeCount || ""} ${h.collection ? "send." : "ep."}</span>
                </li>`).join("")}</ul>
              <p class="lp-demo-note">Eksempel. Medlemmer søker i alle ${num(totalEpisodes)} episodene.</p>
            </div>
          </div>` : ""}
          ${gunnarTalk.length ? `
          <div class="lp-feature">
            <p class="lp-feature-cap">${icon.chat}<span><strong>Snakk med Gunnar <em class="lp-soon">Kommer snart</em></strong> Beskriv det du husker, så finner han den.</span></p>
            <div class="lp-demo" role="img" aria-label="Eksempel på en samtale med Gunnar: ${R.esc(gunnarTalk.map(([q, a, photo]) => `${q} ${a}${photo ? ` ${photo.text} (${photo.label})` : ""}`).join(" "))}">
              <div class="lp-demo-head lp-demo-head-round">
                <img src="${R.root}img/gunnar.jpg" alt="" width="52" height="52" loading="lazy">
                <span><strong>Gunnar</strong><small>KI-vert · eksempel på samtale</small></span>
              </div>
              <div class="lp-chat-body">${gunnarTalk.map(([q, a, photo]) => `
                <p class="lp-msg me">${R.esc(q)}</p>
                <p class="lp-msg">${R.esc(a)}</p>${photo ? `
                <figure class="lp-msg lp-msg-img"><img src="${R.root}${photo.img}" alt="" width="640" height="640" loading="lazy">
                  <figcaption>${R.esc(photo.text)} <small>${R.esc(photo.label)}</small></figcaption></figure>` : ""}`).join("")}</div>
              <p class="lp-demo-note">Kommer snart. Gunnar er Retroarkivets egen KI-vert.</p>
            </div>
          </div>` : ""}
        </div>
      </div>
    </section>

    ${canSell ? `
    <section class="wrap lp-section" id="medlemskap">
      <div class="lp-head">
        <div>
          <p class="eyebrow">Medlemskap</p>
          <h2>Hele katalogen${fromText ? `, ${R.esc(fromText.replace("/md", " i måneden"))}` : ""}</h2>
        </div>
      </div>
      <div class="lp-pricing">
        <div class="lp-included">
          <div class="lp-included-art" aria-hidden="true">${favourites.filter(pic).map((f) => `<img src="${R.esc(pic(f))}" alt="" loading="lazy">`).join("")}</div>
          <h3>Alt dette er med</h3>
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
            ${p === yearly && perMonth ? `
            <p class="price">${perMonth} kr <small>i måneden</small></p>
            <p class="lp-plan-sub">${R.esc(p.price)} ${R.esc(p.per)}, betales samlet</p>` : `
            <p class="price">${R.esc(p.price)} <small>${R.esc(p.per)}</small></p>
            <p class="lp-plan-sub">Ingen bindingstid</p>`}
            <a class="btn btn-block${p === subs[0] ? "" : " btn-outline"}" href="${planUrl(p)}" data-plan="${R.esc(p.key)}">Velg ${R.esc(p.name.toLowerCase())}</a>
            <p class="lp-plan-note">${R.esc(planNote(p))}</p>
          </article>`).join("")}
      </div>
      <p class="lp-safe">${icon.lock}Sikker kortbetaling via Stripe · 14 dagers angrerett</p>
      <p class="member-legal">Medlemskapet gjelder katalogen og funksjonene. Episodene er gratis for alle og er ikke en del av det du betaler for. Retroarkivet er et uoffisielt <a href="om.html">fanprosjekt</a>.</p>
    </section>` : ""}

    <section class="lp-band lp-faq">
      <div class="wrap">
      <div class="lp-head">
        <div>
          <p class="eyebrow">Spørsmål og svar</p>
          <h2>Greit å vite</h2>
        </div>
      </div>
      <div class="lp-faq-list">
        <details><summary>Må jeg betale for å se episodene?</summary><p>Nei. Episodene er alltid gratis. Den første ser du med en gang, og fra den andre ber vi bare om e-postadressen din.</p></details>
        <details><summary>Kan jeg avslutte når jeg vil?</summary><p>Ja. Du avslutter selv på medlemssiden, og du har 14 dagers angrerett.</p></details>
        ${canSell && passes.length ? `<details><summary>Kan jeg betale én gang, uten abonnement?</summary><p>Ja, uten fornyelse: ${passes.map((p) =>
          `<a href="${planUrl(p)}" data-plan="${R.esc(p.key)}">${R.esc(p.name.toLowerCase())} for ${R.esc(p.price)}</a>`).join(" eller ")}.</p></details>` : `<details><summary>Hva får jeg som medlem?</summary><p>Hele katalogen: ${shows.length} serier sortert på tiår og sjanger, søk i alle episodene og en episodeguide for hver serie.</p></details>`}
        <details><summary>Hvor spilles episodene av?</summary><p>I NRKs egen avspiller. Retroarkivet er et uoffisielt fanprosjekt uten tilknytning til NRK.</p></details>
      </div>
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

  // ---- Decade teaser: three shows from one decade, and how many more the catalogue has. ----
  let member = !locked;
  let decade = startDecade;
  const hrefFor = (s) => (member ? R.showUrl(s.slug) : offerFor(s.slug));
  const rail = document.getElementById("rail");
  const tabs = [...app.querySelectorAll("[data-decade]")];
  function renderRail() {
    const all = shows.filter((s) => decadeOf(s) === decade);
    const ds = [...all.filter((s) => favourites.includes(s)), ...all.filter((s) => !favourites.includes(s))].slice(0, 3);
    const more = all.length - ds.length;
    rail.innerHTML = ds.map((s) => R.showCard(s).replace(`href="${R.showUrl(s.slug)}"`, `href="${hrefFor(s)}"`)).join("") + `
      <a class="lp-more-card" data-more href="${member ? openCatalogue : join}">
        <strong>${more > 0 ? `+ ${more}` : shows.length}</strong>
        <span>${more > 0 ? `${more === 1 ? "serie" : "serier"} til fra ${decadeLabel(decade)}` : "serier i hele katalogen"}</span>
        <em>${member ? "Åpne katalogen" : "Få hele katalogen"} →</em>
      </a>`;
    tabs.forEach((t) => t.setAttribute("aria-pressed", String(Number(t.dataset.decade) === decade)));
  }
  tabs.forEach((t) => t.addEventListener("click", () => {
    decade = Number(t.dataset.decade);
    renderRail();
    R.track?.("landing_decade", { decade });
  }));
  rail.addEventListener("click", (e) => { if (e.target.closest("[data-more]")) R.track?.("landing_cta_click", { cta: "decade" }); });
  renderRail();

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
      document.getElementById("medlemskap")?.remove();
      sticky?.remove();
      app.querySelectorAll("[data-cta]").forEach((a) => { a.href = openCatalogue; a.textContent = "Åpne katalogen"; });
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
            <button class="btn btn-ghost" type="submit">Meld meg på</button>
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
