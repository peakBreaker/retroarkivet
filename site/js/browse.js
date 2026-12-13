// The members' catalogue (/katalog/): browse every show on shelves, filter by genre and decade, sort,
// search across all episodes, and open a quick look ("forhåndsvisning") of any show without leaving
// the page. katalog.js decides who gets here and calls Retro.renderBrowse(app).
//
// The paid view shows facts only (titles, seasons, years, cast, length) and our own artwork: no NRK
// descriptions or pictures (legal note 7 Dec 2026, docs/payments.md). The posters are drawn in CSS
// from the show's genre and title, so nothing here is copied from NRK. Episode pages it links to are
// free for everyone. Nothing about what a member opens is stored.
(function () {
  const R = window.Retro;

  // ---------------------------------------------------------------- small helpers
  const FAVOURITES = ["fleksnes", "brodrene-dal", "jul-i-skomakergata", "lille-lordag", "portveien-2", "pelle-parafin", "teodors-julekalender", "apen-post"];
  const PATTERNS = ["burst", "stripes", "dots", "rings", "bars", "grid", "waves"];
  // Poster colourways per genre: [background, text, accent, second accent]. A show gets one by its name.
  const INK = "#221a14", CREAM = "#fbf3e2";
  const PALETTES = {
    julekalender: [["#285238", CREAM, "#d4473a", "#f0d68a"], ["#9e2f28", CREAM, "#f0d68a", "#2f6b45"], ["#1f2a44", CREAM, "#f0d68a", "#d4473a"]],
    humor: [["#d49b34", INK, "#b3432c", CREAM], ["#b3432c", CREAM, "#f2c14e", "#1f2436"], ["#e8d7b0", INK, "#b3432c", "#2f6b8f"]],
    barn: [["#23807b", CREAM, "#f2c14e", "#e2694a"], ["#d0683a", CREAM, "#f6d27a", "#2a6f9e"], ["#2f5f9e", CREAM, "#f2c14e", "#e2694a"], ["#e7b93f", INK, "#d0503a", "#23807b"]],
    drama: [["#3d2c4d", "#f3e6d3", "#c98b6b", "#8c6fae"], ["#1f2436", "#f3e6d3", "#c98b6b", "#71818c"], ["#6e2b32", "#f3e6d3", "#e0b07a", "#3d2c4d"]],
    underholdning: [["#b23f2b", CREAM, "#f2c14e", "#1f2436"], ["#c4577a", CREAM, "#f6d27a", "#2c3249"]],
    natur: [["#45633f", "#f4efe1", "#b5cfa6", "#d9a441"], ["#2e5b6e", "#f4efe1", "#a9d0d6", "#e3c27a"], ["#7a5a33", "#f4efe1", "#d9c49a", "#8fae7a"]],
    historie: [["#5e4a39", "#f6eedc", "#d9c49a", "#9fb3bd"], ["#3b4a57", "#f6eedc", "#c9b38a", "#a3523d"], ["#1f2436", "#f6eedc", "#d9a441", "#71818c"]],
  };
  const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const decadeOf = (year) => (year ? Math.floor(year / 10) * 10 : null);
  const decadeName = (d) => `${d < 2000 ? d % 100 : d}-tallet`; // as on the front page: 70-tallet, 2000-tallet
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const norm = (s) => String(s ?? "").toLowerCase();

  function loadAllShows(shows) {
    return Promise.all(shows.map((s) => R.loadedShow(s.slug) ? null : new Promise((resolve) => {
      const tag = document.createElement("script");
      tag.src = `${R.root}data/shows/${s.slug}.js`;
      tag.onload = tag.onerror = resolve;
      document.body.appendChild(tag);
    })));
  }

  /** Everything the page needs about one show, worked out once. */
  function describe(show) {
    const multi = show.seasons.length > 1;
    const cat = R.CATEGORIES.find((c) => c.id === show.category);
    const words = show.collection ? ["sending", "sendinger"] : ["episode", "episoder"];
    const numbered = (ep) => (show.category === "julekalender" ? `Luke ${ep.number}` : `Episode ${ep.number}`);
    const stories = new Map(); // season -> the one title all its episodes share (the story's name)
    show.seasons.forEach((season) => {
      const titles = new Set(season.episodes.map((ep) => ep.title));
      const [only] = titles;
      if (season.episodes.length > 2 && titles.size === 1 && only && !/^episode$/i.test(only) && !/^\p{L}+ \d{4}$/u.test(only)) stories.set(season, only);
    });
    const eps = show.seasons.flatMap((season) => season.episodes.map((ep) => {
      const generic = !ep.title || /^episode$/i.test(ep.title.trim());
      const title = generic ? numbered(ep) : ep.title;
      return {
        show, ep, season, title,
        short: stories.has(season) ? numbered(ep) : title, // in the quick look, under the story's name
        code: show.collection ? "" : multi ? `S${season.number} E${ep.number}` : `E${ep.number}`,
        year: ep.year || (show.years && show.years[0]) || null,
        playable: R.playableNow(ep),
        text: norm(`${title} ${show.title} ${ep.year ?? ""} ${(ep.cast || []).join(" ")}`),
      };
    }));
    const castCount = new Map();
    eps.forEach((e) => (e.ep.cast || []).forEach((name) => castCount.set(name, (castCount.get(name) || 0) + 1)));
    const cast = [...castCount].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
    const years = eps.map((e) => e.year).filter(Boolean);
    const decades = [...new Set((years.length ? years : show.years || []).map(decadeOf).filter(Boolean))].sort();
    const minutes = eps.reduce((n, e) => n + (e.ep.durationMin || 0), 0);
    const fav = FAVOURITES.indexOf(show.slug);
    return {
      show, eps, cast, decades, minutes, words, multi, stories,
      category: cat ? cat.name : "",
      first: eps.find((e) => e.playable) || eps[0],
      from: years.length ? Math.min(...years) : (show.years || [0])[0],
      to: years.length ? Math.max(...years) : (show.years || [0])[1],
      rank: fav >= 0 ? fav : 100 + (1000 - eps.length) / 1000,
      text: norm(`${show.title} ${cat ? cat.name : ""}`),
    };
  }

  const timeText = (min) => (min >= 90 ? `${Math.round(min / 60)} timer` : `${min} min`);
  const num = (n) => n.toLocaleString("nb-NO");
  const dateTitle = (t) => /^\p{L}+ \d{4}$/u.test(t); // "desember 1980": a broadcast month, not a name
  const yearsText = (d) => (d.from && d.to && d.from !== d.to ? `${d.from}–${d.to}` : String(d.from || ""));

  /** Our own poster for a show: genre colours, a pattern picked from the title, the title set in type. */
  function poster(d, size = "") {
    const h = hash(d.show.slug);
    const look = d.look || { pattern: h, way: h >>> 13 };
    const pattern = PATTERNS[look.pattern % PATTERNS.length];
    const ways = PALETTES[d.show.category] || PALETTES.historie;
    const [bg, fg, ac, ac2] = ways[look.way % ways.length];
    const colours = `--bg:${bg};--fg:${fg};--ac:${ac};--ac2:${ac2};`;
    // Smaller type for long titles, and for long single words (so "Skomakergata" never breaks).
    const len = d.show.title.length;
    const word = Math.max(...d.show.title.split(/\s+/).map((w) => w.length));
    const fit = len > 26 || word > 11 ? " pa-xlong" : len > 15 || word > 8 ? " pa-long" : "";
    return `
      <span class="pa pa-${pattern}${fit}${size ? ` pa-${size}` : ""}" style="${colours}--v:${(h >>> 4) % 12}%;--r:${(h >>> 9) % 360}deg" aria-hidden="true">
        <span class="pa-title">${R.esc(d.show.title)}</span>
        <span class="pa-foot">${R.esc(yearsText(d))}</span>
      </span>`;
  }

  function tile(d) {
    return `
      <a class="bx-tile" href="${R.showUrl(d.show.slug)}" data-peek="${R.esc(d.show.slug)}">
        ${poster(d)}
        <span class="bx-tile-meta"><span class="sr-only">${R.esc(d.show.title)}, ${R.esc(yearsText(d))}, </span>${plural(d.eps.length, ...d.words)}${d.minutes ? ` · ${timeText(d.minutes)}` : ""}</span>
      </a>`;
  }

  /** An episode as a small card with the show's poster colours (for "På denne dagen" and search). */
  function episodeChip(e, d, { top, bottom, titleHtml = R.esc(e.title) }) {
    return `
      <a class="bx-ep" href="${R.episodeUrl(e.show.slug, e.ep)}">
        <span class="bx-ep-art">${poster(d, "mini")}<b>${R.esc(String(e.year || ""))}</b></span>
        <span class="bx-ep-body">
          <span class="bx-ep-line">${top}</span>
          <strong>${titleHtml}</strong>
          <span>${bottom}</span>
        </span>
      </a>`;
  }
  const epFacts = (e, withShow) => [withShow && R.esc(e.show.title), e.code && R.esc(e.code), e.ep.durationMin && `${e.ep.durationMin} min`].filter(Boolean).join(" · ");

  /** Marks the words of the search in a piece of (already escaped) text. */
  function mark(text, words) {
    let out = R.esc(text);
    words.forEach((w) => {
      if (w.length < 2) return;
      const safe = R.esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(`(${safe})`, "gi"), "<mark>$1</mark>");
    });
    return out;
  }

  // ---------------------------------------------------------------- the page
  R.renderBrowse = async function renderBrowse(app, { legal = "" } = {}) {
    const shows = R.allShows();
    app.innerHTML = `<p class="lead">Henter hele arkivet …</p>`;
    await loadAllShows(shows);
    const all = shows.map((s) => R.loadedShow(s.slug)).filter(Boolean).map(describe);
    const bySlug = new Map(all.map((d) => [d.show.slug, d]));
    // Neighbours on a shelf (same genre) get different colourways and patterns.
    R.CATEGORIES.forEach((c, ci) => all.filter((d) => d.show.category === c.id).sort((a, b) => a.rank - b.rank)
      .forEach((d, i) => { d.look = { way: i, pattern: i * 3 + ci * 2 }; }));
    const episodes = all.flatMap((d) => d.eps);
    const decades = [...new Set(all.flatMap((d) => d.decades))].sort();
    const today = R.osloToday();
    const params = new URLSearchParams(location.search);
    const state = {
      q: params.get("q") || "",
      cat: params.get("sjanger") || "",
      dec: Number(params.get("tiar")) || 0,
      sort: params.get("sortering") || "anbefalt",
      open: new Set(), // shows whose search hits are all shown
    };
    // An old link "?serie=x" used to fill the search box; now it opens that show's quick look.
    const peekFirst = bySlug.has(params.get("serie")) ? params.get("serie") : null;

    const count = (list) => list.length;
    const inCat = (d) => !state.cat || d.show.category === state.cat;
    const inDec = (d) => !state.dec || d.decades.includes(state.dec);

    app.innerHTML = `
      <p class="lead bx-lead">${num(episodes.length)} episoder fra ${all.length} serier. <span class="bx-lead-more">Trykk på en serie for å se hva den inneholder.</span></p>
      <div class="bx-bar">
        <div class="bx-bar-row">
          <label class="search bx-search"><span class="sr-only">Søk i hele katalogen</span>
            <input id="bx-q" type="search" placeholder="Søk i titler, skuespillere og år …" autocomplete="off" value="${R.esc(state.q)}"></label>
          <label class="bx-sort"><span>Sorter</span>
            <select id="bx-sort">
              <option value="anbefalt">Anbefalt</option>
              <option value="az">A–Å</option>
              <option value="eldst">Eldst først</option>
              <option value="nyest">Nyest først</option>
              <option value="flest">Flest episoder</option>
            </select></label>
          <button type="button" class="btn btn-light bx-random" data-random><span aria-hidden="true">🎲</span> <span class="bx-random-text">Overrask meg</span></button>
        </div>
      </div>
      <div class="bx-filters">
        <div class="bx-chips" role="group" aria-label="Sjanger">
          <button type="button" class="chip" data-cat="">Alle sjangre</button>
          ${R.CATEGORIES.filter((c) => all.some((d) => d.show.category === c.id)).map((c) => `<button type="button" class="chip" data-cat="${c.id}">${R.esc(c.name)} <small>${count(all.filter((d) => d.show.category === c.id))}</small></button>`).join("")}
        </div>
        <div class="bx-chips" role="group" aria-label="Tiår">
          <button type="button" class="chip" data-dec="0">Alle tiår</button>
          ${decades.map((d) => `<button type="button" class="chip" data-dec="${d}">${decadeName(d)}</button>`).join("")}
        </div>
      </div>
      <div id="bx-view" aria-live="polite"></div>
      ${legal ? `<p class="member-legal">${R.esc(legal)}</p>` : ""}
      <dialog class="bx-peek" id="bx-peek" aria-labelledby="bx-peek-title"></dialog>`;

    const view = app.querySelector("#bx-view");
    const input = app.querySelector("#bx-q");
    const sortSel = app.querySelector("#bx-sort");
    const dialog = app.querySelector("#bx-peek");
    sortSel.value = state.sort;

    // ---- views
    const sorters = {
      anbefalt: (a, b) => a.rank - b.rank,
      az: (a, b) => a.show.title.localeCompare(b.show.title, "nb"),
      eldst: (a, b) => a.from - b.from || a.show.title.localeCompare(b.show.title, "nb"),
      nyest: (a, b) => b.to - a.to || b.from - a.from,
      flest: (a, b) => b.eps.length - a.eps.length,
    };
    const filtered = () => all.filter((d) => inCat(d) && inDec(d)).sort(sorters[state.sort] || sorters.anbefalt);

    function shelf(title, sub, items, opts = {}) {
      if (!items.length) return "";
      return `
        <section class="bx-shelf${opts.cls ? ` ${opts.cls}` : ""}">
          <div class="bx-shelf-head">
            <h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}
            ${opts.all && items.length > 6 ? `<button type="button" class="bx-all" data-cat-jump="${opts.all}">Se alle ${items.length} →</button>` : ""}
          </div>
          <div class="bx-row" tabindex="-1">${items.join("")}</div>
        </section>`;
    }

    function onThisDay() {
      // Episodes first shown on today's date in earlier years; if none, the nearest days this week.
      const md = (m, d) => `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      for (const span of [0, 1, 2, 3]) {
        const days = new Set();
        for (let i = -span; i <= span; i++) {
          const t = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
          days.add(md(t.getUTCMonth() + 1, t.getUTCDate()));
        }
        const hits = episodes.filter((e) => e.ep.firstAired && days.has(e.ep.firstAired.slice(5, 10)) && e.ep.firstAired.slice(0, 4) < String(today.year));
        if (hits.length) {
          hits.sort((a, b) => a.ep.firstAired.localeCompare(b.ep.firstAired));
          return { exact: span === 0, hits: hits.slice(0, 16) };
        }
      }
      return { exact: true, hits: [] };
    }

    function homeView() {
      const day = onThisDay();
      const dateText = `${today.day}. ${MONTHS[today.month - 1]}`;
      const dayShelf = shelf(
        day.exact ? `På denne dagen` : `Denne uka i TV-historien`,
        day.exact ? `Første gang på TV ${dateText}.` : `Første gang på TV rundt ${dateText}.`,
        day.hits.map((e) => {
          const y = Number(e.ep.firstAired.slice(0, 4));
          const top = day.exact ? `For ${today.year - y} år siden` : `${Number(e.ep.firstAired.slice(8, 10))}. ${MONTHS[Number(e.ep.firstAired.slice(5, 7)) - 1]} ${y}`;
          const asShow = dateTitle(e.title); // "desember 1980" says less than the show's name
          return episodeChip(e, bySlug.get(e.show.slug), {
            top, titleHtml: R.esc(asShow ? e.show.title : e.title), bottom: epFacts(e, !asShow),
          });
        }),
        { cls: "bx-shelf-eps" },
      );
      const christmas = today.month === 12 || (today.month === 11 && today.day >= 20);
      const cats = [...R.CATEGORIES].sort((a, b) => (christmas ? (b.id === "julekalender") - (a.id === "julekalender") : 0));
      const favourites = shelf("Klassikerne", "Seriene folk husker best. Et godt sted å begynne.", FAVOURITES.map((s) => bySlug.get(s)).filter(Boolean).map(tile));
      return dayShelf + favourites + cats.map((c) => {
        const list = all.filter((d) => d.show.category === c.id).sort(sorters.anbefalt);
        return shelf(R.esc(c.name), "", list.map(tile), { all: c.id });
      }).join("");
    }

    function gridView() {
      const list = filtered();
      const bits = [state.cat && R.CATEGORIES.find((c) => c.id === state.cat)?.name, state.dec && decadeName(state.dec)].filter(Boolean);
      return `
        <div class="bx-result-head">
          <h2>${bits.length ? R.esc(bits.join(" · ")) : "Alle serier"}</h2>
          <p>${plural(list.length, "serie", "serier")}${bits.length ? ` · <button type="button" class="bx-reset" data-reset>Nullstill filtrene</button>` : ""}</p>
        </div>
        ${list.length ? `<div class="bx-grid">${list.map(tile).join("")}</div>` : `<p class="empty">Ingen serier passet. <button type="button" class="bx-reset" data-reset>Nullstill filtrene</button></p>`}`;
    }

    function searchView() {
      const words = norm(state.q).split(/\s+/).filter(Boolean);
      const showHits = all.filter((d) => inCat(d) && inDec(d) && words.every((w) => d.text.includes(w)));
      const epHits = episodes.filter((e) => {
        const d = bySlug.get(e.show.slug);
        return inCat(d) && (!state.dec || decadeOf(e.year) === state.dec) && words.every((w) => e.text.includes(w));
      });
      if (!showHits.length && !epHits.length) {
        return `<p class="empty">Ingen treff på «${R.esc(state.q)}»${state.cat || state.dec ? " med disse filtrene" : ""}. Prøv et navn, en tittel eller et årstall.${state.cat || state.dec ? ` <button type="button" class="bx-reset" data-reset>Nullstill filtrene</button>` : ""}</p>`;
      }
      // Episode hits grouped by show, the show with most hits first.
      const groups = new Map();
      epHits.forEach((e) => { if (!groups.has(e.show.slug)) groups.set(e.show.slug, []); groups.get(e.show.slug).push(e); });
      const order = [...groups].sort((a, b) => b[1].length - a[1].length);
      if (state.sort === "eldst" || state.sort === "nyest") order.forEach(([, list]) => list.sort((a, b) => ((a.year || 0) - (b.year || 0)) * (state.sort === "nyest" ? -1 : 1)));
      // The series: those whose name matches, then those the episodes come from.
      const series = [...new Set([...showHits.sort(sorters[state.sort] || sorters.anbefalt), ...order.map(([slug]) => bySlug.get(slug))])];
      // Searching for a person? Then the heading names them: "Trond Kirkvaag er med i 4 serier".
      const names = new Map();
      epHits.forEach((e) => (e.ep.cast || []).forEach((n) => { if (words.every((w) => norm(n).includes(w))) names.set(n, (names.get(n) || 0) + 1); }));
      const person = [...names].sort((a, b) => b[1] - a[1])[0]?.[0];
      const personShows = person ? new Set(epHits.filter((e) => (e.ep.cast || []).includes(person)).map((e) => e.show.slug)).size : 0;
      const seriesHead = person && !showHits.length ? `${R.esc(person)} er med i ${plural(personShows, "serie", "serier")}` : "Serier";
      const SHOW = 6;
      const row = (e) => `
          <li><a href="${R.episodeUrl(e.show.slug, e.ep)}"${e.playable ? "" : ' class="is-off"'}>
            <span class="bx-no">${e.show.collection ? R.esc(String(e.year || "")) : `${e.ep.number}.`}</span>
            <span class="bx-t">${mark(e.short, words)}</span>
            <span class="bx-m">${[e.ep.durationMin && `${e.ep.durationMin} min`, !e.playable && "ikke på nett nå"].filter(Boolean).join(" · ")}</span>
          </a></li>`;
      // Rows under season headings, as in the quick look: "Drøvels hemmelighet · Sesong 1 · 1978".
      const seasonRows = (list) => {
        const d = bySlug.get(list[0].show.slug);
        const parts = [];
        list.forEach((e) => {
          const last = parts[parts.length - 1];
          if (last && last.season === e.season) last.eps.push(e);
          else parts.push({ season: e.season, eps: [e] });
        });
        return parts.map(({ season, eps }) => {
          const years = [...new Set(eps.map((e) => e.year).filter(Boolean))];
          const head = [d.stories.get(season) && `<em>${R.esc(d.stories.get(season))}</em>`,
            d.multi && !d.show.collection && `Sesong ${season.number}`, d.show.collection ? R.esc(R.seasonName(season)) : years.join("–")].filter(Boolean).join(" · ");
          return `${head ? `<p class="bx-story">${head}</p>` : ""}<ol class="bx-peek-eps">${eps.map(row).join("")}</ol>`;
        }).join("");
      };
      return `
        <div class="bx-result-head"><h2>${seriesHead}</h2>${person && !showHits.length ? "" : `<p>${plural(series.length, "serie", "serier")}</p>`}</div>
        <div class="bx-row bx-row-results">${series.map(tile).join("")}</div>
        ${epHits.length ? `
          <div class="bx-result-head"><h2>Episoder</h2><p>${plural(epHits.length, "episode", "episoder")}</p></div>
          ${order.map(([slug, list]) => {
            const open = state.open.has(slug) || list.length <= SHOW + 1;
            return `
            <section class="bx-hitgroup">
              <h3><button type="button" data-peek="${R.esc(slug)}">${R.esc(bySlug.get(slug).show.title)}</button> <span>${plural(list.length, "episode", "episoder")}</span></h3>
              ${seasonRows(open ? list : list.slice(0, SHOW))}
              ${open ? "" : `<button type="button" class="bx-expand" data-expand="${R.esc(slug)}">Vis alle ${list.length} fra ${R.esc(bySlug.get(slug).show.title)}</button>`}
            </section>`;
          }).join("")}` : ""}`;
    }

    // ---- state <-> page
    function syncControls() {
      app.querySelectorAll("[data-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat)));
      app.querySelectorAll("[data-dec]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.dec) === state.dec)));
      sortSel.value = state.sort;
    }
    function syncUrl() {
      const p = new URLSearchParams();
      if (state.q) p.set("q", state.q);
      if (state.cat) p.set("sjanger", state.cat);
      if (state.dec) p.set("tiar", state.dec);
      if (state.sort !== "anbefalt") p.set("sortering", state.sort);
      if (dialog.open && dialog.dataset.slug) p.set("serie", dialog.dataset.slug);
      const qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
    }
    function update() {
      syncControls();
      view.innerHTML = state.q.trim() ? searchView() : state.cat || state.dec || state.sort !== "anbefalt" ? gridView() : homeView();
      syncUrl();
    }

    // ---- quick look
    function openPeek(slug) {
      const d = bySlug.get(slug);
      if (!d) return;
      const s = d.show;
      const byYear = s.seasons.length > 12; // e.g. the King's New Year speeches: one list, by year
      const seasonLabel = (season) => (s.collection || byYear ? R.seasonName(season) : `Sesong ${season.number}`);
      const groups = byYear ? [{ label: "", eps: d.eps }] : s.seasons.map((season) => ({ label: seasonLabel(season), sub: R.seasonName(season), story: d.stories.get(season), eps: d.eps.filter((e) => e.season === season) }));
      const facts = [
        plural(d.eps.length, ...d.words),
        s.seasons.length > 1 && !byYear && { wide: `${s.seasons.length} ${s.collection ? "deler" : "sesonger"}` },
        d.minutes && timeText(d.minutes),
        yearsText(d),
      ].filter(Boolean).map((f) => (f.wide ? `<span class="bx-wide">${R.esc(f.wide)} · </span>` : `<span>${R.esc(f)}</span> · `)).join("").replace(/ · $/, "");
      // Within one season the season number and a shared year go in the heading, not on every row.
      const list = (g) => {
        const years = [...new Set(g.eps.map((e) => e.year).filter(Boolean))];
        const oneYear = !byYear && years.length === 1 ? years[0] : null;
        const head = [g.story && `<em>${R.esc(g.story)}</em>`, groups.length > 1 && !byYear && !s.collection && R.esc(g.label), oneYear].filter(Boolean).join(" · ");
        return `${head ? `<p class="bx-story">${head}</p>` : ""}<ol class="bx-peek-eps">${g.eps.map((e) => `
          <li><a href="${R.episodeUrl(s.slug, e.ep)}"${e.playable ? "" : ' class="is-off"'}>
            <span class="bx-no">${byYear || s.collection ? R.esc(String(e.year || "")) : `${e.ep.number}.`}</span>
            <span class="bx-t">${R.esc(e.short)}</span>
            <span class="bx-m">${[!oneYear && !byYear && !s.collection && e.year, e.ep.durationMin && `${e.ep.durationMin} min`, !e.playable && "ikke på nett nå"].filter(Boolean).join(" · ")}</span>
          </a></li>`).join("")}</ol>`;
      };
      const castShown = 2;
      const castBtn = (n) => `<button type="button" data-actor="${R.esc(n)}" title="Finn alt med ${R.esc(n)}">${R.esc(n)}</button>`;
      const cast = d.cast.length ? `<p class="bx-cast"><span>Med</span> ${d.cast.slice(0, castShown).map(castBtn).join(", ")}${d.cast.length > castShown
        ? ` <button type="button" class="bx-cast-more" data-cast-more>og ${d.cast.length - castShown} til</button><span class="bx-cast-rest" hidden>, ${d.cast.slice(castShown).map(castBtn).join(", ")}</span>` : ""}</p>
        <p class="bx-cast-hint">Trykk på et navn for å finne alt de er med i.</p>` : "";
      const tabs = groups.length > 1 ? (groups.length > 8
        ? `<label class="bx-season-pick">Velg ${s.collection ? "del" : "sesong"} <select data-season>${groups.map((g, i) => `<option value="${i}">${R.esc(g.sub || g.label)}</option>`).join("")}</select></label>`
        : `<div class="bx-tabs" role="tablist">${groups.map((g, i) => `<button type="button" role="tab" data-season="${i}" aria-selected="${i === 0}">${R.esc(g.label)}</button>`).join("")}</div>`) : "";

      dialog.dataset.slug = slug;
      dialog.innerHTML = `
        <div class="bx-peek-in">
          <button type="button" class="bx-close" data-close aria-label="Lukk">×</button>
          <div class="bx-peek-top">
            <div class="bx-peek-art">${poster(d, "lg")}</div>
            <div class="bx-peek-info">
              <p class="eyebrow">${R.esc(d.category)}</p>
              <h2 id="bx-peek-title">${R.esc(s.title)}</h2>
              <p class="bx-factline">${facts}</p>
              ${cast}
              <div class="bx-peek-actions">
                ${d.first ? `<a class="btn bx-play" href="${R.episodeUrl(s.slug, d.first.ep)}">▶ Se ${d.eps.length > 1 ? `første ${d.words[0]}` : "nå"}</a>` : ""}
                <span class="bx-links">
                  ${d.eps.length > 1 ? `<button type="button" class="bx-link" data-random="${R.esc(s.slug)}"><span aria-hidden="true">🎲</span> Tilfeldig ${d.words[0]}</button>` : ""}
                  <a class="bx-link" href="${R.showUrl(s.slug)}">Hele serieguiden →</a>
                </span>
              </div>
            </div>
          </div>
          <div class="bx-peek-list">
            ${tabs}
            <div data-season-list>${list(groups[0])}</div>
          </div>
        </div>`;
      const box = dialog.querySelector("[data-season-list]");
      dialog.querySelectorAll("button[data-season]").forEach((b) => b.addEventListener("click", () => {
        dialog.querySelectorAll("button[data-season]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
        box.innerHTML = list(groups[Number(b.dataset.season)]);
      }));
      dialog.querySelector("select[data-season]")?.addEventListener("change", (ev) => { box.innerHTML = list(groups[Number(ev.target.value)]); });
      if (!dialog.open) dialog.showModal();
      dialog.querySelector(".bx-peek-in").scrollTop = 0;
      syncUrl();
      R.track?.("catalogue_peek", { show: slug });
    }
    function closePeek() {
      if (dialog.open) dialog.close();
    }
    dialog.addEventListener("close", () => {
      if (dialog.open) return; // already reopened for another show
      delete dialog.dataset.slug;
      syncUrl();
    });
    dialog.addEventListener("click", (ev) => { if (ev.target === dialog) closePeek(); }); // click outside the box

    // ---- events
    let typing;
    input.addEventListener("input", () => {
      clearTimeout(typing);
      typing = setTimeout(() => {
        state.q = input.value;
        state.open.clear();
        update();
        if (state.q.trim()) R.track?.("catalogue_search", { results: view.querySelectorAll(".bx-tile, .bx-ep").length });
      }, 160);
    });
    sortSel.addEventListener("change", () => { state.sort = sortSel.value; update(); R.track?.("catalogue_filter", { kind: "sort", value: state.sort }); });

    function randomEpisode(slug) {
      const pool = (slug ? bySlug.get(slug).eps : all.filter((d) => inCat(d) && inDec(d)).flatMap((d) => d.eps)).filter((e) => e.playable && (slug || !state.dec || decadeOf(e.year) === state.dec));
      const list = pool.length ? pool : episodes.filter((e) => e.playable);
      const pick = list[Math.floor(Math.random() * list.length)];
      R.track?.("catalogue_random", { show: pick.show.slug, from: slug ? "peek" : "bar" });
      location.href = R.episodeUrl(pick.show.slug, pick.ep);
    }

    app.addEventListener("click", (ev) => {
      const t = ev.target.closest("button, a");
      if (!t) return;
      if (t.matches("[data-peek]")) {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return; // new tab: let the link work
        ev.preventDefault();
        openPeek(t.dataset.peek);
      } else if (t.matches("[data-cat]")) {
        state.cat = t.dataset.cat; update();
        R.track?.("catalogue_filter", { kind: "genre", value: state.cat || "all" });
      } else if (t.matches("[data-dec]")) {
        state.dec = Number(t.dataset.dec); update();
        R.track?.("catalogue_filter", { kind: "decade", value: state.dec || "all" });
      } else if (t.matches("[data-cat-jump]")) {
        state.cat = t.dataset.catJump; update();
        app.querySelector(".bx-bar").scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (t.matches("[data-reset]")) {
        Object.assign(state, { cat: "", dec: 0, sort: "anbefalt" }); update();
      } else if (t.matches("[data-expand]")) {
        state.open.add(t.dataset.expand);
        const y = window.scrollY;
        update();
        window.scrollTo(0, y);
      } else if (t.matches("[data-cast-more]")) {
        t.nextElementSibling.hidden = false;
        t.remove();
      } else if (t.matches("[data-random]")) {
        randomEpisode(t.dataset.random || null);
      } else if (t.matches("[data-close]")) {
        closePeek();
      } else if (t.matches("[data-actor]")) {
        closePeek();
        state.q = input.value = t.dataset.actor;
        Object.assign(state, { cat: "", dec: 0 });
        state.open.clear();
        update();
        app.querySelector(".bx-bar").scrollIntoView({ behavior: "smooth", block: "start" });
        R.track?.("catalogue_filter", { kind: "actor" });
      }
    });

    update();
    if (peekFirst) openPeek(peekFirst);
  };
})();
