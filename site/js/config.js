// Site settings. The PostHog key is public (it only allows sending page views),
// so it is fine to keep it here. Leave it empty to turn analytics off.
window.RETRO_CONFIG = {
  siteName: "Retroarkivet",
  posthogKey: "phc_yMBH9xNnr7cDXxi46dBKkNqJ9rFaoemtZTMA3LdgQMZz",
  posthogHost: "https://eu.i.posthog.com",
  // Stripe payment link for a gift of any amount on /stott/ (live, card, 20–10 000 kr, price lookup key "gift").
  // Gifts give no membership; the webhook skips them. Empty = the gift button is hidden.
  paymentLinks: { gift: "https://donate.stripe.com/cNi3cwg7e3kP33e0OK0x200" },
  // Ad pixels. Empty = not loaded, and no cookie banner is shown.
  // When set, they load only after the visitor says yes in the banner.
  metaPixelId: "",
  tiktokPixelId: "",

  // ---- Membership / paywall (Supabase login + Stripe Checkout). How it works: docs/payments.md ----
  // scope decides what needs a membership (owner's decision 7 Dec 2026: the catalogue, never episodes):
  //   "none"      – nothing is locked and no nudges (the membership page still works). The
  //                 same-day exit if NRK objects.
  //   "catalogue" – /katalog/, the show guides (non-members are sent to the front page) and
  //                 cross-show search are for members. Episode pages and the Christmas calendar
  //                 always play for everyone; there is no setting that locks the player.
  // Free-side nudges, only with "catalogue":
  //   memberIntro   – seconds of skippable membership screen before the player (0 = off)
  //   freeLoginFrom – the Nth different episode needs a free e-mail login (0 = off); the first never does
  // Everything is off while supabaseUrl is empty. The key is Supabase's public "anon"/publishable key.
  // On localhost the test Supabase project runs with Stripe TEST keys; the live site uses its own
  // project (retroarkivet-live) with Stripe LIVE keys, set as Supabase secrets by the owner.
  membership: /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? {
        scope: "catalogue",
        memberIntro: 5,
        freeLoginFrom: 2,
        supabaseUrl: "https://qwynemvookvoenjnedep.supabase.co",
        supabaseKey: "sb_publishable_4Zk3ISlbKJWzT_v5pwNm4Q_R2CfVQdz",
        vipps: false, // true once Stripe has turned on Vipps for the account
      }
    : {
        // Live (owner said go live 7 Dec 2026): Supabase project retroarkivet-live, Stripe live mode.
        scope: "catalogue",
        memberIntro: 5,
        freeLoginFrom: 2,
        supabaseUrl: "https://iabhpjpjouvhgxbxbomh.supabase.co",
        supabaseKey: "sb_publishable_4CSBAXy5fjOLkHSZ3l7Bng_m0lUZjqm",
        vipps: false,
      },

  // Seller details, required by law on the site before anything is sold (ehandelsloven § 8,
  // angrerettloven § 8). Shown on /vilkar/. While name or address is empty, the plans on /medlem/
  // show "kommer snart" and nothing can be bought. The owner fills these in.
  seller: {
    name: "Anders Lorentsen Hurum",
    address: "Mandalls gate 12, 0190 Oslo",
    email: "hei@retroarkivet.no",
  },

  // What the membership page offers. Prices set by the owner 8 Dec 2026: 39 kr a month, 349 kr a year
  // (shown as 29 kr a month on the front page); the passes cost the same.
  // The amount actually charged comes from the Stripe price set for each plan, not from here.
  plans: [
    { key: "monthly", name: "Månedlig", price: "39 kr", per: "i måneden", note: "Fornyes hver måned til du avslutter. Betal med kort." },
    { key: "yearly", name: "Årlig", price: "349 kr", per: "i året", note: "Fornyes hvert år. Spar 119 kr mot månedlig. Betal med kort.", featured: true },
    { key: "pass_month", name: "1 måned", price: "39 kr", per: "én gang", note: "Fornyes ikke. Betal med {pay}." },
    { key: "pass_year", name: "12 måneder", price: "349 kr", per: "én gang", note: "Fornyes ikke. Betal med {pay}." },
  ],
};
