"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import { CONTRACTS, LEVELS, type Employee } from "@/lib/types";
import { IconTrash } from "@/components/icons";
import { addSkill, deleteEmployee, inviteEmployee, removeSkill, saveEmployee, type FormState } from "./actions";
import { useRouter } from "next/navigation";

const contractStyle: Record<string, string> = {
  vast: "bg-ink text-white",
  flex: "bg-[#F0F2F5] text-ink border border-[#D3D8DF]",
  oproep: "bg-brand-50 text-brand-700 border border-[#9DEFD3]",
  freelancer: "bg-white text-ink border-[1.5px] border-dashed border-ink",
};

export function EmployeesView({ employees, skills }: { employees: Employee[]; skills: string[] }) {
  const [filter, setFilter] = useState<"all" | "vast" | "flex" | "freelancer">("all");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);

  const shown = employees.filter((e) =>
    filter === "all" ? true : filter === "flex" ? e.contract === "flex" || e.contract === "oproep" : e.contract === filter,
  );
  const count = (f: typeof filter) =>
    employees.filter((e) => (f === "all" ? true : f === "flex" ? e.contract === "flex" || e.contract === "oproep" : e.contract === f)).length;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section aria-label="Lijst met medewerkers" className="card min-w-0 flex-[999_1_620px] overflow-hidden">
        <div role="tablist" aria-label="Filter op contract" className="flex flex-wrap gap-1.5 border-b border-line p-3">
          {([
            ["all", "Alle"],
            ["vast", "Vast"],
            ["flex", "Flex & oproep"],
            ["freelancer", "Freelancers"],
          ] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`min-h-10 rounded-[9px] px-4 font-semibold ${filter === k ? "bg-ink text-white" : "text-ink hover:bg-[#F0F2F5]"}`}>
              {l} · {count(k)}
            </button>
          ))}
        </div>
        {note && <div className="bg-brand-50 px-4 py-2.5 text-sm font-medium">{note}</div>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="bg-ink text-left text-xs uppercase tracking-wider text-white">
                <th className="px-4 py-3 font-semibold">Medewerker</th>
                <th className="px-3 py-3 font-semibold">Ervaring</th>
                <th className="px-3 py-3 font-semibold">Contract</th>
                <th className="px-3 py-3 font-semibold">Uren p/w</th>
                <th className="px-3 py-3 font-semibold">App</th>
                <th className="px-3 py-3"><span className="sr-only">Acties</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">Nog geen medewerkers. Voeg rechts je eerste teamlid toe.</td></tr>
              )}
              {shown.map((e) => {
                const rank = LEVELS.find((l) => l.value === e.level)?.rank ?? 0;
                return (
                  <tr key={e.id} className={`border-t border-line ${e.active ? "" : "opacity-50"}`}>
                    <td className="px-4 py-3">
                      <button onClick={() => setEditing(e)} className="flex items-center gap-2.5 text-left">
                        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: e.color }}>
                          {e.full_name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-bold text-ink hover:underline">{e.full_name}</span>
                          <span className="text-xs text-muted">{e.email ?? "geen e-mail"}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <div className="mb-1 flex gap-[3px]">
                        {[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 w-3.5 rounded-full ${n <= rank ? "bg-brand" : "bg-line"}`} />)}
                      </div>
                      <div className="font-semibold">{LEVELS.find((l) => l.value === e.level)?.label}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${contractStyle[e.contract]}`}>{CONTRACTS.find((c) => c.value === e.contract)?.label}</span>
                      {e.contract === "freelancer" && e.hourly_rate != null && <div className="mt-1 text-xs text-muted">€ {Number(e.hourly_rate).toFixed(2).replace(".", ",")} per uur</div>}
                    </td>
                    <td className="px-3 py-3 font-semibold">{e.max_hours == null ? "Op aanvraag" : `${e.min_hours} – ${e.max_hours} u`}</td>
                    <td className="px-3 py-3">
                      {e.profile_id ? (
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2F7A4B]"><span className="h-2 w-2 rounded-full bg-[#2F7A4B]" />{e.invited_at ? "Uitgenodigd" : "Gekoppeld"}</span>
                      ) : e.email ? (
                        <button disabled={pending} onClick={() => start(async () => { const r = await inviteEmployee(e.id); setNote(r.error ? `Uitnodigen mislukt: ${r.error}` : r.linkedSelf ? "Gekoppeld aan je eigen account. Log in de app in met je normale gegevens." : `Uitnodiging verstuurd naar ${e.email}.`); })} className="text-[13px] font-semibold text-brand-700 underline">
                          Uitnodigen / koppelen
                        </button>
                      ) : (
                        <span className="text-[13px] text-muted">Geen e-mail</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        aria-label={`${e.full_name} verwijderen`}
                        disabled={pending}
                        onClick={() => {
                          if (confirm(`${e.full_name} verwijderen? Ook zijn of haar diensten verdwijnen.`)) start(async () => { await deleteEmployee(e.id); });
                        }}
                        className="rounded-lg p-2 text-muted hover:bg-[#F3F5F7] hover:text-ink"
                      >
                        <IconTrash />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <EmployeeForm key={editing?.id ?? "new"} employee={editing} skills={skills} onDone={() => setEditing(null)} />
    </div>
  );
}

function EmployeeForm({ employee, skills, onDone }: { employee: Employee | null; skills: string[]; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveEmployee, {});
  const [contract, setContract] = useState(employee?.contract ?? "flex");

  useEffect(() => {
    if (state.ok && employee) onDone();
  }, [state, employee, onDone]);

  return (
    <aside aria-label={employee ? "Medewerker bewerken" : "Medewerker toevoegen"} className="card min-w-0 flex-[1_1_320px] overflow-hidden">
      <div className="flex items-center gap-3.5 bg-brand p-4 text-ink">
        <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#fff" opacity=".25" /><circle cx="32" cy="24" r="10" fill="#fff" /><path d="M14 52c2-10 9-15 18-15s16 5 18 15z" fill="#fff" /><circle cx="48" cy="16" r="9" fill="#0A0F1A" /><path d="M48 12v8M44 16h8" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></svg>
        <div>
          <h2 className="font-condensed text-[22px] font-extrabold tracking-tight">{employee ? "Medewerker bewerken" : "Medewerker toevoegen"}</h2>
          <div className="text-[13px]">{employee ? employee.full_name : "Krijgt een uitnodiging voor de app"}</div>
        </div>
      </div>
      <form action={action} className="flex flex-col gap-3.5 p-4">
        {employee && <input type="hidden" name="id" value={employee.id} />}
        <Field label="Naam" name="full_name" defaultValue={employee?.full_name} required />
        <Field label="E-mailadres (inlog app)" name="email" type="email" defaultValue={employee?.email ?? ""} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="level" className="label">Ervaring</label>
          <select id="level" name="level" defaultValue={employee?.level ?? "junior"} className="input">
            {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="label mb-2">Contract</legend>
          <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
            {CONTRACTS.map((c) => (
              <label key={c.value} className={`flex min-h-11 items-center gap-2 rounded-[10px] px-3 ${contract === c.value ? "border-2 border-brand-600 bg-brand-50" : c.value === "freelancer" ? "border-[1.5px] border-dashed border-ink" : "border border-[#D5D9E0]"}`}>
                <input type="radio" name="contract" value={c.value} checked={contract === c.value} onChange={() => setContract(c.value)} className="accent-brand-700" />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Min. uren p/w" name="min_hours" type="number" defaultValue={String(employee?.min_hours ?? 0)} />
          <Field label={contract === "freelancer" ? "Max. uren (leeg = geen)" : "Max. uren p/w"} name="max_hours" type="number" defaultValue={employee?.max_hours != null ? String(employee.max_hours) : contract === "freelancer" ? "" : "24"} />
        </div>
        {contract === "freelancer" && <Field label="Uurtarief (€)" name="hourly_rate" defaultValue={employee?.hourly_rate != null ? String(employee.hourly_rate) : ""} />}
        <SkillsField skills={skills} selected={employee?.skills ?? []} />
        {employee ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" value="on" defaultChecked={employee.active} className="h-[18px] w-[18px] accent-brand-700" />
            Actief (wordt ingepland)
          </label>
        ) : (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="invite" defaultChecked className="h-[18px] w-[18px] accent-brand-700" />
            Meteen uitnodigen voor de app
          </label>
        )}
        {state.error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{state.error}</p>}
        {state.message && <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm">{state.message}</p>}
        <button disabled={pending} className="btn btn-primary h-12">{pending ? <LoadingDots /> : employee ? "Opslaan" : "Opslaan & uitnodigen"}</button>
        {employee && <button type="button" onClick={onDone} className="text-sm font-semibold text-muted">Annuleren</button>}
      </form>
    </aside>
  );
}

function Field({ label, name, type = "text", defaultValue, required }: { label: string; name: string; type?: string; defaultValue?: string; required?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} required={required} className="input" min={type === "number" ? 0 : undefined} />
    </div>
  );
}

function SkillsField({ skills, selected }: { skills: string[]; selected: string[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const r = await addSkill(name);
      if (r.error) setMsg(r.error);
      else {
        setName("");
        setMsg(null);
        router.refresh();
      }
    });

  return (
    <fieldset>
      <div className="mb-2 flex items-center justify-between">
        <legend className="label">Kan werken op</legend>
        <button type="button" onClick={() => setEdit((e) => !e)} className="text-[13px] font-semibold text-brand-700">
          {edit ? "Klaar" : "Taken aanpassen"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {skills.map((s) =>
          edit ? (
            <span key={s} className="flex min-h-10 items-center gap-1.5 rounded-full border border-[#D5D9E0] bg-white pl-3 pr-1">
              {s}
              <button
                type="button"
                aria-label={`${s} verwijderen`}
                disabled={pending}
                onClick={() => {
                  if (confirm(`"${s}" verwijderen? Het verdwijnt ook bij alle medewerkers.`)) start(async () => { await removeSkill(s); router.refresh(); });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-[#F3F5F7] hover:text-ink"
              >
                <IconTrash size={14} />
              </button>
            </span>
          ) : (
            <label key={s} className="flex min-h-10 items-center gap-1.5 rounded-full bg-[#F0F2F5] px-3">
              <input type="checkbox" name="skills" value={s} defaultChecked={selected.includes(s)} className="accent-brand-700" />
              {s}
            </label>
          ),
        )}
        {skills.length === 0 && <span className="text-sm text-muted">Nog geen taken. Voeg er een toe.</span>}
      </div>
      {edit && (
        <div className="mt-2.5 flex gap-2">
          <label htmlFor="new-skill" className="sr-only">Nieuwe taak</label>
          <input
            id="new-skill"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="Bijv. Koffiecorner"
            className="input"
          />
          <button type="button" disabled={pending || !name.trim()} onClick={add} className="btn btn-dark whitespace-nowrap">
            + Toevoegen
          </button>
        </div>
      )}
      {msg && <p className="mt-1.5 text-sm text-warn-700">{msg}</p>}
    </fieldset>
  );
}
