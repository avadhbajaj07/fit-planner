-- Migration: 20261209180000_ruben_diet_exchange_and_supplements.sql
-- Purpose: Support 6 meals/day, workout-timed meal structures, food-exchange swaps,
--          and conditional supplement profiles on member_nutrition_preferences.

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
      and t.relname = 'member_nutrition_preferences'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%meals_per_day%'
  loop
    execute format('alter table public.member_nutrition_preferences drop constraint %I', c_name);
  end loop;

  alter table public.member_nutrition_preferences
    add constraint member_nutrition_preferences_meals_per_day_check
    check (meals_per_day in (2, 3, 4, 5, 6));
end $$;

alter table public.member_nutrition_preferences
  add column if not exists training_time text not null default 'evening'
    check (training_time in ('morning', 'afternoon', 'evening')),
  add column if not exists training_day_split boolean not null default false,
  add column if not exists food_swaps_json jsonb not null default '{}'::jsonb,
  add column if not exists supplement_profile_json jsonb;
