// POST { plan, next? } with the visitor's login → { url } of a Stripe Checkout page.
import { stripe } from "../_shared/stripe.ts";
import {
  PLANS, admin, corsHeaders, currentUser, getMembership, isActive, json, siteOrigin,
} from "../_shared/members.ts";

/** Only same-site paths like "/fleksnes/s4e1-…/" are allowed as the page to return to. */
const safeNext = (next: unknown) =>
  typeof next === "string" && /^\/[^/\\]/.test(next) && next.length < 300 ? next : null;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method not allowed" });

  try {
    const user = await currentUser(req);
    if (!user) return json(req, 401, { error: "not_logged_in" });

    const { plan: planKey, next } = await req.json().catch(() => ({}));
    const plan = PLANS[planKey];
    if (!plan) return json(req, 400, { error: "unknown_plan" });
    const price = Deno.env.get(plan.priceEnv);
    if (!price) return json(req, 500, { error: `price for ${plan.key} is not configured` });

    // Keep membership simple: no second subscription on top of an active one, and no
    // subscription while a pass is running (passes can be topped up, though).
    let membership = await getMembership(user.id);
    if (isActive(membership) && (plan.mode === "subscription" || membership!.kind === "subscription")) {
      return json(req, 409, { error: "already_member" });
    }

    // One Stripe customer per login, so receipts, the billing portal and Vipps payments line up.
    let customer = membership?.stripe_customer_id;
    if (!customer) {
      const created = await stripe("/customers", {
        email: user.email,
        metadata: { user_id: user.id },
        preferred_locales: ["nb"],
      }, { idempotencyKey: `customer-${user.id}` });
      customer = created.id as string;
      const { error } = await admin().from("memberships").upsert({ user_id: user.id, stripe_customer_id: customer });
      if (error) throw error;
    }

    const origin = siteOrigin(req);
    const back = safeNext(next);
    const success = `${origin}/medlem/?checkout={CHECKOUT_SESSION_ID}${back ? `&next=${encodeURIComponent(back)}` : ""}`;
    const metadata = { user_id: user.id, plan: plan.key };

    const params: Record<string, unknown> = {
      mode: plan.mode,
      customer,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      success_url: success,
      cancel_url: `${origin}/medlem/?checkout=avbrutt`,
      locale: "nb",
      metadata,
      // Next to the pay button (angrerettloven § 16: the order must be marked as one with a duty
      // to pay), and what the payment covers: the catalogue, not the episodes.
      custom_text: {
        submit: {
          message: "Ved å trykke på knappen bestiller du medlemskap i Retroarkivet-katalogen med plikt til å betale. " +
            "Medlemskapet gjelder katalogen og funksjonene; episodene spilles av gratis i NRKs avspiller og er ikke en del av kjøpet. " +
            "Du har 14 dagers angrerett.",
        },
      },
    };

    let previews: string[] = [];
    if (plan.mode === "subscription") {
      params.subscription_data = { metadata };
      params.payment_method_types = ["card"];
    } else {
      // One-off passes: card, plus Vipps once Stripe has turned it on for the account.
      const methods = (Deno.env.get("PASS_PAYMENT_METHODS") || "card").split(",").map((s) => s.trim()).filter(Boolean);
      params.payment_method_types = methods;
      params.payment_intent_data = { metadata };
      if (methods.includes("vipps") && Deno.env.get("STRIPE_VIPPS_PREVIEW")) {
        previews = [`vipps_preview=${Deno.env.get("STRIPE_VIPPS_PREVIEW")}`];
      }
    }

    const session = await stripe("/checkout/sessions", params, { previews });
    return json(req, 200, { url: session.url });
  } catch (err) {
    console.error("create-checkout:", err);
    return json(req, 500, { error: "checkout_failed" });
  }
});
