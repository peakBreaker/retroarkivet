// Minimal Stripe client over fetch: form-encoded requests and webhook signature checks.
// No SDK, so preview headers (Vipps) are easy to add per request.

const API = "https://api.stripe.com/v1";
// Pinned so field names stay stable. Override with STRIPE_API_VERSION if Stripe asks for a newer one.
const DEFAULT_VERSION = "2025-03-31.basil";

type Params = Record<string, unknown>;

/** Stripe's nested form encoding: a[b]=1, a[0][c]=2 */
function encode(params: Params, prefix = "", out = new URLSearchParams()): URLSearchParams {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) {
      value.forEach((item, i) => {
        if (item !== null && typeof item === "object") encode(item as Params, `${name}[${i}]`, out);
        else out.append(`${name}[${i}]`, String(item));
      });
    } else if (typeof value === "object") {
      encode(value as Params, name, out);
    } else {
      out.append(name, String(value));
    }
  }
  return out;
}

export interface StripeOptions {
  method?: "GET" | "POST";
  idempotencyKey?: string;
  /** Extra beta flags for the Stripe-Version header, e.g. ["vipps_preview=v1"]. */
  previews?: string[];
}

export async function stripe<T = any>(path: string, params: Params = {}, opts: StripeOptions = {}): Promise<T> {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (/^(sk|rk)_live_/.test(key) && Deno.env.get("ALLOW_LIVE_STRIPE") !== "yes") {
    throw new Error("Live Stripe key refused: set ALLOW_LIVE_STRIPE=yes when going live");
  }
  const method = opts.method ?? "POST";
  const version = [Deno.env.get("STRIPE_API_VERSION") || DEFAULT_VERSION, ...(opts.previews ?? [])].join("; ");
  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    "Stripe-Version": version,
  };
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;

  let url = `${API}${path}`;
  let body: string | undefined;
  const form = encode(params).toString();
  if (method === "GET") {
    if (form) url += `?${form}`;
  } else {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = form;
  }
  const res = await fetch(url, { method, headers, body });
  const data = await res.json();
  if (!res.ok) {
    const msg = data?.error?.message ?? res.statusText;
    throw new Error(`Stripe ${method} ${path}: ${msg}`);
  }
  return data as T;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Checks the Stripe-Signature header (HMAC-SHA256 of "<t>.<body>") and returns the event.
 * Throws if the signature is wrong or older than `toleranceSec`.
 */
export async function verifyWebhook(rawBody: string, header: string | null, secret: string, toleranceSec = 300) {
  if (!header) throw new Error("missing Stripe-Signature");
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length) throw new Error("malformed Stripe-Signature");
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) throw new Error("webhook timestamp too old");

  const cryptoKey = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const expected = hex(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(`${t}.${rawBody}`)));
  if (!sigs.some((s) => safeEqual(s, expected))) throw new Error("bad webhook signature");
  return JSON.parse(rawBody);
}
