// Membership page: log in, choose a plan, pay with Stripe Checkout, see and manage the membership.
(function () {
  const R = window.Retro;
  const M = R.member;
  const app = document.getElementById("member-app");
  const params = new URLSearchParams(location.search);
  const cfg = (window.RETRO_CONFIG || {}).membership || {};

  // Where to send the visitor afterwards (only paths on this site).
  const nextParam = params.get("next");
  if (nextParam && /^\/[^/\\]/.test(nextParam)) sessionStorage.setItem("retro.next", nextParam);
  const next = () => sessionStorage.getItem("retro.next");
  if (params.get("plan")) sessionStorage.setItem("retro.plan", params.get("plan"));

  const fmtDate = (iso) => new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
  const planName = (key) => (M.plans.find((p) => p.key === key) || {}).name || key;
  const payWith = cfg.vipps ? "Vipps eller kort" : "kort";
  const LEGAL = "Medlemskapet gjelder katalogen og funksjonene. Episodene spilles av i NRKs avspiller og er ikke en del av det du betaler for.";
  /** Label for the "go back" button, by what the next page is. */
  const backLabel = (path) => /^\/julekalender\//.test(path) ? "Tilbake til julekalenderen"
    : /^\/[^/]+\/[^/]+\/$/.test(path) ? "Tilbake til episoden"
    : /^\/katalog\//.test(path) ? "Til katalogen" : "Gå tilbake";

  function message(text, kind = "info") {
    return `<p class="member-msg member-msg-${kind}">${R.esc(text)}</p>`;
  }

  // ---------------------------------------------------------------- views
  function renderOff() {
    app.innerHTML = `<p class="lead">Medlemskap kommer snart. Episodene er gratis i mellomtiden.</p>
      <p><a class="btn" href="${R.root}">Til forsiden</a></p>`;
  }

  function renderLogin(note) {
    app.innerHTML = `
      <p class="lead">Logg inn eller opprett medlemskap med e-postadressen din. Du trenger ikke passord.</p>
      ${note || ""}
      <form class="member-form" id="email-form">
        <label for="email">E-post</label>
        <div class="member-row">
          <input id="email" type="email" required autocomplete="email" placeholder="navn@eksempel.no">
          <button class="btn" type="submit">Send innlogging</button>
        </div>
        ${M.newsletterBox("nl-medlem")}
      </form>`;
    const form = document.getElementById("email-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      if (document.getElementById("nl-medlem").checked) M.rememberNewsletter(email, "medlem");
      const btn = form.querySelector("button");
      btn.disabled = true;
      try {
        await M.sendLogin(email, next());
        R.track?.("login_email_sent");
        renderCode(email);
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("beforeend", message(err.message, "error"));
      }
    });
  }

  function renderCode(email) {
    app.innerHTML = `
      <p class="lead">Vi har sendt en e-post til <strong>${R.esc(email)}</strong>.</p>
      <p>Trykk på lenken i e-posten for å logge inn. Står det en kode i e-posten, kan du også skrive den inn her:</p>
      <form class="member-form" id="code-form">
        <label for="code">Kode fra e-posten</label>
        <div class="member-row">
          <input id="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,8}" maxlength="8" required placeholder="123456">
          <button class="btn" type="submit">Logg inn</button>
        </div>
      </form>
      <p><button class="link-btn" type="button" id="other-email">Bruk en annen e-post</button></p>`;
    document.getElementById("other-email").addEventListener("click", () => renderLogin());
    const form = document.getElementById("code-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button");
      btn.disabled = true;
      try {
        await M.verifyCode(email, document.getElementById("code").value);
        R.track?.("login_ok", { method: "code" });
        show();
      } catch (err) {
        btn.disabled = false;
        form.insertAdjacentHTML("beforeend", message(err.message, "error"));
      }
    });
  }

  // Nothing can be bought until the seller details required by law are filled in (config.seller).
  const seller = (window.RETRO_CONFIG || {}).seller || {};
  const canSell = !!(seller.name && seller.address);

  function planCards(st) {
    if (!canSell) return `<p class="member-msg member-msg-info">Medlemskap kan kjøpes snart. Du kan allerede logge inn og melde deg på nyhetsbrevet.</p>`;
    const chosen = sessionStorage.getItem("retro.plan");
    const hasPass = st.membership && st.membership.kind === "pass" && st.active;
    const list = hasPass ? M.plans.filter((p) => p.key.startsWith("pass_")) : M.plans;
    return `<div class="tiers member-plans">${list.map((p) => `
      <article class="tier${p.key === chosen || (!chosen && p.featured) ? " featured-tier" : ""}">
        <h2>${R.esc(p.name)}</h2>
        <p class="price">${R.esc(p.price)} <small>${R.esc(p.per)}</small></p>
        <p>${R.esc(p.note.replace("{pay}", payWith))}</p>
        <button class="btn btn-block" type="button" data-plan="${R.esc(p.key)}">${hasPass ? "Forleng" : "Velg"}</button>
      </article>`).join("")}</div>`;
  }

  function bindPlanButtons() {
    app.querySelectorAll("[data-plan]").forEach((btn) => btn.addEventListener("click", async () => {
      app.querySelectorAll("[data-plan]").forEach((b) => (b.disabled = true));
      btn.textContent = "Åpner betaling …";
      R.track?.("checkout_start", { plan: btn.dataset.plan });
      try {
        const { url } = await M.call("create-checkout", { plan: btn.dataset.plan, next: next() });
        location.href = url;
      } catch (err) {
        const text = err.code === "already_member" ? "Du er allerede medlem." : "Kunne ikke åpne betalingen. Prøv igjen.";
        app.insertAdjacentHTML("afterbegin", message(text, "error"));
        app.querySelectorAll("[data-plan]").forEach((b) => (b.disabled = false));
        btn.textContent = "Velg";
      }
    }));
  }

  function accountBar(st) {
    return `<p class="member-account">Logget inn som <strong>${R.esc(st.email || "")}</strong> ·
      <button class="link-btn" type="button" id="logout">Logg ut</button></p>
      <label class="newsletter-opt member-newsletter"><input type="checkbox" id="nl-toggle" disabled> Send meg nyhetsbrevet «Ukens klassiker» på e-post. Du kan melde deg av her når som helst.</label>`;
  }

  // The newsletter choice on "Min side": shows the saved choice, saves every change at once.
  async function bindNewsletter() {
    const box = document.getElementById("nl-toggle");
    if (!box) return;
    box.checked = !!(await M.getNewsletter());
    box.disabled = false;
    box.addEventListener("change", async () => {
      box.disabled = true;
      try {
        await M.setNewsletter(box.checked, "medlem");
        R.track?.(box.checked ? "newsletter_subscribed" : "newsletter_unsubscribed", { source: "medlem" });
      } catch {
        box.checked = !box.checked;
        app.insertAdjacentHTML("afterbegin", message("Kunne ikke lagre valget for nyhetsbrevet. Prøv igjen.", "error"));
      }
      box.disabled = false;
    });
  }

  function bindLogout() {
    document.getElementById("logout")?.addEventListener("click", async () => {
      await M.logout();
      renderLogin(message("Du er logget ut."));
    });
  }

  function renderMember(st, note) {
    const m = st.membership;
    const sub = m.kind === "subscription";
    const until = fmtDate(m.paid_until);
    const line = sub
      ? (m.cancel_at_period_end ? `Abonnementet er avsluttet og varer til ${until}.` : `${planName(m.plan)} abonnement. Neste fornyelse ${until}.`)
      : `Medlem til ${until} (${planName(m.plan)}, fornyes ikke).`;
    const back = next();
    app.innerHTML = `
      ${note || ""}
      <div class="member-card">
        <p class="member-badge">✓ Du er medlem</p>
        <p class="lead">${R.esc(line)}</p>
        <div class="paywall-actions">
          ${back ? `<a class="btn" href="${R.esc(back)}">${backLabel(back)}</a>` : `<a class="btn" href="${R.root}katalog/">Åpne katalogen</a>`}
          ${sub ? `<button class="btn btn-light" type="button" id="portal">Administrer abonnement</button>` : ""}
        </div>
      </div>
      ${sub ? "" : `<h2 class="member-sub">Forleng medlemskapet</h2>${planCards(st)}`}
      ${accountBar(st)}`;
    document.getElementById("portal")?.addEventListener("click", async (e) => {
      e.target.disabled = true;
      try {
        const { url } = await M.call("billing-portal");
        location.href = url;
      } catch {
        e.target.disabled = false;
        app.insertAdjacentHTML("afterbegin", message("Kunne ikke åpne abonnementsiden. Prøv igjen.", "error"));
      }
    });
    if (back) sessionStorage.removeItem("retro.next");
    sessionStorage.removeItem("retro.plan");
    bindPlanButtons();
    bindLogout();
    bindNewsletter();
  }

  function renderPlans(st, note) {
    const expired = st.membership && st.membership.paid_until && !st.active;
    const back = next();
    // Someone who just logged in for free (from the player) can go straight back to the episode.
    const backBox = back && !/^\/(katalog\/|[^/]+\/$)/.test(back) ? `
      <div class="member-card">
        <p class="lead">Du er logget inn. Episodene er gratis.</p>
        <div class="paywall-actions"><a class="btn" href="${R.esc(back)}">${backLabel(back)}</a></div>
      </div>
      <h2 class="member-sub">Vil du ha hele katalogen?</h2>` : "";
    app.innerHTML = `
      ${note || ""}
      ${backBox}
      <p class="lead">${expired ? `Medlemskapet ditt gikk ut ${fmtDate(st.membership.paid_until)}. Velg en ny periode:` : "Velg medlemskap. Alle gir tilgang til hele katalogen og funksjonene."}</p>
      ${planCards(st)}
      <p class="member-legal">${R.esc(LEGAL)}</p>
      ${accountBar(st)}`;
    bindPlanButtons();
    bindLogout();
    bindNewsletter();
  }

  // ---------------------------------------------------------------- flow
  async function confirmCheckout(sessionId) {
    app.innerHTML = `<p class="lead">Bekrefter betalingen …</p>`;
    history.replaceState(null, "", location.pathname); // don't confirm twice on reload
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await M.call("confirm-checkout", { session_id: sessionId });
        M.invalidate();
        if (res.membership.active) {
          R.track?.("checkout_done", { plan: res.membership.plan });
          return message("Takk! Betalingen er mottatt, og du har nå tilgang.", "ok");
        }
      } catch (err) {
        if (err.status === 401 || err.status === 403) break;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    M.invalidate();
    return message("Vi venter fortsatt på bekreftelse fra betalingen. Last siden på nytt om et minutt.", "error");
  }

  async function show(note) {
    if (!M.enabled) return renderOff();
    const st = await M.status();
    if (!st.loggedIn) return renderLogin(note || (M.linkError() ? message(M.linkError(), "error") : ""));
    if (st.error) return (app.innerHTML = message("Fikk ikke kontakt med medlemsserveren. Prøv igjen om litt.", "error"));
    if (st.active) return renderMember(st, note);
    return renderPlans(st, note);
  }

  (async () => {
    const checkout = params.get("checkout");
    let note = "";
    if (checkout && checkout.startsWith("cs_")) note = await confirmCheckout(checkout);
    else if (checkout === "avbrutt") { note = message("Betalingen ble avbrutt. Ingenting er trukket."); history.replaceState(null, "", location.pathname); }
    show(note);
  })();
})();
