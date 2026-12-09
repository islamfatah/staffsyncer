-- =====================================================================
-- StaffSyncer – beschikbaarheid per dag (update 3)
-- Medewerkers geven alleen dagen door; diensten kiest de beheerder.
-- Run this once in the Supabase SQL Editor.
-- =====================================================================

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
