"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { fillWeek } from "@/lib/roster";
import { addDays, isISODate, isoWeekNumber, weekStartOf } from "@/lib/dates";
import { notify } from "@/lib/push";
import { syncExcel } from "@/lib/excel-sync";

function safeWeek(w: string) {
  if (!isISODate(w)) throw new Error("Ongeldige week");
  return weekStartOf(w);
}

export async function fillWeekAction(week: string) {
  const { supabase, location } = await requireAdmin();
  const start = safeWeek(week);
  const result = await fillWeek(supabase, location.id, start);
  revalidatePath("/rooster");
  return { added: result.added.length, unfilled: result.unfilled.reduce((s, u) => s + u.missing, 0), notes: result.notes, error: result.error };
}

export async function undoAiAction(week: string) {
  const { supabase, location } = await requireAdmin();
  const start = safeWeek(week);
  const { error } = await supabase
    .from("assignments")
    .delete()
    .eq("location_id", location.id)
    .eq("source", "ai")
    .eq("published", false)
    .gte("date", start)
    .lte("date", addDays(start, 6));
  revalidatePath("/rooster");
  return { error: error?.message };
}

export async function publishWeekAction(week: string) {
  const { supabase, location } = await requireAdmin();
  const start = safeWeek(week);
  const end = addDays(start, 6);
  // who gets something new: assignments that were not published yet
  const { data: fresh } = await supabase
    .from("assignments")
    .select("employee_id")
    .eq("location_id", location.id)
    .eq("published", false)
    .gte("date", start)
    .lte("date", end);
  const { error } = await supabase
    .from("assignments")
    .update({ published: true })
    .eq("location_id", location.id)
    .gte("date", start)
    .lte("date", end);
  revalidatePath("/rooster");
  if (error) return { error: error.message };

  const { data: rules } = await supabase.from("planning_rules").select("notify_new_roster").eq("location_id", location.id).maybeSingle();
  const empIds = [...new Set((fresh ?? []).map((a) => a.employee_id))];
  let sent = 0;
  if ((rules?.notify_new_roster ?? true) && empIds.length) {
    const { data: emps } = await supabase.from("employees").select("profile_id").in("id", empIds);
    sent = await notify((emps ?? []).map((e) => e.profile_id), {
      title: `Je rooster voor week ${isoWeekNumber(start)} staat klaar`,
      body: "Bekijk je diensten in de StaffSyncer-app.",
      url: "/app",
      tag: `rooster-${start}`,
    });
  }
  // update the shared Excel file in OneDrive, if linked
  let excel: string | undefined;
  const { data: xs } = await supabase.from("excel_settings").select("auto_sync, confirmed, item_id").eq("location_id", location.id).maybeSingle();
  if (xs?.item_id && xs.confirmed && xs.auto_sync) {
    const r = await syncExcel(supabase, location.id, Array.from({ length: 7 }, (_, i) => addDays(start, i)));
    excel = r.ok ? `Excel bijgewerkt (${r.written} cellen).` : r.issues.join(" ");
  }
  return { error: undefined, sent, excel };
}

export async function addAssignmentAction(date: string, shiftTypeId: string, employeeId: string) {
  const { supabase, location } = await requireAdmin();
  if (!isISODate(date)) return { error: "Ongeldige datum" };
  const { error } = await supabase.from("assignments").insert({
    location_id: location.id,
    date,
    shift_type_id: shiftTypeId,
    employee_id: employeeId,
    source: "manual",
  });
  revalidatePath("/rooster");
  return { error: error?.message };
}

export async function removeAssignmentAction(id: string) {
  const { supabase, location } = await requireAdmin();
  const { error } = await supabase.from("assignments").delete().eq("id", id).eq("location_id", location.id);
  revalidatePath("/rooster");
  return { error: error?.message };
}
