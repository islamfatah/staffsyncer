"use server";
import { revalidatePath } from "next/cache";
import { requireEmployee } from "@/lib/session";
import { isISODate } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";

// The employeeId argument is ignored: employees can only change their own availability.
export async function setWeeklySelf(_employeeId: string, shiftId: string, weekday: number, status: WeeklyStatus) {
  const { supabase, employee } = await requireEmployee();
  if (!employee) return { error: "Geen medewerker gekoppeld" };
  const { error } = await supabase.from("availability_weekly").upsert({ employee_id: employee.id, shift_type_id: shiftId, weekday, status }, { onConflict: "employee_id,shift_type_id,weekday" });
  revalidatePath("/app/beschikbaarheid");
  return { error: error?.message };
}

export async function setDateSelf(_employeeId: string, date: string, status: DateStatus | null) {
  const { supabase, employee } = await requireEmployee();
  if (!employee || !isISODate(date)) return { error: "Ongeldig" };
  const { error } = status
    ? await supabase.from("availability_dates").upsert({ employee_id: employee.id, date, status }, { onConflict: "employee_id,date" })
    : await supabase.from("availability_dates").delete().eq("employee_id", employee.id).eq("date", date);
  revalidatePath("/app/beschikbaarheid");
  return { error: error?.message };
}
