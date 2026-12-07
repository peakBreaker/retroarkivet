// Membership: login ("Fortsett med Google", or an e-mail link), membership status, and the paywall.
// Talks to Supabase directly over HTTP (no library). Whether someone is a member is decided by
// the database (row-level security on public.memberships, written only by our Stripe functions),
// not by anything stored in the browser.
//
// What needs a membership is config.membership.scope: "none" or "catalogue" (the catalogue
// pages and cross-show search; see core.js catalogueLocked). Pages with NRK's player are never
// behind payment. With "catalogue" the free side gets a funnel (config.membership; docs/payments.md):
// the first episode plays at once, the second asks for Google or an e-mail (which unlocks at once),
// then a welcome with the catalogue offer, and a skippable membership screen on later episodes.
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
  // Signing up needs only an e-mail address: no account and no confirmation step (owner's decision
  // 7 Dec 2026). The box is never ticked in advance; the text shown is the consent text stored.
  const NEWSLETTER_TEXT = "Ja takk, send meg nyhetsbrevet «Ukens klassiker» fra Retroarkivet på e-post. Jeg kan melde meg av når som helst.";
  const PENDING_KEY = "retro.newsletter";
  const newsletterBox = (id) => `
    <label class="newsletter-opt"><input type="checkbox" id="${id}"> ${R.esc(NEWSLETTER_TEXT)}</label>`;

  /** Subscribes an address straight away (edge function `newsletter`, no login needed). */
  async function subscribeNewsletter(email, source) {
    const res = await api("/functions/v1/newsletter", { method: "POST", body: JSON.stringify({ email, source }) });
    if (!res.ok) throw new Error(res.status === 400 ? "Sjekk e-postadressen." : "Kunne ikke melde deg på. Prøv igjen.");
    R.track?.("newsletter_subscribed", { source });
  }

  /** For "Fortsett med Google": the address isn't known yet, so a ticked box is saved after the login. */
  function rememberNewsletter(source) {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ source, at: new Date().toISOString() }));
  }

  /** Saves the newsletter choice for the logged-in user (RLS: the row for their own e-mail only). */
  async function setNewsletter(subscribed, source = "medlem", consentedAt = null) {
    const s = await session();
    if (!s) throw new Error("not_logged_in");
    const now = new Date().toISOString();
    const base = { user_id: userIdFromToken(s.access_token), email: (s.email || "").toLowerCase(), updated_at: now };
    const row = subscribed
      ? { ...base, subscribed: true, consent_text: NEWSLETTER_TEXT, source, consented_at: consentedAt || now, unsubscribed_at: null }
      : { ...base, subscribed: false, unsubscribed_at: now };
    const res = await api("/rest/v1/newsletter_subscribers?on_conflict=email", {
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

  /** After a Google login: save a box that was ticked before it. */
  async function applyPendingNewsletter() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PENDING_KEY)); } catch { /* none */ }
    if (!p) return;
    const s = load();
    if (!s || !s.email) return;
    try {
      await setNewsletter(true, p.source, p.at);
      localStorage.removeItem(PENDING_KEY);
      R.track?.("newsletter_subscribed", { source: p.source });
    } catch { /* try again next page */ }
  }

  function userIdFromToken(token) {
    try { return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub; } catch { return null; }
  }

  // After Google or the e-mail link, Supabase sends the visitor back with the tokens in the URL hash.
  let linkError = null;
  let justLoggedIn = false; // this page load came back from Google or the e-mail link
  if (enabled && location.hash.length > 1) {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("access_token") && h.get("refresh_token")) {
      save(fromTokens(Object.fromEntries(h)));
      justLoggedIn = true;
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

  /** Where to come back to after logging in: /medlem/ or `landing` (a site path), with ?next=. */
  function returnUrl(next, landing) {
    const back = new URL(landing || R.root + "medlem/", location.href);
    if (next) back.searchParams.set("next", next);
    return back.href;
  }

  /**
   * "Fortsett med Google" (OpenID Connect through Supabase Auth). Google sends the visitor back
   * via Supabase with the tokens in the URL hash, which the code above reads on any page.
   */
  function loginWithGoogle(next, landing) {
    R.track?.("login_start", { method: "google" });
    location.href = `${cfg.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(returnUrl(next, landing))}`;
  }

  /** Sends the login e-mail with a link (no code). The link leads to /medlem/, or to `landing`. */
  async function sendLogin(email, next, landing) {
    const res = await api(`/auth/v1/otp?redirect_to=${encodeURIComponent(returnUrl(next, landing))}`, {
      method: "POST", body: JSON.stringify({ email, create_user: true }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(res.status === 429 ? "For mange forsøk. Vent litt og prøv igjen." : err.msg || err.message || "Kunne ikke sende e-post.");
    }
  }

  // ---------------------------------------------------------------- login box
  // One block for every login: Google first (one click for most people), then an e-mail link for
  // everyone else. No passwords and no codes.
  const GOOGLE_G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

  /**
   * HTML for the login choices. `id` names the newsletter box (unique per page); `or` and `send`
   * change the e-mail line (the player uses "Se videre", since the e-mail unlocks at once there).
   */
  const loginBox = (id, { or = "eller få en innloggingslenke på e-post", send = "Send lenke" } = {}) => `
    <div class="login-box">
      <button class="btn btn-google" type="button" data-google>${GOOGLE_G}<span>Fortsett med Google</span></button>
      <p class="login-or">${or}</p>
      <form class="login-email">
        <input type="email" required autocomplete="email" placeholder="navn@eksempel.no" aria-label="E-post">
        <button class="btn btn-light" type="submit">${send}</button>
      </form>
      ${newsletterBox(id)}
    </div>`;

  /**
   * Wires up a loginBox inside `root`. onSent(email, form) runs after the e-mail link is sent.
   * With `soft`, a failed send does not stop the visitor: onSent(email, form, error) runs anyway.
   */
  function bindLoginBox(root, { id, next, landing, source, onSent, soft = false }) {
    const box = () => root.querySelector(`#${id}`);
    root.querySelector("[data-google]").addEventListener("click", () => {
      if (box()?.checked) rememberNewsletter(source);
      loginWithGoogle(next, landing);
    });
    const form = root.querySelector(".login-email");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true;
      const email = form.querySelector("input").value.trim();
      root.querySelector(".login-error")?.remove();
      try {
        if (box()?.checked) await subscribeNewsletter(email, source).catch(() => {});
        let sendError = null;
        try { await sendLogin(email, next, landing); } catch (err) { if (!soft) throw err; sendError = err; }
        if (!sendError) R.track?.("login_email_sent", { from: source });
        onSent(email, form, sendError);
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("afterend", `<p class="login-error">${R.esc(err.message)}</p>`);
      }
    });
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

  /**
   * The free-login rule needs only the first `loginFrom` different episodes this browser opened, so that
   * is all we keep (strictly necessary storage, not a viewing history; legal note 7 Dec 2026). Nothing is
   * written when the rule is off or the visitor is logged in, and the list never goes into analytics.
   * Returns `count` (at least loginFrom once the list is full and this is a new episode) and `first`.
   */
  function noteEpisode(id, loggedIn) {
    if (loginFrom <= 0) {
      try { localStorage.removeItem(SEEN_KEY); } catch { /* none */ }
      return { count: 0, first: undefined };
    }
    let stored = [];
    try { stored = JSON.parse(localStorage.getItem(SEEN_KEY)) || []; } catch { /* none */ }
    if (!Array.isArray(stored)) stored = [];
    const seen = stored.slice(0, loginFrom);
    const known = seen.includes(id);
    if (!known && !loggedIn && seen.length < loginFrom) seen.push(id);
    if (seen.length !== stored.length) {
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* full */ }
    }
    return { count: seen.includes(id) ? seen.length : seen.length + 1, first: seen[0] };
  }

  const forAdults = (slot) => (slot.dataset.kids ? "Til de voksne: " : "");

  // Given an e-mail in the player, this browser counts as let in, even before the login link is
  // clicked: the episodes are free at NRK anyway, so the step is a nudge, not a lock. One flag,
  // strictly necessary for that rule, never sent anywhere.
  const UNLOCK_KEY = "retro.unlocked";
  const isUnlocked = () => { try { return localStorage.getItem(UNLOCK_KEY) === "1"; } catch { return false; } };
  const setUnlocked = () => { try { localStorage.setItem(UNLOCK_KEY, "1"); } catch { /* blocked */ } };

  /** One line under the player on the first episode: no wait, just the offer. */
  function catalogueLine(slot) {
    const host = slot.closest(".cabinet-screen") || slot;
    if (host.parentNode.querySelector(".catalogue-line")) return;
    host.insertAdjacentHTML("afterend", `<p class="catalogue-line">Denne siden er gratis. <a href="${R.root}katalog/" data-nudge="first_episode">Betal for å se hele Retroarkivet-katalogen</a>: alle seriene, søk på tvers av arkivet og episodeguidene.</p>`);
    host.parentNode.querySelector("[data-nudge]").addEventListener("click", () => R.track?.("catalogue_nudge_click", { from: "first_episode" }));
  }

  function showLogin(slot, play) {
    R.track?.("free_login_shown");
    slot.innerHTML = `
      <div class="paywall">
        <p class="paywall-eyebrow">Gratis</p>
        <h2>${forAdults(slot)}Se videre gratis</h2>
        <p>Episodene er gratis. Fra den andre episoden ber vi om e-postadressen din, eller at du fortsetter med Google. Det koster ingenting.</p>
        ${loginBox("nl-player", { or: "eller skriv inn e-postadressen din", send: "Se videre" })}
      </div>`;
    bindLoginBox(slot, {
      id: "nl-player", source: "player", landing: location.pathname, soft: true,
      // The episode opens at once; the login link in the e-mail makes it an account later.
      onSent: (email, form, err) => {
        setUnlocked();
        R.track?.("free_unlock", { method: "email" });
        showWelcome(slot, play, { email, sendFailed: !!err });
      },
    });
  }

  /** After the free step: one click to the episode, with the catalogue offer beside it. */
  function showWelcome(slot, play, { email, sendFailed } = {}) {
    R.track?.("welcome_shown", { via: email ? "email" : "login" });
    const mail = !email ? ""
      : sendFailed ? `<p>Vi fikk ikke sendt innloggingslenken akkurat nå, men du kan se videre.</p>`
      : `<p>Vi har sendt en innloggingslenke til <strong>${R.esc(email)}</strong>. Trykk på den når det passer, så er du logget inn neste gang også.</p>`;
    slot.innerHTML = `
      <div class="paywall">
        <p class="paywall-eyebrow">Du er inne</p>
        <h2>God fornøyelse!</h2>
        ${mail}
        <div class="paywall-actions">
          <button class="btn" type="button" data-play>Se episoden ▶</button>
          <a class="btn btn-light" href="${R.root}katalog/" data-nudge="welcome">Se hva katalogen gir deg</a>
        </div>
        <p class="paywall-note">Denne siden er gratis. Retroarkivet-katalogen samler alle seriene, søk på tvers av arkivet og episodeguidene.</p>
      </div>`;
    slot.querySelector("[data-play]").addEventListener("click", play);
    slot.querySelector("[data-nudge]").addEventListener("click", () => R.track?.("catalogue_nudge_click", { from: "welcome" }));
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

  /** Membership status, or null if the check is slow or fails (then the visitor just gets the player). */
  const quickStatus = () => Promise.race([status(), new Promise((r) => setTimeout(() => r(null), 2500))]);

  if (scope === "catalogue" && (introSeconds > 0 || loginFrom > 0)) {
    R.beforePlayer = async (slot, play) => {
      // The Christmas calendar's open doors (today and earlier, all of them outside advent) are free
      // of every step, in the calendar and on their episode pages: no login, no waiting (owner, 7 Dec 2026).
      if (slot.dataset.free) return play();
      if (slot.dataset.calDay) {
        const t = R.osloToday();
        const advent = t.month === 12 && t.day <= 24;
        if (!advent || Number(slot.dataset.calDay) <= t.day) return play();
      }
      const id = slot.dataset.embed;
      const loggedIn = !!load();
      const letIn = loggedIn || isUnlocked();
      const { count, first } = noteEpisode(id, letIn);
      // Back from Google or the e-mail link: members go straight to the player, others get the welcome.
      if (justLoggedIn) {
        justLoggedIn = false;
        R.track?.("login_done");
        const st = await quickStatus();
        return st && st.active ? play() : showWelcome(slot, play);
      }
      // The first episode this browser opens (for example the one an ad links to) plays at once:
      // no login and no waiting, only a line about the catalogue under the player.
      if (!loggedIn && id === first) { play(); return catalogueLine(slot); }
      if (loginFrom > 0 && !letIn && count >= loginFrom) return showLogin(slot, play);
      if (introSeconds <= 0) return play();
      if (!loggedIn) return showIntro(slot, play);
      // Logged in: members skip the screen.
      const st = await quickStatus();
      if (!st || st.error || st.active) return play();
      showIntro(slot, play);
    };
  }

  // Header link "Logg inn" / "Min side" ("Katalogen" is in layout.js).
  if (enabled) {
    const links = document.querySelector(".nav-links");
    if (links && !links.querySelector("[data-member-link]")) {
      const here = document.body.dataset.page;
      const a = document.createElement("a");
      a.href = `${R.root}medlem/`;
      a.dataset.memberLink = "";
      a.textContent = "Logg inn";
      if (here === "medlem") a.setAttribute("aria-current", "page");
      links.appendChild(a);
      status().then((st) => { if (st.loggedIn) a.textContent = st.active ? "Min side" : "Bli medlem"; });
    }
  }

  // A Google login may have just brought the visitor here: save a newsletter box ticked before it.
  if (enabled && load()) applyPendingNewsletter();

  R.member = {
    enabled, scope, plans, linkError: () => linkError, session, sendLogin, loginWithGoogle, logout, status, invalidate, call, memberUrl,
    loginBox, bindLoginBox, newsletterBox, subscribeNewsletter, setNewsletter, getNewsletter, NEWSLETTER_TEXT,
  };
  document.dispatchEvent(new Event("retro:member"));
})();
