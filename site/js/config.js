// Site settings. The PostHog key is public (it only allows sending page views),
// so it is fine to keep it here. Leave it empty to turn analytics off.
window.RETRO_CONFIG = {
  siteName: "Retroarkivet",
  posthogKey: "phc_yMBH9xNnr7cDXxi46dBKkNqJ9rFaoemtZTMA3LdgQMZz",
  posthogHost: "https://eu.i.posthog.com",
  // Stripe/Vipps payment links for the supporter page. Empty = button shows "kommer snart"
  // and only records interest in PostHog.
  paymentLinks: { monthly: "", yearly: "", once: "" },
  // Ad pixels. Empty = not loaded, and no cookie banner is shown.
  // When set, they load only after the visitor says yes in the banner.
  metaPixelId: "",
  tiktokPixelId: "",

  // ---- Membership / paywall (Supabase login + Stripe Checkout). How it works: docs/payments.md ----
  // scope decides what needs a membership:
  //   "none"     – nothing is locked (the membership page still works)
  //   "features" – only member features; episodes stay open
  //   "all"      – the episodes too (NRK's player opens only for members)
  // Everything is off while supabaseUrl is empty. The key is Supabase's public "anon"/publishable key.
  // On localhost the Supabase project runs with Stripe TEST keys, so the live site is unaffected.
  membership: /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? {
        scope: "all",
        supabaseUrl: "https://qwynemvookvoenjnedep.supabase.co",
        supabaseKey: "sb_publishable_4Zk3ISlbKJWzT_v5pwNm4Q_R2CfVQdz",
        vipps: false, // true once Stripe has turned on Vipps for the account
      }
    : {
        scope: "none",
        supabaseUrl: "",
        supabaseKey: "",
        vipps: false,
      },

  // What the membership page offers. PLACEHOLDER PRICES (test mode) until the owner decides.
  // The amount actually charged comes from the Stripe price set for each plan, not from here.
  plans: [
    { key: "monthly", name: "Månedlig", price: "49 kr", per: "i måneden", note: "Fornyes hver måned til du avslutter. Betal med kort." },
    { key: "yearly", name: "Årlig", price: "399 kr", per: "i året", note: "Fornyes hvert år. To måneder gratis. Betal med kort.", featured: true },
    { key: "pass_month", name: "1 måned", price: "49 kr", per: "én gang", note: "Fornyes ikke. Betal med {pay}." },
    { key: "pass_year", name: "12 måneder", price: "399 kr", per: "én gang", note: "Fornyes ikke. Betal med {pay}." },
  ],
};
