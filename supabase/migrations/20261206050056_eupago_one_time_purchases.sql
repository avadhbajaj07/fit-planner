-- One-time Eupago orders are private; only the service role writes them.
-- The first schema created subscriptions without a unique user constraint or
-- updated_at. Upgrade that shape before the payment function uses an upsert.
alter table public.subscriptions add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from public.subscriptions group by user_id having count(*) > 1
  ) then
    raise exception 'Resolve duplicate subscription rows per user before enabling Eupago';
  end if;
end $$;

create unique index if not exists subscriptions_user_id_eupago_idx on public.subscriptions(user_id);

-- Older installations have a provider check limited to Stripe/Razorpay/manual.
do $$
declare provider_constraint text;
begin
  for provider_constraint in
    select c.conname from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'subscriptions'
      and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%provider%'
  loop
    execute format('alter table public.subscriptions drop constraint %I', provider_constraint);
  end loop;
  alter table public.subscriptions add constraint subscriptions_provider_eupago_check
    check (provider in ('stripe', 'razorpay', 'manual', 'sandbox', 'eupago', 'preview_free', 'none'));
end $$;

create table if not exists public.eupago_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id text not null,
  tier_months integer not null check (tier_months in (1, 3, 6)),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null check (currency = 'EUR'),
  payment_method text not null check (payment_method in ('card', 'mbway', 'multibanco')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired')),
  provider_reference text,
  provider_transaction_id text,
  entity text,
  paid_trid text unique,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists eupago_purchases_reference_idx
  on public.eupago_purchases(provider_reference) where provider_reference is not null;
create index if not exists eupago_purchases_user_idx on public.eupago_purchases(user_id, created_at desc);
alter table public.eupago_purchases enable row level security;
revoke all on public.eupago_purchases from anon, authenticated;
grant select on public.eupago_purchases to authenticated;
create policy "Members read own Eupago purchases" on public.eupago_purchases
  for select to authenticated using ((select auth.uid()) = user_id);

-- A single database transaction applies a verified provider payment once.
create or replace function public.apply_eupago_payment(
  p_purchase_id uuid,
  p_trid text,
  p_reference text,
  p_amount numeric,
  p_paid_at timestamptz
) returns boolean language plpgsql security invoker set search_path = public as $$
declare
  purchase public.eupago_purchases%rowtype;
  existing_end timestamptz;
  period_start timestamptz;
  period_end timestamptz;
begin
  select * into purchase from public.eupago_purchases where id = p_purchase_id for update;
  if not found then raise exception 'Purchase not found'; end if;
  if purchase.status = 'paid' and purchase.paid_trid = p_trid then return false; end if;
  if purchase.status <> 'pending' or purchase.provider_reference is distinct from p_reference
    or purchase.amount <> p_amount or purchase.currency <> 'EUR' then
    raise exception 'Verified payment does not match pending purchase';
  end if;

  select current_period_end into existing_end from public.subscriptions
    where user_id = purchase.user_id and status = 'active' and is_sandbox = false for update;
  period_start := greatest(coalesce(existing_end, p_paid_at), p_paid_at);
  period_end := period_start + make_interval(months => purchase.tier_months);

  insert into public.billing_events(event_id, provider, event_type, user_id, is_sandbox)
    values ('eupago:' || p_trid, 'eupago', 'payment.paid', purchase.user_id, false);

  insert into public.subscriptions(user_id, provider, provider_subscription_id, is_sandbox, status,
    tier_months, current_period_start, current_period_end, updated_at)
    values (purchase.user_id, 'eupago', p_purchase_id::text, false, 'active',
      purchase.tier_months, p_paid_at, period_end, now())
    on conflict (user_id) do update set
      provider = 'eupago', provider_subscription_id = excluded.provider_subscription_id,
      is_sandbox = false, status = 'active', tier_months = excluded.tier_months,
      current_period_start = excluded.current_period_start,
      current_period_end = excluded.current_period_end, updated_at = now();

  update public.profiles set membership_status = 'active' where id = purchase.user_id;
  update public.eupago_purchases set status = 'paid', paid_trid = p_trid,
    paid_at = p_paid_at, updated_at = now() where id = p_purchase_id;
  return true;
end $$;

revoke all on function public.apply_eupago_payment(uuid, text, text, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_eupago_payment(uuid, text, text, numeric, timestamptz) to service_role;
