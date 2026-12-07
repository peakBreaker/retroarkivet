// Newsletter signup with just an e-mail address: no account, no code, no confirmation step
// (owner's decision 7 Dec 2026: as little friction as possible).
//   POST { email, source }            → subscribes (or re-subscribes) the address
//   POST { unsubscribe: "<token>" }   → unsubscribes (for the link in each newsletter)
// Always answers { ok: true } for a valid request, so the form can't be used to find out who is
// on the list. The consent text stored is the one shown next to every signup form.
import { admin, corsHeaders, json } from "../_shared/members.ts";

export const NEWSLETTER_TEXT =
  "Ja takk, send meg nyhetsbrevet «Ukens klassiker» fra Retroarkivet på e-post. Jeg kan melde meg av når som helst.";
const SOURCES = new Set(["front", "player", "medlem"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, 405, { error: "method not allowed" });

  let body: { email?: string; source?: string; unsubscribe?: string };
  try { body = await req.json(); } catch { return json(req, 400, { error: "bad_request" }); }
  const db = admin().from("newsletter_subscribers");
  const now = new Date().toISOString();

  try {
    if (body.unsubscribe) {
      if (!UUID.test(body.unsubscribe)) return json(req, 400, { error: "bad_token" });
      const { error } = await db.update({ subscribed: false, unsubscribed_at: now, updated_at: now })
        .eq("unsubscribe_token", body.unsubscribe);
      if (error) throw error;
      return json(req, 200, { ok: true });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) return json(req, 400, { error: "bad_email" });
    const source = SOURCES.has(String(body.source)) ? String(body.source) : "front";

    const { data: existing, error: readError } = await db.select("subscribed").eq("email", email).maybeSingle();
    if (readError) throw readError;
    if (existing?.subscribed) return json(req, 200, { ok: true }); // keep the first consent

    const row = { email, subscribed: true, consent_text: NEWSLETTER_TEXT, source, consented_at: now, unsubscribed_at: null, updated_at: now };
    const { error } = existing ? await db.update(row).eq("email", email) : await db.insert(row);
    if (error) throw error;
    return json(req, 200, { ok: true });
  } catch (err) {
    console.error("newsletter:", err);
    return json(req, 500, { error: "newsletter_failed" });
  }
});
