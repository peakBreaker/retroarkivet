# Payments and membership (Retroarkivet+)

Status: built and tested in **Stripe test mode** on branch `claude/stripe-payments-b5992d`.
Not live. Going live is the owner's decision (see "Go-live checklist").

## How it works

```
Visitor ──login (e-mail link or code)──▶ Supabase Auth
   │
   ├─ /medlem/ "Velg" ──▶ edge function create-checkout ──▶ Stripe Checkout (card; Vipps for passes when enabled)
   │                                                          │
   │◀── back to /medlem/?checkout=cs_… ── confirm-checkout ◀──┤ (reads the session from Stripe, grants access at once)
   │                                                          │
   │                                  stripe-webhook ◀────────┘ (renewals, cancellations, late payments)
   │                                        │
   │                                        ▼
   └─ every page: member.js asks the database ──▶ public.memberships (RLS: own row only, paid_until > now)
```

- **Site** (static, GitHub Pages): `site/js/member.js` (login, membership check, paywall),
  `site/medlem/` + `site/js/medlem.js` (membership page), `site/js/core.js` (player slots).
- **Server** (Supabase, EU): `supabase/migrations/` (tables, RLS), `supabase/functions/`
  (`create-checkout`, `confirm-checkout`, `billing-portal`, `stripe-webhook`).
- **Stripe**: product "Retroarkivet+ medlemskap" with four prices (lookup keys `retro_monthly`,
  `retro_yearly`, `retro_pass_month`, `retro_pass_year`). The amount charged comes from these
  prices, never from the browser.

## What gets locked: one setting

`site/js/config.js` → `membership.scope`:

| scope | Effect |
|---|---|
| `"none"` | Nothing locked. The membership page still works. |
| `"features"` | Only member features are locked (none are built yet). Episodes stay open. |
| `"all"` | NRK's player opens only for members; others see the paywall box. |

Membership is off entirely while `supabaseUrl` is empty (the live site today). On `localhost` the
test project is used, so testing never affects the live site.

Whether `"all"` may be used for NRK's embedded episodes is a **legal question** (a separate Legal
session is looking into it). If the answer is no, set `"features"`; nothing else needs rebuilding.
If `"all"` goes live, `site/vilkar/` must be changed: it currently says the episodes are free and not
part of what members pay for.

**Limits of a static site.** The membership check itself is server-side (the database decides,
using row-level security; the browser can't grant itself access). But the episode pages are public
static files that contain NRK's programme ID, and the episodes are free on tv.nrk.no, so a technical
visitor can always get around the lock. Member *features* we build ourselves (lists, quizzes,
collections) can be truly locked by storing their data in Supabase behind RLS (use
`public.is_member()` in policies).

## Plans and Vipps

| Plan | Stripe mode | Pay with | Renews |
|---|---|---|---|
| Månedlig 49 kr* | subscription | card (Apple Pay/Google Pay via card) | monthly |
| Årlig 399 kr* | subscription | card | yearly |
| 1 måned 49 kr* | one-off payment | card, + Vipps when enabled | no (31 days) |
| 12 måneder 399 kr* | one-off payment | card, + Vipps when enabled | no (366 days) |

\* Prices decided by the owner on 7 Dec 2026. Keep `config.js` → `plans` and the Stripe prices the same.

**Vipps through Stripe** (checked 7 Dec 2026 in Stripe's docs and this account):
it is in **private preview**, Norwegian accounts and NOK only, and **one-off payments only**: no
subscriptions and no Checkout in subscription mode. The account does not have access yet: Vipps is
missing from the payment methods list, and the API refuses the `vipps_preview` header. So Vipps is
offered on the one-off passes only, after Stripe grants access. **Access requested 7 Dec 2026**
through the form on docs.stripe.com/payments/vipps (owner's Stripe e-mail); Stripe replies by e-mail.
When access is granted, Vipps appears under Settings → Payment methods; turn it on there. To switch it on in the code: set
`PASS_PAYMENT_METHODS=card,vipps` and `STRIPE_VIPPS_PREVIEW=v1` as secrets, and
`membership.vipps: true` in `config.js`. Recurring Vipps payments would need Vipps MobilePay's own
Recurring API (needs a company number).

## Running it

Hosted Supabase test project `qwynemvookvoenjnedep` (https://qwynemvookvoenjnedep.supabase.co,
EU-west-1, org "Retroarkivet", Free plan). Docker Desktop doesn't start on the owner's PC, so there's
no local stack. The tables and the four functions are already deployed, the test secrets are set, and
the Stripe test webhook (`we_1Uk381J7KMlszSWss88dV4yw`) points at it. The local
`supabase/config.jsonc` is **not** pushed to the hosted project: `config push` would also change MFA,
pooler and storage settings there.

```
npx supabase login                         # owner, once (browser)
npx supabase link --project-ref qwynemvookvoenjnedep
npx supabase db push                       # or paste the migration into the SQL editor
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy --use-api    # all four functions
npm run dev                                # http://localhost:5180
```

Secrets: see `supabase/functions/.env.example`. The real `.env` is git-ignored and holds test keys only.

Stripe webhook endpoint: `https://<ref>.supabase.co/functions/v1/stripe-webhook`, events
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`customer.subscription.created|updated|deleted`, `invoice.paid`.

Test card: `4242 4242 4242 4242`, any future date, any CVC.

**Login e-mail while testing.** Supabase's built-in mail only reaches members of the Supabase team,
and its template can't be edited without custom SMTP, so the default e-mail has a link and maybe no
code. For test users, create a link with the admin API (`/auth/v1/admin/generate_link`, service key)
instead. A magic link can be used once; mail scanners that open links can use it up first, which is
one reason to show the code as well once the custom template is in place.

## Test results (7 Dec 2026, test mode, `npm run dev` on localhost:5180, Chrome)

| # | Test | Result |
|---|---|---|
| 1 | Logged out, episode page (`scope: "all"`) | Paywall box, no NRK iframe |
| 2 | Magic-link login | Lands on `/medlem/` with the four plans |
| 3 | Monthly subscription, card 4242 | "Takk! Betalingen er mottatt"; row `monthly / subscription / active`, paid until +1 month |
| 4 | Back to the episode | NRK player loads, header shows "Min side" |
| 5 | Webhook | Every event delivered (`pending_webhooks = 0`) |
| 6 | Cancel in the Stripe customer portal | Webhook sets `cancel_at_period_end`, access kept to the period end |
| 7 | One-off pass "1 måned" (second user) | Row `pass_month / pass`, paid until +31 days, one payment row: not added twice even though both the webhook and the return page fulfil it |
| 8 | Logout on the episode page | Paywall comes back |
| 9 | Server checks | Unsigned webhook → 400; checkout without login → 401; anonymous read of `memberships` → denied; CORS allows only `SITE_URLS` |

Not tested: Vipps (no access on the account), renewal and expiry over time (would need Stripe test
clocks), a failed or 3-D Secure card, real e-mail delivery, `127.0.0.1` as the origin, and anything in
live mode. The Stripe Checkout page shows the account's current public name **"PEAKBRKR"**; change it
under Settings → Public details before going live.

## Go-live checklist (owner decides)

1. Legal answer on scope (`"all"` vs `"features"`). Prices are decided: 49 kr a month and 399 kr a
   year, for both the subscriptions and the passes.
2. Stripe live mode: create the product and prices (same lookup keys), and set up the customer
   portal and public business details (name: currently "PEAKBRKR"; support e-mail; statement
   descriptor). Vipps: access requested 7 Dec 2026; once granted, enable it in live mode too.
3. Create a live webhook endpoint. The **owner** pastes the live secret key and webhook secret into
   the Supabase secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) and sets
   `ALLOW_LIVE_STRIPE=yes`.
4. Supabase: set `SITE_URLS=https://retroarkivet.no`. Under Auth → URL configuration, set the Site
   URL to `https://retroarkivet.no` and add the redirect `https://retroarkivet.no/medlem/**`.
   Set up custom SMTP (Supabase's built-in mail is rate-limited and meant only for testing) and the
   Norwegian login e-mail template (`supabase/templates/magic-link.html`).
5. `config.js` → production `membership`: the project URL, publishable key and chosen scope.
6. Update `site/vilkar/` (seller details, what members pay for) and check `site/personvern/`.
7. Merge to `main` (deploys the site).
