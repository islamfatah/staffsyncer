import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { IconTrash } from "@/components/icons";
import { requireAdmin } from "@/lib/session";
import { DAY_SHORT, hhmm, shortDate, timeToMinutes, todayISO } from "@/lib/dates";
import type { PlanningRules, Requirement, ShiftType, StaffingException } from "@/lib/types";
import { addException, deleteException, deleteShift, saveRequirements, saveRules, saveShift } from "./actions";

export const metadata = { title: "Diensten & bezetting" };

export default async function BezettingPage() {
  const { supabase, location } = await requireAdmin();
  const [s, r, x, ru] = await Promise.all([
    supabase.from("shift_types").select("*").eq("location_id", location.id).order("sort").order("start_time"),
    supabase.from("staffing_requirements").select("shift_type_id, weekday, required").eq("location_id", location.id),
    supabase.from("staffing_exceptions").select("*").eq("location_id", location.id).gte("date", todayISO()).order("date"),
    supabase.from("planning_rules").select("*").eq("location_id", location.id).maybeSingle(),
  ]);
  const shifts = (s.data ?? []) as ShiftType[];
  const reqs = (r.data ?? []) as Requirement[];
  const exceptions = (x.data ?? []) as StaffingException[];
  const rules = ru.data as PlanningRules | null;
  const req = (sid: string, d: number) => reqs.find((q) => q.shift_type_id === sid && q.weekday === d)?.required ?? 0;
  const totals = [0, 1, 2, 3, 4, 5, 6].map((d) => shifts.reduce((a, sh) => a + req(sh.id, d), 0));

  return (
    <div>
      <PageHeader eyebrow="De input voor de AI" title="Diensten & bezetting" />

      <section aria-label="Tijdlijn" className="mb-5 rounded-2xl bg-ink p-5 text-white">
        <h2 className="mb-3 font-condensed text-[22px] font-bold">Je dag in diensten</h2>
        <div className="relative h-[34px] rounded-lg bg-ink-800" style={{ height: 22 + shifts.length * 26 }}>
          {shifts.map((sh, i) => {
            const a = timeToMinutes(hhmm(sh.start_time));
            let b = timeToMinutes(hhmm(sh.end_time));
            if (b <= a) b += 1440;
            const parts = b > 1440 ? [[a, 1440], [0, b - 1440]] : [[a, b]];
            return parts.map(([p, q], j) => (
              <div key={sh.id + j} className="absolute flex h-[20px] items-center overflow-hidden rounded-full px-2 text-[11px] font-bold" style={{ left: `${(p / 1440) * 100}%`, width: `${((q - p) / 1440) * 100}%`, top: 6 + i * 26, background: sh.color, color: sh.color === "#0A0F1A" ? "#fff" : "#0A0F1A", outline: sh.color === "#0A0F1A" ? "1px solid #fff" : undefined }}>
                {j === 0 && `${sh.name.toUpperCase()} ${hhmm(sh.start_time)}–${hhmm(sh.end_time)}`}
              </div>
            ));
          })}
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-[#A3ABB8]"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-5">
          <form action={saveRequirements} className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4">
              <div>
                <h2 className="text-lg font-bold">Hoeveel personen per dienst per dag</h2>
                <div className="text-[13px] text-muted">Standaardweek. Uitzonderingen zet je rechts.</div>
              </div>
              <SubmitButton>Opslaan</SubmitButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-muted">Dienst</th>
                    {DAY_SHORT.map((d) => <th key={d} className="px-1 py-2.5 font-condensed text-lg font-bold text-ink">{d}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {shifts.map((sh) => (
                    <tr key={sh.id} className="border-t border-line">
                      <td className="px-4 py-2.5"><div className="flex items-center gap-2.5"><span className="h-7 w-2 rounded" style={{ background: sh.color }} /><div><div className="font-bold">{sh.name}</div><div className="text-xs text-muted">{hhmm(sh.start_time)} – {hhmm(sh.end_time)}{sh.code ? ` · ${sh.code}` : ""}</div></div></div></td>
                      {DAY_SHORT.map((d, i) => (
                        <td key={d} className="px-1 py-2 text-center">
                          <label className="sr-only" htmlFor={`req_${sh.id}_${i}`}>{sh.name} {d}</label>
                          <input id={`req_${sh.id}_${i}`} name={`req_${sh.id}_${i}`} type="number" min={0} max={50} defaultValue={req(sh.id, i)} className="input h-11 w-16 text-center font-condensed text-xl font-bold" />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-ink">
                    <td className="px-4 py-3 font-bold">Totaal per dag</td>
                    {totals.map((t, i) => <td key={i} className="py-3 text-center font-condensed text-xl font-extrabold text-brand-700">{t}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
          </form>

          <section className="card p-4">
            <h2 className="text-lg font-bold">Diensten</h2>
            <div className="mt-3 flex flex-col gap-2">
              {shifts.map((sh) => (
                <div key={sh.id} className="flex flex-wrap items-end gap-2 rounded-xl bg-[#F7F8F9] p-3">
                  <form action={saveShift} className="flex flex-1 flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={sh.id} />
                    <ShiftFields sh={sh} />
                    <SubmitButton className="btn btn-outline">Opslaan</SubmitButton>
                  </form>
                  <form action={deleteShift}>
                    <input type="hidden" name="id" value={sh.id} />
                    <button aria-label={`${sh.name} verwijderen`} className="btn px-3 text-muted hover:text-ink"><IconTrash /></button>
                  </form>
                </div>
              ))}
              <form action={saveShift} className="flex flex-wrap items-end gap-2 rounded-xl border-[1.5px] border-dashed border-ink p-3">
                <ShiftFields />
                <SubmitButton>+ Dienst toevoegen</SubmitButton>
              </form>
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <form action={saveRules} className="card flex flex-col gap-1 p-4">
            <h2 className="mb-1 text-lg font-bold">Regels voor de AI</h2>
            <Toggle name="require_senior" label="Minimaal 1 senior of shiftleider per dienst" on={rules?.require_senior ?? true} />
            <Toggle name="freelancers_last" label="Freelancers alleen als laatste optie" on={rules?.freelancers_last ?? true} />
            <Toggle name="allow_freelancers" label="Freelancers mogen ingepland worden" on={rules?.allow_freelancers ?? true} />
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1.5"><label htmlFor="min_rest_hours" className="label">Min. rust (uur)</label><input id="min_rest_hours" name="min_rest_hours" type="number" min={0} max={24} defaultValue={rules?.min_rest_hours ?? 11} className="input" /></div>
              <div className="flex flex-col gap-1.5"><label htmlFor="max_consecutive" className="label">Max. dagen achter elkaar</label><input id="max_consecutive" name="max_consecutive" type="number" min={1} max={7} defaultValue={rules?.max_consecutive ?? 5} className="input" /></div>
            </div>
            <SubmitButton className="btn btn-primary mt-3">Regels opslaan</SubmitButton>
          </form>

          <section className="card flex flex-col gap-2.5 p-4">
            <h2 className="text-lg font-bold">Uitzonderingen</h2>
            {exceptions.length === 0 && <p className="text-sm text-muted">Geen uitzonderingen gepland.</p>}
            {exceptions.map((ex) => {
              const sh = shifts.find((q) => q.id === ex.shift_type_id);
              return (
                <div key={ex.id} className="flex items-center gap-3 rounded-[10px] bg-brand-50 px-3 py-2.5">
                  <div className="w-12 flex-none text-center font-condensed text-lg font-extrabold leading-tight text-brand-700">{shortDate(ex.date)}</div>
                  <div className="flex-1 text-sm"><strong>{ex.note || "Uitzondering"}</strong><br /><span className="text-[#4A5364]">{sh?.name} {ex.delta > 0 ? `+${ex.delta}` : ex.delta}</span></div>
                  <form action={deleteException}><input type="hidden" name="id" value={ex.id} /><button aria-label="Uitzondering verwijderen" className="rounded-lg p-2 text-muted hover:bg-white"><IconTrash /></button></form>
                </div>
              );
            })}
            <form action={addException} className="mt-1 grid grid-cols-2 gap-2 rounded-xl border-[1.5px] border-dashed border-ink p-3">
              <div className="col-span-2 flex flex-col gap-1"><label htmlFor="ex-note" className="label">Omschrijving</label><input id="ex-note" name="note" placeholder="Bijv. Kerstavond" className="input" /></div>
              <div className="flex flex-col gap-1"><label htmlFor="ex-date" className="label">Datum</label><input id="ex-date" name="date" type="date" required className="input" /></div>
              <div className="flex flex-col gap-1"><label htmlFor="ex-delta" className="label">Personen + / −</label><input id="ex-delta" name="delta" type="number" defaultValue={1} className="input" /></div>
              <div className="col-span-2 flex flex-col gap-1"><label htmlFor="ex-shift" className="label">Dienst</label><select id="ex-shift" name="shift_type_id" className="input">{shifts.map((sh) => <option key={sh.id} value={sh.id}>{sh.name}</option>)}</select></div>
              <div className="col-span-2"><SubmitButton className="btn btn-outline w-full">+ Uitzondering toevoegen</SubmitButton></div>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ShiftFields({ sh }: { sh?: ShiftType }) {
  const k = sh?.id ?? "new";
  return (
    <>
      <div className="flex flex-col gap-1"><label htmlFor={`n-${k}`} className="label">Naam</label><input id={`n-${k}`} name="name" defaultValue={sh?.name} required placeholder="Bijv. Vroeg" className="input w-32" /></div>
      <div className="flex flex-col gap-1"><label htmlFor={`s-${k}`} className="label">Begin</label><input id={`s-${k}`} name="start_time" type="time" defaultValue={sh ? hhmm(sh.start_time) : "06:00"} required className="input w-28" /></div>
      <div className="flex flex-col gap-1"><label htmlFor={`e-${k}`} className="label">Eind</label><input id={`e-${k}`} name="end_time" type="time" defaultValue={sh ? hhmm(sh.end_time) : "14:00"} required className="input w-28" /></div>
      <div className="flex flex-col gap-1"><label htmlFor={`x-${k}`} className="label">Excel-code</label><input id={`x-${k}`} name="code" defaultValue={sh?.code ?? ""} placeholder="KV" maxLength={6} className="input w-20 uppercase" /></div>
      <div className="flex flex-col gap-1"><label htmlFor={`c-${k}`} className="label">Kleur</label><input id={`c-${k}`} name="color" type="color" defaultValue={sh?.color ?? "#00D49A"} className="h-11 w-14 rounded-[10px] border border-[#D5D9E0] bg-white p-1" /></div>
    </>
  );
}

function Toggle({ name, label, on }: { name: string; label: string; on: boolean }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
      {label}
      <input type="hidden" name={`has_${name}`} value="1" />
      <input type="checkbox" name={name} defaultChecked={on} className="h-5 w-5 flex-none accent-brand-700" />
    </label>
  );
}
