-- =====================================================================
-- StaffSyncer – alleen de beheerder stelt beschikbaarheid in (update 4)
-- Medewerkers kunnen hun beschikbaarheid alleen nog bekijken, niet wijzigen.
-- Run this once in the Supabase SQL Editor.
-- =====================================================================

drop policy if exists ady_self on availability_days;
drop policy if exists ady_self_read on availability_days;
create policy ady_self_read on availability_days for select using (employee_id = my_employee_id());

drop policy if exists ad_self on availability_dates;
drop policy if exists ad_self_read on availability_dates;
create policy ad_self_read on availability_dates for select using (employee_id = my_employee_id());
