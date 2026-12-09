"use client";
import { useEffect, useState } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

export function SetPassword() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Invite links from Supabase's default e-mail put the session in the URL hash (#access_token=...).
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (hash.get("error_description")) {
      setTimeout(() => setError("Deze link is verlopen of al gebruikt. Vraag je leidinggevende om een nieuwe uitnodiging."), 0);
      return;
    }
    if (access_token && refresh_token) {
      createClient()
        .auth.setSession({ access_token, refresh_token })
        .then(({ error }) => {
          if (error) setError("Deze link is verlopen. Vraag een nieuwe uitnodiging aan.");
          window.history.replaceState(null, "", window.location.pathname);
        });
    }
  }, []);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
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
        <h1 className="font-condensed text-[30px] font-extrabold tracking-tight leading-tight">Kies je wachtwoord</h1>
        <p className="mt-1.5 text-muted">Hiermee log je voortaan in op de StaffSyncer-app.</p>
      </div>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5"><label htmlFor="pw" className="label">Nieuw wachtwoord</label><input id="pw" name="password" type="password" autoComplete="new-password" required className="input h-[50px] rounded-xl border-[1.5px]" /></div>
        <div className="flex flex-col gap-1.5"><label htmlFor="pw2" className="label">Nog een keer</label><input id="pw2" name="password2" type="password" autoComplete="new-password" required className="input h-[50px] rounded-xl border-[1.5px]" /></div>
        {error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{error}</p>}
        <button disabled={busy} className="btn btn-primary h-[52px] rounded-xl text-[17px]">{busy ? <LoadingDots /> : "Opslaan en verder"}</button>
      </form>
    </div>
  );
}
