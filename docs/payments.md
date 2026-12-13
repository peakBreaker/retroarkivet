# Payments and membership (Retroarkivet+)

Status: **live** on retroarkivet.no since 7 Dec 2026 (see "Live setup as done").

## How it works

```
Visitor ──login ("Fortsett med Google" or an e-mail link)──▶ Supabase Auth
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

- **Site** (static, GitHub Pages): `site/js/member.js` (login, membership check, free-side nudges),
  `site/medlem/` + `site/js/medlem.js` (membership page), `site/katalog/` + `site/js/katalog.js` (who sees what; the members' view itself is `site/js/browse.js`)
  (the catalogue), `site/js/core.js` (player slots, `catalogueLocked()`), `site/js/show.js` and
  `site/js/front.js` (what non-members see).
- **Server** (Supabase, EU): `supabase/migrations/` (tables, RLS), `supabase/functions/`
  (`create-checkout`, `confirm-checkout`, `billing-portal`, `stripe-webhook`).
- **Stripe**: product "Retroarkivet+ katalog" with four prices (lookup keys `retro_monthly`,
  `retro_yearly`, `retro_pass_month`, `retro_pass_year`). The amount charged comes from these
  prices, never from the browser.

## What is paid: the catalogue, never the episodes

**Owner's decision, 7 Dec 2026** (from the legal session; reasoning in the shared note
`legal-findings.md`, sections 0 and 9–11): payment may lock any page that lists, searches or
organises. It may never lock a page with NRK's player. There is no setting and no code path that puts
the player behind payment.

`site/js/config.js` → `membership.scope`:

| scope | Effect |
|---|---|
| `"none"` | Nothing locked, no nudges. The membership page still works. Use this the same day if NRK objects. |
| `"catalogue"` | Members only: `/katalog/` (all shows and episodes, search across the archive, genre and decade filters) and the show guides (`/fleksnes/` etc.). Non-members who open a show page get the catalogue offer for that show (`/katalog/?serie=…`, with a link back to the episode they came from); the front page is a landing page where each show card opens the catalogue offer. |

Always free, whatever the setting: every episode page (public, in the sitemap, indexable) and the
Christmas calendar. The calendar's open doors (today and earlier; all of them outside advent) play with
no step at all, also on their episode pages (`data-cal-day`). The site has no links to NRK TV (owner,
7 Dec 2026); episode pages credit "Video: NRK".

The front page (`front.js`) is a landing page for the catalogue (owner, 7 Dec 2026): a hero over a drifting
wall of series posters, from 1 to 24 December a Christmas banner under it that leads to the calendar
("Luke N – Gå til julekalenderen", with snow and an AI picture of Gunnar as Santa in a sled, `site/img/gunnar-sled.png`;
the owner wants no "KI-bilde" label on the banner, and the sled and snow moving also for visitors with reduced
motion set, 8 Dec 2026), a decade picker
that shows three shows from the decade and how many more the catalogue has, what the catalogue gives as
two matching cards (a picture of a search, not a working one, and "Snakk med Gunnar" as an example
conversation marked "Kommer snart", because that chat is not built yet; in it Gunnar sends a picture of
himself at the Berlin Wall, `site/img/gunnar-berlin.jpg`, made with GPT Image 2.6 from his profile picture
and labelled "KI-generert bilde"), what is included next to the two subscriptions with the yearly one first (the offer is given per month,
"fra N kr/md", worked out from the prices in `config.js`; the yearly card shows its price per month with the
yearly amount under it), four questions ("Greit å vite", where the
one-off passes are an answer), and a last offer with the newsletter under it. On phones a
bar with the offer stays at the bottom. The page teases the catalogue and does not stand in for it
(owner, 7 Dec 2026): nothing on it searches, filters or lists the whole archive, and it says "norske
klassikere" without leaning on NRK's name (owner, 7 Dec 2026). Members get "Åpne
katalogen" instead of the plans. Acceptance test: open any episode address in a private window without paying, and
the player shows (at once on the first episode a browser opens).

Free-side funnel (only with `"catalogue"`, set in `config.js`; changed 7 Dec 2026 to cut friction):
1. **First episode** a browser opens (such as the one an ad links to): the player shows at once, with one
   line under it: "Denne siden er gratis. Betal for å se hele Retroarkivet-katalogen …".
2. **Second different episode** (`freeLoginFrom: 2`): "Se videre gratis": "Fortsett med Google" or an
   e-mail address, plus the unticked newsletter box. The e-mail unlocks at once (`retro.unlocked` in local
   storage, strictly necessary for this rule) and a login link is sent in the background, so nobody has to
   leave for their inbox. The newsletter is never a condition (GDPR art. 7(4), markedsføringsloven § 15).
3. **Welcome** ("Du er inne"), after the e-mail or when coming back from Google or the link: "Se episoden ▶"
   and "Se hva katalogen gir deg". Members coming back go straight to the player.
4. **Later episodes** (`memberIntro: 5`): non-members see "Denne siden er gratis. Betal for å se hele
   Retroarkivet-katalogen", skippable after 5 seconds. Members never see it. If the membership check is
   slow (2.5 s) or fails, the player shows.
- On children's shows and the Christmas calendar these screens start with "Til de voksne:".
- Events for the funnel: `free_login_shown`, `login_start` (Google), `login_email_sent`, `free_unlock`,
  `login_done`, `welcome_shown`, `catalogue_nudge_click` (`from`: first_episode / welcome),
  `member_intro_shown`, `member_intro_skipped`, `catalogue_offer_shown`, `checkout_start`, `checkout_done`.
  None carries the episode list.

**The owner chose this with a known risk.** The legal note's fixed line is that a visitor who doesn't
pay can still *find* and play any episode; it recommended a free plain list of episodes per show. The
owner chose instead to send non-members from show pages away (now to the catalogue offer) with no free list (asked
twice, 7 Dec 2026). Non-members then reach episodes only through Google, ads and shared links. The
legal note warns that a free route that exists only on paper can make the fee, in substance, a price
for access (åvl § 22(1)(c), markedsføringsloven, Stripe's rules). Adding a plain list later is small:
`show.js` could render titles and links for non-members instead of redirecting.

Wording rules from the legal note, applied on the site: always "katalogen", never "pay to watch";
"Medlemskapet gjelder katalogen og funksjonene. Episodene spilles av i NRKs avspiller og er ikke en del
av det du betaler for." on the catalogue offer, the membership page, the terms and Stripe Checkout
(next to the pay button, together with "bestiller … med plikt til å betale"). The paid catalogue shows
facts only (titles, seasons, years, cast, length): no NRK descriptions or pictures.

Membership is off entirely while `supabaseUrl` is empty (the live site today). On `localhost` the
test project is used, so testing never affects the live site.

**Limits of a static site.** The membership check itself is server-side (the database decides,
using row-level security; the browser can't grant itself access). But the show data files are public
static files, so a technical visitor can get around the catalogue lock. Member *features* we build
ourselves (lists, progress) can be truly locked by storing their data in Supabase behind RLS (use
`public.is_member()` in policies).

## Plans and Vipps

| Plan | Stripe mode | Pay with | Renews |
|---|---|---|---|
| Månedlig 39 kr* | subscription | card (Apple Pay/Google Pay via card) | monthly |
| Årlig 349 kr* | subscription | card | yearly |
| 1 måned 39 kr* | one-off payment | card, + Vipps when enabled | no (31 days) |
| 12 måneder 349 kr* | one-off payment | card, + Vipps when enabled | no (366 days) |

\* Prices set by the owner on 8 Dec 2026 (were 49 / 399 kr). The front page shows the yearly plan as 29 kr a
month (349 / 12, rounded). Keep `config.js` → `plans` and the Stripe prices the same. Live prices (lookup keys
`retro_monthly`, `retro_yearly`, `retro_pass_month`, `retro_pass_year`): `price_1UkBXDJ7KMlszSWs7i0dwjyF`,
`price_1UkBXEJ7KMlszSWsORhbUbtH`, `price_1UkBXFJ7KMlszSWsEY1Nvthr`, `price_1UkBXGJ7KMlszSWstWdhF1Dl`, set in the
live Supabase secrets `STRIPE_PRICE_*`. The old 49 / 399 kr prices are archived. The test-mode prices were not
changed (49 / 399 kr in test checkouts).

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

## Gifts on /stott/

The support page shows the monthly and yearly plans (from `plans` in config.js, linking to `/medlem/?plan=…`)
and a gift of any amount. The gift is a live Stripe payment link, `paymentLinks.gift` in config.js:
https://donate.stripe.com/cNi3cwg7e3kP33e0OK0x200 (plink_1UkBkvJ7KMlszSWsI5haQWz3, price
price_1UkBkhJ7KMlszSWsvB5ijejG, lookup key `gift`, product "Gave til Retroarkivet"). Card only, 20–10 000 kr,
100 kr preset, returns to `/stott/?takk=1`. Metadata `kind=gift`; the webhook skips it because it has no
user or plan, so a gift never gives membership. The page text says a gift gives no membership and cannot be
withdrawn. There is no test-mode link: localhost uses the live link too. Events: `support_checkout` (plan),
`support_gift_click`, `support_gift_done`.

## Newsletter («Ukens klassiker»)

E-mails are collected with opt-in consent (markedsføringsloven § 15) in three places: a signup box
on the front page (just an e-mail address, no login), an unticked box in the login box in the player,
and the same box on `/medlem/`. No account and no confirmation step are needed: the edge function
`newsletter` (public, `verify_jwt: false`) saves the row at once in `public.newsletter_subscribers`
with the exact consent text, source and time (migration `20261207200000_newsletter_no_login.sql`:
the key is the lower-cased e-mail, `user_id` is optional, and each row has an `unsubscribe_token`).
A second signup for the same address keeps the first consent. When the box is ticked before
"Fortsett med Google", the choice is kept in local storage and saved after the login. RLS: a
logged-in user can read and change only the row for their own e-mail; the token is not readable by
users. Unsubscribing: the switch on "Min side", or `POST /functions/v1/newsletter {"unsubscribe": token}`.
Only shown when login is switched on (`membership.supabaseUrl` set).

Without a confirmation step, someone can sign up an address that isn't theirs. Keep the first
newsletter friendly and give every newsletter a one-click unsubscribe link with the token.

Not built: sending, and an unsubscribe page that calls the function with the token. Export the list
with SQL (`select email, unsubscribe_token from newsletter_subscribers where subscribed`) or connect
an e-mail service.

Tested 7 Dec 2026 (test project): front-page signup saves a row at once with the consent text;
"Min side" switch off/on saves; the box is unticked by default; anonymous read → denied;
"Fortsett med Google" reaches Google's account chooser with no error.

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

**Login.** "Fortsett med Google" (OIDC through Supabase) comes first; the e-mail login link is the
fallback. There are no passwords and no codes. Google Cloud project `retroarkivet`, OAuth client
"Retroarkivet (Supabase login)" (client ID `398686659403-fpej1km05s02ivqg8267i0ikdgi3pb8j.apps.googleusercontent.com`),
redirect URIs `https://iabhpjpjouvhgxbxbomh.supabase.co/auth/v1/callback` (live) and
`https://qwynemvookvoenjnedep.supabase.co/auth/v1/callback` (test), published "In production" with
scopes email and profile. The client secret is saved in both Supabase projects (Auth → Sign In /
Providers → Google) and nowhere else. Google's screen says "continue to iabhpjpjouvhgxbxbomh.supabase.co";
showing retroarkivet.no there needs a Supabase custom domain (paid add-on).
Apple, Microsoft and Vipps Login are not set up (Apple needs a paid developer account, Vipps Login an
organisation number).

A magic link can be used once; a mail scanner that opens links can use it up first. If that happens
the visitor asks for a new link or uses Google.

**Login e-mail while testing.** The test project has no custom SMTP, so Supabase's default e-mail is
used and only reaches members of the Supabase team. For test users, create a link with the admin API
(`/auth/v1/admin/generate_link`, service key) instead.

## Test results (7 Dec 2026, test mode, `npm run dev` on localhost:5180, Chrome)

Payments (first round, when the gate was still on the player; the payment path is unchanged):

| # | Test | Result |
|---|---|---|
| 1 | Magic-link login | Lands on `/medlem/` with the four plans |
| 2 | Monthly subscription, card 4242 | "Takk! Betalingen er mottatt"; row `monthly / subscription / active`, paid until +1 month |
| 3 | Webhook | Every event delivered (`pending_webhooks = 0`) |
| 4 | Cancel in the Stripe customer portal | Webhook sets `cancel_at_period_end`, access kept to the period end |
| 5 | One-off pass "1 måned" (second user) | Row `pass_month / pass`, paid until +31 days, one payment row: not added twice even though both the webhook and the return page fulfil it |
| 6 | Server checks | Unsigned webhook → 400; checkout without login → 401; anonymous read of `memberships` → denied; CORS allows only `SITE_URLS` |

Catalogue model (`scope: "catalogue"`, same day):

| # | Visitor | Test | Result |
|---|---|---|---|
| 7 | Logged out | First episode | Skippable screen ("Denne siden er gratis …"), button enabled after 5 s, then NRK's player |
| 8 | Logged out | Second episode | Free login screen (e-mail form), no player until login |
| 9 | Logged out | First episode again | Screen, not login: the first episode stays free |
| 10 | Logged out | `/fleksnes/`, `/pelle-parafin/` | Sent to the front page (since 7 Dec: to the catalogue offer for the show) |
| 11 | Logged out | Front page | "Denne siden er gratis …" line, "Søk i hele katalogen" instead of search, cards open `/katalog/?serie=…` |
| 12 | Logged out | `/katalog/?serie=fleksnes` | Offer naming Fleksnes, price, the legal line, "not affiliated with NRK" |
| 13 | Logged out | Children's episode, Christmas calendar door | Screens start with "Til de voksne:" |
| 14 | Logged in, not paid | Back from the free login | "Du er logget inn. Episodene er gratis." + "Tilbake til episoden", plans below |
| 15 | Logged in, not paid | Episode / show page | Skippable screen / sent to the front page |
| 16 | Member | Episode | Player straight away, no screen |
| 17 | Member | Show page, front page | Full guide; search back on the front page |
| 18 | Member | `/katalog/` | Shelves (on this day, classics, one per genre) with our own CSS posters, no NRK images or synopses; a show opens a quick look (`?serie=`); "wesenlund" finds Fleksnes episodes; Barne-TV + 80-tallet + Eldst først lists 9 shows |
| 19 | Logged in, not paid | Stripe Checkout | Product "Retroarkivet+ katalog" with the catalogue description; order text with "plikt til å betale" above the pay button |

Not tested: Vipps (no access on the account), renewal and expiry over time (would need Stripe test
clocks), a failed or 3-D Secure card, real e-mail delivery (also not from the free-login form in the
player), `127.0.0.1` as the origin, phones, and anything in live mode. The Stripe Checkout page shows the account's current public name **"PEAKBRKR"**; change it
under Settings → Public details before going live.

## Go-live checklist (owner decides)

1. Decided: scope `"catalogue"` (7 Dec 2026), prices 39 kr a month and 349 kr a year (8 Dec 2026;
   first 49 / 399 kr) for both the subscriptions and the passes.
1b. Before the first real sale (legal note section 7): seller name, geographic address and
   organisation number on the site (ehandelsloven § 8, angrerettloven § 8; this collides with the
   "no personal details" rule, so the owner decides how), a withdrawal form (angreskjema) in
   `/vilkar/`, a concrete how-to-cancel, and a reminder e-mail to subscribers at least every six months
   (digitalytelsesloven § 33; not built). Remove "Siden er ikke kommersiell" from `om.html` and the README.
2. Stripe live mode: create the product and prices (same lookup keys), and set up the customer
   portal and public business details (name: currently "PEAKBRKR"; support e-mail; statement
   descriptor). Vipps: access requested 7 Dec 2026; once granted, enable it in live mode too.
3. Create a live webhook endpoint. The **owner** pastes the live secret key and webhook secret into
   the Supabase secrets (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) and sets
   `ALLOW_LIVE_STRIPE=yes`.
4. Supabase: set `SITE_URLS=https://retroarkivet.no`. Under Auth → URL configuration, set the Site
   URL to `https://retroarkivet.no` and add the redirect `https://retroarkivet.no/**` (login links return to `/medlem/` and, for newsletter signups, to the front page).
   Set up custom SMTP (Supabase's built-in mail is rate-limited and meant only for testing) and the
   Norwegian login e-mail template (`supabase/templates/magic-link.html`).
5. `config.js` → production `membership`: the project URL, publishable key and `scope: "catalogue"`.
6. `site/vilkar/` now says what members pay for; add the seller details (1b) and check `site/personvern/`.
7. Merge to `main` (deploys the site).

### Live setup as done (7 Dec 2026)
- Supabase project `retroarkivet-live` (ref `iabhpjpjouvhgxbxbomh`, eu-west-1): migrations, 4 functions,
  secrets (live price IDs, `PASS_PAYMENT_METHODS=card`, `SITE_URLS`, `ALLOW_LIVE_STRIPE=yes`, and the
  owner's `STRIPE_SECRET_KEY` = restricted key "Retroarkivet Supabase (live)" with Checkout Sessions,
  Customers and Customer Portal write plus Subscriptions read, and `STRIPE_WEBHOOK_SECRET`).
- Auth: Site URL `https://retroarkivet.no`; redirects `https://retroarkivet.no/**` and
  `https://www.retroarkivet.no/**`; Norwegian link-only template (`supabase/templates/magic-link.html`)
  on both "Magic link or OTP" and "Confirm sign up" (first-time users get the sign-up one). Google
  provider on (see "Login").
- Newsletter: function `newsletter` and migration `20261207200000_newsletter_no_login.sql` applied.
- E-mail: Resend, domain retroarkivet.no verified (DKIM TXT `resend._domainkey`, CNAMEs `rsend` and
  `send`, `_dmarc` TXT at Gigahost). Supabase SMTP: smtp.resend.com:465, user `resend`, sender
  noreply@retroarkivet.no "Retroarkivet"; password = the Resend API key "Supabase SMTP (retroarkivet-live)".
- Stripe live: product `prod_VlbWFDuAy31sFI`, portal `bpc_1Uk4JwJ7KMlszSWsjxL7BQ27`, webhook
  `we_1Uk4azJ7KMlszSWsAnqTq5BP` (6 events, API 2025-08-27.basil).
- Seller details in `config.js` → `seller`.
- Not done: the six-monthly reminder e-mail to subscribers (digitalytelsesloven § 33); an MX record
  for hei@retroarkivet.no.
