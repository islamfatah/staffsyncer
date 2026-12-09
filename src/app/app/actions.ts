"use server";
import { revalidatePath } from "next/cache";
import { requireEmployee } from "@/lib/session";
import { isISODate } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import { notify } from "@/lib/push";
import { shortDate } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";

// The employeeId argument is ignored: employees can only change their own availability.
// Employees choose days only; which shifts they do is up to the manager.
export async function setDaySelf(_employeeId: string, weekday: number, status: WeeklyStatus) {
  const { supabase, employee } = await requireEmployee();
  if (!employee) return { error: "Geen medewerker gekoppeld" };
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Ongeldige dag" };
  const { error } = await supabase.from("availability_days").upsert({ employee_id: employee.id, weekday, status }, { onConflict: "employee_id,weekday" });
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
  if (!error && (status === "unavailable" || status === "vacation")) await tellManagers(employee.location_id, employee.id, employee.full_name, date, status);
  return { error: error?.message };
}

async function tellManagers(locationId: string, employeeId: string, name: string, date: string, status: DateStatus) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  const admin = createAdminClient();
  const { data: rules } = await admin.from("planning_rules").select("notify_availability").eq("location_id", locationId).maybeSingle();
  if (rules && !rules.notify_availability) return;
  const { data: loc } = await admin.from("locations").select("org_id").eq("id", locationId).single();
  if (!loc) return;
  const { data: managers } = await admin.from("profiles").select("id").eq("org_id", loc.org_id).in("role", ["owner", "admin"]);
  await notify((managers ?? []).map((m) => m.id), {
    title: `${name.split(" ")[0]} is ${status === "vacation" ? "op vakantie" : "niet beschikbaar"}`,
    body: `Op ${shortDate(date)}. Check of het rooster nog klopt.`,
    url: `/beschikbaarheid?emp=${employeeId}`,
    tag: `avail-${employeeId}-${date}`,
  });
}
