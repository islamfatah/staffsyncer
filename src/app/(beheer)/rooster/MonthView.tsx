import Link from "next/link";
import { DAY_SHORT } from "@/lib/dates";

export interface MonthDay {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  shifts: { id: string; name: string; color: string; need: number; people: { name: string; freelancer: boolean; published: boolean }[] }[];
}

export function MonthView({ days }: { days: MonthDay[] }) {
  return (
    <section aria-label="Maandrooster" className="card overflow-hidden">
      <div className="flex flex-wrap gap-4 border-b border-line px-4 py-3 text-[13px] text-muted">
        <span>Klik op een dag om hem te bekijken of aan te passen.</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-warn-50 ring-1 ring-warn" />Te weinig mensen</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Nog niet gepubliceerd</span>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[880px] grid-cols-7">
          {DAY_SHORT.map((d) => (
            <div key={d} className="bg-ink px-3 py-2.5 font-condensed text-lg font-bold text-white">{d}</div>
          ))}
          {days.map((day) => {
            const unpublished = day.shifts.some((s) => s.people.some((p) => !p.published));
            return (
              <Link
                key={day.date}
                href={`/rooster?weergave=dag&datum=${day.date}`}
                className={`group flex min-h-[132px] flex-col gap-1 border-l border-t border-line p-2 transition hover:bg-brand-25 ${day.inMonth ? "bg-white" : "bg-[#F7F8F9] opacity-60"}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-sm font-extrabold ${day.isToday ? "bg-brand text-ink" : "text-ink"}`}>
                    {Number(day.date.slice(8))}
                  </span>
                  {unpublished && <span className="h-2 w-2 rounded-full bg-warn" title="Nog niet gepubliceerd" />}
                </div>
                {day.shifts.map((s) => {
                  if (s.need === 0 && s.people.length === 0) return null;
                  const short = s.people.length < s.need;
                  return (
                    <div key={s.id} className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] leading-tight ${short ? "bg-warn-50 text-warn-700 ring-1 ring-[#F5C99B]" : "bg-[#F3F5F7] text-ink"}`}>
                      <span className="h-2 w-2 flex-none rounded-full" style={{ background: s.color, outline: s.color === "#0A0F1A" ? undefined : "1px solid rgba(0,0,0,.08)" }} />
                      <span className="min-w-0 flex-1 truncate">
                        <strong>{s.name}</strong> {s.people.length ? s.people.map((p) => p.name + (p.freelancer ? "*" : "")).join(", ") : "—"}
                      </span>
                      <span className="flex-none font-bold">{s.people.length}/{s.need}</span>
                    </div>
                  );
                })}
              </Link>
            );
          })}
        </div>
      </div>
      <p className="border-t border-line px-4 py-2.5 text-xs text-muted">* = freelancer</p>
    </section>
  );
}
