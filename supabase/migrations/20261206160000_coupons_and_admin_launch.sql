-- Migration: 20261206160000_coupons_and_admin_launch.sql
-- Purpose: Private testing coupon system (SHAPE99TEST), cent-accurate discount accounting,
--          admin catalog/settings management, performance indexes, and strict RLS.

-- 1. Billing Coupons (Service-role & Admin only — NEVER readable by anonymous or ordinary members)
create table if not exists public.billing_coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  discount_percent integer not null check (discount_percent between 1 and 99),
  is_active boolean not null default false,
  is_test_only boolean not null default true,
  max_total_uses integer check (max_total_uses is null or max_total_uses > 0),
  current_uses integer not null default 0 check (current_uses >= 0),
  single_use_per_user boolean not null default true,
  allowed_emails text[] not null default '{}'::text[],
  recurring_first_payment_only boolean not null default true,
  disable_after_verified_payment boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.billing_coupons enable row level security;
revoke all on public.billing_coupons from public, anon, authenticated;

-- Seed SHAPE99TEST inactive by default until explicitly activated & allowlisted by Admin
insert into public.billing_coupons (
  code, discount_percent, is_active, is_test_only, max_total_uses,
  single_use_per_user, allowed_emails, recurring_first_payment_only,
  disable_after_verified_payment, expires_at
) values (
  'SHAPE99TEST', 99, false, true, 5,
  true, '{}'::text[], true,
  true, now() + interval '7 days'
)
on conflict (code) do nothing;

-- 2. Coupon Redemptions with Database-Level Atomic Single-Use Lock
create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.billing_coupons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  purchase_id uuid references public.eupago_purchases(id) on delete set null,
  status text not null default 'reserved' check (status in ('reserved', 'redeemed', 'released')),
  original_cents integer not null check (original_cents > 0),
  discount_cents integer not null check (discount_cents >= 0),
  final_cents integer not null check (final_cents >= 0),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);

create unique index if not exists coupon_redemptions_single_active_user_idx
  on public.coupon_redemptions(coupon_id, user_id)
  where status in ('reserved', 'redeemed');

create index if not exists coupon_redemptions_purchase_idx
  on public.coupon_redemptions(purchase_id)
  where purchase_id is not null;

alter table public.coupon_redemptions enable row level security;
revoke all on public.coupon_redemptions from public, anon, authenticated;
grant select on public.coupon_redemptions to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'coupon_redemptions' and policyname = 'Users read own redemptions or admin reads all'
  ) then
    create policy "Users read own redemptions or admin reads all" on public.coupon_redemptions
      for select to authenticated using ((select auth.uid()) = user_id or is_admin());
  end if;
end $$;

-- 3. Extend eupago_purchases with integer-cent pricing & test flag
alter table public.eupago_purchases
  add column if not exists coupon_id uuid references public.billing_coupons(id) on delete set null,
  add column if not exists coupon_code text,
  add column if not exists original_amount numeric(12, 2),
  add column if not exists discount_amount numeric(12, 2) not null default 0,
  add column if not exists original_cents integer,
  add column if not exists discount_cents integer not null default 0,
  add column if not exists final_cents integer,
  add column if not exists is_test_transaction boolean not null default false;

-- 4. Atomic Coupon Reservation Function (service_role only)
create or replace function public.reserve_billing_coupon(
  p_code text,
  p_user_id uuid,
  p_user_email text,
  p_original_cents integer,
  p_min_cents integer,
  p_purchase_id uuid
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  c public.billing_coupons%rowtype;
  v_email text;
  v_discount_cents integer;
  v_final_cents integer;
  v_allowed boolean := false;
begin
  v_email := lower(trim(coalesce(p_user_email, '')));
  select * into c from public.billing_coupons where code = upper(trim(p_code)) for update;
  if not found then
    return jsonb_build_object('ok', false, 'error_code', 'INVALID_COUPON', 'message', 'Coupon code is invalid, expired, or not authorized for this account.');
  end if;

  if not c.is_active then
    return jsonb_build_object('ok', false, 'error_code', 'COUPON_INACTIVE', 'message', 'Coupon code is invalid, expired, or not authorized for this account.');
  end if;

  if c.expires_at is not null and c.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error_code', 'COUPON_EXPIRED', 'message', 'This testing coupon has expired.');
  end if;

  if c.is_test_only then
    if coalesce(array_length(c.allowed_emails, 1), 0) = 0 then
      return jsonb_build_object('ok', false, 'error_code', 'NOT_ALLOWLISTED', 'message', 'Coupon code is invalid, expired, or not authorized for this account.');
    end if;
    select exists(
      select 1 from unnest(c.allowed_emails) as e where lower(trim(e)) = v_email
    ) into v_allowed;
    if not v_allowed then
      return jsonb_build_object('ok', false, 'error_code', 'NOT_ALLOWLISTED', 'message', 'Coupon code is invalid, expired, or not authorized for this account.');
    end if;
  end if;

  if c.max_total_uses is not null and c.current_uses >= c.max_total_uses then
    return jsonb_build_object('ok', false, 'error_code', 'USAGE_LIMIT_REACHED', 'message', 'Coupon redemption limit has been reached.');
  end if;

  if c.single_use_per_user and exists (
    select 1 from public.coupon_redemptions
    where coupon_id = c.id and user_id = p_user_id and status in ('reserved', 'redeemed')
  ) then
    return jsonb_build_object('ok', false, 'error_code', 'ALREADY_USED', 'message', 'This coupon has already been used by your account.');
  end if;

  v_discount_cents := round((p_original_cents::numeric * c.discount_percent) / 100)::integer;
  v_final_cents := p_original_cents - v_discount_cents;

  if v_final_cents < p_min_cents then
    return jsonb_build_object(
      'ok', false,
      'error_code', 'BELOW_MINIMUM',
      'original_cents', p_original_cents,
      'discount_cents', v_discount_cents,
      'final_cents', v_final_cents,
      'min_cents', p_min_cents,
      'message', format('Discounted amount (€%s) is below the Eupago €%s minimum transaction requirement.',
        to_char(v_final_cents::numeric / 100, 'FM999990.00'),
        to_char(p_min_cents::numeric / 100, 'FM999990.00'))
    );
  end if;

  insert into public.coupon_redemptions(
    coupon_id, user_id, purchase_id, status, original_cents, discount_cents, final_cents
  ) values (
    c.id, p_user_id, p_purchase_id, 'reserved', p_original_cents, v_discount_cents, v_final_cents
  );

  update public.billing_coupons set
    current_uses = current_uses + 1,
    updated_at = now()
  where id = c.id;

  return jsonb_build_object(
    'ok', true,
    'coupon_id', c.id,
    'code', c.code,
    'discount_percent', c.discount_percent,
    'original_cents', p_original_cents,
    'discount_cents', v_discount_cents,
    'final_cents', v_final_cents,
    'recurring_first_payment_only', c.recurring_first_payment_only,
    'disable_after_verified_payment', c.disable_after_verified_payment
  );
end $$;

revoke all on function public.reserve_billing_coupon(text, uuid, text, integer, integer, uuid) from public, anon, authenticated;
grant execute on function public.reserve_billing_coupon(text, uuid, text, integer, integer, uuid) to service_role;

create or replace function public.release_billing_coupon_reservation(
  p_purchase_id uuid
) returns void language plpgsql security invoker set search_path = public as $$
declare r public.coupon_redemptions%rowtype;
begin
  select * into r from public.coupon_redemptions
    where purchase_id = p_purchase_id and status = 'reserved' for update;
  if not found then return; end if;

  update public.coupon_redemptions set status = 'released' where id = r.id;
  update public.billing_coupons set
    current_uses = greatest(0, current_uses - 1),
    updated_at = now()
  where id = r.coupon_id;
end $$;

revoke all on function public.release_billing_coupon_reservation(uuid) from public, anon, authenticated;
grant execute on function public.release_billing_coupon_reservation(uuid) to service_role;

-- 5. Update apply_eupago_payment to finalize coupon redemption & auto-disable coupon if configured
drop function if exists public.apply_eupago_payment(uuid, text, text, numeric, timestamptz, text, text, text);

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
  coupon_row public.billing_coupons%rowtype;
  period_start timestamptz;
  period_end timestamptz;
  next_bill timestamptz;
  event_key text;
  sub_row_id uuid;
  history_event text;
  effective_periodicity text;
  effective_cancel_at_end boolean := false;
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
  effective_periodicity := case
    when purchase.billing_mode = 'recurring' and purchase.tier_months >= 12 then 'Anual'
    when purchase.billing_mode = 'recurring' then 'Mensal'
    else null
  end;

  -- Finalize coupon redemption atomically & auto-disable single-test coupons if configured
  if purchase.coupon_id is not null then
    select * into coupon_row from public.billing_coupons where id = purchase.coupon_id for update;
    update public.coupon_redemptions set
      status = 'redeemed',
      redeemed_at = p_paid_at
    where purchase_id = p_purchase_id and status = 'reserved';

    if found and coupon_row.recurring_first_payment_only and purchase.billing_mode = 'recurring' then
      -- Guarantee test-discounted recurring subscriptions never auto-charge full price without explicit consent
      effective_cancel_at_end := true;
    end if;

    if found and coupon_row.disable_after_verified_payment then
      update public.billing_coupons set
        is_active = false,
        updated_at = now()
      where id = coupon_row.id;
    end if;
  end if;

  next_bill := case
    when purchase.billing_mode = 'recurring' and not effective_cancel_at_end then period_end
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
    effective_cancel_at_end,
    case when effective_cancel_at_end then p_paid_at else null end,
    next_bill,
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
    cancel_at_period_end = excluded.cancel_at_period_end,
    canceled_at = excluded.canceled_at,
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
    format('Verified via %s (ref %s)%s',
      p_verified_via,
      p_reference,
      case when purchase.coupon_code is not null then format(' [coupon %s]', purchase.coupon_code) else '' end),
    jsonb_build_object(
      'trid', p_trid,
      'reference', p_reference,
      'verified_via', p_verified_via,
      'coupon_code', purchase.coupon_code
    )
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

-- 6. Admin Application Settings & Recipe Overrides
create table if not exists public.app_settings (
  setting_key text primary key,
  value_json jsonb not null default '{}'::jsonb,
  description text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
grant select on public.app_settings to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'app_settings' and policyname = 'Admins manage app settings'
  ) then
    create policy "Admins manage app settings" on public.app_settings
      for all to authenticated using (is_admin()) with check (is_admin());
  end if;
end $$;

insert into public.app_settings (setting_key, value_json, description) values
  ('support_contact', '{"email": "support@shaperadar.com"}'::jsonb, 'Support email shown in customer help controls'),
  ('checkout_gating', '{"allowCardOneTime": false, "allowRecurring": false}'::jsonb, 'Channel-gated Eupago payment methods')
on conflict (setting_key) do nothing;

create table if not exists public.admin_recipe_overrides (
  recipe_id text primary key,
  is_active boolean not null default true,
  review_status text not null default 'approved' check (review_status in ('approved', 'pending_review', 'hidden')),
  admin_notes text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.admin_recipe_overrides enable row level security;
revoke all on public.admin_recipe_overrides from anon;
grant select on public.admin_recipe_overrides to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'admin_recipe_overrides' and policyname = 'Authenticated read recipe overrides and admins manage'
  ) then
    create policy "Authenticated read recipe overrides and admins manage" on public.admin_recipe_overrides
      for select to authenticated using (true);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'admin_recipe_overrides' and policyname = 'Admins update recipe overrides'
  ) then
    create policy "Admins update recipe overrides" on public.admin_recipe_overrides
      for all to authenticated using (is_admin()) with check (is_admin());
  end if;
end $$;

-- 7. Performance Indexes
create index if not exists idx_member_notifications_user_unread
  on public.member_notifications(user_id, is_read, created_at desc);
create index if not exists idx_subscriptions_renewal_sweep
  on public.subscriptions(provider, status, billing_mode, next_billing_at);
create index if not exists idx_eupago_purchases_reconcile_queue
  on public.eupago_purchases(status, expires_at, created_at desc);
