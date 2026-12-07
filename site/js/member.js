// Membership: login by e-mail (link or 6-digit code), membership status, and the paywall.
// Talks to Supabase directly over HTTP (no library). Whether someone is a member is decided by
// the database (row-level security on public.memberships, written only by our Stripe functions),
// not by anything stored in the browser.
//
// What needs a membership is config.membership.scope: "none" or "catalogue" (the catalogue
// pages and cross-show search; see core.js catalogueLocked). Pages with NRK's player are never
// behind payment. With "catalogue" the free side also gets two nudges (config.membership):
// a skippable membership screen before the player, and a free login from the second episode.
(function () {
  const R = window.Retro;
  const cfg = (window.RETRO_CONFIG || {}).membership || {};
  const plans = (window.RETRO_CONFIG || {}).plans || [];
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseKey);
  const scope = enabled && cfg.scope === "catalogue" ? "catalogue" : "none";
  const SESSION_KEY = "retro.session";
  const now = () => Math.floor(Date.now() / 1000);

  // ---------------------------------------------------------------- session storage
  function load() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  }
  function save(s) {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  }
  function emailFromToken(token) {
    try {
      const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(decodeURIComponent(escape(atob(part)))).email || null;
    } catch { return null; }
  }
  function fromTokens(d) {
    return {
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expires_at: Number(d.expires_at) || now() + Number(d.expires_in || 3600),
      email: (d.user && d.user.email) || emailFromToken(d.access_token),
    };
  }

  const api = (path, opts = {}) =>
    fetch(cfg.supabaseUrl + path, {
      ...opts,
      headers: { apikey: cfg.supabaseKey, "Content-Type": "application/json", ...(opts.headers || {}) },
    });

  // ---------------------------------------------------------------- newsletter consent
  // The box is never ticked in advance. A ticked box is remembered with the e-mail until the visitor
  // logs in with the link we send; only then (address confirmed) is it saved, with the exact text.
  const NEWSLETTER_TEXT = "Ja takk, send meg nyhetsbrevet «Ukens klassiker» fra Retroarkivet på e-post. Jeg kan melde meg av når som helst.";
  const PENDING_KEY = "retro.newsletter";
  const newsletterBox = (id) => `
    <label class="newsletter-opt"><input type="checkbox" id="${id}"> ${R.esc(NEWSLETTER_TEXT)}</label>`;
  function rememberNewsletter(email, source) {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ email: email.toLowerCase(), source, at: new Date().toISOString() }));
  }

  /** Saves the newsletter choice for the logged-in user (RLS: own row, own e-mail only). */
  async function setNewsletter(subscribed, source = "medlem", consentedAt = null) {
    const s = await session();
    if (!s) throw new Error("not_logged_in");
    const now = new Date().toISOString();
    const row = subscribed
      ? { user_id: userIdFromToken(s.access_token), email: s.email, subscribed: true, consent_text: NEWSLETTER_TEXT, source, consented_at: consentedAt || now, unsubscribed_at: null, updated_at: now }
      : { user_id: userIdFromToken(s.access_token), email: s.email, subscribed: false, unsubscribed_at: now, updated_at: now };
    const res = await api("/rest/v1/newsletter_subscribers?on_conflict=user_id", {
      method: "POST",
      headers: { Authorization: `Bearer ${s.access_token}`, Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error(`newsletter ${res.status}`);
  }

  async function getNewsletter() {
    const s = await session();
    if (!s) return null;
    const res = await api("/rest/v1/newsletter_subscribers?select=subscribed", { headers: { Authorization: `Bearer ${s.access_token}` } });
    if (!res.ok) return null;
    const [row] = await res.json();
    return !!(row && row.subscribed);
  }

  /** After a login: save a ticked box, if it was for this e-mail address. */
  async function applyPendingNewsletter() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PENDING_KEY)); } catch { /* none */ }
    if (!p) return;
    const s = load();
    if (!s || !s.email || s.email.toLowerCase() !== p.email) return;
    try {
      await setNewsletter(true, p.source, p.at);
      localStorage.removeItem(PENDING_KEY);
      R.track?.("newsletter_subscribed", { source: p.source });
    } catch { /* try again next page */ }
  }

  function userIdFromToken(token) {
    try { return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub; } catch { return null; }
  }

  // After the e-mail link, Supabase sends the visitor back with the tokens in the URL hash.
  let linkError = null;
  if (enabled && location.hash.length > 1) {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("access_token") && h.get("refresh_token")) {
      save(fromTokens(Object.fromEntries(h)));
      history.replaceState(null, "", location.pathname + location.search);
    } else if (h.get("error_description") || h.get("error")) {
      linkError = h.get("error_code") === "otp_expired"
        ? "Innloggingslenken er brukt eller utløpt. Be om en ny."
        : "Innloggingen virket ikke. Prøv igjen.";
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  // ---------------------------------------------------------------- auth
  let refreshing = null;
  /** A valid session (refreshed if needed), or null when logged out. */
  async function session() {
    const s = load();
    if (!s) return null;
    if (s.expires_at - 60 > now()) return s;
    refreshing = refreshing || api("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", body: JSON.stringify({ refresh_token: s.refresh_token }),
    }).then(async (res) => {
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) save(null); // refresh token no longer valid
        return null;
      }
      const fresh = fromTokens(await res.json());
      save(fresh);
      return fresh;
    }).catch(() => null).finally(() => { refreshing = null; });
    return refreshing;
  }

  /** Sends the login e-mail (a link and a code). The link leads to /medlem/, or to `landing` (a site path). */
  async function sendLogin(email, next, landing) {
    const back = new URL(landing || R.root + "medlem/", location.href);
    if (next) back.searchParams.set("next", next);
    const res = await api(`/auth/v1/otp?redirect_to=${encodeURIComponent(back.href)}`, {
      method: "POST", body: JSON.stringify({ email, create_user: true }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(res.status === 429 ? "For mange forsøk. Vent litt og prøv igjen." : err.msg || err.message || "Kunne ikke sende e-post.");
    }
  }

  /** Logs in with the 6-digit code from the e-mail. */
  async function verifyCode(email, code) {
    const res = await api("/auth/v1/verify", {
      method: "POST", body: JSON.stringify({ type: "email", email, token: code.replace(/\s/g, "") }),
    });
    if (!res.ok) throw new Error("Koden stemmer ikke eller er utløpt.");
    save(fromTokens(await res.json()));
    invalidate();
    await applyPendingNewsletter();
  }

  async function logout() {
    const s = load();
    save(null);
    invalidate();
    if (s) await api("/auth/v1/logout", { method: "POST", headers: { Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
  }

  // ---------------------------------------------------------------- membership
  let statusPromise = null;
  const invalidate = () => { statusPromise = null; };

  /**
   * { enabled, scope, loggedIn, email, active, membership, error }
   * `active` is true only when the database returns a row with paid_until in the future.
   */
  function status() {
    if (!enabled) return Promise.resolve({ enabled: false, scope, loggedIn: false, active: false });
    statusPromise = statusPromise || (async () => {
      const s = await session();
      if (!s) return { enabled, scope, loggedIn: false, active: false, error: null };
      try {
        const res = await api("/rest/v1/memberships?select=plan,kind,status,cancel_at_period_end,paid_until", {
          headers: { Authorization: `Bearer ${s.access_token}` },
        });
        if (res.status === 401) { save(null); return { enabled, scope, loggedIn: false, active: false }; }
        if (!res.ok) throw new Error(`status ${res.status}`);
        const [m] = await res.json();
        const active = !!(m && m.paid_until && new Date(m.paid_until) > new Date());
        return { enabled, scope, loggedIn: true, email: s.email, active, membership: m || null, error: null };
      } catch {
        return { enabled, scope, loggedIn: true, email: s.email, active: false, membership: null, error: "network" };
      }
    })();
    return statusPromise;
  }

  /** POST to one of our edge functions with the login. */
  async function call(fn, body = {}) {
    const s = await session();
    if (!s) throw new Error("not_logged_in");
    const res = await api(`/functions/v1/${fn}`, {
      method: "POST", body: JSON.stringify(body), headers: { Authorization: `Bearer ${s.access_token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { code: data.error, status: res.status });
    return data;
  }

  // ---------------------------------------------------------------- free-side nudges
  // Neither of these is a payment check: the player is always one click (or a free login) away,
  // and anything that fails shows the player. Wording addresses adults (much of the archive is
  // children's TV) and never says you pay to watch: the membership is for the catalogue.
  const memberUrl = (extra = "") => {
    const next = location.pathname + location.search;
    return `${R.root}medlem/?next=${encodeURIComponent(next)}${extra}`;
  };
  const introSeconds = Number(cfg.memberIntro ?? 5);   // 0 = no membership screen
  const loginFrom = Number(cfg.freeLoginFrom ?? 2);    // 0 = never ask for a login
  const SEEN_KEY = "retro.seen";

  /** Remembers the episode; returns how many different episodes this browser has opened and the first one. */
  function noteEpisode(id) {
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch { /* none */ }
    if (!seen.includes(id)) {
      seen.push(id);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-500))); } catch { /* full */ }
    }
    return { count: seen.length, first: seen[0] };
  }

  const forAdults = (slot) => (slot.dataset.kids ? "Til de voksne: " : "");

  function showLogin(slot) {
    R.track?.("free_login_shown");
    slot.innerHTML = `
      <div class="paywall">
        <p class="paywall-eyebrow">Gratis innlogging</p>
        <h2>${forAdults(slot)}Logg inn gratis for å se videre</h2>
        <p>Episodene er gratis. Fra den andre episoden ber vi om en innlogging med e-post. Det koster ingenting, og du trenger ikke passord.</p>
        <form class="paywall-form">
          <input type="email" required autocomplete="email" placeholder="navn@eksempel.no" aria-label="E-post">
          <button class="btn" type="submit">Send innloggingslenke</button>
          ${newsletterBox("nl-player")}
        </form>
        <p class="paywall-note"><a href="${memberUrl("&login=1")}">Har du en kode? Logg inn her</a></p>
      </div>`;
    const form = slot.querySelector("form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true;
      const email = form.querySelector("input[type=email]").value.trim();
      if (form.querySelector("#nl-player").checked) rememberNewsletter(email, "player");
      try {
        await sendLogin(email, location.pathname);
        R.track?.("login_email_sent", { from: "player" });
        form.outerHTML = `<p><strong>Sjekk e-posten din.</strong> Trykk på lenken i e-posten fra Retroarkivet, så kommer du tilbake hit.</p>`;
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("afterend", `<p class="paywall-note">${R.esc(err.message)}</p>`);
      }
    });
  }

  function showIntro(slot, play) {
    R.track?.("member_intro_shown");
    let left = introSeconds;
    slot.innerHTML = `
      <div class="paywall">
        <p class="paywall-eyebrow">Retroarkivet+</p>
        <h2>${forAdults(slot)}Denne siden er gratis.</h2>
        <p>Betal for å se hele Retroarkivet-katalogen: alle seriene samlet, søk på tvers av arkivet og episodeguidene.</p>
        <div class="paywall-actions">
          <button class="btn" type="button" data-skip disabled>Se episoden (${left})</button>
          <a class="btn btn-light" href="${R.root}katalog/">Les om katalogen</a>
        </div>
        <p class="paywall-note">Episodene spilles av gratis i NRKs avspiller.</p>
      </div>`;
    const skip = slot.querySelector("[data-skip]");
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) { skip.textContent = `Se episoden (${left})`; return; }
      clearInterval(timer);
      skip.disabled = false;
      skip.textContent = "Se episoden ▶";
    }, 1000);
    skip.addEventListener("click", () => { R.track?.("member_intro_skipped"); play(); });
  }

  if (scope === "catalogue" && (introSeconds > 0 || loginFrom > 0)) {
    R.beforePlayer = async (slot, play) => {
      const { count, first } = noteEpisode(slot.dataset.embed);
      const loggedIn = !!load();
      // The first episode this browser opens (for example the one an ad links to) never needs a login.
      if (loginFrom > 0 && !loggedIn && count >= loginFrom && slot.dataset.embed !== first) return showLogin(slot);
      if (introSeconds <= 0) return play();
      if (!loggedIn) return showIntro(slot, play);
      // Logged in: members skip the screen. If the check is slow or fails, just play.
      const st = await Promise.race([status(), new Promise((r) => setTimeout(() => r(null), 2500))]);
      if (!st || st.error || st.active) return play();
      showIntro(slot, play);
    };
  }

  // Header links: "Katalogen", and "Logg inn" / "Min side".
  if (enabled) {
    const links = document.querySelector(".nav-links");
    if (links && !links.querySelector("[data-member-link]")) {
      const here = document.body.dataset.page;
      if (scope === "catalogue") {
        const k = document.createElement("a");
        k.href = `${R.root}katalog/`;
        k.textContent = "Katalogen";
        if (here === "katalog") k.setAttribute("aria-current", "page");
        links.insertBefore(k, links.firstChild);
      }
      const a = document.createElement("a");
      a.href = `${R.root}medlem/`;
      a.dataset.memberLink = "";
      a.textContent = "Logg inn";
      if (here === "medlem") a.setAttribute("aria-current", "page");
      links.appendChild(a);
      status().then((st) => { if (st.loggedIn) a.textContent = st.active ? "Min side" : "Bli medlem"; });
    }
  }

  // A login link may have just brought the visitor here: save a ticked newsletter box.
  if (enabled && load()) applyPendingNewsletter();

  R.member = {
    enabled, scope, plans, linkError: () => linkError, session, sendLogin, verifyCode, logout, status, invalidate, call, memberUrl,
    newsletterBox, rememberNewsletter, setNewsletter, getNewsletter, NEWSLETTER_TEXT,
  };
  document.dispatchEvent(new Event("retro:member"));
})();
