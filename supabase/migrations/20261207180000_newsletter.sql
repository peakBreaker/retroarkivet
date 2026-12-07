-- Newsletter ("Ukens klassiker") subscribers.
-- Consent is opt-in (markedsføringsloven § 15, GDPR art. 7): a row is written only when the visitor
-- ticks the unticked box and then confirms their e-mail address by logging in with the link we send
-- (which works as a double opt-in). We keep the exact consent text, where it was given and when,
-- so the consent can be documented, and unsubscribing is one click on "Min side".
-- A logged-in user can read and change their own row only, and only for their own e-mail address.

create table public.newsletter_subscribers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  subscribed boolean not null default true,
  consent_text text,               -- the checkbox text the visitor agreed to
  source text,                     -- player | medlem | front
  consented_at timestamptz,
  unsubscribed_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;

create policy "read own newsletter row" on public.newsletter_subscribers
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "add own newsletter row" on public.newsletter_subscribers
  for insert to authenticated
  with check ((select auth.uid()) = user_id and email = (select auth.jwt() ->> 'email'));

create policy "change own newsletter row" on public.newsletter_subscribers
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and email = (select auth.jwt() ->> 'email'));

revoke all on public.newsletter_subscribers from anon, authenticated;
grant select, insert, update on public.newsletter_subscribers to authenticated;
grant all on public.newsletter_subscribers to service_role;
