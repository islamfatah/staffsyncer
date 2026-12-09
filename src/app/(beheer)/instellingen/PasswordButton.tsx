"use client";
import { useState, useTransition } from "react";
import { LoadingDots } from "@/components/LoadingDots";
import { sendPasswordReset } from "./actions";

export function PasswordButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <button disabled={pending} onClick={() => start(async () => { const r = await sendPasswordReset(); setMsg(r.error ? r.error : "Mail verstuurd"); })} className="btn btn-outline min-h-10 text-sm">
        {pending ? <LoadingDots /> : "Wijzigen"}
      </button>
      {msg && <span className="text-xs text-muted">{msg}</span>}
    </div>
  );
}
