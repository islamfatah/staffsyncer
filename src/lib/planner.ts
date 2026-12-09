// StaffSyncer planner: fills open shifts with a greedy, constraint-aware algorithm.
// Pure function, no database access, so it is easy to test.

import { DAY_SHORT, addDays, shiftHours, timeToMinutes, weekDates } from "./dates";

export type Level = "nieuw" | "junior" | "medior" | "senior" | "shiftleider";
export type Contract = "vast" | "flex" | "oproep" | "freelancer";
export type WeeklyStatus = "yes" | "maybe" | "no";
export type DateStatus = "unavailable" | "maybe" | "vacation";

export interface PlannerEmployee {
  id: string;
  name: string;
  level: Level;
  contract: Contract;
  maxHours: number | null;
  active: boolean;
}

export interface PlannerShift {
  id: string;
  name: string;
  start: string; // "HH:MM"
  end: string; // "HH:MM", end <= start means overnight
}

export interface PlannerRules {
  minRestHours: number;
  maxConsecutive: number;
  requireSenior: boolean;
  freelancersLast: boolean;
  allowFreelancers: boolean;
}

export interface PlannerAssignment {
  date: string;
  shiftId: string;
  employeeId: string;
}

export interface PlannerInput {
  weekStart: string;
  shifts: PlannerShift[];
  employees: PlannerEmployee[];
  /** key `${shiftId}:${weekday}` → number of people */
  requirements: Record<string, number>;
  /** key `${date}:${shiftId}` → extra (or fewer) people */
  exceptions: Record<string, number>;
  /** key `${employeeId}:${shiftId}:${weekday}`; missing = available */
  weekly: Record<string, WeeklyStatus>;
  /** key `${employeeId}:${date}` */
  dates: Record<string, DateStatus>;
  /** key `${employeeId}:${weekday}`: which days the employee says they can work; missing = available */
  days?: Record<string, WeeklyStatus>;
  existing: PlannerAssignment[];
  rules: PlannerRules;
}

export interface PlannedAssignment extends PlannerAssignment {
  reason: string;
}

export interface PlannerResult {
  added: PlannedAssignment[];
  unfilled: { date: string; shiftId: string; missing: number }[];
  notes: string[];
}

const SENIOR: Level[] = ["senior", "shiftleider"];
const CONTRACT_LABEL: Record<Contract, string> = { vast: "vast", flex: "flex", oproep: "oproep", freelancer: "ZZP" };

interface Interval {
  start: number;
  end: number;
  day: number;
}

export function planWeek(input: PlannerInput): PlannerResult {
  const { shifts, rules } = input;
  const days = weekDates(input.weekStart);
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const employees = input.employees.filter(
    (e) => e.active && (rules.allowFreelancers || e.contract !== "freelancer"),
  );

  // Working state
  const all: PlannerAssignment[] = [...input.existing];
  const added: PlannedAssignment[] = [];

  const intervalOf = (date: string, shiftId: string): Interval | null => {
    const s = shiftById.get(shiftId);
    const day = days.indexOf(date);
    if (!s || day < 0) return null;
    const start = day * 1440 + timeToMinutes(s.start);
    const end = start + shiftHours(s.start, s.end) * 60;
    return { start, end, day };
  };

  const hoursOf = (empId: string) =>
    all
      .filter((a) => a.employeeId === empId)
      .reduce((sum, a) => {
        const s = shiftById.get(a.shiftId);
        return sum + (s ? shiftHours(s.start, s.end) : 0);
      }, 0);

  const onSlot = (date: string, shiftId: string) => all.filter((a) => a.date === date && a.shiftId === shiftId);

  // Slots with their required count
  type Slot = { date: string; day: number; shiftId: string; need: number; impossible: boolean };
  const slots: Slot[] = [];
  days.forEach((date, day) => {
    for (const s of shifts) {
      const required = Math.max(0, (input.requirements[`${s.id}:${day}`] ?? 0) + (input.exceptions[`${date}:${s.id}`] ?? 0));
      const have = onSlot(date, s.id).length;
      slots.push({ date, day, shiftId: s.id, need: Math.max(0, required - have), impossible: false });
    }
  });

  const feasible = (e: PlannerEmployee, slot: Slot): { ok: boolean; maybe: boolean } => {
    const dateStatus = input.dates[`${e.id}:${slot.date}`];
    if (dateStatus === "unavailable" || dateStatus === "vacation") return { ok: false, maybe: false };
    const dayPref = input.days?.[`${e.id}:${slot.day}`] ?? "yes";
    if (dayPref === "no") return { ok: false, maybe: false };
    const weekly = input.weekly[`${e.id}:${slot.shiftId}:${slot.day}`] ?? "yes";
    if (weekly === "no") return { ok: false, maybe: false };

    const iv = intervalOf(slot.date, slot.shiftId)!;
    const mine = all.filter((a) => a.employeeId === e.id);
    // one shift per day, enough rest, no overlap
    for (const a of mine) {
      const other = intervalOf(a.date, a.shiftId);
      if (!other) continue;
      if (other.day === iv.day) return { ok: false, maybe: false };
      const gap = other.start >= iv.end ? other.start - iv.end : iv.start - other.end;
      if (gap < rules.minRestHours * 60) return { ok: false, maybe: false };
    }
    // contract hours
    const s = shiftById.get(slot.shiftId)!;
    if (e.maxHours != null && hoursOf(e.id) + shiftHours(s.start, s.end) > e.maxHours) return { ok: false, maybe: false };
    // consecutive days
    const worked = new Set(mine.map((a) => days.indexOf(a.date)));
    worked.add(slot.day);
    let run = 1;
    for (let d = slot.day - 1; d >= 0 && worked.has(d); d--) run++;
    for (let d = slot.day + 1; d < 7 && worked.has(d); d++) run++;
    if (run > rules.maxConsecutive) return { ok: false, maybe: false };

    return { ok: true, maybe: weekly === "maybe" || dayPref === "maybe" || dateStatus === "maybe" };
  };

  const score = (e: PlannerEmployee, slot: Slot, maybe: boolean): number => {
    let sc = 0;
    sc += { vast: 0, flex: 1, oproep: 1.5, freelancer: rules.freelancersLast ? 10 : 2 }[e.contract];
    if (maybe) sc += 4;
    const target = e.maxHours ?? 40;
    sc += (hoursOf(e.id) / Math.max(target, 1)) * 3;
    if (e.level === "nieuw") sc += 1;
    if (rules.requireSenior) {
      const hasSenior = onSlot(slot.date, slot.shiftId).some((a) => {
        const emp = input.employees.find((x) => x.id === a.employeeId);
        return emp && SENIOR.includes(emp.level);
      });
      if (!hasSenior) sc += SENIOR.includes(e.level) ? -3 : slot.need === 1 ? 8 : 2;
    }
    return sc;
  };

  // Greedy: always fill the slot with the fewest options first.
  for (let guard = 0; guard < 2000; guard++) {
    const open = slots.filter((s) => s.need > 0 && !s.impossible);
    if (!open.length) break;
    let best: { slot: Slot; cands: { e: PlannerEmployee; maybe: boolean }[] } | null = null;
    for (const slot of open) {
      const taken = new Set(onSlot(slot.date, slot.shiftId).map((a) => a.employeeId));
      const cands = employees
        .filter((e) => !taken.has(e.id))
        .map((e) => ({ e, ...feasible(e, slot) }))
        .filter((c) => c.ok)
        .map((c) => ({ e: c.e, maybe: c.maybe }));
      if (!best || cands.length < best.cands.length) best = { slot, cands };
      if (cands.length === 0) break;
    }
    if (!best) break;
    if (best.cands.length === 0) {
      best.slot.impossible = true;
      continue;
    }
    const slot = best.slot;
    const choice = best.cands
      .map((c) => ({ ...c, sc: score(c.e, slot, c.maybe) }))
      .sort((a, b) => a.sc - b.sc || a.e.name.localeCompare(b.e.name))[0];

    const a: PlannerAssignment = { date: slot.date, shiftId: slot.shiftId, employeeId: choice.e.id };
    all.push(a);
    const shiftName = shiftById.get(slot.shiftId)!.name.toLowerCase();
    let reason = `${choice.e.name} (${CONTRACT_LABEL[choice.e.contract]}) op ${DAY_SHORT[slot.day].toLowerCase()} ${shiftName}`;
    if (choice.e.contract === "freelancer") reason += ": geen vaste of flexkracht beschikbaar";
    else if (choice.maybe) reason += ": gaf 'liever niet' aan, maar er was geen andere optie";
    added.push({ ...a, reason });
    slot.need -= 1;
  }

  const unfilled = slots
    .filter((s) => s.need > 0)
    .map((s) => ({ date: s.date, shiftId: s.shiftId, missing: s.need }));

  // Notes for the manager
  const notes: string[] = [];
  for (const r of added) if (r.reason.includes(":")) notes.push(r.reason);
  for (const e of employees) {
    if (e.maxHours && e.maxHours > 0) {
      const h = hoursOf(e.id);
      if (h >= e.maxHours * 0.9 && added.some((a) => a.employeeId === e.id)) {
        notes.push(`${e.name} zit op ${h} van ${e.maxHours} contracturen`);
      }
    }
  }
  if (rules.requireSenior) {
    days.forEach((date, day) => {
      for (const s of shifts) {
        const people = onSlot(date, s.id);
        if (!people.length) continue;
        const ok = people.some((a) => {
          const emp = input.employees.find((x) => x.id === a.employeeId);
          return emp && SENIOR.includes(emp.level);
        });
        if (!ok) notes.push(`Geen senior of shiftleider bij ${DAY_SHORT[day].toLowerCase()} ${s.name.toLowerCase()}`);
      }
    });
  }
  for (const u of unfilled) {
    const day = days.indexOf(u.date);
    notes.push(`Niet gelukt: ${u.missing} plek(ken) op ${DAY_SHORT[day].toLowerCase()} ${shiftById.get(u.shiftId)?.name.toLowerCase()}, niemand beschikbaar`);
  }

  return { added, unfilled, notes };
}

export function nextDay(d: string) {
  return addDays(d, 1);
}
