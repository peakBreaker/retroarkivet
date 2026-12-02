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
      <nav class="nav wrap">
        <a class="logo" href="${R.root || "./"}"><span class="logo-mark">R</span>Retro<em>arkivet</em></a>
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
        <a class="logo" href="${R.root || "./"}"><span class="logo-mark">R</span>Retro<em>arkivet</em></a>
        <p>Et uoffisielt fanprosjekt uten tilknytning til NRK. Video, bilder og beskrivelser kommer fra
        <a href="https://tv.nrk.no">NRK TV</a>, og alt spilles av i NRKs egen avspiller.
        <a href="${R.root}om.html">Les mer om arkivet</a>.</p>
      </div>`;
  }

  // PostHog analytics: page views only, no cookies or local storage (so no cookie banner needed).
  // Off when no key is set, and when running locally.
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (cfg.posthogKey && !isLocal) {
    // PostHog's official loader stub: queues calls until the library has loaded.
    /* eslint-disable */
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset identify".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    /* eslint-enable */
    window.posthog.init(cfg.posthogKey, {
      api_host: cfg.posthogHost,
      persistence: "memory",
      autocapture: true,
      capture_pageview: true,
      disable_session_recording: true,
    });
  }

  /** Send a custom event (no-op without analytics). */
  window.Retro.track = (event, props) => window.posthog?.capture?.(event, props);
})();
