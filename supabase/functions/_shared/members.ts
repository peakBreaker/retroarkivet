// Shared pieces for the membership functions: CORS, login check, plans, and fulfilment.
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";
import { stripe } from "./stripe.ts";

// ---------------------------------------------------------------- plans
// Prices live in Stripe; the functions only know the price IDs (set as secrets), so a visitor
// can't change what they pay. Passes are one-off payments (this is where Vipps can be offered);
// subscriptions renew automatically and are card only (Stripe's Vipps has no recurring payments).
export interface Plan {
  key: string;
  mode: "subscription" | "payment";
  priceEnv: string;
  days?: number; // passes only
}

export const PLANS: Record<string, Plan> = {
  monthly: { key: "monthly", mode: "subscription", priceEnv: "STRIPE_PRICE_MONTHLY" },
  yearly: { key: "yearly", mode: "subscription", priceEnv: "STRIPE_PRICE_YEARLY" },
  pass_month: { key: "pass_month", mode: "payment", priceEnv: "STRIPE_PRICE_PASS_MONTH", days: 31 },
  pass_year: { key: "pass_year", mode: "payment", priceEnv: "STRIPE_PRICE_PASS_YEAR", days: 366 },
};

// ---------------------------------------------------------------- http helpers
/** Origins allowed to call the functions and to be sent back to after Checkout. */
export function allowedOrigins(): string[] {
  return (Deno.env.get("SITE_URLS") || "https://retroarkivet.no")
    .split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = allowedOrigins();
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

/** The site origin to send the visitor back to: the caller's own origin if allowed. */
export function siteOrigin(req: Request): string {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = allowedOrigins();
  return allowed.includes(origin) ? origin : allowed[0];
}

export function json(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------- supabase
let adminClient: SupabaseClient | null = null;
export function admin(): SupabaseClient {
  if (!adminClient) {
    const url = Deno.env.get("SUPABASE_URL")!;
    // Legacy service-role JWT, or the newer secret key (SUPABASE_SECRET_KEYS is a JSON map).
    let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!key) {
      try { key = Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] as string; } catch { /* none */ }
    }
    if (!key) throw new Error("no Supabase service key in the function environment");
    adminClient = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return adminClient;
}

/** The logged-in user from the Authorization header, or null. */
export async function currentUser(req: Request): Promise<User | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export interface Membership {
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan: string | null;
  kind: "subscription" | "pass" | null;
  status: string | null;
  cancel_at_period_end: boolean;
  paid_until: string | null;
}

export async function getMembership(userId: string): Promise<Membership | null> {
  const { data, error } = await admin().from("memberships").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as Membership | null;
}

export const isActive = (m: Membership | null) => !!m?.paid_until && new Date(m.paid_until) > new Date();

/** Public view of a membership (what the site shows). */
export const publicMembership = (m: Membership | null) => ({
  active: isActive(m),
  plan: m?.plan ?? null,
  kind: m?.kind ?? null,
  status: m?.status ?? null,
  cancel_at_period_end: m?.cancel_at_period_end ?? false,
  paid_until: m?.paid_until ?? null,
});

// ---------------------------------------------------------------- fulfilment
const toIso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);

/** Writes a Stripe subscription's state to the user's membership row. */
export async function syncSubscription(sub: any): Promise<void> {
  const userId = sub.metadata?.user_id;
  if (!userId) {
    console.warn(`subscription ${sub.id} has no user_id metadata, skipped`);
    return;
  }
  // Since API 2025-03-31 the period end sits on the subscription item.
  const periodEnd = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  const existing = await getMembership(userId);

  let paidUntil = existing?.paid_until ?? null;
  if (sub.status === "active" || sub.status === "trialing") paidUntil = toIso(periodEnd);
  else if (sub.status === "canceled" || sub.status === "incomplete_expired") paidUntil = toIso(sub.ended_at) ?? new Date().toISOString();
  // past_due / unpaid / incomplete: keep what they already paid for; Stripe retries the card.

  const { error } = await admin().from("memberships").upsert({
    user_id: userId,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    stripe_subscription_id: sub.id,
    plan: sub.metadata?.plan ?? existing?.plan ?? null,
    kind: "subscription",
    status: sub.status,
    cancel_at_period_end: !!sub.cancel_at_period_end || !!sub.cancel_at,
    paid_until: paidUntil,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/**
 * Grants access for a completed Checkout session. Safe to call more than once for the same
 * session (from the webhook and from the visitor's return to the site): a pass is only added once.
 */
export async function fulfilCheckoutSession(session: any): Promise<Membership | null> {
  const userId = session.client_reference_id || session.metadata?.user_id;
  const plan = PLANS[session.metadata?.plan];
  if (!userId || !plan) {
    console.warn(`checkout session ${session.id} has no user or plan, skipped`);
    return null;
  }
  const paid = session.status === "complete" &&
    (session.payment_status === "paid" || session.payment_status === "no_payment_required");
  if (!paid) return getMembership(userId);

  const { data: inserted, error } = await admin().from("payments").upsert({
    checkout_session_id: session.id,
    user_id: userId,
    plan: plan.key,
    amount: session.amount_total,
    currency: session.currency,
    payment_method: session.payment_method_types?.join(",") ?? null,
  }, { onConflict: "checkout_session_id", ignoreDuplicates: true }).select("checkout_session_id");
  if (error) throw error;
  const firstTime = (inserted?.length ?? 0) > 0;

  if (plan.mode === "subscription") {
    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (subId) await syncSubscription(await stripe(`/subscriptions/${subId}`, {}, { method: "GET" }));
  } else if (firstTime) {
    const { error: rpcError } = await admin().rpc("extend_membership", {
      p_user: userId, p_plan: plan.key, p_days: plan.days,
    });
    if (rpcError) throw rpcError;
  }

  // Remember the Stripe customer for the billing portal.
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (customer) {
    await admin().from("memberships").update({ stripe_customer_id: customer }).eq("user_id", userId)
      .is("stripe_customer_id", null);
  }
  return getMembership(userId);
}
