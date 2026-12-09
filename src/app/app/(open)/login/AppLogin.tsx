"use client";
import { useState } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

export function AppLogin() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Goedemorgen!" : hour < 18 ? "Goedemiddag!" : "Goedenavond!";

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
    if (error) {
      setError("E-mailadres of wachtwoord klopt niet.");
      setBusy(false);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white">
      <div className="relative h-[330px] flex-none bg-ink">
        <svg viewBox="0 0 390 330" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" role="img" aria-label="Illustratie van een tankstation bij zonsopkomst">
          <rect width="390" height="330" fill="#0A0F1A" />
          <circle cx="300" cy="118" r="58" fill="#0E3B30" /><circle cx="300" cy="118" r="40" fill="#00C28C" /><circle cx="300" cy="118" r="26" fill="#5EE8BF" />
          <circle cx="60" cy="100" r="1.6" fill="#fff" /><circle cx="150" cy="86" r="1.2" fill="#fff" /><circle cx="220" cy="110" r="1.4" fill="#fff" />
          <path d="M0 230 Q90 194 190 218 T390 204 V330 H0z" fill="#161D2B" />
          <rect x="40" y="140" width="220" height="18" rx="3" fill="#fff" /><rect x="40" y="156" width="220" height="10" fill="#00D49A" />
          <rect x="62" y="166" width="8" height="90" fill="#E8EBF1" /><rect x="230" y="166" width="8" height="90" fill="#E8EBF1" />
          <rect x="104" y="194" width="30" height="62" rx="5" fill="#fff" /><rect x="110" y="202" width="18" height="12" rx="2" fill="#0A0F1A" /><rect x="113" y="205" width="12" height="5" rx="1" fill="#00D49A" /><path d="M134 208h7l5 6v24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="164" y="194" width="30" height="62" rx="5" fill="#fff" /><rect x="170" y="202" width="18" height="12" rx="2" fill="#0A0F1A" /><rect x="173" y="205" width="12" height="5" rx="1" fill="#00D49A" /><path d="M194 208h7l5 6v24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="0" y="256" width="390" height="74" fill="#05080F" /><path d="M0 290h390" stroke="#fff" strokeWidth="3" strokeDasharray="22 16" opacity=".4" />
          <g transform="translate(262 216)"><path d="M6 30 L18 12 h46 l14 18z" fill="#00D49A" /><rect x="0" y="28" width="100" height="22" rx="8" fill="#00D49A" /><rect x="24" y="15" width="18" height="12" rx="2" fill="#0A0F1A" /><rect x="46" y="15" width="16" height="12" rx="2" fill="#0A0F1A" /><circle cx="22" cy="52" r="9" fill="#fff" /><circle cx="78" cy="52" r="9" fill="#fff" /><circle cx="22" cy="52" r="3.5" fill="#0A0F1A" /><circle cx="78" cy="52" r="3.5" fill="#0A0F1A" /></g>
        </svg>
        <div className="absolute left-6 top-9"><Logo dark size={24} /></div>
      </div>
      <form onSubmit={login} className="relative -mt-7 flex flex-1 flex-col gap-4 rounded-t-[28px] bg-white px-6 pb-6 pt-7">
        <div>
          <h1 className="font-condensed text-[30px] font-extrabold tracking-tight leading-tight">{greet}</h1>
          <p className="mt-1.5 text-[15px] text-[#4A5364]">Log in om je rooster te bekijken.</p>
        </div>
        <div className="flex flex-col gap-1.5"><label htmlFor="a-mail" className="label">E-mailadres</label><input id="a-mail" name="email" type="email" autoComplete="email" required className="input h-[50px] rounded-xl border-[1.5px] text-base" /></div>
        <div className="flex flex-col gap-1.5"><label htmlFor="a-pw" className="label">Wachtwoord</label><input id="a-pw" name="password" type="password" autoComplete="current-password" required className="input h-[50px] rounded-xl border-[1.5px] text-base" /></div>
        {error && <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">{error}</p>}
        <button disabled={busy} className="btn btn-primary mt-1 h-[52px] rounded-xl text-[17px]">{busy ? <LoadingDots /> : "Inloggen"}</button>
        <Link href="/inloggen" className="self-center p-2.5 text-sm font-semibold">Wachtwoord vergeten?</Link>
        <div className="mt-auto flex items-center gap-2.5 rounded-xl bg-brand-50 px-3.5 py-3 text-[13px]">
          <span>Nog geen app? <Link href="/app/installeren" className="font-bold text-brand-700">Zet hem op je beginscherm</Link></span>
        </div>
      </form>
    </div>
  );
}
