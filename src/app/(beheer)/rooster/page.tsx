import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { requireAdmin } from "@/lib/session";
import { loadWeek, requiredFor } from "@/lib/roster";
import { addDays, isISODate, shiftHours, todayISO, weekDates, weekLabel, weekStartOf } from "@/lib/dates";
import { RosterGrid, type GridCell } from "./RosterGrid";
import { AiChat } from "@/components/AiChat";

export const metadata = { title: "Rooster" };

export default async function RoosterPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { supabase, location } = await requireAdmin();
  const sp = await searchParams;
  const weekStart = weekStartOf(isISODate(sp.week) ? sp.week : todayISO(location.timezone));
  const w = await loadWeek(supabase, location.id, weekStart);
  const days = weekDates(weekStart);
  const empById = new Map(w.employees.map((e) => [e.id, e]));

  const rows = w.shifts.map((s) => ({
    shift: s,
    cells: days.map((date, day): GridCell => {
      const need = requiredFor(w, date, day, s.id);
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
  const cellsAll = rows.flatMap((r) => r.cells.map((c) => ({ c, s: r.shift })));
  const required = cellsAll.reduce((t, { c }) => t + c.need, 0);
  const filled = cellsAll.reduce((t, { c }) => t + Math.min(c.people.length, c.need), 0);
  const hours = cellsAll.reduce((t, { c, s }) => t + c.people.length * shiftHours(s.start_time, s.end_time), 0);
  const freelance = cellsAll.reduce((t, { c }) => t + c.people.filter((p) => p.freelancer).length, 0);
  const unpublished = w.assignments.filter((a) => !a.published).length;
  const open = Math.max(0, required - filled);

  // Who is busy on which day (one shift per day)
  const busy: Record<string, string[]> = {};
  for (const a of w.assignments) (busy[a.date] ??= []).push(a.employee_id);
  const employees = w.employees.filter((e) => e.active).map((e) => ({ id: e.id, name: e.full_name, contract: e.contract, level: e.level }));

  return (
    <div>
      <PageHeader eyebrow={weekLabel(weekStart)} title="Weekrooster">
        <Link href={`/rooster?week=${addDays(weekStart, -7)}`} aria-label="Vorige week" className="btn border border-[#D5D9E0] bg-white px-3"><IconChevronLeft /></Link>
        <Link href={`/rooster?week=${addDays(weekStart, 7)}`} aria-label="Volgende week" className="btn border border-[#D5D9E0] bg-white px-3"><IconChevronRight /></Link>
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
      ) : (
        <RosterGrid weekStart={weekStart} days={days} rows={rows} employees={employees} busy={busy} unpublished={unpublished} freelance={freelance} />
      )}
      <AiChat weekStart={weekStart} />
    </div>
  );
}

function Stat({ label, value, suffix, warn }: { label: string; value: string; suffix?: string; warn?: boolean }) {
  return (
    <div className="card px-4 py-3.5">
      <div className="text-[13px] font-semibold text-muted">{label}</div>
      <div className={`font-condensed text-[30px] font-bold tracking-tight ${warn ? "text-warn" : "text-ink"}`}>
        {value} {suffix && <span className="text-xl text-muted">{suffix}</span>}
      </div>
    </div>
  );
}
