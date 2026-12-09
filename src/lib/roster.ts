import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, hhmm } from "./dates";
import { planWeek, type PlannerInput, type PlannerResult } from "./planner";
import type {
  Assignment,
  DateAvailability,
  Employee,
  PlanningRules,
  Requirement,
  ShiftType,
  StaffingException,
  WeeklyAvailability,
} from "./types";

export interface WeekData {
  weekStart: string;
  shifts: ShiftType[];
  employees: Employee[];
  requirements: Requirement[];
  exceptions: StaffingException[];
  assignments: Assignment[];
  weekly: WeeklyAvailability[];
  days: { employee_id: string; weekday: number; status: "yes" | "maybe" | "no" }[];
  dates: DateAvailability[];
  rules: PlanningRules | null;
}

export async function loadWeek(supabase: SupabaseClient, locationId: string, weekStart: string, numDays = 7): Promise<WeekData> {
  const weekEnd = addDays(weekStart, numDays - 1);
  const [shifts, employees, requirements, exceptions, assignments, rules] = await Promise.all([
    supabase.from("shift_types").select("*").eq("location_id", locationId).order("sort").order("start_time"),
    supabase.from("employees").select("*").eq("location_id", locationId).order("full_name"),
    supabase.from("staffing_requirements").select("shift_type_id, weekday, required").eq("location_id", locationId),
    supabase.from("staffing_exceptions").select("*").eq("location_id", locationId).gte("date", weekStart).lte("date", weekEnd),
    supabase.from("assignments").select("*").eq("location_id", locationId).gte("date", weekStart).lte("date", weekEnd),
    supabase.from("planning_rules").select("*").eq("location_id", locationId).maybeSingle(),
  ]);
  const empIds = (employees.data ?? []).map((e) => e.id);
  const [weekly, dates, days] = empIds.length
    ? await Promise.all([
        supabase.from("availability_weekly").select("*").in("employee_id", empIds),
        supabase.from("availability_dates").select("*").in("employee_id", empIds).gte("date", weekStart).lte("date", weekEnd),
        supabase.from("availability_days").select("*").in("employee_id", empIds),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return {
    weekStart,
    shifts: (shifts.data ?? []) as ShiftType[],
    employees: (employees.data ?? []) as Employee[],
    requirements: (requirements.data ?? []) as Requirement[],
    exceptions: (exceptions.data ?? []) as StaffingException[],
    assignments: (assignments.data ?? []) as Assignment[],
    weekly: (weekly.data ?? []) as WeeklyAvailability[],
    days: (days.data ?? []) as WeekData["days"],
    dates: (dates.data ?? []) as DateAvailability[],
    rules: (rules.data ?? null) as PlanningRules | null,
  };
}

export function toPlannerInput(w: WeekData): PlannerInput {
  const requirements: Record<string, number> = {};
  for (const r of w.requirements) requirements[`${r.shift_type_id}:${r.weekday}`] = r.required;
  const exceptions: Record<string, number> = {};
  for (const x of w.exceptions) exceptions[`${x.date}:${x.shift_type_id}`] = x.delta;
  const weekly: PlannerInput["weekly"] = {};
  for (const a of w.weekly) weekly[`${a.employee_id}:${a.shift_type_id}:${a.weekday}`] = a.status;
  const days: NonNullable<PlannerInput["days"]> = {};
  for (const d of w.days) days[`${d.employee_id}:${d.weekday}`] = d.status;
  const dates: PlannerInput["dates"] = {};
  for (const d of w.dates) dates[`${d.employee_id}:${d.date}`] = d.status;
  const r = w.rules;
  return {
    weekStart: w.weekStart,
    shifts: w.shifts.map((s) => ({ id: s.id, name: s.name, start: hhmm(s.start_time), end: hhmm(s.end_time) })),
    employees: w.employees.map((e) => ({
      id: e.id,
      name: e.full_name.split(" ")[0],
      level: e.level,
      contract: e.contract,
      maxHours: e.max_hours,
      active: e.active,
    })),
    requirements,
    exceptions,
    weekly,
    dates,
    days,
    existing: w.assignments.map((a) => ({ date: a.date, shiftId: a.shift_type_id, employeeId: a.employee_id })),
    rules: {
      minRestHours: r?.min_rest_hours ?? 11,
      maxConsecutive: r?.max_consecutive ?? 5,
      requireSenior: r?.require_senior ?? true,
      freelancersLast: r?.freelancers_last ?? true,
      allowFreelancers: r?.allow_freelancers ?? true,
    },
  };
}

/** Runs the planner for a week and stores the new assignments (source = ai, not published). */
export async function fillWeek(
  supabase: SupabaseClient,
  locationId: string,
  weekStart: string,
): Promise<PlannerResult & { error?: string }> {
  const week = await loadWeek(supabase, locationId, weekStart);
  const result = planWeek(toPlannerInput(week));
  if (result.added.length) {
    const { error } = await supabase.from("assignments").insert(
      result.added.map((a) => ({
        location_id: locationId,
        date: a.date,
        shift_type_id: a.shiftId,
        employee_id: a.employeeId,
        source: "ai",
        published: false,
      })),
    );
    if (error) return { ...result, error: error.message };
  }
  return result;
}

export function requiredFor(w: WeekData, date: string, weekday: number, shiftId: string): number {
  const base = w.requirements.find((r) => r.shift_type_id === shiftId && r.weekday === weekday)?.required ?? 0;
  const extra = w.exceptions.find((x) => x.date === date && x.shift_type_id === shiftId)?.delta ?? 0;
  return Math.max(0, base + extra);
}
