import type { Contract, Level, WeeklyStatus, DateStatus } from "./planner";

export type Role = "owner" | "admin" | "employee";

export interface Organization {
  id: string;
  name: string;
  kvk: string | null;
  btw: string | null;
  invoice_email: string | null;
  trial_ends_at: string;
}

export interface Location {
  id: string;
  org_id: string;
  name: string;
  kind: string;
  phone: string | null;
  street: string | null;
  postal_code: string | null;
  city: string | null;
  open_24h: boolean;
  timezone: string;
  skills: string[] | null;
}

export interface Profile {
  id: string;
  org_id: string;
  location_id: string | null;
  role: Role;
  full_name: string | null;
  phone: string | null;
}

export interface Employee {
  id: string;
  location_id: string;
  profile_id: string | null;
  full_name: string;
  email: string | null;
  level: Level;
  contract: Contract;
  min_hours: number;
  max_hours: number | null;
  hourly_rate: number | null;
  skills: string[];
  color: string;
  active: boolean;
  invited_at: string | null;
}

export interface ShiftType {
  id: string;
  location_id: string;
  name: string;
  start_time: string;
  end_time: string;
  color: string;
  sort: number;
  code: string | null;
}

export interface Requirement {
  shift_type_id: string;
  weekday: number;
  required: number;
}

export interface StaffingException {
  id: string;
  date: string;
  shift_type_id: string;
  delta: number;
  note: string | null;
}

export interface PlanningRules {
  location_id: string;
  min_rest_hours: number;
  max_consecutive: number;
  require_senior: boolean;
  freelancers_last: boolean;
  allow_freelancers: boolean;
  week_starts: number;
  publish_deadline: string;
  notify_new_roster: boolean;
  notify_reminder: boolean;
  notify_availability: boolean;
  notify_weekly: boolean;
}

export interface Assignment {
  id: string;
  location_id: string;
  date: string;
  shift_type_id: string;
  employee_id: string;
  source: "manual" | "ai";
  published: boolean;
}

export interface WeeklyAvailability {
  employee_id: string;
  shift_type_id: string;
  weekday: number;
  status: WeeklyStatus;
}

export interface DateAvailability {
  id: string;
  employee_id: string;
  date: string;
  status: DateStatus;
  note: string | null;
}

export const LEVELS: { value: Level; label: string; rank: number }[] = [
  { value: "nieuw", label: "Nieuw (inwerken)", rank: 0 },
  { value: "junior", label: "Junior", rank: 1 },
  { value: "medior", label: "Medior", rank: 2 },
  { value: "senior", label: "Senior", rank: 3 },
  { value: "shiftleider", label: "Shiftleider", rank: 4 },
];

export const CONTRACTS: { value: Contract; label: string }[] = [
  { value: "vast", label: "Vast" },
  { value: "flex", label: "Flex / 0-uren" },
  { value: "oproep", label: "Oproep" },
  { value: "freelancer", label: "Freelancer (ZZP)" },
];

/** Default tasks; each location can change its own list (locations.skills). */
export const SKILLS = ["Kassa", "Shop & vullen", "Bake-off", "Wasstraat", "Nachtdienst", "Sleutelhouder"];

export const AVATAR_COLORS = ["#0A0F1A", "#007A56", "#3D6AB0", "#8A2F5A", "#2F7A6B", "#5E6B80", "#9A5B00", "#4B3F99"];
