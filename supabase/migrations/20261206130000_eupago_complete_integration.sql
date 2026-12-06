-- Migration: 20261206130000_eupago_complete_integration.sql
-- Purpose: Complete native Eupago payments (one-time & recurring),
--          subscription lifecycle, reconciliation metadata, and admin reporting.
-- Non-destructive and safe to run after 20261206050056_eupago_one_time_purchases.sql.

-- 1. Allow 'expired' in profiles.membership_status cleanly
do $$
declare c_name text;
begin
  for c_name in
    select c.conname from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'profiles'
      and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%membership_status%'
  loop
    execute format('alter table public.profiles drop constraint %I', c_name);
  end loop;
  alter table public.profiles add constraint profiles_membership_status_check
    check (membership_status in ('unconfigured', 'free', 'trial', 'active', 'cancelled', 'past_due', 'expired'));
end $$;

-- 2. Extend public.subscriptions for recurring schedules & Eupago metadata
do $$
declare c_name text;
begin
  for c_name in
    select c.conname from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'subscriptions'
      and c.contype = 'c' and pg_get_constraintdef(c.oid) like '%tier_months%'
  loop
    execute format('alter table public.subscriptions drop constraint %I', c_name);
  end loop;
  alter table public.subscriptions add constraint subscriptions_tier_months_check
    check (tier_months in (1, 3, 6, 12));
end $$;

alter table public.subscriptions
  add column if not exists plan_id text,
  add column if not exists billing_mode text not null default 'one_time',
  add column if not exists periodicity text,
  add column if not exists eupago_subscription_id text,
  add column if not exists eupago_reference_subs text,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists canceled_at timestamptz,
  add column if not exists next_billing_at timestamptz,
  add column if not exists last_payment_at timestamptz,
  add column if not exists last_payment_amount numeric(12, 2),
  add column if not exists last_payment_currency text default 'EUR',
  add column if not exists failed_payment_count integer not null default 0,
  add column if not exists last_failure_reason text,
  add column if not exists last_renewal_notified_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'subscriptions' and c.conname = 'subscriptions_billing_mode_check'
  ) then
    alter table public.subscriptions add constraint subscriptions_billing_mode_check
      check (billing_mode in ('one_time', 'recurring'));
  end if;

  if not exists (
    select 1 from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'subscriptions' and c.conname = 'subscriptions_periodicity_check'
  ) then
    alter table public.subscriptions add constraint subscriptions_periodicity_check
      check (periodicity is null or periodicity in ('Mensal', 'Anual'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subscriptions' and policyname = 'Admins view all subscriptions'
  ) then
    create policy "Admins view all subscriptions" on public.subscriptions
      for select to authenticated using (is_admin());
  end if;
end $$;

-- 3. Upgrade public.eupago_purchases for one-time + recurring + reconciliation
do $$
declare c_name text;
begin
  for c_name in
    select c.conname from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'eupago_purchases'
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) like '%tier_months%' or pg_get_constraintdef(c.oid) like '%status%')
  loop
    execute format('alter table public.eupago_purchases drop constraint %I', c_name);
  end loop;
  alter table public.eupago_purchases add constraint eupago_purchases_tier_months_check
    check (tier_months in (1, 3, 6, 12));
  alter table public.eupago_purchases add constraint eupago_purchases_status_check
    check (status in ('pending', 'paid', 'failed', 'cancelled', 'expired', 'refunded'));
end $$;

alter table public.eupago_purchases
  add column if not exists purchase_type text not null default 'one_time',
  add column if not exists billing_mode text not null default 'one_time',
  add column if not exists eupago_subscription_id text,
  add column if not exists eupago_reference_subs text,
  add column if not exists idempotency_key text unique,
  add column if not exists payment_instructions_json jsonb not null default '{}'::jsonb,
  add column if not exists verified_via text,
  add column if not exists failure_reason text,
  add column if not exists last_reconciled_at timestamptz,
  add column if not exists last_reconciliation_payload jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'eupago_purchases' and c.conname = 'eupago_purchases_purchase_type_check'
  ) then
    alter table public.eupago_purchases add constraint eupago_purchases_purchase_type_check
      check (purchase_type in ('one_time', 'subscription_initial', 'subscription_renewal'));
  end if;

  if not exists (
    select 1 from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relname = 'eupago_purchases' and c.conname = 'eupago_purchases_billing_mode_check'
  ) then
    alter table public.eupago_purchases add constraint eupago_purchases_billing_mode_check
      check (billing_mode in ('one_time', 'recurring'));
  end if;
end $$;

create index if not exists eupago_purchases_status_idx
  on public.eupago_purchases(status, created_at desc);

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'eupago_purchases' and policyname = 'Admins read all Eupago purchases'
  ) then
    create policy "Admins read all Eupago purchases" on public.eupago_purchases
      for select to authenticated using (is_admin());
  end if;
end $$;

-- 4. Immutable Subscription History table
create table if not exists public.subscription_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  purchase_id uuid references public.eupago_purchases(id) on delete set null,
  provider text not null default 'eupago',
  event_type text not null check (
    event_type in (
      'activated', 'renewed', 'renewal_failed', 'canceled',
      'cancel_scheduled', 'expired', 'upgraded', 'refunded', 'reconciled'
    )
  ),
  plan_id text,
  tier_months integer,
  billing_mode text,
  amount numeric(12, 2),
  currency text default 'EUR',
  notes text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists subscription_history_user_idx
  on public.subscription_history(user_id, created_at desc);

alter table public.subscription_history enable row level security;
revoke all on public.subscription_history from anon, authenticated;
grant select on public.subscription_history to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'subscription_history' and policyname = 'Users view own subscription history'
  ) then
    create policy "Users view own subscription history" on public.subscription_history
      for select to authenticated using ((select auth.uid()) = user_id or is_admin());
  end if;
end $$;

-- 5. Atomic Payment & Subscription Application Functions (service_role only)
drop function if exists public.apply_eupago_payment(uuid, text, text, numeric, timestamptz);

create or replace function public.apply_eupago_payment(
  p_purchase_id uuid,
  p_trid text,
  p_reference text,
  p_amount numeric,
  p_paid_at timestamptz,
  p_verified_via text default 'multibanco_info',
  p_eupago_subscription_id text default null,
  p_reference_subs text default null
) returns boolean language plpgsql security invoker set search_path = public as $$
declare
  purchase public.eupago_purchases%rowtype;
  existing_sub public.subscriptions%rowtype;
  period_start timestamptz;
  period_end timestamptz;
  next_bill timestamptz;
  event_key text;
  sub_row_id uuid;
  history_event text;
  effective_periodicity text;
begin
  select * into purchase from public.eupago_purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Purchase not found';
  end if;

  if purchase.status = 'paid' then
    return false;
  end if;

  if purchase.status not in ('pending', 'expired')
    or purchase.provider_reference is distinct from p_reference
    or purchase.amount <> p_amount
    or purchase.currency <> 'EUR' then
    raise exception 'Verified payment does not match pending purchase';
  end if;

  select * into existing_sub from public.subscriptions
    where user_id = purchase.user_id for update;

  if found and existing_sub.status = 'active' and existing_sub.is_sandbox = false
    and existing_sub.current_period_end is not null and existing_sub.current_period_end > p_paid_at then
    period_start := existing_sub.current_period_end;
    history_event := case when purchase.purchase_type = 'subscription_renewal' then 'renewed' else 'upgraded' end;
  else
    period_start := p_paid_at;
    history_event := case when purchase.purchase_type = 'subscription_renewal' then 'renewed' else 'activated' end;
  end if;

  period_end := period_start + make_interval(months => purchase.tier_months);
  next_bill := case when purchase.billing_mode = 'recurring' then period_end else null end;
  effective_periodicity := case
    when purchase.billing_mode = 'recurring' and purchase.tier_months >= 12 then 'Anual'
    when purchase.billing_mode = 'recurring' then 'Mensal'
    else null
  end;

  event_key := 'eupago:' || coalesce(nullif(trim(p_trid), ''), 'purchase:' || p_purchase_id::text);

  insert into public.billing_events(event_id, provider, event_type, user_id, is_sandbox)
    values (event_key, 'eupago', 'payment.paid', purchase.user_id, false)
    on conflict (event_id) do nothing;

  insert into public.subscriptions(
    user_id, provider, provider_subscription_id, is_sandbox, status,
    tier_months, plan_id, billing_mode, periodicity,
    eupago_subscription_id, eupago_reference_subs,
    cancel_at_period_end, canceled_at, next_billing_at,
    last_payment_at, last_payment_amount, last_payment_currency,
    failed_payment_count, last_failure_reason,
    current_period_start, current_period_end, updated_at
  )
  values (
    purchase.user_id, 'eupago', p_purchase_id::text, false, 'active',
    purchase.tier_months, purchase.plan_id, purchase.billing_mode, effective_periodicity,
    coalesce(p_eupago_subscription_id, purchase.eupago_subscription_id),
    coalesce(p_reference_subs, purchase.eupago_reference_subs),
    false, null, next_bill,
    p_paid_at, purchase.amount, 'EUR',
    0, null,
    p_paid_at, period_end, now()
  )
  on conflict (user_id) do update set
    provider = 'eupago',
    provider_subscription_id = excluded.provider_subscription_id,
    is_sandbox = false,
    status = 'active',
    tier_months = excluded.tier_months,
    plan_id = excluded.plan_id,
    billing_mode = excluded.billing_mode,
    periodicity = excluded.periodicity,
    eupago_subscription_id = coalesce(excluded.eupago_subscription_id, public.subscriptions.eupago_subscription_id),
    eupago_reference_subs = coalesce(excluded.eupago_reference_subs, public.subscriptions.eupago_reference_subs),
    cancel_at_period_end = false,
    canceled_at = null,
    next_billing_at = excluded.next_billing_at,
    last_payment_at = excluded.last_payment_at,
    last_payment_amount = excluded.last_payment_amount,
    last_payment_currency = 'EUR',
    failed_payment_count = 0,
    last_failure_reason = null,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    updated_at = now()
  returning id into sub_row_id;

  update public.profiles set
    membership_status = 'active',
    membership_tier = case when purchase.tier_months >= 12 then 'yearly' else 'monthly' end,
    updated_at = now()
  where id = purchase.user_id;

  update public.eupago_purchases set
    status = 'paid',
    paid_trid = coalesce(nullif(trim(p_trid), ''), paid_trid),
    verified_via = p_verified_via,
    eupago_subscription_id = coalesce(p_eupago_subscription_id, eupago_subscription_id),
    eupago_reference_subs = coalesce(p_reference_subs, eupago_reference_subs),
    paid_at = p_paid_at,
    last_reconciled_at = now(),
    updated_at = now()
  where id = p_purchase_id;

  insert into public.subscription_history(
    user_id, subscription_id, purchase_id, provider, event_type,
    plan_id, tier_months, billing_mode, amount, currency, notes, metadata_json
  ) values (
    purchase.user_id, sub_row_id, p_purchase_id, 'eupago', history_event,
    purchase.plan_id, purchase.tier_months, purchase.billing_mode, purchase.amount, 'EUR',
    format('Verified via %s (ref %s)', p_verified_via, p_reference),
    jsonb_build_object('trid', p_trid, 'reference', p_reference, 'verified_via', p_verified_via)
  );

  insert into public.member_notifications(user_id, type, title, body, action_url, dedupe_key)
  values (
    purchase.user_id,
    'payment_confirmed',
    'Membership Payment Confirmed',
    format('Your €%s Eupago payment (%s) is confirmed. Full ShapeRadar access is active through %s.',
      to_char(purchase.amount, 'FM999990.00'), purchase.payment_method, to_char(period_end, 'YYYY-MM-DD')),
    '/app/billing',
    'eupago_paid:' || p_purchase_id::text
  )
  on conflict (user_id, dedupe_key) do nothing;

  return true;
end $$;

revoke all on function public.apply_eupago_payment(uuid, text, text, numeric, timestamptz, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_eupago_payment(uuid, text, text, numeric, timestamptz, text, text, text) to service_role;

create or replace function public.mark_eupago_purchase_status(
  p_purchase_id uuid,
  p_status text,
  p_reason text default null,
  p_verified_via text default 'reconcile'
) returns void language plpgsql security invoker set search_path = public as $$
declare
  purchase public.eupago_purchases%rowtype;
  sub_row public.subscriptions%rowtype;
begin
  if p_status not in ('failed', 'cancelled', 'expired', 'refunded') then
    raise exception 'Invalid terminal purchase status: %', p_status;
  end if;

  select * into purchase from public.eupago_purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Purchase not found';
  end if;

  if purchase.status = 'paid' and p_status <> 'refunded' then
    return;
  end if;

  update public.eupago_purchases set
    status = p_status,
    failure_reason = coalesce(p_reason, failure_reason),
    verified_via = p_verified_via,
    last_reconciled_at = now(),
    updated_at = now()
  where id = p_purchase_id;

  select * into sub_row from public.subscriptions where user_id = purchase.user_id for update;

  if p_status = 'refunded' and found and sub_row.provider_subscription_id = p_purchase_id::text then
    update public.subscriptions set
      status = 'canceled',
      canceled_at = now(),
      current_period_end = now(),
      next_billing_at = null,
      updated_at = now()
    where id = sub_row.id;

    update public.profiles set membership_status = 'free', updated_at = now() where id = purchase.user_id;

    insert into public.subscription_history(
      user_id, subscription_id, purchase_id, provider, event_type,
      plan_id, tier_months, billing_mode, amount, currency, notes
    ) values (
      purchase.user_id, sub_row.id, p_purchase_id, 'eupago', 'refunded',
      purchase.plan_id, purchase.tier_months, purchase.billing_mode, purchase.amount, 'EUR',
      coalesce(p_reason, 'Purchase refunded and membership access revoked.')
    );
  elsif purchase.purchase_type = 'subscription_renewal' and p_status in ('failed', 'expired', 'cancelled') and found then
    update public.subscriptions set
      failed_payment_count = failed_payment_count + 1,
      last_failure_reason = coalesce(p_reason, 'Renewal payment failed'),
      status = case when failed_payment_count + 1 >= 3 then 'past_due' else status end,
      updated_at = now()
    where id = sub_row.id;

    insert into public.subscription_history(
      user_id, subscription_id, purchase_id, provider, event_type,
      plan_id, tier_months, billing_mode, amount, currency, notes
    ) values (
      purchase.user_id, sub_row.id, p_purchase_id, 'eupago', 'renewal_failed',
      purchase.plan_id, purchase.tier_months, purchase.billing_mode, purchase.amount, 'EUR',
      coalesce(p_reason, 'Scheduled renewal payment could not be completed.')
    );
  end if;
end $$;

revoke all on function public.mark_eupago_purchase_status(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.mark_eupago_purchase_status(uuid, text, text, text) to service_role;
