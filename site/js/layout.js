// Header, footer and analytics, shared by every page.
(function () {
  const R = window.Retro;
  const cfg = window.RETRO_CONFIG || {};
  const here = document.body.dataset.page || "";

  const link = (href, label, page) =>
    `<a href="${R.root}${href}"${page === here ? ' aria-current="page"' : ""}>${label}</a>`;

  const header = document.getElementById("site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <a class="skip-link" href="#main">Hopp til innholdet</a>
      <nav class="nav wrap">
        <a class="logo" href="${R.root || "./"}"><img class="logo-mark" src="${R.root}favicon.svg" alt="" width="38" height="38"><span>Retro<em>arkivet</em></span></a>
        <div class="nav-links">
          ${link("index.html#serier", "Serier", "front")}
          ${link("julekalender/", "🎄 Julekalender", "julekalender")}
          ${link("om.html", "Om", "om")}
        </div>
      </nav>`;
  }

  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="tie" aria-hidden="true"></div>
      <div class="wrap footer-inner">
        <a class="logo" href="${R.root || "./"}"><img class="logo-mark" src="${R.root}favicon.svg" alt="" width="38" height="38"><span>Retro<em>arkivet</em></span></a>
        <p>Et uoffisielt fanprosjekt uten tilknytning til NRK. Video, bilder og beskrivelser kommer fra
        <a href="https://tv.nrk.no">NRK TV</a>, og alt spilles av i NRKs egen avspiller.</p>
        <nav class="footer-links" aria-label="Snarveier">
          <a href="${R.root}index.html#serier">Alle serier</a>
          <a href="${R.root}julekalender/">Julekalender</a>
          <a href="${R.root}om.html">Om arkivet</a>
          <a href="${R.root}stott/">Støtt arkivet ♥</a>
          <a href="${R.root}personvern/">Personvern</a>
        </nav>
      </div>`;
  }

  // PostHog analytics in cookieless mode: nothing is stored in the visitor's browser. PostHog counts
  // visitors and sessions with an anonymous hash on its own servers (the project setting
  // "Enable cookieless tracking" must be on, or PostHog throws these events away).
  // Off when no key is set, when this browser has opted out on /ikke-spor/, and when running
  // locally (add ?analytics=local to a local URL to test; those events are tagged environment=local).
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const localTest = isLocal && new URLSearchParams(location.search).get("analytics") === "local";
  if (cfg.posthogKey && !window.Retro.trackingOptedOut() && (!isLocal || localTest)) {
    // PostHog's official loader stub: queues calls until the library has loaded.
    /* eslint-disable */
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset identify".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    /* eslint-enable */
    // Kept deliberately small (legal check, Dec 2026, see /personvern/): page views, page leaves
    // and our own named events only. No click autocapture, heatmaps, web vitals, session
    // recording, surveys or person profiles, and never identify() anyone.
    window.posthog.init(cfg.posthogKey, {
      api_host: cfg.posthogHost,
      cookieless_mode: "always",
      person_profiles: "never",
      capture_pageview: true,
      autocapture: false,
      enable_heatmaps: false,
      capture_performance: { web_vitals: false },
      disable_session_recording: true,
      disable_surveys: true,
    });
    if (localTest) window.posthog.register({ environment: "local" });
  }

  /**
   * Send a custom event (no-op without analytics). Pass { beacon: true } for events sent just
   * before the page goes away (a link to NRK, closing the tab), so the browser still delivers them.
   */
  window.Retro.track = (event, props, opts) =>
    window.posthog?.capture?.(event, props, opts?.beacon ? { transport: "sendBeacon" } : undefined);

  /** Where on the site we are, for event properties: { page, show, episode } from the URL. */
  const where = () => {
    const parts = location.pathname.split("/").filter(Boolean); // e.g. ["fleksnes", "s1e2-blodgiveren"]
    const ctx = { page: here || "other" };
    if (here === "show") ctx.show = document.body.dataset.show;
    if (here === "episode") Object.assign(ctx, { show: parts[parts.length - 2], episode: parts[parts.length - 1] });
    return ctx;
  };

  // Episode pages: did the visitor get NRK's player, or the "not available" box?
  if (here === "episode") {
    // The page has a player slot (core.js mountPlayers puts NRK's player in) or the "not available" box.
    const slot = document.querySelector(".cabinet-screen .player-slot[data-embed]");
    window.Retro.track("episode_player_shown", {
      ...where(),
      playable: !!slot,
      ...(slot ? { nrk_id: slot.dataset.embed } : {}),
    });
  }

  // "Play started", once per player. NRK doesn't document any player messages, but in Dec 2026 its
  // player posted {"namespace":"SharedWebPageContextPlugin","topic":"requestPageViewId"} once when
  // it loaded and again when playback started, so the second one counts as play
  // (signal "nrk_message"). As a backup that doesn't depend on NRK, a click into the player counts
  // too (signal "player_click"): the page loses focus to the iframe. Whichever comes first wins.
  const nrkMessages = new WeakMap(); // player window -> number of requestPageViewId messages
  const playSent = new WeakSet();
  function playStarted(player, signal) {
    if (!player || playSent.has(player)) return;
    playSent.add(player);
    const { played, ...ctx } = window.Retro.playerContext || {};
    window.Retro.track("episode_play_started", { ...where(), ...ctx, signal });
    if (window.Retro.playerContext) window.Retro.playerContext.played = true; // shows up on door_closed
  }
  window.addEventListener("message", (event) => {
    if (event.origin !== "https://static.nrk.no" || !event.source) return;
    const text = typeof event.data === "string" ? event.data : JSON.stringify(event.data ?? "");
    if (!text.includes("requestPageViewId")) return;
    const count = (nrkMessages.get(event.source) || 0) + 1;
    nrkMessages.set(event.source, count);
    if (count >= 2) playStarted(event.source, "nrk_message");
  });
  window.addEventListener("blur", () => setTimeout(() => {
    const el = document.activeElement;
    if (el?.tagName === "IFRAME" && el.src.startsWith("https://static.nrk.no/")) playStarted(el.contentWindow, "player_click");
  }, 0));

  // Links out to NRK TV ("Åpne på NRK TV", "Se på NRK TV", the calendar's "NRK TV" button …).
  document.addEventListener("click", (event) => {
    const a = event.target.closest('a[href^="https://tv.nrk.no"]');
    if (!a) return;
    window.Retro.track("nrk_link_clicked", {
      ...where(),
      ...(window.Retro.playerContext || {}),
      url: a.href,
      label: a.textContent.trim().slice(0, 60),
      placement: a.closest(".site-footer") ? "footer" : a.closest(".modal") ? "door_popup" : a.closest(".player-off") ? "player_unavailable" : "page",
    }, { beacon: true });
  });

  // Share buttons: <button data-share data-share-title="…">. Phone share sheet, or copy the link.
  document.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-share]");
    if (!btn) return;
    const url = btn.dataset.shareUrl || location.href.split("#")[0];
    const title = btn.dataset.shareTitle || document.title;
    window.Retro.track("share", { url });
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* closed */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      const label = btn.textContent;
      btn.textContent = "✓ Lenke kopiert";
      setTimeout(() => (btn.textContent = label), 2000);
    } catch {
      prompt("Kopier lenken:", url);
    }
  });

  // Every page's main content can be reached with the skip link.
  const main = document.querySelector("main");
  if (main && !main.id) main.id = "main";
})();

// Pages that don't load member.js themselves still get the "Logg inn" link when membership is on.
document.addEventListener("DOMContentLoaded", () => {
  const m = (window.RETRO_CONFIG || {}).membership || {};
  if (window.Retro.member || !m.supabaseUrl) return;
  const s = document.createElement("script");
  s.src = window.Retro.root + "js/member.js";
  document.body.appendChild(s);
});

// Cookie banner + ad pixels, only when a pixel ID is configured.
(function () {
  const cfg = window.RETRO_CONFIG || {};
  if (!cfg.metaPixelId && !cfg.tiktokPixelId) return;
  const s = document.createElement("script");
  s.src = window.Retro.root + "js/consent.js";
  document.body.appendChild(s);
})();
