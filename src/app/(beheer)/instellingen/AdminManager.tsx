"use client";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoadingDots } from "@/components/LoadingDots";
import { deleteAdmin, inviteAdmin, makeAdmin, removeAdmin, type InviteState } from "./actions";

type Person = { id: string; name: string; role?: string; inRoster?: boolean };

export function AdminManager({ me, admins, candidates }: { me: string; admins: Person[]; candidates: Person[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [state, action, inviting] = useActionState<InviteState, FormData>(inviteAdmin, {});

  const run = (fn: () => Promise<{ error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.error ?? ok);
      router.refresh();
    });

  const initials = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="flex flex-col gap-3">
      <div className="label">Beheerders</div>
      {admins.map((a) => (
        <div key={a.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm">
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{initials(a.name)}</span>
          <div className="min-w-0 flex-1">
            <strong>{a.name}{a.id === me ? " (jij)" : ""}</strong>
            <div className="text-muted">{a.role === "owner" ? "Eigenaar" : "Beheerder"}</div>
          </div>
          {a.role === "admin" && a.id !== me && (
            <div className="flex flex-none flex-wrap justify-end gap-1">
              {a.inRoster && (
                <button disabled={pending} onClick={() => confirm(`${a.name} geen beheerder meer maken? Hij of zij blijft medewerker en houdt de app.`) && run(() => removeAdmin(a.id), `${a.name} is nu weer gewone medewerker.`)} className="rounded-lg px-2.5 py-2 text-[13px] font-semibold text-muted hover:bg-[#F3F5F7] hover:text-ink">
                  Geen beheerder meer
                </button>
              )}
              <button
                disabled={pending}
                onClick={() =>
                  confirm(`${a.name} helemaal verwijderen? Het account wordt gewist en ${a.inRoster ? "de persoon kan niet meer inloggen in de app (blijft wel in het rooster staan)" : "de persoon kan niet meer inloggen"}.`) &&
                  run(() => deleteAdmin(a.id), `${a.name} is verwijderd.`)
                }
                className="rounded-lg px-2.5 py-2 text-[13px] font-semibold text-warn-700 hover:bg-warn-50"
              >
                Verwijderen
              </button>
            </div>
          )}
        </div>
      ))}

      <div className="rounded-xl bg-[#F7F8F9] p-3">
        <div className="text-sm font-bold">Medewerker beheerder maken</div>
        {candidates.length === 0 ? (
          <p className="mt-1 text-[13px] text-muted">Alleen medewerkers die al in de app zijn ingelogd of uitgenodigd, kun je beheerder maken.</p>
        ) : (
          <div className="mt-2 flex gap-2">
            <label htmlFor="make-admin" className="sr-only">Kies medewerker</label>
            <select id="make-admin" value={pick} onChange={(e) => setPick(e.target.value)} className="input">
              <option value="">Kies een medewerker…</option>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button disabled={!pick || pending} onClick={() => run(() => makeAdmin(pick), "Gemaakt tot beheerder.")} className="btn btn-dark whitespace-nowrap">
              {pending ? <LoadingDots /> : "Maak beheerder"}
            </button>
          </div>
        )}
      </div>

      <form action={action} className="rounded-xl border-[1.5px] border-dashed border-ink p-3">
        <div className="text-sm font-bold">Nieuwe beheerder uitnodigen</div>
        <p className="mt-0.5 text-[13px] text-muted">Voor iemand die niet in het rooster staat, zoals een bedrijfsleider of eigenaar.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1"><label htmlFor="adm-name" className="label">Naam</label><input id="adm-name" name="full_name" required className="input" /></div>
          <div className="flex flex-col gap-1"><label htmlFor="adm-mail" className="label">E-mailadres</label><input id="adm-mail" name="email" type="email" required className="input" /></div>
        </div>
        <button disabled={inviting} className="btn btn-primary mt-2.5 w-full">{inviting ? <LoadingDots /> : "Uitnodigen als beheerder"}</button>
        {(state.error || state.message) && <p className={`mt-2 rounded-lg px-3 py-2 text-sm ${state.error ? "bg-warn-50 text-warn-700" : "bg-brand-50"}`}>{state.error ?? state.message}</p>}
      </form>

      {msg && <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm">{msg}</p>}
    </div>
  );
}
