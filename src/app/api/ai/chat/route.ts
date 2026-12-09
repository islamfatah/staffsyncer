import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { fillWeek, loadWeek, requiredFor } from "@/lib/roster";
import { DAY_LONG, addDays, hhmm, isISODate, weekDates, weekStartOf } from "@/lib/dates";

type Msg = { role: "user" | "assistant"; content: string };

const TOOLS: Anthropic.Tool[] = [
  {
    name: "run_planner",
    description: "Vult alle open diensten van de huidige week automatisch in met het StaffSyncer-planalgoritme (houdt rekening met beschikbaarheid, contracturen, rusttijd en senioriteit). Gebruik dit als de beheerder vraagt om het rooster in te vullen.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "undo_ai",
    description: "Haalt alle door de AI ingevulde diensten van deze week weg die nog niet gepubliceerd zijn.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "mark_unavailable",
    description: "Zet een medewerker op een datum op 'niet beschikbaar' (of vakantie). Gebruik de exacte naam uit de teamlijst.",
    input_schema: {
      type: "object",
      properties: {
        employee_name: { type: "string" },
        date: { type: "string", description: "YYYY-MM-DD" },
        vacation: { type: "boolean" },
        note: { type: "string" },
      },
      required: ["employee_name", "date"],
    },
  },
];

export async function POST(req: Request) {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile || profile.role === "employee") return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { messages?: Msg[]; weekStart?: string } | null;
  const messages = (body?.messages ?? []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-20);
  if (!messages.length || !isISODate(body?.weekStart)) return NextResponse.json({ error: "Ongeldige vraag" }, { status: 400 });
  const weekStart = weekStartOf(body!.weekStart!);

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ reply: "De AI-chat is nog niet gekoppeld. Zet ANTHROPIC_API_KEY in je omgevingsvariabelen. Tot die tijd kun je de knop 'Laat AI het rooster invullen' gebruiken.", changed: false });
  }

  const { data: loc } = await supabase.from("locations").select("id, name").eq("org_id", profile.org_id).order("created_at").limit(1).single();
  const locationId = (profile.location_id ?? loc?.id) as string;

  const buildContext = async () => {
    const w = await loadWeek(supabase, locationId, weekStart);
    const days = weekDates(weekStart);
    const name = (id: string) => w.employees.find((e) => e.id === id)?.full_name ?? "?";
    const lines: string[] = [];
    lines.push(`Vestiging: ${loc?.name ?? ""}. Week van ${weekStart} t/m ${addDays(weekStart, 6)}.`);
    lines.push("Diensten: " + w.shifts.map((s) => `${s.name} ${hhmm(s.start_time)}-${hhmm(s.end_time)}`).join(", "));
    lines.push("Team:");
    for (const e of w.employees) lines.push(`- ${e.full_name}: ${e.level}, contract ${e.contract}, max ${e.max_hours ?? "geen limiet"} uur/week${e.active ? "" : " (inactief)"}`);
    lines.push("Rooster deze week (bezet/nodig):");
    days.forEach((date, day) => {
      const parts = w.shifts.map((s) => {
        const people = w.assignments.filter((a) => a.date === date && a.shift_type_id === s.id);
        const need = requiredFor(w, date, day, s.id);
        return `${s.name} ${people.length}/${need}${people.length ? " (" + people.map((a) => name(a.employee_id).split(" ")[0] + (a.published ? "" : "*")).join(", ") + ")" : ""}`;
      });
      lines.push(`${DAY_LONG[day]} ${date}: ${parts.join(" | ")}`);
    });
    if (w.dates.length) lines.push("Afwezig: " + w.dates.map((d) => `${name(d.employee_id)} ${d.date} (${d.status})`).join(", "));
    lines.push("* = nog niet gepubliceerd.");
    return { text: lines.join("\n"), w };
  };

  const client = new Anthropic();
  let changed = false;
  let ctx = await buildContext();
  const system = `Je bent de planningsassistent van StaffSyncer, roostersoftware voor tankstations en winkels. Je praat informeel Nederlands, kort en duidelijk. Je helpt de beheerder met het rooster. Je kunt tools gebruiken om het rooster in te vullen, AI-planning ongedaan te maken en afwezigheid vast te leggen. Verzin geen medewerkers of diensten. Na het invullen vat je kort samen wat er gebeurd is en herinner je de beheerder eraan om te publiceren. Gebruik geen markdown-koppen; korte opsommingen met • mogen.\n\nHuidige gegevens:\n${ctx.text}`;

  const convo: Anthropic.MessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  let reply = "";
  try {
    for (let round = 0; round < 4; round++) {
      const res = await client.messages.create({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
        max_tokens: 1000,
        system,
        tools: TOOLS,
        messages: convo,
      });
      const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n");
      const uses = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (res.stop_reason !== "tool_use" || !uses.length) {
        reply = text;
        break;
      }
      convo.push({ role: "assistant", content: res.content });
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const u of uses) {
        let out = "";
        if (u.name === "run_planner") {
          const r = await fillWeek(supabase, locationId, weekStart);
          changed = true;
          out = r.error ? `Fout: ${r.error}` : `Ingevuld: ${r.added.length} diensten. Nog open: ${r.unfilled.reduce((s, x) => s + x.missing, 0)}. Notities: ${r.notes.join("; ") || "geen"}`;
        } else if (u.name === "undo_ai") {
          const { error } = await supabase.from("assignments").delete().eq("location_id", locationId).eq("source", "ai").eq("published", false).gte("date", weekStart).lte("date", addDays(weekStart, 6));
          changed = true;
          out = error ? `Fout: ${error.message}` : "AI-diensten weggehaald.";
        } else if (u.name === "mark_unavailable") {
          const input = u.input as { employee_name: string; date: string; vacation?: boolean; note?: string };
          const emp = ctx.w.employees.find((e) => e.full_name.toLowerCase() === input.employee_name.toLowerCase()) ?? ctx.w.employees.find((e) => e.full_name.toLowerCase().startsWith(input.employee_name.toLowerCase()));
          if (!emp || !isISODate(input.date)) out = "Medewerker of datum niet gevonden.";
          else {
            const { error } = await supabase.from("availability_dates").upsert({ employee_id: emp.id, date: input.date, status: input.vacation ? "vacation" : "unavailable", note: input.note ?? null }, { onConflict: "employee_id,date" });
            changed = true;
            out = error ? `Fout: ${error.message}` : `${emp.full_name} staat op ${input.date} op niet beschikbaar.`;
          }
        }
        results.push({ type: "tool_result", tool_use_id: u.id, content: out });
      }
      convo.push({ role: "user", content: results });
      if (changed) ctx = await buildContext();
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "onbekende fout";
    return NextResponse.json({ reply: `Sorry, de AI is nu niet bereikbaar (${msg}).`, changed });
  }

  return NextResponse.json({ reply: reply || "Klaar.", changed });
}
