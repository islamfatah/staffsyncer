"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconSend, IconSparkle, IconX } from "./icons";
import { LoadingDots } from "./LoadingDots";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = ["Vul de open diensten in", "Wie kan er vrijdag laat?", "Maak de AI-planning ongedaan"];
const GREETING: Msg = { role: "assistant", content: "Hoi! Ik ben je planningsassistent. Ik ken je team, de bezetting en wie wanneer kan. Waarmee kan ik helpen?" };

export function AiChat({ weekStart }: { weekStart: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  // the answer that is being written right now
  const [live, setLive] = useState<{ text: string; status: string | null } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // streaming state lives in refs so the animation loop can read it without re-renders
  const target = useRef("");
  const shown = useRef("");
  const finished = useRef(false);
  const changed = useRef(false);
  const status = useRef<string | null>(null);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, live, open]);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  function tick() {
    const remaining = target.current.length - shown.current.length;
    if (remaining > 0) {
      // reveal faster when far behind, so it always feels smooth and never lags far behind
      const step = Math.max(1, Math.ceil(remaining / 14));
      shown.current = target.current.slice(0, shown.current.length + step);
    }
    setLive({ text: shown.current, status: status.current });
    if (finished.current && shown.current.length >= target.current.length) {
      const final = shown.current.trim() || "Klaar.";
      setMsgs((m) => [...m, { role: "assistant", content: final }]);
      setLive(null);
      raf.current = null;
      if (changed.current) router.refresh();
      return;
    }
    raf.current = requestAnimationFrame(tick);
  }

  async function send(text: string) {
    const t = text.trim();
    if (!t || live) return;
    const history: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs(history);
    setDraft("");
    target.current = "";
    shown.current = "";
    finished.current = false;
    changed.current = false;
    status.current = null;
    setLive({ text: "", status: null });
    raf.current = requestAnimationFrame(tick);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // the greeting is UI only: the API conversation must start with the user
        body: JSON.stringify({ weekStart, messages: history.slice(1) }),
      });
      if (!res.ok || !res.body || res.headers.get("content-type")?.includes("application/json")) {
        const data = await res.json().catch(() => ({}));
        target.current = data.reply ?? data.error ?? "Er ging iets mis. Probeer het zo nog eens.";
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line) continue;
            try {
              const ev = JSON.parse(line) as { type: string; text?: string; changed?: boolean };
              if (ev.type === "text" && ev.text) {
                target.current += ev.text;
                status.current = null;
              } else if (ev.type === "status") status.current = ev.text ?? null;
              else if (ev.type === "done") changed.current = !!ev.changed;
            } catch {
              /* ignore partial line */
            }
          }
        }
        if (!target.current.trim()) target.current = "Het duurde te lang of de verbinding viel weg. Probeer het nog eens.";
      }
    } catch {
      target.current = "Ik kon de server niet bereiken. Probeer het zo nog eens.";
    } finally {
      finished.current = true;
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    }
  }

  const busy = live !== null;

  return (
    <>
      {open && (
        <section aria-label="AI-assistent" className="fixed bottom-[100px] right-6 z-40 flex h-[580px] max-h-[calc(100vh-124px)] w-[390px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_24px_70px_rgba(10,15,26,.28)]">
          <header className="flex items-center gap-3 bg-ink py-3 pl-4 pr-3 text-white">
            <span className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-xl bg-brand text-ink"><IconSparkle size={20} /></span>
            <div className="min-w-0 flex-1">
              <div className="font-bold">StaffSyncer AI</div>
              <div className="flex items-center gap-1.5 text-xs text-[#A3ABB8]"><span className="h-[7px] w-[7px] rounded-full bg-brand" />Planningsassistent</div>
            </div>
            <button aria-label="Chat sluiten" onClick={() => setOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#1A2232]"><IconX /></button>
          </header>
          <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-[#F7F8F9] p-4" aria-live="polite">
            {msgs.map((m, i) =>
              m.role === "assistant" ? <AiBubble key={i} text={m.content} /> : (
                <div key={i} className="max-w-[82%] self-end whitespace-pre-line rounded-[14px] rounded-br-[4px] bg-brand px-3 py-2.5 text-sm font-medium leading-relaxed text-ink">{m.content}</div>
              ),
            )}
            {live &&
              (live.text ? (
                <AiBubble text={live.text} cursor />
              ) : (
                <div className="flex items-end gap-2">
                  <AiAvatar />
                  <div className="flex items-center gap-2.5 rounded-[14px] rounded-bl-[4px] border border-line bg-white px-3.5 py-3 text-ink">
                    <LoadingDots label="De AI denkt na" />
                    {live.status && <span className="text-[13px] text-muted">{live.status}</span>}
                  </div>
                </div>
              ))}
          </div>
          <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-white px-3 pt-2.5">
            {SUGGESTIONS.map((s) => (
              <button key={s} disabled={busy} onClick={() => send(s)} className="min-h-[34px] flex-none whitespace-nowrap rounded-full border border-[#CDEFE2] bg-brand-50 px-3 text-[13px] font-semibold text-ink disabled:opacity-50">{s}</button>
            ))}
          </div>
          <form
            className="flex gap-2 bg-white px-3 pb-1.5 pt-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <label htmlFor="ai-input" className="sr-only">Bericht aan de AI</label>
            <input id="ai-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Vraag iets over je rooster…" className="input h-[46px] rounded-xl" />
            <button aria-label="Versturen" disabled={busy} className="flex h-[46px] w-[46px] flex-none items-center justify-center rounded-xl bg-brand text-ink disabled:opacity-60"><IconSend /></button>
          </form>
          <div className="bg-white px-3 pb-2.5 text-center text-[11px] text-[#6B7280]">De AI doet voorstellen, jij beslist en publiceert.</div>
        </section>
      )}
      {!open && (
        <div className="fixed bottom-[38px] right-24 z-40 hidden rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold text-ink shadow-[0_8px_24px_rgba(10,15,26,.12)] sm:block">Vraag de AI-planner</div>
      )}
      <button
        aria-label={open ? "AI-chat sluiten" : "AI-chat openen"}
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-40 flex h-[62px] w-[62px] items-center justify-center rounded-full bg-ink shadow-[0_12px_30px_rgba(10,15,26,.35)]"
      >
        {open ? (
          <IconX size={22} className="text-white" />
        ) : (
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M6 7h20a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H14l-6 5v-5H6a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M16 10.5l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#00D49A" />
          </svg>
        )}
      </button>
    </>
  );
}

function AiAvatar() {
  return <span className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-lg bg-ink text-brand"><IconSparkle size={13} /></span>;
}

function AiBubble({ text, cursor = false }: { text: string; cursor?: boolean }) {
  return (
    <div className="flex max-w-[92%] items-end gap-2">
      <AiAvatar />
      <div className="whitespace-pre-line rounded-[14px] rounded-bl-[4px] border border-line bg-white px-3 py-2.5 text-sm leading-relaxed text-[#1A1F2B]">
        {text}
        {cursor && <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-brand-700" aria-hidden="true" />}
      </div>
    </div>
  );
}
