import Link from "next/link";
import { PushToggle } from "@/components/PushToggle";
import { requireEmployee } from "@/lib/session";
import { DAY_SHORT, addDays, hhmm, isoWeekNumber, shiftHours, shortDate, todayISO, weekStartOf, weekdayIndex } from "@/lib/dates";
import type { Assignment, Employee, ShiftType } from "@/lib/types";

export const metadata = { title: "Mijn rooster" };

export default async function MijnRooster() {
  const { supabase, profile, employee } = await requireEmployee();
  const first = (profile?.full_name || employee?.full_name || "").split(" ")[0];

  if (!employee) {
    return (
      <Header first={first}>
        <div className="card mx-4 -mt-14 p-5 text-sm">Je account is nog niet gekoppeld aan een medewerker. Vraag je leidinggevende om je uit te nodigen.</div>
      </Header>
    );
  }

  const today = todayISO();
  const until = addDays(weekStartOf(today), 13);
  const [{ data: mine }, { data: shifts }] = await Promise.all([
    supabase.from("assignments").select("*").eq("employee_id", employee.id).eq("published", true).gte("date", today).lte("date", until).order("date"),
    supabase.from("shift_types").select("*").eq("location_id", employee.location_id),
  ]);
  const list = (mine ?? []) as Assignment[];
  const shiftById = new Map(((shifts ?? []) as ShiftType[]).map((s) => [s.id, s]));

  // colleagues on the same shifts
  const keys = list.map((a) => a.date);
  const { data: others } = keys.length
    ? await supabase.from("assignments").select("date, shift_type_id, employee_id").eq("published", true).in("date", keys).neq("employee_id", employee.id)
    : { data: [] };
  const otherIds = [...new Set((others ?? []).map((o) => o.employee_id))];
  const { data: colleagues } = otherIds.length ? await supabase.from("employees").select("id, full_name").in("id", otherIds) : { data: [] };
  const nameOf = new Map(((colleagues ?? []) as Pick<Employee, "id" | "full_name">[]).map((c) => [c.id, c.full_name.split(" ")[0]]));
  const withWho = (a: Assignment) =>
    (others ?? []).filter((o) => o.date === a.date && o.shift_type_id === a.shift_type_id).map((o) => nameOf.get(o.employee_id)).filter(Boolean).join(", ");

  const next = list[0];
  const thisWeek = list.filter((a) => a.date <= addDays(weekStartOf(today), 6));
  const hours = thisWeek.reduce((s, a) => { const sh = shiftById.get(a.shift_type_id); return s + (sh ? shiftHours(sh.start_time, sh.end_time) : 0); }, 0);
  const daysUntil = next ? Math.round((Date.parse(next.date) - Date.parse(today)) / 86400000) : 0;

  return (
    <Header first={first} week={`Week ${isoWeekNumber(today)}`}>
      <div className="relative mx-4 -mt-14 flex flex-col gap-2.5 rounded-[18px] bg-ink p-4 text-white">
        {next ? (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[1.5px] text-[#5EE8BF]">Volgende dienst</span>
              <span className="rounded-full bg-ink-700 px-2.5 py-0.5 text-xs">{daysUntil === 0 ? "vandaag" : daysUntil === 1 ? "morgen" : `over ${daysUntil} dagen`}</span>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="flex h-[62px] w-[58px] flex-none flex-col items-center justify-center rounded-xl bg-white text-ink">
                <span className="text-xs font-bold text-brand-700">{DAY_SHORT[weekdayIndex(next.date)].toUpperCase()}</span>
                <span className="font-condensed text-[28px] font-extrabold leading-none">{Number(next.date.slice(8))}</span>
              </div>
              <div>
                <div className="font-condensed text-[22px] font-bold tracking-tight leading-tight">{shiftById.get(next.shift_type_id)?.name} · {hhmm(shiftById.get(next.shift_type_id)?.start_time ?? "")} – {hhmm(shiftById.get(next.shift_type_id)?.end_time ?? "")}</div>
                <div className="text-sm text-[#A3ABB8]">{withWho(next) ? `Samen met ${withWho(next)}` : "Rooster gepubliceerd"}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="py-2 text-sm">Je hebt nog geen diensten in de komende twee weken. Zodra je leidinggevende het rooster publiceert, zie je het hier.</div>
        )}
      </div>

      <div className="flex flex-col gap-2.5 px-4 pt-5">
        <PushToggle variant="banner" />
        <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-bold">Komende diensten</h2><span className="text-sm font-bold text-brand-700">deze week {hours} u</span></div>
        {list.map((a) => {
          const sh = shiftById.get(a.shift_type_id);
          return (
            <div key={a.id} className="flex items-center gap-3 rounded-[14px] border border-line bg-white px-3 py-2.5">
              <div className="w-11 flex-none text-center"><div className="text-xs font-bold text-muted">{DAY_SHORT[weekdayIndex(a.date)].toUpperCase()}</div><div className="font-condensed text-2xl font-extrabold leading-none">{Number(a.date.slice(8))}</div></div>
              <span className="w-[5px] self-stretch rounded" style={{ background: sh?.color ?? "#00D49A" }} />
              <div className="min-w-0 flex-1"><div className="text-[15px] font-bold">{sh?.name} · {hhmm(sh?.start_time ?? "")} – {hhmm(sh?.end_time ?? "")}</div><div className="text-[13px] text-muted">{shortDate(a.date)}{withWho(a) ? ` · met ${withWho(a)}` : ""}</div></div>
            </div>
          );
        })}
        <Link href="/app/beschikbaarheid" className="mt-2 rounded-[14px] bg-brand-50 px-4 py-3 text-sm font-semibold text-ink">Vrij nodig of vakantie? Geef je beschikbaarheid door →</Link>
      </div>
    </Header>
  );
}

function Header({ first, week, children }: { first: string; week?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="relative overflow-hidden bg-brand px-5 pb-[74px] pt-7 text-ink">
        <div className="text-sm">{week}</div>
        <h1 className="font-condensed text-[30px] font-extrabold tracking-tight leading-none">Hoi {first || "daar"}</h1>
      </div>
      {children}
    </div>
  );
}
