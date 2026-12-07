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
