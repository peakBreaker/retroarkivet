# Retroarkivet+ – what paying members get

## The line we keep
NRK episodes stay free and unlocked for everyone. NRK lets anyone embed them, and they're free on
tv.nrk.no, so putting them behind a paywall means selling NRK's content (their rights holders would
object, and customers would be paying for something that's free one click away).
What we can sell is **everything we build around the episodes**.

## Free for everyone
- All episodes in NRK's player, search, episode guides
- The Christmas calendar
- Gunnar's reels

## Retroarkivet+ (suggested 49 kr/month or 399 kr/year)
1. **Min liste** – save favourite shows and episodes, synced across phone and PC.
2. **Sett-merker og fremdrift** – tick off what you've watched: "Du har sett 12 av 43 Fleksnes-episoder".
3. **Gunnars ukebrev** – a weekly email with one forgotten classic, background facts and a quiz.
4. **Quiz og mimre-kort** – weekly nostalgia quiz with a high-score list; printable quiz cards for family dinners.
5. **Tidlig tilgang** – new collections and new Gunnar videos a week before everyone else.
6. **Stem på neste serie** – members decide what we add next.
7. **Personlige samlinger** – "Gunnars favoritter", "Best of 1980", themed lists for Christmas, Easter, birthdays.
8. **Navnet ditt på støtteveggen.**

Later, when we own more: Gunnar's own series, a podcast, licensed content from other rights holders.

## Price
Start at 49 kr/month and 399 kr/year (2 months free). The supporter page already logs which plan
people click (`support_interest` in PostHog). After a few weeks we can test 39 vs 59 kr.

## How it works technically (when we build it)
- Login by email link (no password) – Supabase Auth (free tier).
- Payment – Stripe Checkout (cards, Apple Pay, Google Pay). Later Vipps (needs ENK).
- Stripe tells our small server function (Supabase Edge Function) who paid; the site unlocks
  the member features for that login.
- Episodes are never part of the lock.
