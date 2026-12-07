// Christmas calendar: pick a classic NRK calendar, open one door per day in December.
// Door N plays episode N in NRK's embedded player. Outside advent every door is open.
(function () {
  const R = window.Retro;
  const app = document.getElementById("app");
  const calendars = R.allShows().filter((s) => s.category === "julekalender");
  const today = R.osloToday();
  const inAdvent = today.month === 12 && today.day <= 24;
  const openUpTo = inAdvent ? today.day : 24; // every door is open outside advent

  // Doors are scattered like a real advent calendar (same order every year).
  const DOOR_ORDER = [7, 15, 2, 22, 11, 4, 19, 1, 13, 24, 9, 17, 5, 20, 3, 12, 23, 8, 16, 6, 21, 10, 14, 18];

  /** Load each calendar's episode file (plain script tags, so it also works from disk). */
  const loadAll = () =>
    Promise.all(
      calendars.map(
        (c) =>
          new Promise((resolve) => {
            const s = document.createElement("script");
            s.src = `${R.root}data/shows/${c.slug}.js`;
            s.onload = s.onerror = resolve;
            document.body.appendChild(s);
          })
      )
    );

  const episodeForDoor = (show, n) => {
    const eps = R.episodesOf(show);
    return eps.find((e) => e.number === n) ?? eps[n - 1] ?? null;
  };

  function doorState(show, n) {
    const ep = episodeForDoor(show, n);
    if (!ep) return { kind: "missing" };
    if (n > openUpTo) return { kind: "locked", ep };
    if (!R.playableNow(ep)) return { kind: "soon", ep };
    return { kind: n === today.day && inAdvent ? "today" : "open", ep };
  }

  function heading() {
    if (inAdvent) {
      return `<p class="eyebrow">${today.day}. desember</p>
        <h1>Luke ${today.day} er <em>åpnet!</em></h1>
        <p class="lead">Velg en julekalender og åpne dagens luke. En ny luke åpner hver morgen frem til julaften.</p>`;
    }
    const xmas = today.month === 12;
    return `<p class="eyebrow">${xmas ? "God jul!" : "Julekalenderen"}</p>
      <h1>Alle lukene er <em>åpne</em></h1>
      <p class="lead">${xmas ? "Julaften er her, så hele kalenderen er åpen." : "Utenfor advent kan du åpne hvilken luke du vil."} Velg en julekalender og kos deg.</p>`;
  }

  function renderPicker(selected) {
    return calendars
      .map(
        (c) => `
        <a class="cal-pick${c.slug === selected.slug ? " active" : ""}" href="#${c.slug}">
          ${c.image ? `<img src="${R.esc(c.image)}" alt="">` : ""}
          <span><strong>${R.esc(c.title)}</strong><small>${R.years(c)}${c.norwayOnly ? " · kun i Norge" : ""}</small></span>
        </a>`
      )
      .join("");
  }

  function renderDoor(show, n) {
    const st = doorState(show, n);
    if (st.kind === "missing") return `<div class="door door-missing"><span class="door-num">${n}</span></div>`;
    if (st.kind === "locked") {
      return `<div class="door door-locked" title="Åpner ${n}. desember"><span class="door-num">${n}</span><small>${n}. des</small></div>`;
    }
    const img = st.ep.image ? `<img src="${R.esc(st.ep.image)}" alt="" loading="lazy">` : "";
    const label = st.kind === "today" ? "<small>Åpne!</small>" : st.kind === "soon" ? "<small>Kl. 05</small>" : "";
    return `<button class="door door-${st.kind}" data-door="${n}" aria-label="Luke ${n}">${img}<span class="door-num">${n}</span>${label}</button>`;
  }

  function render() {
    const slug = location.hash.slice(1);
    const show = R.loadedShow(slug) ? R.loadedShow(slug) : R.loadedShow(calendars[0]?.slug);
    if (!show) {
      app.innerHTML = `<div class="wrap empty-page"><h1>Fant ingen julekalendere</h1></div>`;
      return;
    }
    app.innerHTML = `
      <section class="xmas-hero wrap">${heading()}</section>
      <section class="wrap">
        <div class="cal-picker">${renderPicker(show)}</div>
        <div class="board">
          ${show.image ? `<img class="board-bg" src="${R.esc(show.image)}" alt="">` : ""}
          <div class="board-head">
            <h2>${R.esc(show.title)}</h2>
            <p>${R.esc(show.description)}</p>
          </div>
          <div class="doors">${DOOR_ORDER.map((n) => renderDoor(show, n)).join("")}</div>
        </div>
        <p class="credit-line">Julekalenderne spilles av i NRKs avspiller.${show.norwayOnly ? " Denne kan bare ses i Norge." : ""}
          <a href="${R.showUrl(show.slug)}">Alle episodene av ${R.esc(show.title)} →</a></p>
      </section>`;

    app.querySelectorAll("[data-door]").forEach((btn) =>
      btn.addEventListener("click", () => openDoor(show, Number(btn.dataset.door)))
    );
  }

  // ---- Modal with the NRK player ----
  const modal = document.getElementById("modal");
  const modalBody = document.getElementById("modal-body");

  // How long each door pop-up stays open: measured from openDoor to close (or to the next door,
  // or to leaving the page), sent as door_closed.
  let openSince = null;
  function endDoorTiming(how) {
    if (!openSince) return;
    const ctx = R.playerContext || {};
    R.track?.("door_closed", { ...ctx, seconds_open: Math.round((Date.now() - openSince) / 1000), closed_by: how }, { beacon: how === "left_page" });
    openSince = null;
  }
  window.addEventListener("pagehide", () => endDoorTiming("left_page"));

  function openDoor(show, n) {
    const st = doorState(show, n);
    if (!st.ep) return;
    const ep = st.ep;
    endDoorTiming("next_door");
    R.playerContext = { calendar: show.slug, door: n, playable: st.kind !== "soon", played: false };
    openSince = Date.now();
    const player = st.kind === "soon"
      ? `<div class="player-off"><p>Luke ${n} kommer på NRK klokka 05 i dag.</p></div>`
      : `<iframe src="${R.esc(R.nrkEmbedUrl(ep.id))}" title="${R.esc(ep.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    const nextDoor = n < openUpTo ? n + 1 : null;
    modalBody.innerHTML = `
      <p class="eyebrow">Luke ${n} · ${R.esc(show.title)}</p>
      <h2 id="modal-title">${R.esc(ep.title)}</h2>
      <div class="modal-player">${player}</div>
      ${ep.synopsis ? `<p>${R.esc(ep.synopsis)}</p>` : ""}
      <div class="modal-actions">
        ${nextDoor ? `<button class="btn" data-next="${nextDoor}">Luke ${nextDoor} →</button>` : ""}
        <a class="btn btn-light" href="${R.episodeUrl(show.slug, ep)}">Episodeside</a>
        <button class="btn btn-light" type="button" data-share data-share-title="Luke ${n} i ${R.esc(show.title)}" data-share-url="${location.href.split("#")[0]}#${show.slug}">↗ Del</button>
        <a class="btn btn-light" href="${R.esc(ep.nrkUrl)}">NRK TV ↗</a>
      </div>`;
    modalBody.querySelector("[data-next]")?.addEventListener("click", () => openDoor(show, nextDoor));
    modal.hidden = false;
    document.body.classList.add("modal-open");
    R.track?.("door_opened", { calendar: show.slug, door: n });
  }

  function closeModal(how) {
    endDoorTiming(typeof how === "string" ? how : "close_button");
    R.playerContext = null;
    modal.hidden = true;
    modalBody.innerHTML = ""; // stops the video
    document.body.classList.remove("modal-open");
  }
  modal.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", () => closeModal(el.classList.contains("modal-backdrop") ? "backdrop" : "close_button")));
  document.addEventListener("keydown", (e) => e.key === "Escape" && !modal.hidden && closeModal("escape"));

  window.addEventListener("hashchange", render);
  loadAll().then(render);
})();
