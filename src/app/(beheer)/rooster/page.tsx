import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { requireAdmin } from "@/lib/session";
import { loadWeek, requiredFor, type WeekData } from "@/lib/roster";
import { DAY_LONG, MONTHS_LONG, addDays, isISODate, shiftHours, shortDate, todayISO, weekLabel, weekStartOf, weekdayIndex } from "@/lib/dates";
import { RosterGrid, type GridCell } from "./RosterGrid";
import { MonthView, type MonthDay } from "./MonthView";
import { AiChat } from "@/components/AiChat";

export const metadata = { title: "Rooster" };

type View = "dag" | "week" | "maand";

export default async function RoosterPage({ searchParams }: { searchParams: Promise<{ week?: string; datum?: string; weergave?: string }> }) {
  const { supabase, location } = await requireAdmin();
  const sp = await searchParams;
  const view: View = sp.weergave === "dag" || sp.weergave === "maand" ? sp.weergave : "week";
  const today = todayISO(location.timezone);
  const date = isISODate(sp.datum) ? sp.datum : isISODate(sp.week) ? sp.week : today;
  const weekStart = weekStartOf(date);

  // Which dates to load
  let rangeStart: string;
  let numDays: number;
  let monthFirst = "";
  if (view === "dag") {
    rangeStart = date;
    numDays = 1;
  } else if (view === "week") {
    rangeStart = weekStart;
    numDays = 7;
  } else {
    monthFirst = date.slice(0, 8) + "01";
    const y = Number(date.slice(0, 4));
    const m = Number(date.slice(5, 7));
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    rangeStart = weekStartOf(monthFirst);
    const rangeEnd = addDays(weekStartOf(last), 6);
    numDays = Math.round((Date.parse(rangeEnd) - Date.parse(rangeStart)) / 86400000) + 1;
  }
  const w = await loadWeek(supabase, location.id, rangeStart, numDays);
  const days = Array.from({ length: numDays }, (_, i) => addDays(rangeStart, i));
  const empById = new Map(w.employees.map((e) => [e.id, e]));

  const rows = buildRows(w, days, empById);
  const statDays = view === "maand" ? days.filter((d) => d.startsWith(monthFirst.slice(0, 7))) : days;
  const cellsAll = rows.flatMap((r) => r.cells.filter((c) => statDays.includes(c.date)).map((c) => ({ c, s: r.shift })));
  const required = cellsAll.reduce((t, { c }) => t + c.need, 0);
  const filled = cellsAll.reduce((t, { c }) => t + Math.min(c.people.length, c.need), 0);
  const hours = cellsAll.reduce((t, { c, s }) => t + c.people.length * shiftHours(s.start_time, s.end_time), 0);
  const freelance = cellsAll.reduce((t, { c }) => t + c.people.filter((p) => p.freelancer).length, 0);
  const unpublished = w.assignments.filter((a) => !a.published && statDays.includes(a.date)).length;
  const open = Math.max(0, required - filled);

  const busy: Record<string, string[]> = {};
  for (const a of w.assignments) (busy[a.date] ??= []).push(a.employee_id);
  const employees = w.employees.filter((e) => e.active).map((e) => ({ id: e.id, name: e.full_name, contract: e.contract, level: e.level }));

  // Navigation
  const href = (v: View, d: string) => `/rooster?weergave=${v}&datum=${d}`;
  let prev: string, next: string, eyebrow: string;
  if (view === "dag") {
    prev = addDays(date, -1);
    next = addDays(date, 1);
    eyebrow = `${DAY_LONG[weekdayIndex(date)]} ${shortDate(date)} ${date.slice(0, 4)}`;
  } else if (view === "week") {
    prev = addDays(weekStart, -7);
    next = addDays(weekStart, 7);
    eyebrow = weekLabel(weekStart);
  } else {
    const y = Number(date.slice(0, 4));
    const m0 = Number(date.slice(5, 7)) - 1;
    prev = new Date(Date.UTC(m0 === 0 ? y - 1 : y, m0 === 0 ? 11 : m0 - 1, 1)).toISOString().slice(0, 10);
    next = new Date(Date.UTC(m0 === 11 ? y + 1 : y, m0 === 11 ? 0 : m0 + 1, 1)).toISOString().slice(0, 10);
    eyebrow = `${MONTHS_LONG[m0]} ${y}`;
  }
  const title = view === "dag" ? "Dagrooster" : view === "week" ? "Weekrooster" : "Maandrooster";

  const monthDays: MonthDay[] =
    view === "maand"
      ? days.map((d) => ({
          date: d,
          inMonth: d.startsWith(monthFirst.slice(0, 7)),
          isToday: d === today,
          shifts: rows.map((r) => {
            const c = r.cells.find((x) => x.date === d)!;
            return { id: r.shift.id, name: r.shift.name, color: r.shift.color, need: c.need, people: c.people.map((p) => ({ name: p.name, freelancer: p.freelancer, published: p.published })) };
          }),
        }))
      : [];

  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title}>
        <div role="tablist" aria-label="Weergave" className="flex gap-1 rounded-xl border border-line bg-white p-1">
          {(["dag", "week", "maand"] as const).map((v) => (
            <Link key={v} role="tab" aria-selected={view === v} href={href(v, date)} className={`min-h-10 rounded-[9px] px-4 py-2 text-sm font-bold capitalize ${view === v ? "bg-ink text-white" : "text-ink hover:bg-[#F0F2F5]"}`}>
              {v}
            </Link>
          ))}
        </div>
        <Link href={href(view, prev)} aria-label="Vorige" className="btn border border-[#D5D9E0] bg-white px-3"><IconChevronLeft /></Link>
        <Link href={href(view, today)} className="btn border border-[#D5D9E0] bg-white px-3.5 text-sm">Vandaag</Link>
        <Link href={href(view, next)} aria-label="Volgende" className="btn border border-[#D5D9E0] bg-white px-3"><IconChevronRight /></Link>
      </PageHeader>

      <section aria-label="Overzicht" className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <Stat label="Diensten bezet" value={`${filled}`} suffix={`/ ${required}`} />
        <Stat label="Open diensten" value={`${open}`} warn={open > 0} />
        <Stat label="Uren gepland" value={`${hours}`} suffix="u" />
        <Stat label="Niet gepubliceerd" value={`${unpublished}`} suffix="diensten" />
      </section>

      {w.shifts.length === 0 || w.employees.length === 0 ? (
        <div className="card p-8 text-center">
          <h2 className="text-xl font-bold">Nog even instellen</h2>
          <p className="mt-2 text-muted">
            Voeg eerst je <Link className="font-semibold text-brand-700 underline" href="/medewerkers">medewerkers</Link> toe en controleer je{" "}
            <Link className="font-semibold text-brand-700 underline" href="/bezetting">diensten &amp; bezetting</Link>.
          </p>
        </div>
      ) : view === "maand" ? (
        <MonthView days={monthDays} />
      ) : (
        <RosterGrid weekStart={weekStart} days={days} rows={rows} employees={employees} busy={busy} unpublished={view === "dag" ? w.assignments.filter((a) => !a.published).length : unpublished} freelance={freelance} />
      )}
      <AiChat weekStart={weekStart} />
    </div>
  );
}

function buildRows(w: WeekData, days: string[], empById: Map<string, WeekData["employees"][number]>) {
  return w.shifts.map((s) => ({
    shift: s,
    cells: days.map((date): GridCell => {
      const need = requiredFor(w, date, weekdayIndex(date), s.id);
      const people = w.assignments
        .filter((a) => a.date === date && a.shift_type_id === s.id)
        .map((a) => {
          const e = empById.get(a.employee_id);
          return {
            id: a.id,
            employeeId: a.employee_id,
            name: e?.full_name.split(" ")[0] ?? "?",
            initials: (e?.full_name ?? "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase(),
            color: e?.color ?? "#0A0F1A",
            freelancer: e?.contract === "freelancer",
            ai: a.source === "ai",
            published: a.published,
          };
        });
      return { date, need, people };
    }),
  }));
}

function Stat({ label, value, suffix, warn }: { label: string; value: string; suffix?: string; warn?: boolean }) {
  return (
    <div className="card px-4 py-3.5">
      <div className="text-[13px] font-semibold text-muted">{label}</div>
      <div className={`font-condensed text-[34px] font-bold ${warn ? "text-warn" : "text-ink"}`}>
        {value} {suffix && <span className="text-xl text-muted">{suffix}</span>}
      </div>
    </div>
  );
}

