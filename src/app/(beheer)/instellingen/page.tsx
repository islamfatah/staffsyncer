import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/session";
import type { PlanningRules, Profile } from "@/lib/types";
import { daysUntil } from "@/lib/dates";
import { saveRules } from "../bezetting/actions";
import { saveCompany, saveLocation, saveProfile } from "./actions";
import { PasswordButton } from "./PasswordButton";
import { PushToggle } from "@/components/PushToggle";

export const metadata = { title: "Instellingen" };

export default async function InstellingenPage() {
  const { supabase, user, profile, org, location } = await requireAdmin();
  const [{ data: rulesData }, { data: admins }] = await Promise.all([
    supabase.from("planning_rules").select("*").eq("location_id", location.id).maybeSingle(),
    supabase.from("profiles").select("*").eq("org_id", org.id).in("role", ["owner", "admin"]),
  ]);
  const rules = rulesData as PlanningRules | null;
  const trialLeft = daysUntil(org.trial_ends_at);
  const initials = (profile.full_name || user.email || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div>
      <PageHeader eyebrow="Account & vestiging" title="Instellingen" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <form action={saveLocation} className="card overflow-hidden">
          <div className="flex items-center gap-4 border-b border-[#DDF2EA] bg-brand-25 px-5 py-4">
            <svg width="92" height="64" viewBox="0 0 92 64" aria-hidden="true"><rect width="92" height="64" rx="10" fill="#fff" /><path d="M0 40 Q30 30 52 44 T92 36" stroke="#D3EFE4" strokeWidth="8" fill="none" /><path d="M30 0v64M64 0v64M0 18h92" stroke="#EEF0F2" strokeWidth="5" /><path d="M46 8c-7 0-12 5-12 12 0 9 12 22 12 22s12-13 12-22c0-7-5-12-12-12z" fill="#0A0F1A" /><circle cx="46" cy="20" r="5" fill="#00D49A" /></svg>
            <div><h2 className="text-[19px] font-bold">Locatie</h2><div className="text-sm text-muted">Gegevens van je vestiging</div></div>
          </div>
          <div className="grid grid-cols-2 gap-3.5 p-5">
            <F className="col-span-2" label="Naam vestiging" name="name" value={location.name} />
            <div className="flex flex-col gap-1.5"><label htmlFor="kind" className="label">Soort zaak</label><select id="kind" name="kind" defaultValue={location.kind} className="input">{["Tankstation", "Supermarkt", "Horeca", "Winkel", "Anders"].map((k) => <option key={k}>{k}</option>)}</select></div>
            <F label="Telefoon" name="phone" value={location.phone} />
            <F className="col-span-2" label="Straat en huisnummer" name="street" value={location.street} />
            <F label="Postcode" name="postal_code" value={location.postal_code} />
            <F label="Plaats" name="city" value={location.city} />
            <fieldset className="col-span-2">
              <legend className="label mb-2">Openingstijden</legend>
              <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
                <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#D5D9E0] px-3 has-[:checked]:border-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50"><input type="radio" name="open_24h" value="yes" defaultChecked={location.open_24h} className="accent-brand-700" />24 uur per dag open</label>
                <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[#D5D9E0] px-3 has-[:checked]:border-2 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50"><input type="radio" name="open_24h" value="no" defaultChecked={!location.open_24h} className="accent-brand-700" />Vaste openingstijden</label>
              </div>
            </fieldset>
            <div className="col-span-2"><SubmitButton>Locatie opslaan</SubmitButton></div>
          </div>
        </form>

        <section className="card overflow-hidden">
          <div className="flex items-center gap-4 bg-ink px-5 py-4 text-white">
            <span className="flex h-[60px] w-[60px] flex-none items-center justify-center rounded-full bg-brand font-display text-xl font-extrabold text-ink">{initials}</span>
            <div><h2 className="text-[19px] font-bold">Beheerder</h2><div className="text-sm text-[#A3ABB8]">Jouw gegevens en inlog</div></div>
          </div>
          <form action={saveProfile} className="grid grid-cols-2 gap-3.5 p-5">
            <F label="Naam" name="full_name" value={profile.full_name} />
            <F label="Mobiel" name="phone" value={profile.phone} />
            <div className="col-span-2 flex flex-col gap-1.5"><span className="label">E-mailadres</span><div className="input flex items-center bg-[#F3F5F7] text-muted">{user.email}</div></div>
            <div className="col-span-2"><SubmitButton>Gegevens opslaan</SubmitButton></div>
          </form>
          <div className="mx-5 mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-[#F3F5F7] px-4 py-3 text-sm">
            <div><strong>Wachtwoord</strong><div className="text-muted">Je krijgt een mail met een link om het te wijzigen</div></div>
            <PasswordButton />
          </div>
          <div className="mx-5 mb-4"><PushToggle /></div>
          <div className="px-5 pb-5">
            <div className="label mb-2">Beheerders</div>
            {(admins as Profile[] | null)?.map((a) => (
              <div key={a.id} className="mb-2 flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{(a.full_name || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</span>
                <div className="flex-1"><strong>{a.full_name || "Zonder naam"}</strong><div className="text-muted">{a.role === "owner" ? "Eigenaar" : "Beheerder"}</div></div>
              </div>
            ))}
          </div>
        </section>

        <form action={saveCompany} className="card p-5">
          <h2 className="text-[19px] font-bold">Bedrijfsgegevens</h2>
          <div className="text-sm text-muted">Voor je facturen</div>
          <div className="mt-4 grid grid-cols-2 gap-3.5">
            <F className="col-span-2" label="Bedrijfsnaam" name="name" value={org.name} />
            <F label="KvK-nummer" name="kvk" value={org.kvk} />
            <F label="Btw-nummer" name="btw" value={org.btw} />
            <F className="col-span-2" label="E-mail voor facturen" name="invoice_email" value={org.invoice_email ?? user.email} />
            <div className="col-span-2"><SubmitButton>Bedrijf opslaan</SubmitButton></div>
          </div>
        </form>

        <form action={saveRules} className="card p-5">
          <h2 className="text-[19px] font-bold">Planning &amp; meldingen</h2>
          <div className="text-sm text-muted">Standaardregels voor jou en de AI</div>
          <div className="mt-4 grid grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1.5"><label htmlFor="week_starts" className="label">Week begint op</label><select id="week_starts" name="week_starts" defaultValue={rules?.week_starts ?? 0} className="input"><option value={0}>Maandag</option><option value={6}>Zondag</option></select></div>
            <div className="flex flex-col gap-1.5"><label htmlFor="publish_deadline" className="label">Rooster klaar vóór</label><select id="publish_deadline" name="publish_deadline" defaultValue={rules?.publish_deadline ?? "Donderdag 18:00"} className="input">{["Woensdag 18:00", "Donderdag 18:00", "Vrijdag 12:00"].map((o) => <option key={o}>{o}</option>)}</select></div>
            <div className="flex flex-col gap-1.5"><label htmlFor="min_rest_hours" className="label">Minimale rust (uur)</label><input id="min_rest_hours" name="min_rest_hours" type="number" min={0} max={24} defaultValue={rules?.min_rest_hours ?? 11} className="input" /></div>
            <div className="flex flex-col gap-1.5"><label htmlFor="max_consecutive" className="label">Max. dagen achter elkaar</label><input id="max_consecutive" name="max_consecutive" type="number" min={1} max={7} defaultValue={rules?.max_consecutive ?? 5} className="input" /></div>
          </div>
          <div className="mt-3 flex flex-col">
            <T name="allow_freelancers" label="AI mag freelancers inplannen" on={rules?.allow_freelancers ?? true} />
            <T name="notify_new_roster" label="Team krijgt melding bij een nieuw rooster" on={rules?.notify_new_roster ?? true} />
            <T name="notify_reminder" label="Herinnering 12 uur voor de dienst" on={rules?.notify_reminder ?? true} />
            <T name="notify_availability" label="Bericht als iemand beschikbaarheid wijzigt" on={rules?.notify_availability ?? true} />
            <T name="notify_weekly" label="Wekelijkse samenvatting per e-mail" on={rules?.notify_weekly ?? false} />
          </div>
          <SubmitButton className="btn btn-primary mt-3">Opslaan</SubmitButton>
        </form>

        <section className="relative overflow-hidden rounded-2xl bg-ink p-5 text-white xl:col-span-2">
          <h2 className="text-[19px] font-bold">Abonnement</h2>
          <div className="mt-3 flex flex-wrap items-baseline gap-2.5"><span className="font-display text-3xl font-extrabold">Proefperiode</span><span className="text-sm font-bold text-[#5EE8BF]">nog {trialLeft} van 30 dagen</span></div>
          <div className="mt-3 h-2.5 max-w-xl rounded-full bg-ink-700"><div className="h-2.5 rounded-full bg-brand" style={{ width: `${(trialLeft / 30) * 100}%` }} /></div>
          <p className="mt-3 text-sm text-[#A3ABB8]">Pakket: één vestiging · prijs n.v.t. Vragen? <a href="mailto:support@staffsyncer.com" className="font-semibold text-white underline">support@staffsyncer.com</a></p>
        </section>
      </div>
    </div>
  );
}

function F({ label, name, value, className = "" }: { label: string; name: string; value?: string | null; className?: string }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} defaultValue={value ?? ""} className="input" />
    </div>
  );
}

function T({ name, label, on }: { name: string; label: string; on: boolean }) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-3 border-b border-[#EEF0F2] text-[15px] last:border-0">
      {label}
      <input type="hidden" name={`has_${name}`} value="1" />
      <input type="checkbox" name={name} defaultChecked={on} className="h-[22px] w-[22px] flex-none accent-brand-700" />
    </label>
  );
}
