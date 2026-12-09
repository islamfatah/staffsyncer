"use client";
import { AvailabilityEditor } from "@/components/AvailabilityEditor";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import type { ShiftType } from "@/lib/types";
import { setDateAdmin, setDayAdmin, setWeeklyAdmin } from "./actions";

export function AvailabilityView(props: { employeeId: string; shifts: ShiftType[]; weekly: Record<string, WeeklyStatus>; days: Record<number, WeeklyStatus>; dates: Record<string, DateStatus>; year: number; month0: number }) {
  return (
    <AvailabilityEditor
      key={props.employeeId + props.year + props.month0}
      {...props}
      monthHref={(y, m0) => `/beschikbaarheid?emp=${props.employeeId}&maand=${y}-${String(m0 + 1).padStart(2, "0")}`}
      setWeekly={setWeeklyAdmin}
      setDate={setDateAdmin}
      setDay={setDayAdmin}
      mode="both"
    />
  );
}
