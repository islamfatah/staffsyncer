import { requireEmployee } from "@/lib/session";
import { monthDates, todayISO } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import type { ShiftType } from "@/lib/types";
import { SelfAvailability } from "./SelfAvailability";

export const metadata = { title: "Beschikbaarheid" };

export default async function AppBeschikbaarheid({ searchParams }: { searchParams: Promise<{ maand?: string }> }) {
  const { supabase, employee } = await requireEmployee();
  if (!employee) return <p className="p-5">Je account is nog niet gekoppeld aan een medewerker.</p>;
  const sp = await searchParams;
  const today = todayISO();
  const m = /^(\d{4})-(\d{2})$/.exec(sp.maand ?? "");
  const year = m ? Number(m[1]) : Number(today.slice(0, 4));
  const month0 = m ? Number(m[2]) - 1 : Number(today.slice(5, 7)) - 1;
  const days = monthDates(year, month0);
  const [s, w, d] = await Promise.all([
    supabase.from("shift_types").select("*").eq("location_id", employee.location_id).order("sort").order("start_time"),
    supabase.from("availability_weekly").select("*").eq("employee_id", employee.id),
    supabase.from("availability_dates").select("*").eq("employee_id", employee.id).gte("date", days[0]).lte("date", days[days.length - 1]),
  ]);
  const weekly: Record<string, WeeklyStatus> = Object.fromEntries((w.data ?? []).map((r) => [`${r.shift_type_id}:${r.weekday}`, r.status]));
  const dates: Record<string, DateStatus> = Object.fromEntries((d.data ?? []).map((r) => [r.date, r.status]));
  return (
    <div className="px-3 pt-6">
      <h1 className="px-1 pb-4 font-condensed text-[28px] font-extrabold tracking-tight">Beschikbaarheid</h1>
      <SelfAvailability employeeId={employee.id} shifts={(s.data ?? []) as ShiftType[]} weekly={weekly} dates={dates} year={year} month0={month0} />
    </div>
  );
}
