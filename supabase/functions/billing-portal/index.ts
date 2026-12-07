// POST with the visitor's login → { url } of Stripe's customer portal
// (cancel the subscription, change card, see receipts).
import { stripe } from "../_shared/stripe.ts";
import { corsHeaders, currentUser, getMembership, json, siteOrigin } from "../_shared/members.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method not allowed" });

  try {
    const user = await currentUser(req);
    if (!user) return json(req, 401, { error: "not_logged_in" });

    const membership = await getMembership(user.id);
    if (!membership?.stripe_customer_id) return json(req, 404, { error: "no_customer" });

    const portal = await stripe("/billing_portal/sessions", {
      customer: membership.stripe_customer_id,
      return_url: `${siteOrigin(req)}/medlem/`,
      locale: "nb",
    });
    return json(req, 200, { url: portal.url });
  } catch (err) {
    console.error("billing-portal:", err);
    return json(req, 500, { error: "portal_failed" });
  }
});
