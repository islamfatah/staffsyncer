-- =====================================================================
-- StaffSyncer – pushmeldingen (update 2)
-- Run this once in the Supabase SQL Editor (after schema.sql).
-- =====================================================================

create table if not exists push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references profiles(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists push_subs_profile on push_subscriptions (profile_id);

alter table push_subscriptions enable row level security;
drop policy if exists push_own on push_subscriptions;
create policy push_own on push_subscriptions for all
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- remember which shifts already got a reminder
alter table assignments add column if not exists reminded_at timestamptz;
