-- Migration: 20261207223000_coupons_100pct_and_no_free_accounts.sql
-- Purpose: Allow 100% access coupons (discount_percent between 1 and 100, final amount >= 0)
--          with atomic redemption and server-side activation without requiring a €1+ Eupago charge.

-- 1. Allow discount_percent up to 100 on billing_coupons
do $$
declare
  c_name text;
begin
  for c_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'billing_coupons'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%discount_percent%'
  loop
    execute format('alter table public.billing_coupons drop constraint %I', c_name);
  end loop;

  alter table public.billing_coupons
    add constraint billing_coupons_discount_percent_check
    check (discount_percent between 1 and 100);
end $$;

-- 2. Allow amount >= 0 on eupago_purchases for 100% coupon redemptions (€0.00 due)
do $$
declare
  c_name text;
begin
  for c_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'eupago_purchases'
      and c.contype = 'c'
      and (c.conname = 'eupago_purchases_amount_check' or pg_get_constraintdef(c.oid) ~ '\mamount\M\s*>')
  loop
    execute format('alter table public.eupago_purchases drop constraint %I', c_name);
  end loop;

  alter table public.eupago_purchases
    add constraint eupago_purchases_amount_check
    check (amount >= 0);
end $$;

-- 3. Allow €0.00 (100% coupon) in reserve_billing_coupon while still enforcing provider minimums on non-zero charges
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
    return jsonb_build_object('ok', false, 'error_code', 'COUPON_EXPIRED', 'message', 'This coupon has expired.');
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
  v_final_cents := greatest(0, p_original_cents - v_discount_cents);

  if v_final_cents > 0 and v_final_cents < p_min_cents then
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
