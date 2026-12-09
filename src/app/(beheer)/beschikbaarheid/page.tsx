import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { AvailabilityView } from "./AvailabilityView";
import { requireAdmin } from "@/lib/session";
import { monthDates, todayISO } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import type { Employee, ShiftType } from "@/lib/types";

export const metadata = { title: "Beschikbaarheid" };

export default async function BeschikbaarheidPage({ searchParams }: { searchParams: Promise<{ emp?: string; maand?: string }> }) {
  const { supabase, location } = await requireAdmin();
  const sp = await searchParams;
  const [e, s] = await Promise.all([
    supabase.from("employees").select("*").eq("location_id", location.id).order("full_name"),
    supabase.from("shift_types").select("*").eq("location_id", location.id).order("sort").order("start_time"),
  ]);
  const employees = (e.data ?? []) as Employee[];
  const shifts = (s.data ?? []) as ShiftType[];
  const today = todayISO(location.timezone);
  const m = /^(\d{4})-(\d{2})$/.exec(sp.maand ?? "");
  const year = m ? Number(m[1]) : Number(today.slice(0, 4));
  const month0 = m ? Number(m[2]) - 1 : Number(today.slice(5, 7)) - 1;
  const current = employees.find((x) => x.id === sp.emp) ?? employees[0];

  let weekly: Record<string, WeeklyStatus> = {};
  let dates: Record<string, DateStatus> = {};
  let dayPrefs: Record<number, WeeklyStatus> = {};
  if (current) {
    const days = monthDates(year, month0);
    const [wq, dq, ayq] = await Promise.all([
      supabase.from("availability_weekly").select("*").eq("employee_id", current.id),
      supabase.from("availability_dates").select("*").eq("employee_id", current.id).gte("date", days[0]).lte("date", days[days.length - 1]),
      supabase.from("availability_days").select("*").eq("employee_id", current.id),
    ]);
    dayPrefs = Object.fromEntries((ayq.data ?? []).map((r) => [r.weekday, r.status]));
    weekly = Object.fromEntries((wq.data ?? []).map((r) => [`${r.shift_type_id}:${r.weekday}`, r.status]));
    dates = Object.fromEntries((dq.data ?? []).map((r) => [r.date, r.status]));
  }

  return (
    <div>
      <PageHeader eyebrow="Per medewerker · week en maand" title="Beschikbaarheid" />
      {!current ? (
        <div className="card p-8 text-center text-muted">Voeg eerst <Link href="/medewerkers" className="font-semibold text-brand-700 underline">medewerkers</Link> toe.</div>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <nav aria-label="Kies medewerker" className="card flex min-w-0 flex-[1_1_230px] flex-col gap-1 p-2.5">
            {employees.map((x) => (
              <Link key={x.id} href={`/beschikbaarheid?emp=${x.id}&maand=${year}-${String(month0 + 1).padStart(2, "0")}`} className={`flex min-h-12 items-center gap-2.5 rounded-[10px] px-2.5 text-sm font-semibold ${x.id === current.id ? "bg-ink text-white" : "text-ink hover:bg-[#F3F5F7]"}`}>
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: x.color }}>{x.full_name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</span>
                <span className="flex-1">{x.full_name}</span>
                <span className="text-[11px] opacity-80">{x.contract === "freelancer" ? "ZZP" : x.contract}</span>
              </Link>
            ))}
          </nav>
          <div className="min-w-0 flex-[999_1_640px]">
            <h2 className="mb-3 text-lg font-bold">{current.full_name}</h2>
            <AvailabilityView employeeId={current.id} shifts={shifts} weekly={weekly} days={dayPrefs} dates={dates} year={year} month0={month0} />
          </div>
        </div>
      )}
    </div>
  );
}
