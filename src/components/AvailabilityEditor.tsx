"use client";
import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { DAY_SHORT, MONTHS_LONG, hhmm, monthDates, weekdayIndex } from "@/lib/dates";
import type { DateStatus, WeeklyStatus } from "@/lib/planner";
import type { ShiftType } from "@/lib/types";

type SetWeekly = (employeeId: string, shiftId: string, weekday: number, status: WeeklyStatus) => Promise<{ error?: string }>;
type SetDate = (employeeId: string, date: string, status: DateStatus | null) => Promise<{ error?: string }>;

const W: Record<WeeklyStatus, { text: string; cls: string; label: string }> = {
  yes: { text: "Ja", cls: "bg-ink text-white", label: "Beschikbaar" },
  maybe: { text: "Liever niet", cls: "bg-[#D3D8DF] text-ink", label: "Liever niet" },
  no: { text: "Nee", cls: "bg-white text-warn-700 border-[1.5px] border-warn", label: "Niet beschikbaar" },
};
const NEXT_W: Record<WeeklyStatus, WeeklyStatus> = { yes: "maybe", maybe: "no", no: "yes" };
const NEXT_D: Record<string, DateStatus | null> = { none: "unavailable", unavailable: "vacation", vacation: "maybe", maybe: null };
const D: Record<DateStatus, { cls: string; note: string }> = {
  unavailable: { cls: "bg-white border-[1.5px] border-warn text-warn-700", note: "Niet" },
  vacation: { cls: "bg-brand text-ink", note: "Vakantie" },
  maybe: { cls: "bg-[#D3D8DF] text-ink", note: "Liever niet" },
};

export function AvailabilityEditor({
  employeeId,
  shifts,
  weekly,
  dates,
  year,
  month0,
  monthHref,
  setWeekly,
  setDate,
  compact = false,
}: {
  employeeId: string;
  shifts: ShiftType[];
  weekly: Record<string, WeeklyStatus>;
  dates: Record<string, DateStatus>;
  year: number;
  month0: number;
  monthHref: (y: number, m0: number) => string;
  setWeekly: SetWeekly;
  setDate: SetDate;
  compact?: boolean;
}) {
  const [, start] = useTransition();
  const [w, patchW] = useOptimistic(weekly, (s, p: { k: string; v: WeeklyStatus }) => ({ ...s, [p.k]: p.v }));
  const [d, patchD] = useOptimistic(dates, (s, p: { k: string; v: DateStatus | null }) => {
    const n = { ...s };
    if (p.v) n[p.k] = p.v;
    else delete n[p.k];
    return n;
  });

  const days = monthDates(year, month0);
  const lead = weekdayIndex(days[0]);
  const prev = month0 === 0 ? [year - 1, 11] : [year, month0 - 1];
  const next = month0 === 11 ? [year + 1, 0] : [year, month0 + 1];

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Vaste week" className="card overflow-hidden">
        <div className="border-b border-line px-4 py-4">
          <h2 className="text-lg font-bold">Vaste week</h2>
          <div className="text-[13px] text-muted">Tik op een vak om te wisselen: ja → liever niet → nee</div>
        </div>
        <div className="overflow-x-auto">
          <div className={`grid gap-1.5 p-4 ${compact ? "min-w-[340px]" : "min-w-[640px]"}`} style={{ gridTemplateColumns: `${compact ? 70 : 140}px repeat(7, minmax(0, 1fr))` }}>
            <div />
            {DAY_SHORT.map((x) => <div key={x} className="text-center font-condensed text-lg font-bold">{x}</div>)}
            {shifts.map((s) => (
              <div key={s.id} className="contents">
                <div className="flex flex-col justify-center text-sm"><strong>{s.name}</strong>{!compact && <span className="text-xs text-muted">{hhmm(s.start_time)} – {hhmm(s.end_time)}</span>}</div>
                {DAY_SHORT.map((x, i) => {
                  const k = `${s.id}:${i}`;
                  const st = w[k] ?? "yes";
                  return (
                    <button
                      key={k}
                      aria-label={`${s.name} ${x}: ${W[st].label}`}
                      onClick={() =>
                        start(async () => {
                          patchW({ k, v: NEXT_W[st] });
                          await setWeekly(employeeId, s.id, i, NEXT_W[st]);
                        })
                      }
                      className={`h-11 rounded-[9px] text-[11px] font-bold sm:text-xs ${W[st].cls}`}
                    >
                      {compact && st === "maybe" ? "?" : W[st].text}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Maand" className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold capitalize">{MONTHS_LONG[month0]} {year}</h2>
          <div className="flex gap-1.5">
            <Link href={monthHref(prev[0], prev[1])} className="btn border border-[#D5D9E0] bg-white px-3 text-sm">‹ Vorige</Link>
            <Link href={monthHref(next[0], next[1])} className="btn border border-[#D5D9E0] bg-white px-3 text-sm">Volgende ›</Link>
          </div>
        </div>
        <p className="mb-3 text-[13px] text-muted">Tik op een dag: niet beschikbaar → vakantie → liever niet → weer normaal.</p>
        <div className="grid grid-cols-7 gap-1.5">
          {DAY_SHORT.map((x) => <div key={x} className="pb-0.5 text-center text-xs font-bold text-muted">{x}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={"l" + i} />)}
          {days.map((date) => {
            const st = d[date];
            return (
              <button
                key={date}
                onClick={() =>
                  start(async () => {
                    const nv = NEXT_D[st ?? "none"];
                    patchD({ k: date, v: nv });
                    await setDate(employeeId, date, nv);
                  })
                }
                className={`flex min-h-[54px] flex-col justify-between rounded-[10px] p-1.5 text-left ${st ? D[st].cls : "border border-line bg-[#F3F5F7] text-ink"}`}
              >
                <span className="font-condensed text-lg font-bold">{Number(date.slice(8))}</span>
                <span className="text-[10px] font-semibold sm:text-[11px]">{st ? D[st].note : ""}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
