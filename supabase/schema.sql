-- =====================================================================
-- StaffSyncer – database schema (Supabase / Postgres)
-- Run this once in the Supabase SQL Editor of a NEW project.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('owner', 'admin', 'employee');
exception when duplicate_object then null; end $$;

do $$ begin
  create type experience_level as enum ('nieuw', 'junior', 'medior', 'senior', 'shiftleider');
exception when duplicate_object then null; end $$;

do $$ begin
  create type contract_type as enum ('vast', 'flex', 'oproep', 'freelancer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type availability_status as enum ('yes', 'maybe', 'no');
exception when duplicate_object then null; end $$;

do $$ begin
  create type date_status as enum ('unavailable', 'maybe', 'vacation');
exception when duplicate_object then null; end $$;

do $$ begin
  create type assignment_source as enum ('manual', 'ai');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kvk           text,
  btw           text,
  invoice_email text,
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  created_at    timestamptz not null default now()
);

create table if not exists locations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references organizations(id) on delete cascade,
  name        text not null,
  kind        text not null default 'Tankstation',
  phone       text,
  street      text,
  postal_code text,
  city        text,
  open_24h    boolean not null default true,
  timezone    text not null default 'Europe/Amsterdam',
  created_at  timestamptz not null default now()
);

create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  org_id      uuid not null references organizations(id) on delete cascade,
  location_id uuid references locations(id) on delete set null,
  role        user_role not null default 'employee',
  full_name   text,
  phone       text,
  created_at  timestamptz not null default now()
);

create table if not exists employees (
  id           uuid primary key default gen_random_uuid(),
  location_id  uuid not null references locations(id) on delete cascade,
  profile_id   uuid unique references profiles(id) on delete set null,
  full_name    text not null,
  email        text,
  level        experience_level not null default 'junior',
  contract     contract_type not null default 'flex',
  min_hours    int not null default 0,
  max_hours    int,                       -- null = no limit (e.g. freelancer)
  hourly_rate  numeric(8,2),              -- for freelancers
  skills       text[] not null default '{}',
  color        text not null default '#0A0F1A',
  active       boolean not null default true,
  invited_at   timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists shift_types (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references locations(id) on delete cascade,
  name        text not null,
  start_time  time not null,
  end_time    time not null,              -- end < start means overnight
  color       text not null default '#00D49A',
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists staffing_requirements (
  location_id   uuid not null references locations(id) on delete cascade,
  shift_type_id uuid not null references shift_types(id) on delete cascade,
  weekday       int not null check (weekday between 0 and 6),   -- 0 = monday
  required      int not null default 0 check (required >= 0),
  primary key (shift_type_id, weekday)
);

create table if not exists staffing_exceptions (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references locations(id) on delete cascade,
  date          date not null,
  shift_type_id uuid not null references shift_types(id) on delete cascade,
  delta         int not null default 0,   -- +1 = one extra person
  note          text,
  unique (date, shift_type_id)
);

create table if not exists availability_weekly (
  employee_id   uuid not null references employees(id) on delete cascade,
  shift_type_id uuid not null references shift_types(id) on delete cascade,
  weekday       int not null check (weekday between 0 and 6),
  status        availability_status not null default 'yes',
  primary key (employee_id, shift_type_id, weekday)
);

create table if not exists availability_dates (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  date        date not null,
  status      date_status not null default 'unavailable',
  note        text,
  unique (employee_id, date)
);

create table if not exists planning_rules (
  location_id        uuid primary key references locations(id) on delete cascade,
  min_rest_hours     int not null default 11,
  max_consecutive    int not null default 5,
  require_senior     boolean not null default true,
  freelancers_last   boolean not null default true,
  allow_freelancers  boolean not null default true,
  week_starts        int not null default 0,
  publish_deadline   text not null default 'Donderdag 18:00',
  notify_new_roster  boolean not null default true,
  notify_reminder    boolean not null default true,
  notify_availability boolean not null default true,
  notify_weekly      boolean not null default false
);

create table if not exists assignments (
  id            uuid primary key default gen_random_uuid(),
  location_id   uuid not null references locations(id) on delete cascade,
  date          date not null,
  shift_type_id uuid not null references shift_types(id) on delete cascade,
  employee_id   uuid not null references employees(id) on delete cascade,
  source        assignment_source not null default 'manual',
  published     boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (date, shift_type_id, employee_id)
);

create index if not exists assignments_loc_date on assignments (location_id, date);
create index if not exists employees_loc on employees (location_id);
create index if not exists avail_dates_emp on availability_dates (employee_id, date);

-- ---------------------------------------------------------------------
-- Helper functions (security definer, so policies don't recurse)
-- ---------------------------------------------------------------------
create or replace function public.my_org_id() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('owner','admin'))
$$;

create or replace function public.my_location_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select l.id from locations l join profiles p on p.org_id = l.org_id where p.id = auth.uid()
$$;

create or replace function public.my_employee_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from employees where profile_id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- Signup: creates organization + location + owner profile + defaults
-- Called right after supabase.auth.signUp by the logged-in user.
-- ---------------------------------------------------------------------
create or replace function public.create_organization(p_business text, p_full_name text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_loc uuid;
  v_vroeg uuid; v_tussen uuid; v_laat uuid; v_nacht uuid;
  d int;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from profiles where id = auth.uid()) then
    return (select org_id from profiles where id = auth.uid());
  end if;

  insert into organizations (name) values (p_business) returning id into v_org;
  insert into locations (org_id, name) values (v_org, p_business) returning id into v_loc;
  insert into profiles (id, org_id, location_id, role, full_name)
    values (auth.uid(), v_org, v_loc, 'owner', p_full_name);
  insert into planning_rules (location_id) values (v_loc);

  insert into shift_types (location_id, name, start_time, end_time, color, sort) values
    (v_loc, 'Vroeg',  '06:00', '14:00', '#A8F2DA', 1) returning id into v_vroeg;
  insert into shift_types (location_id, name, start_time, end_time, color, sort) values
    (v_loc, 'Tussen', '10:00', '18:00', '#5EE8BF', 2) returning id into v_tussen;
  insert into shift_types (location_id, name, start_time, end_time, color, sort) values
    (v_loc, 'Laat',   '14:00', '22:00', '#00D49A', 3) returning id into v_laat;
  insert into shift_types (location_id, name, start_time, end_time, color, sort) values
    (v_loc, 'Nacht',  '22:00', '06:00', '#0A0F1A', 4) returning id into v_nacht;

  for d in 0..6 loop
    insert into staffing_requirements (location_id, shift_type_id, weekday, required) values
      (v_loc, v_vroeg, d, 2), (v_loc, v_tussen, d, 1), (v_loc, v_laat, d, 2), (v_loc, v_nacht, d, 1);
  end loop;

  return v_org;
end $$;

grant execute on function public.create_organization(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table organizations          enable row level security;
alter table locations              enable row level security;
alter table profiles               enable row level security;
alter table employees              enable row level security;
alter table shift_types            enable row level security;
alter table staffing_requirements  enable row level security;
alter table staffing_exceptions    enable row level security;
alter table availability_weekly    enable row level security;
alter table availability_dates     enable row level security;
alter table planning_rules         enable row level security;
alter table assignments            enable row level security;

-- organizations
drop policy if exists org_read on organizations;
create policy org_read on organizations for select using (id = my_org_id());
drop policy if exists org_update on organizations;
create policy org_update on organizations for update using (id = my_org_id() and is_admin());

-- locations
drop policy if exists loc_read on locations;
create policy loc_read on locations for select using (org_id = my_org_id());
drop policy if exists loc_admin on locations;
create policy loc_admin on locations for all using (org_id = my_org_id() and is_admin())
  with check (org_id = my_org_id() and is_admin());

-- profiles
drop policy if exists prof_read on profiles;
create policy prof_read on profiles for select using (org_id = my_org_id());
drop policy if exists prof_update_self on profiles;
create policy prof_update_self on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- employees
drop policy if exists emp_admin on employees;
create policy emp_admin on employees for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());
drop policy if exists emp_read on employees;
create policy emp_read on employees for select using (location_id in (select my_location_ids()));

-- shift_types / requirements / exceptions / rules : everyone in org reads, admins write
drop policy if exists st_read on shift_types;
create policy st_read on shift_types for select using (location_id in (select my_location_ids()));
drop policy if exists st_admin on shift_types;
create policy st_admin on shift_types for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());

drop policy if exists sr_read on staffing_requirements;
create policy sr_read on staffing_requirements for select using (location_id in (select my_location_ids()));
drop policy if exists sr_admin on staffing_requirements;
create policy sr_admin on staffing_requirements for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());

drop policy if exists se_read on staffing_exceptions;
create policy se_read on staffing_exceptions for select using (location_id in (select my_location_ids()));
drop policy if exists se_admin on staffing_exceptions;
create policy se_admin on staffing_exceptions for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());

drop policy if exists pr_read on planning_rules;
create policy pr_read on planning_rules for select using (location_id in (select my_location_ids()));
drop policy if exists pr_admin on planning_rules;
create policy pr_admin on planning_rules for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());

-- availability: admins all, employees their own
drop policy if exists aw_admin on availability_weekly;
create policy aw_admin on availability_weekly for all
  using (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())))
  with check (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())));
drop policy if exists aw_self on availability_weekly;
create policy aw_self on availability_weekly for all
  using (employee_id = my_employee_id()) with check (employee_id = my_employee_id());

drop policy if exists ad_admin on availability_dates;
create policy ad_admin on availability_dates for all
  using (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())))
  with check (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())));
drop policy if exists ad_self on availability_dates;
create policy ad_self on availability_dates for all
  using (employee_id = my_employee_id()) with check (employee_id = my_employee_id());

-- assignments: admins all; employees read published ones of their location
drop policy if exists as_admin on assignments;
create policy as_admin on assignments for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());
drop policy if exists as_read_published on assignments;
create policy as_read_published on assignments for select
  using (published and location_id in (select my_location_ids()));

-- ---------------------------------------------------------------------
-- Pushmeldingen
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- Beschikbaarheid per dag
-- ---------------------------------------------------------------------
create table if not exists availability_days (
  employee_id uuid not null references employees(id) on delete cascade,
  weekday     int not null check (weekday between 0 and 6),   -- 0 = monday
  status      availability_status not null default 'yes',
  primary key (employee_id, weekday)
);

alter table availability_days enable row level security;

drop policy if exists ady_admin on availability_days;
create policy ady_admin on availability_days for all
  using (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())))
  with check (is_admin() and employee_id in (select id from employees where location_id in (select my_location_ids())));

drop policy if exists ady_self on availability_days;
create policy ady_self on availability_days for all
  using (employee_id = my_employee_id()) with check (employee_id = my_employee_id());

-- Shift preferences per weekday are now set by the manager only: employees may read, not change them.
drop policy if exists aw_self on availability_weekly;
drop policy if exists aw_self_read on availability_weekly;
create policy aw_self_read on availability_weekly for select using (employee_id = my_employee_id());

-- ---------------------------------------------------------------------
-- Alleen de beheerder wijzigt beschikbaarheid
-- ---------------------------------------------------------------------
drop policy if exists ady_self on availability_days;
drop policy if exists ady_self_read on availability_days;
create policy ady_self_read on availability_days for select using (employee_id = my_employee_id());

drop policy if exists ad_self on availability_dates;
drop policy if exists ad_self_read on availability_dates;
create policy ad_self_read on availability_dates for select using (employee_id = my_employee_id());

-- ---------------------------------------------------------------------
-- Eigen taken per vestiging
-- ---------------------------------------------------------------------
alter table locations add column if not exists skills text[] not null
  default '{"Kassa","Shop & vullen","Bake-off","Wasstraat","Nachtdienst","Sleutelhouder"}';

-- ---------------------------------------------------------------------
-- Excel-code per dienst
-- ---------------------------------------------------------------------
alter table shift_types add column if not exists code text;

-- Fill in codes automatically where the shift name matches
update shift_types set code = 'KV' where code is null and lower(name) = 'kassa vroeg';
update shift_types set code = 'BV' where code is null and lower(name) in ('bakkerij vroeg', 'bakery vroeg');
update shift_types set code = 'KL' where code is null and lower(name) = 'kassa laat';
update shift_types set code = 'S'  where code is null and lower(name) in ('shop', 'shop dienst', 'shopdienst');
update shift_types set code = 'N'  where code is null and lower(name) in ('nacht', 'nachtdienst');
update shift_types set code = 'D'  where code is null and lower(name) in ('dag', 'dagdienst');

-- ---------------------------------------------------------------------
-- Excel-koppeling (OneDrive)
-- ---------------------------------------------------------------------
create table if not exists excel_settings (
  location_id      uuid primary key references locations(id) on delete cascade,
  -- Microsoft account (refresh token is encrypted by the app)
  ms_email         text,
  ms_refresh_token text,
  -- the linked workbook
  drive_id         text,
  item_id          text,
  file_name        text,
  web_url          text,
  -- what the AI understood + your corrections
  layout           jsonb,                              -- blocks: sheet, name column, rows, day columns
  name_map         jsonb not null default '{}'::jsonb, -- { "Excel naam": "<employee id>" | "ignore" }
  answers          jsonb not null default '[]'::jsonb, -- [{ "question": "...", "answer": "..." }]
  confirmed        boolean not null default false,     -- you checked the AI's analysis
  auto_sync        boolean not null default true,      -- update the file on "Publiceren"
  last_sync_at     timestamptz,
  last_sync_status text,
  updated_at       timestamptz not null default now()
);

alter table excel_settings enable row level security;
drop policy if exists xs_admin on excel_settings;
create policy xs_admin on excel_settings for all
  using (location_id in (select my_location_ids()) and is_admin())
  with check (location_id in (select my_location_ids()) and is_admin());
