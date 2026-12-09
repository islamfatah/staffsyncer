"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { isISODate } from "@/lib/dates";

const TIME = /^\d{2}:\d{2}$/;

export async function saveRequirements(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  const rows: { location_id: string; shift_type_id: string; weekday: number; required: number }[] = [];
  for (const [key, value] of fd.entries()) {
    const m = /^req_([0-9a-f-]{36})_(\d)$/.exec(key);
    if (!m) continue;
    rows.push({ location_id: location.id, shift_type_id: m[1], weekday: Number(m[2]), required: Math.max(0, Math.min(50, Number(value) || 0)) });
  }
  if (rows.length) await supabase.from("staffing_requirements").upsert(rows, { onConflict: "shift_type_id,weekday" });
  revalidatePath("/bezetting");
}

export async function saveShift(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  const id = String(fd.get("id") || "");
  const name = String(fd.get("name") || "").trim();
  const start_time = String(fd.get("start_time") || "");
  const end_time = String(fd.get("end_time") || "");
  const color = String(fd.get("color") || "#00D49A");
  const code = String(fd.get("code") || "").trim().toUpperCase().slice(0, 6) || null;
  if (!name || !TIME.test(start_time) || !TIME.test(end_time)) return;
  if (id) {
    await supabase.from("shift_types").update({ name, start_time, end_time, color, code }).eq("id", id).eq("location_id", location.id);
  } else {
    const { count } = await supabase.from("shift_types").select("id", { count: "exact", head: true }).eq("location_id", location.id);
    await supabase.from("shift_types").insert({ location_id: location.id, name, start_time, end_time, color, code, sort: (count ?? 0) + 1 });
  }
  revalidatePath("/bezetting");
}

export async function deleteShift(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  await supabase.from("shift_types").delete().eq("id", String(fd.get("id"))).eq("location_id", location.id);
  revalidatePath("/bezetting");
}

export async function saveRules(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  const n = (k: string, d: number) => {
    const v = Number(fd.get(k));
    return Number.isFinite(v) && v >= 0 ? Math.round(v) : d;
  };
  const patch: Record<string, unknown> = { location_id: location.id };
  if (fd.has("min_rest_hours")) patch.min_rest_hours = n("min_rest_hours", 11);
  if (fd.has("max_consecutive")) patch.max_consecutive = Math.max(1, n("max_consecutive", 5));
  for (const k of ["require_senior", "freelancers_last", "allow_freelancers", "notify_new_roster", "notify_reminder", "notify_availability", "notify_weekly"]) {
    if (fd.has(`has_${k}`)) patch[k] = fd.get(k) === "on";
  }
  if (fd.has("week_starts")) patch.week_starts = n("week_starts", 0);
  if (fd.has("publish_deadline")) patch.publish_deadline = String(fd.get("publish_deadline")).slice(0, 40);
  await supabase.from("planning_rules").upsert(patch, { onConflict: "location_id" });
  revalidatePath("/bezetting");
  revalidatePath("/instellingen");
}

export async function addException(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  const date = String(fd.get("date"));
  const shift_type_id = String(fd.get("shift_type_id"));
  const delta = Number(fd.get("delta")) || 0;
  if (!isISODate(date) || !shift_type_id) return;
  await supabase
    .from("staffing_exceptions")
    .upsert({ location_id: location.id, date, shift_type_id, delta, note: String(fd.get("note") || "").slice(0, 120) || null }, { onConflict: "date,shift_type_id" });
  revalidatePath("/bezetting");
}

export async function deleteException(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  await supabase.from("staffing_exceptions").delete().eq("id", String(fd.get("id"))).eq("location_id", location.id);
  revalidatePath("/bezetting");
}
