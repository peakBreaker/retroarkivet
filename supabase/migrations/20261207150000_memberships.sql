-- Membership for Retroarkivet+.
-- A member is a logged-in user whose paid_until lies in the future. Card subscriptions move
-- paid_until forward on every renewal; Vipps/card access passes add a fixed number of days.
-- Only the edge functions (service role) write here. A logged-in user can read their own row only.

create table public.memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text,
  plan text,                       -- monthly | yearly | pass_month | pass_year
  kind text check (kind in ('subscription', 'pass')),
  status text,                     -- Stripe subscription status, or 'paid' for passes
  cancel_at_period_end boolean not null default false,
  paid_until timestamptz,
  updated_at timestamptz not null default now()
);

-- One row per completed Checkout session. The primary key makes fulfilment idempotent:
-- the webhook and the "back from Checkout" call may both report the same session.
create table public.payments (
  checkout_session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null,
  amount integer,                  -- in øre
  currency text,
  payment_method text,
  created_at timestamptz not null default now()
);

alter table public.memberships enable row level security;
alter table public.payments enable row level security;

create policy "read own membership" on public.memberships
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "read own payments" on public.payments
  for select to authenticated using ((select auth.uid()) = user_id);

-- Explicit grants (the project may not expose new tables automatically).
-- Clients may only read (and RLS limits that to their own rows); the service role writes.
revoke all on public.memberships from anon, authenticated;
revoke all on public.payments from anon, authenticated;
grant select on public.memberships to authenticated;
grant select on public.payments to authenticated;
grant all on public.memberships to service_role;
grant all on public.payments to service_role;

-- True when the calling user has an active membership. Used by RLS policies on member content.
create function public.is_member() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = (select auth.uid()) and m.paid_until > now()
  );
$$;

revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- Adds days to a membership, starting from today or from the current end date if that is later.
-- Called by the edge functions only after a payments row was inserted, so it runs once per session.
create function public.extend_membership(p_user uuid, p_plan text, p_days integer)
  returns timestamptz
  language plpgsql security definer set search_path = ''
as $$
declare
  new_until timestamptz;
begin
  insert into public.memberships as m (user_id, plan, kind, status, paid_until, updated_at)
  values (p_user, p_plan, 'pass', 'paid', now() + make_interval(days => p_days), now())
  on conflict (user_id) do update set
    paid_until = greatest(coalesce(m.paid_until, now()), now()) + make_interval(days => p_days),
    plan = case when m.kind = 'subscription' and m.paid_until > now() then m.plan else excluded.plan end,
    kind = case when m.kind = 'subscription' and m.paid_until > now() then m.kind else 'pass' end,
    status = case when m.kind = 'subscription' and m.paid_until > now() then m.status else 'paid' end,
    updated_at = now()
  returning paid_until into new_until;
  return new_until;
end;
$$;

revoke execute on function public.extend_membership(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.extend_membership(uuid, text, integer) to service_role;
