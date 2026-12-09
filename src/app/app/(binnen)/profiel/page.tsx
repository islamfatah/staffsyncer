import Link from "next/link";
import { requireEmployee } from "@/lib/session";
import { signOut } from "@/app/actions/auth";
import { LEVELS, CONTRACTS } from "@/lib/types";
import { PushToggle } from "@/components/PushToggle";

export const metadata = { title: "Profiel" };

export default async function Profiel() {
  const { user, profile, employee } = await requireEmployee();
  return (
    <div className="flex flex-col gap-3 px-4 pt-6">
      <h1 className="font-condensed text-[28px] font-extrabold tracking-tight">Profiel</h1>
      <div className="card flex items-center gap-3.5 p-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand font-display text-lg font-extrabold">{(profile?.full_name || user.email || "?").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</span>
        <div><div className="text-lg font-bold">{profile?.full_name ?? employee?.full_name}</div><div className="text-sm text-muted">{user.email}</div></div>
      </div>
      {employee && (
        <div className="card grid grid-cols-2 gap-3 p-4 text-sm">
          <div><div className="text-muted">Ervaring</div><div className="font-bold">{LEVELS.find((l) => l.value === employee.level)?.label}</div></div>
          <div><div className="text-muted">Contract</div><div className="font-bold">{CONTRACTS.find((c) => c.value === employee.contract)?.label}</div></div>
          <div><div className="text-muted">Uren per week</div><div className="font-bold">{employee.max_hours == null ? "Op aanvraag" : `${employee.min_hours} – ${employee.max_hours}`}</div></div>
        </div>
      )}
      <PushToggle />
      <Link href="/app/installeren" className="card p-4 font-semibold">App op je beginscherm zetten →</Link>
      <Link href="/app/wachtwoord" className="card p-4 font-semibold">Wachtwoord wijzigen →</Link>
      <form action={signOut}>
        <input type="hidden" name="to" value="app" />
        <button className="btn btn-dark w-full">Uitloggen</button>
      </form>
    </div>
  );
}
