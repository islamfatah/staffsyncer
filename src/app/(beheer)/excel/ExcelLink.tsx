"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoadingDots } from "@/components/LoadingDots";
import { IconCheck, IconSparkle } from "@/components/icons";
import { shortDate } from "@/lib/dates";
import type { ExcelLayout, NameMap } from "@/lib/excel-layout";
import { analyzeFile, confirmMapping, disconnect, importFromExcel, linkFile, setAutoSync, syncNow } from "./actions";

type Settings = {
  email: string | null;
  fileName: string | null;
  webUrl: string | null;
  linked: boolean;
  layout: ExcelLayout | null;
  nameMap: NameMap;
  confirmed: boolean;
  autoSync: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
};

const ERRORS: Record<string, string> = {
  beheerder: "Esso (of je bedrijf) staat niet toe dat je zelf een externe app koppelt: er is goedkeuring van een beheerder nodig. Vraag de IT-afdeling om StaffSyncer goed te keuren, of gebruik een account dat zelf toegang heeft tot het bestand.",
  config: "De Microsoft-koppeling is nog niet ingesteld: MS_CLIENT_ID en MS_CLIENT_SECRET ontbreken in Netlify.",
  state: "De inlogpoging is verlopen. Probeer het nog een keer.",
  "geen-token": "Microsoft gaf geen blijvende toegang terug. Probeer het opnieuw.",
};

export function ExcelLink(props: {
  configured: boolean;
  redirectUri: string;
  error: string | null;
  justConnected: boolean;
  weekStart: string;
  settings: Settings | null;
  employees: { id: string; name: string }[];
  shifts: { id: string; name: string; code: string | null }[];
}) {
  const { settings: s } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(props.error ? { text: ERRORS[props.error] ?? `Inloggen mislukt: ${props.error}`, bad: true } : props.justConnected ? { text: "Microsoft-account gekoppeld. Plak nu de link van het rooster-bestand." } : null);
  const [link, setLink] = useState("");

  const step = !props.configured ? 0 : !s?.email ? 1 : !s.linked ? 2 : !s.layout || !s.confirmed ? 3 : 4;

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      {msg && (
        <div className={`rounded-xl px-4 py-3 text-sm font-medium ${msg.bad ? "bg-warn-50 text-warn-700" : "bg-brand-50 text-ink"}`}>{msg.text}</div>
      )}

      <Steps step={step} />

      {step === 0 && <SetupHelp redirectUri={props.redirectUri} />}

      {step === 1 && (
        <section className="card p-6">
          <h2 className="text-xl font-extrabold">1. Koppel je Microsoft-account</h2>
          <p className="mt-2 text-muted">Log in met het account dat het gedeelde rooster-bestand kan bewerken, bijvoorbeeld je Esso-account. StaffSyncer werkt daarna in het bestand alsof er een extra collega meekijkt.</p>
          <a href="/api/microsoft/connect" className="btn btn-dark mt-4 inline-flex">
            <svg width="18" height="18" viewBox="0 0 23 23" aria-hidden="true"><path fill="#f35325" d="M1 1h10v10H1z" /><path fill="#81bc06" d="M12 1h10v10H12z" /><path fill="#05a6f0" d="M1 12h10v10H1z" /><path fill="#ffba08" d="M12 12h10v10H12z" /></svg>
            Inloggen met Microsoft
          </a>
        </section>
      )}

      {step === 2 && s && (
        <section className="card p-6">
          <h2 className="text-xl font-extrabold">2. Kies het rooster-bestand</h2>
          <p className="mt-1 text-sm text-muted">Gekoppeld als <strong>{s.email}</strong></p>
          <p className="mt-3 text-muted">Open het Excel-bestand, klik op <strong>Delen → Link kopiëren</strong> en plak de link hier.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <label htmlFor="share" className="sr-only">Deellink</label>
            <input id="share" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…sharepoint.com/… of https://1drv.ms/…" className="input min-w-0 flex-1" />
            <button
              disabled={pending || !link}
              onClick={() =>
                start(async () => {
                  const r = await linkFile(link);
                  setMsg(r.error ? { text: r.error, bad: true } : { text: `"${r.name}" gekoppeld. Laat de AI het nu lezen.` });
                  router.refresh();
                })
              }
              className="btn btn-primary"
            >
              {pending ? <LoadingDots /> : "Koppelen"}
            </button>
          </div>
          <Disconnect pending={pending} start={start} />
        </section>
      )}

      {step === 3 && s && <Analyze s={s} employees={props.employees} shifts={props.shifts} setMsg={setMsg} />}

      {step === 4 && s && (
        <section className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand"><IconCheck size={16} /></span>Gekoppeld</h2>
              <p className="mt-1 text-muted"><strong>{s.fileName}</strong> · via {s.email}</p>
            </div>
            {s.webUrl && <a href={s.webUrl} target="_blank" rel="noreferrer" className="btn btn-outline">Bestand openen</a>}
          </div>

          <label className="mt-5 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-[#F7F8F9] px-4">
            <span><strong>Automatisch bijwerken bij Publiceren</strong><br /><span className="text-sm text-muted">Het gedeelde bestand krijgt de diensten van de week die je publiceert.</span></span>
            <input type="checkbox" defaultChecked={s.autoSync} onChange={(e) => start(async () => { await setAutoSync(e.target.checked); router.refresh(); })} className="h-6 w-6 flex-none accent-brand-700" />
          </label>

          {s.lastSyncStatus && (
            <div className={`mt-3 rounded-xl px-4 py-3 text-sm ${/^Bijgewerkt/.test(s.lastSyncStatus) ? "bg-brand-50" : "bg-warn-50 text-warn-700"}`}>
              <strong>Laatste keer{s.lastSyncAt ? ` (${new Date(s.lastSyncAt).toLocaleString("nl-NL", { dateStyle: "short", timeStyle: "short" })})` : ""}:</strong> {s.lastSyncStatus}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button disabled={pending} onClick={() => start(async () => { const r = await syncNow(props.weekStart); setMsg(r.ok ? { text: `Excel bijgewerkt (${r.written} cellen).` } : { text: r.issues.join(" "), bad: true }); router.refresh(); })} className="btn btn-primary">
              {pending ? <LoadingDots /> : "Deze week nu bijwerken"}
            </button>
            <button disabled={pending} onClick={() => start(async () => { const r = await analyzeFile([]); setMsg(r.error ? { text: r.error, bad: true } : { text: "De AI heeft het bestand opnieuw gelezen. Controleer het even." }); router.refresh(); })} className="btn btn-outline">
              AI opnieuw laten lezen
            </button>
            <button
              disabled={pending}
              onClick={() =>
                confirm("Het rooster dat nu in Excel staat overnemen in StaffSyncer? Bestaande diensten blijven staan; nieuwe komen erbij als niet gepubliceerd.") &&
                start(async () => {
                  const r = await importFromExcel();
                  setMsg(r.error ? { text: r.error, bad: true } : { text: `${r.added} diensten overgenomen${r.skipped ? `, ${r.skipped} cellen met een onbekende code overgeslagen` : ""}. Bekijk ze in het rooster.` });
                })
              }
              className="btn btn-outline"
            >
              Rooster uit Excel overnemen
            </button>
          </div>
          <Disconnect pending={pending} start={start} />
        </section>
      )}
    </div>
  );
}

function Steps({ step }: { step: number }) {
  const items = ["Microsoft", "Bestand", "AI leest", "Klaar"];
  return (
    <ol className="flex flex-wrap gap-2">
      {items.map((t, i) => {
        const n = i + 1;
        const done = step > n;
        const now = step === n;
        return (
          <li key={t} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${now ? "bg-ink text-white" : done ? "bg-brand-50 text-brand-700" : "bg-[#F0F2F5] text-muted"}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${now ? "bg-brand text-ink" : done ? "bg-brand text-ink" : "bg-white"}`}>{done ? "✓" : n}</span>
            {t}
          </li>
        );
      })}
    </ol>
  );
}

function Disconnect({ pending, start }: { pending: boolean; start: (fn: () => Promise<void>) => void }) {
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={() => confirm("Koppeling met Microsoft en het bestand verwijderen?") && start(async () => { await disconnect(); router.refresh(); })}
      className="mt-4 block text-sm font-semibold text-muted underline"
    >
      Ontkoppelen
    </button>
  );
}

function Analyze({ s, employees, shifts, setMsg }: { s: Settings; employees: { id: string; name: string }[]; shifts: { id: string; name: string; code: string | null }[]; setMsg: (m: { text: string; bad?: boolean } | null) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const layout = s.layout;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const n of layout?.names ?? []) init[n.excelName] = s.nameMap[n.excelName] ?? (n.confidence === "zeker" && n.employeeId ? n.employeeId : n.employeeId ?? (n.confidence === "onbekend" ? "new" : ""));
    return init;
  });
  const [codes, setCodes] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const c of layout?.codes ?? []) init[c.code] = c.shiftTypeId ?? shifts.find((x) => x.code?.toUpperCase() === c.code.toUpperCase())?.id ?? "";
    return init;
  });

  const read = (extra: { question: string; answer: string }[]) =>
    start(async () => {
      const r = await analyzeFile(extra);
      setMsg(r.error ? { text: r.error, bad: true } : null);
      router.refresh();
    });

  if (!layout) {
    return (
      <section className="card p-6">
        <h2 className="text-xl font-extrabold">3. Laat de AI het bestand lezen</h2>
        <p className="mt-2 text-muted">De AI bekijkt <strong>{s.fileName}</strong>: waar de namen staan, welke kolom welke dag is en welke codes jullie gebruiken. Snapt hij iets niet, dan vraagt hij het eerst. Er wordt nog niks aangepast.</p>
        <button disabled={pending} onClick={() => read([])} className="btn btn-primary mt-4">{pending ? <LoadingDots /> : <><IconSparkle /> Bestand laten lezen</>}</button>
        {pending && <p className="mt-2 text-sm text-muted">Dit duurt meestal 5 tot 20 seconden.</p>}
      </section>
    );
  }

  const openQuestions = layout.questions;
  const unmatched = Object.entries(names).filter(([, v]) => !v).length;

  return (
    <section className="card flex flex-col gap-5 p-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-brand"><IconSparkle size={15} /></span>Dit heeft de AI begrepen</h2>
        <p className="mt-2 text-[15px]">{layout.summary}</p>
        <ul className="mt-2 flex flex-col gap-1 text-sm text-muted">
          {layout.blocks.map((b, i) => (
            <li key={i}>• Tabblad <strong>{b.sheet}</strong>: namen in kolom {b.nameCol} (rij {b.firstRow}–{b.lastRow}), {b.days.length} dagen van {shortDate(b.days[0].date)} t/m {shortDate(b.days[b.days.length - 1].date)}</li>
          ))}
          {layout.blocks.length === 0 && <li>• Ik heb nog geen roosterblok met datums gevonden.</li>}
        </ul>
      </div>

      {openQuestions.length > 0 && (
        <div className="rounded-xl bg-warn-50 p-4">
          <h3 className="font-bold text-warn-700">De AI heeft een paar vragen</h3>
          <div className="mt-3 flex flex-col gap-3">
            {openQuestions.map((q) => (
              <div key={q.id} className="flex flex-col gap-1.5">
                <label htmlFor={`q-${q.id}`} className="text-sm font-semibold text-ink">{q.question}</label>
                {q.options.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((o) => (
                      <button key={o} type="button" onClick={() => setAnswers((a) => ({ ...a, [q.id]: o }))} className={`min-h-9 rounded-full border px-3 text-sm font-semibold ${answers[q.id] === o ? "border-ink bg-ink text-white" : "border-[#D5D9E0] bg-white"}`}>{o}</button>
                    ))}
                    <input id={`q-${q.id}`} placeholder="Of typ je antwoord" value={q.options.includes(answers[q.id] ?? "") ? "" : answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} className="input h-9 max-w-xs" />
                  </div>
                ) : (
                  <input id={`q-${q.id}`} value={answers[q.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} className="input" />
                )}
              </div>
            ))}
          </div>
          <button disabled={pending} onClick={() => read(openQuestions.map((q) => ({ question: q.question, answer: answers[q.id] ?? "" })))} className="btn btn-dark mt-3">
            {pending ? <LoadingDots /> : "Antwoorden sturen en opnieuw lezen"}
          </button>
        </div>
      )}

      <div>
        <h3 className="font-bold">Namen koppelen</h3>
        <p className="text-sm text-muted">Controleer of elke naam uit Excel bij de goede medewerker hoort.</p>
        <div className="mt-2 overflow-hidden rounded-xl border border-line">
          {layout.names.map((n) => (
            <div key={n.excelName} className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2.5 last:border-0">
              <span className="min-w-[140px] flex-1 font-semibold">{n.excelName}</span>
              {n.confidence === "twijfel" && <span className="rounded-full bg-warn-50 px-2 py-0.5 text-xs font-bold text-warn-700">twijfel</span>}
              <label htmlFor={`n-${n.excelName}`} className="sr-only">Medewerker voor {n.excelName}</label>
              <select id={`n-${n.excelName}`} value={names[n.excelName] ?? ""} onChange={(e) => setNames((m) => ({ ...m, [n.excelName]: e.target.value }))} className="input h-10 max-w-[260px]">
                <option value="">— kies —</option>
                <option value="new">+ Nieuwe medewerker toevoegen</option>
                <option value="ignore">Negeren (geen medewerker)</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
          ))}
          {layout.names.length === 0 && <p className="px-3 py-3 text-sm text-muted">Geen namen gevonden.</p>}
        </div>
      </div>

      {layout.codes.length > 0 && (
        <div>
          <h3 className="font-bold">Codes koppelen</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {layout.codes.map((c) => (
              <div key={c.code} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                <span className="w-12 font-extrabold">{c.code}</span>
                <label htmlFor={`c-${c.code}`} className="sr-only">Dienst voor {c.code}</label>
                <select id={`c-${c.code}`} value={codes[c.code] ?? ""} onChange={(e) => setCodes((m) => ({ ...m, [c.code]: e.target.value }))} className="input h-10">
                  <option value="">— onbekend / negeren —</option>
                  {shifts.map((sh) => <option key={sh.id} value={sh.id}>{sh.name}{sh.code ? ` (${sh.code})` : ""}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button
          disabled={pending || unmatched > 0 || layout.blocks.length === 0}
          onClick={() =>
            start(async () => {
              const r = await confirmMapping({ names, codes });
              setMsg(r.error ? { text: r.error, bad: true } : { text: `Opgeslagen${r.added ? `, ${r.added} nieuwe medewerker(s) toegevoegd` : ""}. Vanaf nu werkt StaffSyncer het bestand bij als je publiceert.` });
              router.refresh();
            })
          }
          className="btn btn-primary"
        >
          {pending ? <LoadingDots /> : "Klopt, opslaan"}
        </button>
        <button disabled={pending} onClick={() => read([])} className="btn btn-outline">Opnieuw lezen</button>
        {unmatched > 0 && <span className="text-sm text-warn-700">Kies nog bij {unmatched} naam/namen wat het moet zijn.</span>}
      </div>
    </section>
  );
}

function SetupHelp({ redirectUri }: { redirectUri: string }) {
  return (
    <section className="card p-6">
      <h2 className="text-xl font-extrabold">Eerst eenmalig instellen</h2>
      <p className="mt-2 text-muted">Om met Microsoft te kunnen inloggen heeft StaffSyncer een (gratis) app-registratie nodig. Daarna zet je twee sleutels in Netlify: <code>MS_CLIENT_ID</code> en <code>MS_CLIENT_SECRET</code>.</p>
      <p className="mt-2 text-sm text-muted">Redirect-URL voor de registratie: <code className="rounded bg-[#F0F2F5] px-1.5 py-0.5">{redirectUri}</code></p>
    </section>
  );
}
