"use client";
import { useState, useTransition } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import { useRouter } from "next/navigation";
import { DAY_SHORT, hhmm, shortDate, weekdayIndex } from "@/lib/dates";
import type { ShiftType } from "@/lib/types";
import { IconSparkle, IconX } from "@/components/icons";
import { addAssignmentAction, fillWeekAction, publishWeekAction, removeAssignmentAction, undoAiAction } from "./actions";

export interface GridPerson {
  id: string;
  employeeId: string;
  name: string;
  initials: string;
  color: string;
  freelancer: boolean;
  ai: boolean;
  published: boolean;
}
export interface GridCell {
  date: string;
  need: number;
  people: GridPerson[];
}

interface Props {
  weekStart: string;
  days: string[];
  rows: { shift: ShiftType; cells: GridCell[] }[];
  employees: { id: string; name: string; contract: string; level: string }[];
  busy: Record<string, string[]>;
  unpublished: number;
  freelance: number;
}

export function RosterGrid({ weekStart, days, rows, employees, busy, unpublished, freelance }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState<{ date: string; shiftId: string } | null>(null);
  const [result, setResult] = useState<{ added: number; unfilled: number; notes: string[]; error?: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = (fn: () => Promise<{ error?: string } | void>, ok?: string) =>
    start(async () => {
      const r = await fn();
      if (r && "error" in r && r.error) setMessage(`Er ging iets mis: ${r.error}`);
      else if (ok) setMessage(ok);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          className="btn btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await fillWeekAction(weekStart);
              setResult(r);
              router.refresh();
            })
          }
        >
          {pending ? <LoadingDots /> : <><IconSparkle /> Laat AI het rooster invullen</>}
        </button>
        <button className="btn btn-outline" disabled={pending || unpublished === 0} onClick={() =>
            start(async () => {
              const r = await publishWeekAction(weekStart);
              setMessage(r.error ? `Er ging iets mis: ${r.error}` : `Rooster gepubliceerd. Je team ziet het nu in de app${r.sent ? ` en ${r.sent} apparaat/apparaten kreeg een melding` : ""}.${r.excel ? ` ${r.excel}` : ""}`);
              router.refresh();
            })
          }>
          Publiceren naar app {unpublished > 0 && <span className="rounded-full bg-ink px-2 text-xs text-white">{unpublished}</span>}
        </button>
        <button className="btn text-brand-700" disabled={pending} onClick={() => run(() => undoAiAction(weekStart), "AI-diensten die nog niet gepubliceerd waren zijn weggehaald.")}>
          AI-planning ongedaan maken
        </button>
        {freelance > 0 && <span className="text-sm text-muted">{freelance} freelance-dienst(en) deze week</span>}
      </div>

      {message && (
        <div className="flex items-start justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-ink">
          {message}
          <button aria-label="Sluiten" onClick={() => setMessage(null)}><IconX size={16} /></button>
        </div>
      )}

      {result && (
        <div className="card p-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-bold">
              {result.error ? `Fout: ${result.error}` : `${result.added} diensten ingevuld${result.unfilled ? `, ${result.unfilled} nog open` : ", alles bezet"}`}
            </h2>
            <button aria-label="Sluiten" onClick={() => setResult(null)}><IconX size={16} /></button>
          </div>
          {result.notes.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1.5 text-sm text-[#4A5364]">
              {result.notes.slice(0, 12).map((n, i) => (
                <li key={i} className={`rounded-lg px-3 py-2 ${n.startsWith("Niet gelukt") || n.startsWith("Geen senior") ? "bg-warn-50 text-warn-700" : "bg-[#F3F5F7]"}`}>{n}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted">Controleer het rooster en druk op &quot;Publiceren naar app&quot; als het klopt.</p>
        </div>
      )}

      <section aria-label="Rooster" className="card overflow-hidden">
        <div className="flex flex-wrap gap-4 border-b border-line px-4 py-3 text-[13px] text-muted">
          <Legend box="bg-[#F0F2F5] border border-[#D3D8DF]">Vast / flex</Legend>
          <Legend box="bg-white border-[1.5px] border-dashed border-ink">Freelancer</Legend>
          <Legend box="bg-warn-50 border-[1.5px] border-dashed border-warn">Open plek</Legend>
          <span className="flex items-center gap-1.5 font-semibold text-brand-700"><IconSparkle size={13} />Door AI ingevuld</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Nog niet gepubliceerd</span>
        </div>
        <div className="overflow-x-auto">
          <div className="grid" style={{ gridTemplateColumns: `140px repeat(${days.length}, minmax(${days.length === 1 ? 220 : 112}px, 1fr))`, minWidth: days.length === 1 ? 360 : 920 }}>
            <div className="bg-ink px-3.5 py-3 text-xs font-semibold uppercase tracking-wider text-white">Dienst</div>
            {days.map((d) => (
              <div key={d} className="border-l border-ink-700 bg-ink px-3 py-2.5 text-white">
                <div className="font-condensed text-lg font-bold">{DAY_SHORT[weekdayIndex(d)]}</div>
                <div className="text-xs text-[#A3ABB8]">{shortDate(d)}</div>
              </div>
            ))}
            {rows.map(({ shift, cells }) => (
              <Row key={shift.id} shift={shift} cells={cells} busy={busy} employees={employees} picker={picker} setPicker={setPicker} pending={pending} run={run} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function Legend({ box, children }: { box: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-3 w-3 rounded ${box}`} />
      {children}
    </span>
  );
}

function Row({
  shift,
  cells,
  busy,
  employees,
  picker,
  setPicker,
  pending,
  run,
}: {
  shift: ShiftType;
  cells: GridCell[];
  busy: Record<string, string[]>;
  employees: Props["employees"];
  picker: { date: string; shiftId: string } | null;
  setPicker: (p: { date: string; shiftId: string } | null) => void;
  pending: boolean;
  run: (fn: () => Promise<{ error?: string } | void>, ok?: string) => void;
}) {
  return (
    <>
      <div className="border-t border-line bg-[#FAFAF8] px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-7 w-2 rounded" style={{ background: shift.color }} />
          <div>
            <div className="font-bold text-ink">{shift.name}</div>
            <div className="text-xs text-muted">{hhmm(shift.start_time)} – {hhmm(shift.end_time)}</div>
          </div>
        </div>
      </div>
      {cells.map((c) => {
        const open = Math.max(0, c.need - c.people.length);
        const isPicking = picker?.date === c.date && picker.shiftId === shift.id;
        const free = employees.filter((e) => !(busy[c.date] ?? []).includes(e.id));
        return (
          <div key={c.date} className="flex flex-col gap-1.5 border-l border-t border-[#EEF0F3] border-t-line p-2">
            <div className={`text-right text-[11px] font-bold ${c.people.length < c.need ? "text-warn" : "text-[#2F7A4B]"}`}>
              {c.people.length}/{c.need}
            </div>
            {c.people.map((p) => (
              <div
                key={p.id}
                className={`group flex h-[30px] items-center gap-1.5 rounded-lg pl-1 pr-1 text-[13px] font-semibold text-ink ${p.freelancer ? "border-[1.5px] border-dashed border-ink bg-white" : "border border-[#D3D8DF] bg-[#F0F2F5]"} ${p.ai ? "ring-2 ring-[#B8F5E1]" : ""}`}
              >
                <span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: p.color }}>
                  {p.initials}
                </span>
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {!p.published && <span className="h-1.5 w-1.5 flex-none rounded-full bg-warn" title="Nog niet gepubliceerd" />}
                {p.ai && <IconSparkle size={11} className="flex-none text-brand-700" />}
                <button
                  aria-label={`${p.name} weghalen`}
                  disabled={pending}
                  onClick={() => run(() => removeAssignmentAction(p.id))}
                  className="flex-none rounded p-0.5 text-muted hover:bg-white hover:text-ink"
                >
                  <IconX size={12} />
                </button>
              </div>
            ))}
            {Array.from({ length: open }).map((_, i) =>
              isPicking && i === 0 ? (
                <select
                  key={i}
                  autoFocus
                  aria-label="Kies medewerker"
                  className="h-[30px] rounded-lg border-[1.5px] border-brand bg-white px-1 text-[13px]"
                  defaultValue=""
                  onBlur={() => setPicker(null)}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPicker(null);
                    if (id) run(() => addAssignmentAction(c.date, shift.id, id));
                  }}
                >
                  <option value="">Kies…</option>
                  {free.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.contract === "freelancer" ? "ZZP" : e.contract})
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  key={i}
                  onClick={() => setPicker({ date: c.date, shiftId: shift.id })}
                  className="flex h-[30px] items-center justify-center rounded-lg border-[1.5px] border-dashed border-warn bg-warn-50 text-xs font-semibold text-warn-700 hover:bg-[#FFEFD9]"
                >
                  + Open plek
                </button>
              ),
            )}
            {open === 0 && (
              <button
                onClick={() => setPicker({ date: c.date, shiftId: shift.id })}
                className="text-left text-[11px] font-semibold text-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100 [div:hover>&]:opacity-100"
              >
                + extra
              </button>
            )}
            {open === 0 && isPicking && (
              <select
                autoFocus
                aria-label="Kies medewerker"
                className="h-[30px] rounded-lg border-[1.5px] border-brand bg-white px-1 text-[13px]"
                defaultValue=""
                onBlur={() => setPicker(null)}
                onChange={(e) => {
                  const id = e.target.value;
                  setPicker(null);
                  if (id) run(() => addAssignmentAction(c.date, shift.id, id));
                }}
              >
                <option value="">Kies…</option>
                {free.map((e) => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </select>
            )}
          </div>
        );
      })}
    </>
  );
}
