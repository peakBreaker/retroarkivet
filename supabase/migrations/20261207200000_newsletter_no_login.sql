-- Newsletter signup without an account (owner's decision 7 Dec 2026: as little friction as possible).
-- Anyone can subscribe with just an e-mail address through the `newsletter` edge function (service
-- role), so rows are now keyed by the (lower-case) address and user_id is optional. Consent is still
-- opt-in: the visitor types the address and presses "Meld meg på", or ticks an unticked box, and we
-- keep the exact text, where and when. A logged-in user can read and change the row for their own
-- e-mail address on "Min side". Every row gets a token for a one-click unsubscribe link.

alter table public.newsletter_subscribers drop constraint newsletter_subscribers_pkey;
alter table public.newsletter_subscribers alter column user_id drop not null;
update public.newsletter_subscribers set email = lower(email);
alter table public.newsletter_subscribers add primary key (email);
alter table public.newsletter_subscribers add constraint newsletter_email_lowercase check (email = lower(email));
alter table public.newsletter_subscribers
  add column unsubscribe_token uuid not null unique default gen_random_uuid();

drop policy "read own newsletter row" on public.newsletter_subscribers;
drop policy "add own newsletter row" on public.newsletter_subscribers;
drop policy "change own newsletter row" on public.newsletter_subscribers;

create policy "read own newsletter row" on public.newsletter_subscribers
  for select to authenticated using (email = lower((select auth.jwt() ->> 'email')));

create policy "add own newsletter row" on public.newsletter_subscribers
  for insert to authenticated
  with check (email = lower((select auth.jwt() ->> 'email')) and (user_id is null or user_id = (select auth.uid())));

create policy "change own newsletter row" on public.newsletter_subscribers
  for update to authenticated
  using (email = lower((select auth.jwt() ->> 'email')))
  with check (email = lower((select auth.jwt() ->> 'email')) and (user_id is null or user_id = (select auth.uid())));

-- The token is for unsubscribe links only; logged-in users don't need to read it.
revoke all on public.newsletter_subscribers from anon, authenticated;
grant select (email, subscribed, source, consented_at, unsubscribed_at, updated_at, user_id),
  insert (email, user_id, subscribed, consent_text, source, consented_at, unsubscribed_at, updated_at),
  update (email, user_id, subscribed, consent_text, source, consented_at, unsubscribed_at, updated_at)
  on public.newsletter_subscribers to authenticated;
grant all on public.newsletter_subscribers to service_role;
