import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/session";
import { msConfigured, redirectUri } from "@/lib/microsoft";
import { todayISO, weekStartOf } from "@/lib/dates";
import type { ExcelLayout, NameMap } from "@/lib/excel-layout";
import { ExcelLink } from "./ExcelLink";

export const metadata = { title: "Excel" };

export default async function ExcelPage({ searchParams }: { searchParams: Promise<{ fout?: string; gekoppeld?: string }> }) {
  const { supabase, location } = await requireAdmin();
  if (!msConfigured()) redirect("/rooster");
  const sp = await searchParams;
  const [{ data: s }, { data: emps }, { data: shifts }] = await Promise.all([
    supabase.from("excel_settings").select("ms_email, file_name, web_url, item_id, layout, name_map, confirmed, auto_sync, last_sync_at, last_sync_status").eq("location_id", location.id).maybeSingle(),
    supabase.from("employees").select("id, full_name").eq("location_id", location.id).order("full_name"),
    supabase.from("shift_types").select("id, name, code").eq("location_id", location.id).order("sort"),
  ]);

  return (
    <div>
      <PageHeader eyebrow="Gedeeld rooster in OneDrive" title="Excel-koppeling" />
      <ExcelLink
        configured={msConfigured()}
        redirectUri={redirectUri()}
        error={sp.fout ?? null}
        justConnected={!!sp.gekoppeld}
        weekStart={weekStartOf(todayISO(location.timezone))}
        settings={
          s
            ? {
                email: s.ms_email,
                fileName: s.file_name,
                webUrl: s.web_url,
                linked: !!s.item_id,
                layout: s.layout as ExcelLayout | null,
                nameMap: (s.name_map ?? {}) as NameMap,
                confirmed: s.confirmed,
                autoSync: s.auto_sync,
                lastSyncAt: s.last_sync_at,
                lastSyncStatus: s.last_sync_status,
              }
            : null
        }
        employees={(emps ?? []).map((e) => ({ id: e.id, name: e.full_name }))}
        shifts={(shifts ?? []) as { id: string; name: string; code: string | null }[]}
      />
    </div>
  );
}
