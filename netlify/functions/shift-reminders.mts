// Runs every hour on Netlify: sends a push reminder ~12 hours before each published shift.
import { createClient } from "@supabase/supabase-js";
import { sendPush } from "../../src/lib/push-core";

const DAYS = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

/** "2026-12-14" + "06:00" in Europe/Amsterdam → UTC milliseconds */
function zonedToUtc(date: string, time: string, timeZone: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return guess - (asLocal - guess);
}

type Row = {
  id: string;
  date: string;
  location_id: string;
  shift_types: { name: string; start_time: string; end_time: string } | null;
  employees: { profile_id: string | null } | null;
  locations: { timezone: string } | null;
};

export default async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new Response("missing env", { status: 500 });
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const now = Date.now();
  const from = new Date(now - 86400000).toISOString().slice(0, 10);
  const until = new Date(now + 2 * 86400000).toISOString().slice(0, 10);
  const { data, error } = await admin
    .from("assignments")
    .select("id, date, location_id, shift_types(name, start_time, end_time), employees(profile_id), locations(timezone)")
    .eq("published", true)
    .is("reminded_at", null)
    .gte("date", from)
    .lte("date", until);
  if (error) return new Response(error.message, { status: 500 });

  const rows = (data ?? []) as unknown as Row[];
  const locIds = [...new Set(rows.map((r) => r.location_id))];
  const { data: rules } = locIds.length ? await admin.from("planning_rules").select("location_id, notify_reminder").in("location_id", locIds) : { data: [] };
  const off = new Set((rules ?? []).filter((r) => r.notify_reminder === false).map((r) => r.location_id));

  const done: string[] = [];
  let sent = 0;
  for (const r of rows) {
    if (!r.shift_types) continue;
    const tz = r.locations?.timezone || "Europe/Amsterdam";
    const start = zonedToUtc(r.date, r.shift_types.start_time.slice(0, 5), tz);
    const diff = start - now;
    if (diff <= 0 || diff > 12 * 3600 * 1000) continue;
    done.push(r.id);
    if (off.has(r.location_id) || !r.employees?.profile_id) continue;
    const d = new Date(r.date + "T12:00:00Z");
    sent += await sendPush(admin, [r.employees.profile_id], {
      title: `Herinnering: ${r.shift_types.name.toLowerCase()} om ${r.shift_types.start_time.slice(0, 5)}`,
      body: `Je dienst op ${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${r.shift_types.start_time.slice(0, 5)} – ${r.shift_types.end_time.slice(0, 5)}.`,
      url: "/app",
      tag: `reminder-${r.id}`,
    });
  }
  if (done.length) await admin.from("assignments").update({ reminded_at: new Date().toISOString() }).in("id", done);
  return new Response(JSON.stringify({ checked: rows.length, reminded: done.length, sent }));
};

export const config = { schedule: "@hourly" };
