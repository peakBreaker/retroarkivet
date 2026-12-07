// POST { session_id } with the visitor's login → membership.
// Called when the visitor comes back from Stripe Checkout, so access opens at once even if the
// webhook is slow (or, in local testing, can't reach us). The session is fetched from Stripe,
// never trusted from the browser.
import { stripe } from "../_shared/stripe.ts";
import {
  corsHeaders, currentUser, fulfilCheckoutSession, getMembership, json, publicMembership,
} from "../_shared/members.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method not allowed" });

  try {
    const user = await currentUser(req);
    if (!user) return json(req, 401, { error: "not_logged_in" });

    const { session_id } = await req.json().catch(() => ({}));
    if (typeof session_id !== "string" || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(session_id)) {
      return json(req, 400, { error: "bad_session" });
    }

    const session = await stripe(`/checkout/sessions/${session_id}`, {}, { method: "GET" });
    if (session.client_reference_id !== user.id) return json(req, 403, { error: "not_your_session" });

    const membership = await fulfilCheckoutSession(session) ?? await getMembership(user.id);
    return json(req, 200, { membership: publicMembership(membership), payment_status: session.payment_status });
  } catch (err) {
    console.error("confirm-checkout:", err);
    return json(req, 500, { error: "confirm_failed" });
  }
});
