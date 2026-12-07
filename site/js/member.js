// Membership: login by e-mail (link or 6-digit code), membership status, and the paywall.
// Talks to Supabase directly over HTTP (no library). Whether someone is a member is decided by
// the database (row-level security on public.memberships, written only by our Stripe functions),
// not by anything stored in the browser.
//
// The paywall covers what config.membership.scope says: "none", "features" or "all".
// Note: this site is static, so a locked page still contains the NRK programme ID in its source,
// and the episodes are free on tv.nrk.no. The lock stops normal visitors, not a determined one.
(function () {
  const R = window.Retro;
  const cfg = (window.RETRO_CONFIG || {}).membership || {};
  const plans = (window.RETRO_CONFIG || {}).plans || [];
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseKey);
  const scope = enabled ? cfg.scope || "none" : "none";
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

  /** Sends the login e-mail (a link and a code). */
  async function sendLogin(email, next) {
    const back = new URL(R.root + "medlem/", location.href);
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

  // ---------------------------------------------------------------- paywall
  const memberUrl = (extra = "") => {
    const next = location.pathname + location.search;
    return `${R.root}medlem/?next=${encodeURIComponent(next)}${extra}`;
  };

  function paywallHtml(st) {
    const cheapest = plans.length ? plans.map((p) => p.price).sort((a, b) => parseInt(a) - parseInt(b))[0] : null;
    const problem = st.error === "network"
      ? `<p class="paywall-note">Fikk ikke kontakt med medlemsserveren. Last siden på nytt om litt.</p>` : "";
    return `
      <div class="paywall">
        <p class="paywall-eyebrow">Retroarkivet+</p>
        <h2>Bli medlem for å se episoden</h2>
        <p>${cheapest ? `Fra ${R.esc(cheapest)}. ` : ""}Avslutt når du vil.</p>
        ${problem}
        <div class="paywall-actions">
          <a class="btn" href="${memberUrl()}">Bli medlem</a>
          ${st.loggedIn ? "" : `<a class="btn btn-light" href="${memberUrl("&login=1")}">Logg inn</a>`}
        </div>
      </div>`;
  }

  if (scope === "all") {
    R.playerGate = () => status().then((st) => {
      if (st.active) return { ok: true };
      R.track?.("paywall_shown", { logged_in: st.loggedIn });
      return { ok: false, html: paywallHtml(st) };
    });
  }

  // Header link: "Logg inn" or "Min side".
  if (enabled) {
    const links = document.querySelector(".nav-links");
    if (links && !links.querySelector("[data-member-link]")) {
      const a = document.createElement("a");
      a.href = `${R.root}medlem/`;
      a.dataset.memberLink = "";
      a.textContent = "Logg inn";
      if (document.body.dataset.page === "medlem") a.setAttribute("aria-current", "page");
      links.appendChild(a);
      status().then((st) => { if (st.loggedIn) a.textContent = st.active ? "Min side" : "Bli medlem"; });
    }
  }

  R.member = { enabled, scope, plans, linkError: () => linkError, session, sendLogin, verifyCode, logout, status, invalidate, call };
})();
