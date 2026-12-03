// Small cookie banner for ad pixels (Meta, TikTok). Shown only when a pixel ID is set in config.js.
// The choice is remembered in localStorage; pixels load only after "Ja, gjerne".
// A button with [data-consent-reset] (on /personvern) lets visitors change their mind.
(function () {
  const cfg = window.RETRO_CONFIG || {};
  const KEY = "retro-consent";
  if (!cfg.metaPixelId && !cfg.tiktokPixelId) return;

  function loadMeta(id) {
    /* Meta Pixel loader */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    window.fbq("init", id);
    window.fbq("track", "PageView");
  }

  function loadTikTok(id) {
    /* TikTok Pixel loader */
    !function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var n="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=n;var o=d.createElement("script");o.async=!0;o.src=n+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load(id);ttq.page()}(window,document,"ttq");
  }

  function loadPixels() {
    if (cfg.metaPixelId) loadMeta(cfg.metaPixelId);
    if (cfg.tiktokPixelId) loadTikTok(cfg.tiktokPixelId);
  }

  function showBanner() {
    if (document.getElementById("consent")) return;
    const bar = document.createElement("div");
    bar.id = "consent";
    bar.className = "consent";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Informasjonskapsler");
    bar.innerHTML = `
      <p>Får vi bruke informasjonskapsler for å se om annonsene våre virker? <a href="${window.Retro.root}personvern/">Les mer</a></p>
      <div class="consent-actions">
        <button class="btn btn-light" type="button" data-choice="no">Nei takk</button>
        <button class="btn" type="button" data-choice="yes">Ja, gjerne</button>
      </div>`;
    bar.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-choice]")?.dataset.choice;
      if (!choice) return;
      localStorage.setItem(KEY, choice);
      window.Retro.track?.("consent", { choice });
      bar.remove();
      if (choice === "yes") loadPixels();
    });
    document.body.appendChild(bar);
  }

  const saved = localStorage.getItem(KEY);
  if (saved === "yes") loadPixels();
  else if (!saved) setTimeout(showBanner, 1500); // let the page settle first

  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-consent-reset]")) return;
    localStorage.removeItem(KEY);
    showBanner();
  });
})();
