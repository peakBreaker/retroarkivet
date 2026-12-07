// Stripe → us. Keeps memberships in step with payments, renewals and cancellations.
// Register this URL in Stripe (Developers → Webhooks) with these events:
//   checkout.session.completed, checkout.session.async_payment_succeeded,
//   customer.subscription.created, customer.subscription.updated, customer.subscription.deleted,
//   invoice.paid
import { stripe, verifyWebhook } from "../_shared/stripe.ts";
import { fulfilCheckoutSession, syncSubscription } from "../_shared/members.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secret) return new Response("webhook secret not configured", { status: 500 });

  const raw = await req.text();
  let event: any;
  try {
    event = await verifyWebhook(raw, req.headers.get("Stripe-Signature"), secret);
  } catch (err) {
    console.warn("stripe-webhook: rejected:", (err as Error).message);
    return new Response("bad signature", { status: 400 });
  }

  try {
    const obj = event.data?.object;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfilCheckoutSession(obj);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(obj);
        break;
      case "invoice.paid": {
        // A renewal: re-read the subscription so paid_until moves to the new period end.
        const subId = obj.subscription ?? obj.parent?.subscription_details?.subscription;
        if (subId) await syncSubscription(await stripe(`/subscriptions/${subId}`, {}, { method: "GET" }));
        break;
      }
      default:
        break; // not one we use
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (err) {
    // 500 makes Stripe retry later.
    console.error(`stripe-webhook: ${event.type} failed:`, err);
    return new Response("handler failed", { status: 500 });
  }
});
