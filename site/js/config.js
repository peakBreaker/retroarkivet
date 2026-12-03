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
};
