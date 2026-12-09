"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { isISODate } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";

export async function setWeeklyAdmin(employeeId: string, shiftId: string, weekday: number, status: WeeklyStatus) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("availability_weekly").upsert({ employee_id: employeeId, shift_type_id: shiftId, weekday, status }, { onConflict: "employee_id,shift_type_id,weekday" });
  revalidatePath("/beschikbaarheid");
  return { error: error?.message };
}

export async function setDateAdmin(employeeId: string, date: string, status: DateStatus | null) {
  const { supabase } = await requireAdmin();
  if (!isISODate(date)) return { error: "Ongeldige datum" };
  const q = status
    ? supabase.from("availability_dates").upsert({ employee_id: employeeId, date, status }, { onConflict: "employee_id,date" })
    : supabase.from("availability_dates").delete().eq("employee_id", employeeId).eq("date", date);
  const { error } = await q;
  revalidatePath("/beschikbaarheid");
  return { error: error?.message };
}

export async function setDayAdmin(employeeId: string, weekday: number, status: WeeklyStatus) {
  const { supabase } = await requireAdmin();
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Ongeldige dag" };
  const { error } = await supabase.from("availability_days").upsert({ employee_id: employeeId, weekday, status }, { onConflict: "employee_id,weekday" });
  revalidatePath("/beschikbaarheid");
  return { error: error?.message };
}
