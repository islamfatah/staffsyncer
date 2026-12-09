-- =====================================================================
-- StaffSyncer – Excel-code per dienst (update 6)
-- Bijv. KV = Kassa vroeg. Wordt gebruikt voor de Excel/OneDrive-koppeling.
-- Run this once in the Supabase SQL Editor.
-- =====================================================================

alter table shift_types add column if not exists code text;

-- Fill in codes automatically where the shift name matches
update shift_types set code = 'KV' where code is null and lower(name) = 'kassa vroeg';
update shift_types set code = 'BV' where code is null and lower(name) in ('bakkerij vroeg', 'bakery vroeg');
update shift_types set code = 'KL' where code is null and lower(name) = 'kassa laat';
update shift_types set code = 'S'  where code is null and lower(name) in ('shop', 'shop dienst', 'shopdienst');
update shift_types set code = 'N'  where code is null and lower(name) in ('nacht', 'nachtdienst');
update shift_types set code = 'D'  where code is null and lower(name) in ('dag', 'dagdienst');
