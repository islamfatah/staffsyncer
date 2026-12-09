"use client";
import { AvailabilityEditor } from "@/components/AvailabilityEditor";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import type { ShiftType } from "@/lib/types";
import { setDateSelf, setDaySelf } from "../../actions";

export function SelfAvailability(props: { employeeId: string; shifts: ShiftType[]; days: Record<number, WeeklyStatus>; dates: Record<string, DateStatus>; year: number; month0: number }) {
  return (
    <AvailabilityEditor
      key={`${props.year}-${props.month0}`}
      {...props}
      compact
      monthHref={(y, m0) => `/app/beschikbaarheid?maand=${y}-${String(m0 + 1).padStart(2, "0")}`}
      setDate={setDateSelf}
      setDay={setDaySelf}
      mode="days"
    />
  );
}
