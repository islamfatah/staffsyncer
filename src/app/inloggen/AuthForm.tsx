"use client";
import { useState } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { IconCheck, IconSparkle } from "@/components/icons";

export function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "signup">(params.get("tab") === "aanmelden" ? "signup" : "login");
  const [error, setError] = useState<string | null>(params.get("fout") === "link" ? "Deze link is verlopen of al gebruikt. Log in of vraag een nieuwe aan." : null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
    if (error) {
      setError(error.message === "Invalid login credentials" ? "E-mailadres of wachtwoord klopt niet." : error.message);
      setBusy(false);
      return;
    }
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    router.push(!profile ? "/welkom" : profile.role === "employee" ? "/app" : "/rooster");
    router.refresh();
  }

  async function onSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!fd.get("terms")) {
      setError("Ga akkoord met de voorwaarden om verder te gaan.");
      return;
    }
    const password = String(fd.get("password"));
    if (password.length < 8) {
      setError("Kies een wachtwoord van minimaal 8 tekens.");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: String(fd.get("email")),
      password,
      options: {
        data: { full_name: String(fd.get("full_name")), business: String(fd.get("business")) },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/welkom`,
      },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    if (data.session) {
      router.push("/welkom");
      router.refresh();
    } else {
      setInfo("Bijna klaar! We hebben je een mail gestuurd. Klik op de link om je account te bevestigen.");
    }
  }

  const grid = "nngxnnkxnngnxngnnkngnnxnngnk".split("");

  return (
    <div className="flex min-h-screen flex-wrap bg-white font-display text-ink">
      <main className="flex min-w-0 flex-[1_1_480px] flex-col px-6 py-9 sm:px-12">
        <Link href="/" aria-label="Naar de website"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <div role="tablist" aria-label="Inloggen of account aanmaken" className="grid grid-cols-2 gap-1 rounded-xl bg-[#F0F2F5] p-1">
            {(["login", "signup"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setError(null); setInfo(null); }} className={`min-h-11 rounded-[9px] font-bold ${tab === t ? "bg-white shadow-sm" : ""}`}>
                {t === "login" ? "Inloggen" : "Account aanmaken"}
              </button>
            ))}
          </div>

          {info ? (
            <div className="mt-8 rounded-2xl bg-brand-50 p-6">
              <h1 className="text-2xl font-extrabold">Check je mail</h1>
              <p className="mt-2 text-muted">{info}</p>
            </div>
          ) : tab === "login" ? (
            <form onSubmit={onLogin} className="mt-8 flex flex-col gap-4">
              <div>
                <h1 className="text-[34px] font-extrabold leading-tight tracking-tight">Welkom terug</h1>
                <p className="mt-2 text-muted">Log in om je rooster te beheren.</p>
              </div>
              <Field id="l-mail" label="E-mailadres" name="email" type="email" autoComplete="email" />
              <Field id="l-pw" label="Wachtwoord" name="password" type="password" autoComplete="current-password" />
              {error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{error}</p>}
              <button disabled={busy} className="btn btn-primary h-[52px] text-[17px] font-extrabold">{busy ? <LoadingDots /> : "Inloggen"}</button>
              <ForgotPassword />
              <p className="text-center text-sm text-muted">Medewerker? Log in via de <Link href="/app/login" className="font-bold text-brand-700">StaffSyncer-app</Link>.</p>
            </form>
          ) : (
            <form onSubmit={onSignup} className="mt-8 flex flex-col gap-3.5">
              <div>
                <h1 className="text-[34px] font-extrabold leading-tight tracking-tight">Start 30 dagen gratis</h1>
                <p className="mt-2 text-muted">Geen creditcard nodig. Binnen een paar minuten plan je je eerste week.</p>
              </div>
              <Field id="s-zaak" label="Naam van je zaak" name="business" placeholder="Bijv. Tankstation A12" />
              <Field id="s-naam" label="Je naam" name="full_name" autoComplete="name" />
              <Field id="s-mail" label="E-mailadres" name="email" type="email" autoComplete="email" />
              <Field id="s-pw" label="Wachtwoord (min. 8 tekens)" name="password" type="password" autoComplete="new-password" />
              <label className="flex items-start gap-2.5 text-sm text-[#444C5A]">
                <input type="checkbox" name="terms" className="mt-0.5 h-[18px] w-[18px] accent-brand-700" />
                <span>Ik ga akkoord met de <Link href="/voorwaarden" target="_blank" className="font-bold text-brand-700 underline">voorwaarden</Link> en de <Link href="/privacy" target="_blank" className="font-bold text-brand-700 underline">privacyverklaring</Link></span>
              </label>
              {error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{error}</p>}
              <button disabled={busy} className="btn btn-primary h-[52px] text-[17px] font-extrabold">{busy ? <LoadingDots /> : "Account aanmaken"}</button>
            </form>
          )}
        </div>
        <div className="text-[13px] text-[#8A93A2]">© {new Date().getFullYear()} StaffSyncer · <Link href="/privacy" className="text-muted">Privacy</Link> · <Link href="/voorwaarden" className="text-muted">Voorwaarden</Link> · <a href="mailto:support@staffsyncer.com" className="text-muted">support@staffsyncer.com</a></div>
      </main>

      <aside aria-label="Over StaffSyncer" className="relative hidden min-w-0 flex-[1_1_480px] flex-col justify-center gap-9 overflow-hidden bg-ink px-12 py-14 text-white md:flex">
        <svg width="520" height="420" viewBox="0 0 520 420" aria-hidden="true" className="absolute -right-[120px] -top-[60px] opacity-[.12]"><g strokeLinejoin="round" strokeWidth="24"><polygon points="250,20 390,20 160,220 20,220" fill="#00D49A" stroke="#00D49A" /><polygon points="360,150 500,150 270,350 130,350" fill="#00D49A" stroke="#00D49A" /></g></svg>
        <div className="relative h-[330px] w-full max-w-[520px]">
          <div className="absolute left-0 top-[30px] w-[78%] rounded-2xl bg-white p-3.5 text-ink shadow-[0_24px_60px_rgba(0,0,0,.4)]">
            <div className="mb-2.5 flex items-center justify-between text-[13px] font-extrabold">Weekrooster<span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700">alles bezet</span></div>
            <div className="grid grid-cols-7 gap-[5px]">
              {grid.map((c, i) => <span key={i} className="h-6 rounded-md" style={{ background: c === "g" ? "#00D49A" : c === "k" || c === "x" ? "#0A0F1A" : "#D3D8DF" }} />)}
            </div>
          </div>
          <div className="absolute right-0 top-0 flex items-center gap-2 rounded-[14px] bg-brand px-4 py-3 text-sm font-extrabold text-ink shadow-[0_16px_40px_rgba(0,0,0,.35)]"><IconSparkle />Rooster klaar</div>
          <div className="absolute bottom-0 right-6 h-[190px] w-[150px] rounded-3xl border border-ink-700 bg-black p-1.5 shadow-[0_20px_50px_rgba(0,0,0,.5)]">
            <div className="h-full overflow-hidden rounded-[19px] bg-[#F5F7F6] text-ink">
              <div className="bg-brand px-2.5 pb-5 pt-3 text-[13px] font-extrabold">Hoi!</div>
              <div className="mx-2 -mt-3 rounded-[9px] bg-ink p-[7px] text-[10px] font-bold text-white">Ma · 06:00 – 14:00</div>
              <div className="flex flex-col gap-[5px] p-2">{["#00D49A", "#A8F2DA", "#5EE8BF"].map((c) => <span key={c} className="h-[18px] rounded-[5px] bg-white" style={{ borderLeft: `3px solid ${c}` }} />)}</div>
            </div>
          </div>
          <div className="absolute bottom-2.5 left-5 rounded-xl border border-ink-700 bg-[#121A28] px-3.5 py-2.5 text-[13px]"><div className="font-bold">Gepubliceerd naar de app</div><div className="text-[#A3ABB8]">Je hele team is op de hoogte</div></div>
        </div>
        <div className="relative max-w-[520px]">
          <h2 className="text-[34px] font-extrabold leading-tight tracking-tight">Plan je team in minuten, <span className="text-brand">niet in uren.</span></h2>
          <ul className="mt-5 flex flex-col gap-3 text-[#C5CBD5]">
            {["AI vult je rooster op basis van bezetting en beschikbaarheid", "Vaste krachten, flexers en freelancers in één overzicht", "Je team ziet het rooster direct in de app"].map((t) => (
              <li key={t} className="flex gap-2.5"><IconCheck size={20} className="flex-none text-brand" />{t}</li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Field({ id, label, ...rest }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">{label}</label>
      <input id={id} required className="input h-[50px] rounded-xl border-[1.5px] text-base" {...rest} />
    </div>
  );
}

function ForgotPassword() {
  const [state, setState] = useState<"idle" | "open" | "sent">("idle");
  const [email, setEmail] = useState("");
  if (state === "idle") return <button type="button" onClick={() => setState("open")} className="text-sm font-bold text-brand-700">Wachtwoord vergeten?</button>;
  if (state === "sent") return <p className="text-center text-sm text-muted">Als dit adres bij ons bekend is, krijg je een mail met een link.</p>;
  return (
    <div className="flex gap-2">
      <label htmlFor="reset-mail" className="sr-only">E-mailadres voor reset</label>
      <input id="reset-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Je e-mailadres" className="input" />
      <button
        type="button"
        className="btn btn-dark whitespace-nowrap"
        onClick={async () => {
          if (!email) return;
          await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=/app/wachtwoord` });
          setState("sent");
        }}
      >
        Stuur link
      </button>
    </div>
  );
}
