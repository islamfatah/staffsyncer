"use client";
import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription } from "@/app/actions/push";

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on" | "missing-key";

function keyToBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function PushToggle({ variant = "card" }: { variant?: "card" | "banner" }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const vapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      await Promise.resolve();
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!vapid) return setState("missing-key");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setState(ios && !standalone ? "ios-install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })();
  }, [vapid]);

  async function enable() {
    if (!vapid) return;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(vapid) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const r = await savePushSubscription(json, navigator.userAgent);
      setState(r.error ? "off" : "on");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "missing-key") return null;
  if (variant === "banner" && state !== "off" && state !== "ios-install") return null;

  const text: Record<Exclude<State, "loading" | "missing-key">, string> = {
    on: "Meldingen staan aan op dit apparaat.",
    off: "Krijg een melding als je rooster klaarstaat en een herinnering voor je dienst.",
    denied: "Meldingen zijn geblokkeerd. Zet ze aan in de instellingen van je telefoon of browser voor deze site.",
    unsupported: "Deze browser ondersteunt geen meldingen. Gebruik Chrome (Android) of zet de app op je beginscherm (iPhone).",
    "ios-install": "Op iPhone werken meldingen alleen als de app op je beginscherm staat. Zet hem er eerst op via Delen → Zet op beginscherm.",
  };

  return (
    <div className={variant === "banner" ? "flex items-center gap-3 rounded-[14px] bg-ink px-4 py-3 text-white" : "card flex items-center gap-3 p-4"}>
      <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ${variant === "banner" ? "bg-brand text-ink" : "bg-brand-50 text-brand-700"}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-bold">Pushmeldingen</div>
        <div className={`text-[13px] ${variant === "banner" ? "text-[#C5CBD5]" : "text-muted"}`}>{text[state]}</div>
      </div>
      {state === "off" && <button disabled={busy} onClick={enable} className="btn btn-primary min-h-10 flex-none px-3.5 text-sm">{busy ? "…" : "Aanzetten"}</button>}
      {state === "on" && <button disabled={busy} onClick={disable} className="btn btn-outline min-h-10 flex-none px-3.5 text-sm">{busy ? "…" : "Uitzetten"}</button>}
    </div>
  );
}
