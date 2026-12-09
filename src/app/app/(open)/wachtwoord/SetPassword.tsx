"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

export function SetPassword() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(fd: FormData) {
    const pw = String(fd.get("password"));
    if (pw.length < 8) return setError("Kies minimaal 8 tekens.");
    if (pw !== String(fd.get("password2"))) return setError("De wachtwoorden zijn niet hetzelfde.");
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.updateUser({ password: pw });
    if (error || !data.user) {
      setBusy(false);
      return setError(error?.message === "Auth session missing!" ? "Je link is verlopen. Vraag een nieuwe uitnodiging aan." : error?.message ?? "Mislukt");
    }
    const { data: p } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    router.push(p && p.role !== "employee" ? "/rooster" : "/app/installeren");
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-white px-6">
      <Logo />
      <div>
        <h1 className="font-condensed text-[34px] font-extrabold leading-tight">Kies je wachtwoord</h1>
        <p className="mt-1.5 text-muted">Hiermee log je voortaan in op de StaffSyncer-app.</p>
      </div>
      <form action={save} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5"><label htmlFor="pw" className="label">Nieuw wachtwoord</label><input id="pw" name="password" type="password" autoComplete="new-password" required className="input h-[50px] rounded-xl border-[1.5px]" /></div>
        <div className="flex flex-col gap-1.5"><label htmlFor="pw2" className="label">Nog een keer</label><input id="pw2" name="password2" type="password" autoComplete="new-password" required className="input h-[50px] rounded-xl border-[1.5px]" /></div>
        {error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{error}</p>}
        <button disabled={busy} className="btn btn-primary h-[52px] rounded-xl text-[17px]">{busy ? "Opslaan…" : "Opslaan en verder"}</button>
      </form>
    </div>
  );
}
