"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type BIPEvent = Event & { prompt: () => Promise<void> };

export function InstallGuide() {
  const [os, setOs] = useState<"ios" | "android">("ios");
  const [prompt, setPrompt] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setPrompt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  const steps = os === "ios"
    ? ["Open deze pagina in Safari", "Tik op het deel-icoon onderin", "Kies “Zet op beginscherm” – klaar"]
    : ["Open deze pagina in Chrome", "Tik op het menu ⋮ rechtsboven", "Kies “App installeren” – klaar"];

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F4F4F2]">
      <div className="flex flex-col items-center bg-ink px-6 pt-7 text-white">
        <div className="self-stretch">
          <div className="text-xs font-bold uppercase tracking-[1.5px] text-[#5EE8BF]">Geen app store nodig</div>
          <h1 className="mt-1 font-condensed text-[28px] font-extrabold tracking-tight leading-tight">Zet StaffSyncer op je telefoon</h1>
        </div>
        <svg viewBox="0 0 300 190" className="mt-3.5 h-[190px] w-[300px]" role="img" aria-label="Telefoon met het StaffSyncer-icoon op het beginscherm">
          <circle cx="150" cy="120" r="92" fill="#161D2B" />
          <rect x="92" y="20" width="116" height="200" rx="18" fill="#fff" /><rect x="100" y="34" width="100" height="186" rx="8" fill="#F0F2F5" />
          <g fill="#D3D8DF"><rect x="110" y="46" width="20" height="20" rx="5" /><rect x="140" y="46" width="20" height="20" rx="5" /><rect x="170" y="46" width="20" height="20" rx="5" /><rect x="110" y="76" width="20" height="20" rx="5" /><rect x="170" y="76" width="20" height="20" rx="5" /><rect x="110" y="106" width="20" height="20" rx="5" /><rect x="140" y="106" width="20" height="20" rx="5" /></g>
          <rect x="136" y="72" width="28" height="28" rx="7" fill="#0A0F1A" />
          <g strokeLinejoin="round" strokeWidth="1.6"><polygon points="149.5,79 155,79 145.5,88 140,88" fill="#00D49A" stroke="#00D49A" /><polygon points="153.5,84 159,84 149.5,93 144,93" fill="#00C28C" stroke="#00C28C" /></g>
          <circle cx="150" cy="86" r="24" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 5" />
          <path d="M224 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#5EE8BF" />
        </svg>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 px-5 pb-6 pt-5">
        {prompt && <button onClick={() => prompt.prompt()} className="btn btn-primary h-[52px] rounded-xl text-[17px]">Installeer de app</button>}
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1">
          {(["ios", "android"] as const).map((o) => (
            <button key={o} role="tab" aria-selected={os === o} onClick={() => setOs(o)} className={`min-h-11 rounded-[9px] font-bold ${os === o ? "bg-ink text-white" : ""}`}>{o === "ios" ? "iPhone" : "Android"}</button>
          ))}
        </div>
        <ol className="flex flex-col gap-2.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3.5">
              <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-full bg-brand font-condensed text-lg font-extrabold">{i + 1}</span>
              <span className="text-[15px]">{s}</span>
            </li>
          ))}
        </ol>
        <Link href="/app/login" className="btn btn-primary mt-auto h-[52px] rounded-xl text-[17px]">Naar inloggen</Link>
      </div>
    </div>
  );
}
