-- =====================================================================
-- StaffSyncer – eigen taken / vaardigheden per vestiging (update 5)
-- Run this once in the Supabase SQL Editor.
-- =====================================================================

alter table locations add column if not exists skills text[] not null
  default '{"Kassa","Shop & vullen","Bake-off","Wasstraat","Nachtdienst","Sleutelhouder"}';
