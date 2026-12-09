-- =====================================================================
-- StaffSyncer – koppeling met een Excel-bestand in OneDrive (update 7)
-- Run this once in the Supabase SQL Editor.
-- =====================================================================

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
