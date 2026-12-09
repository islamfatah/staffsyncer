"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { fillWeek } from "@/lib/roster";
import { addDays, isISODate, weekStartOf } from "@/lib/dates";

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
  const { error } = await supabase
    .from("assignments")
    .update({ published: true })
    .eq("location_id", location.id)
    .gte("date", start)
    .lte("date", addDays(start, 6));
  revalidatePath("/rooster");
  return { error: error?.message };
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
