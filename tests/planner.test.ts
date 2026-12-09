import { planWeek, type PlannerInput } from "../src/lib/planner";
import assert from "node:assert";

const shifts = [
  { id: "v", name: "Vroeg", start: "06:00", end: "14:00" },
  { id: "l", name: "Laat", start: "14:00", end: "22:00" },
  { id: "n", name: "Nacht", start: "22:00", end: "06:00" },
];
const emp = (id: string, level: any, contract: any, maxHours: number | null) => ({ id, name: id, level, contract, maxHours, active: true });
const employees = [
  emp("Mehmet", "shiftleider", "vast", 38), emp("Sanne", "senior", "vast", 32), emp("Priya", "senior", "vast", 36),
  emp("Fatima", "medior", "vast", 24), emp("Daan", "medior", "oproep", 24), emp("Lisa", "junior", "flex", 40),
  emp("Noah", "junior", "flex", 24), emp("Kevin", "senior", "freelancer", null), emp("Tom", "medior", "freelancer", null),
];
const requirements: Record<string, number> = {};
for (let d = 0; d < 7; d++) { requirements[`v:${d}`] = 2; requirements[`l:${d}`] = 2; requirements[`n:${d}`] = 1; }
const input: PlannerInput = {
  weekStart: "2026-12-14", shifts, employees, requirements, exceptions: { "2026-12-18:l": 1 },
  weekly: { "Lisa:v:4": "no" }, days: { "Noah:2": "no" }, dates: { "Sanne:2026-12-16": "vacation" },
  existing: [{ date: "2026-12-14", shiftId: "v", employeeId: "Sanne" }],
  rules: { minRestHours: 11, maxConsecutive: 5, requireSenior: true, freelancersLast: true, allowFreelancers: true },
};
const r = planWeek(input);
const all = [...input.existing, ...r.added];
const hours = (id: string) => all.filter((a) => a.employeeId === id).length * 8;
console.log("added", r.added.length, "unfilled", r.unfilled, "\nnotes", r.notes);
for (const e of employees) { if (e.maxHours) assert(hours(e.id) <= e.maxHours, e.id + " over hours"); }
assert(!all.some((a) => a.employeeId === "Sanne" && a.date === "2026-12-16"), "vacation respected");
assert(!all.some((a) => a.employeeId === "Lisa" && a.date === "2026-12-18" && a.shiftId === "v"), "weekly no respected");
const byEmpDay = new Set<string>();
for (const a of all) { const k = a.employeeId + a.date; assert(!byEmpDay.has(k), "one shift per day"); byEmpDay.add(k); }
// rest: night then early next day must not happen
for (const a of all.filter((x) => x.shiftId === "n")) {
  const next = new Date(a.date + "T00:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
  const nd = next.toISOString().slice(0, 10);
  assert(!all.some((b) => b.employeeId === a.employeeId && b.date === nd && (b.shiftId === "v" || b.shiftId === "l")), "rest after night " + a.employeeId);
}
assert(!all.some((a) => a.employeeId === "Noah" && a.date === "2026-12-16"), "day off respected");
console.log("ALL OK; total slots", 7 * 5 + 1, "filled", all.length);
