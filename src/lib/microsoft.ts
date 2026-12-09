import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt, encrypt } from "./crypto";

const AUTH = "https://login.microsoftonline.com/common/oauth2/v2.0";
const GRAPH = "https://graph.microsoft.com/v1.0";
export const MS_SCOPES = "offline_access User.Read Files.ReadWrite.All";

export function msConfigured() {
  return !!(process.env.MS_CLIENT_ID && process.env.MS_CLIENT_SECRET);
}

export function redirectUri() {
  return `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/microsoft/callback`;
}

export function authorizeUrl(state: string) {
  const p = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID!,
    response_type: "code",
    redirect_uri: redirectUri(),
    response_mode: "query",
    scope: MS_SCOPES,
    state,
    prompt: "select_account",
  });
  return `${AUTH}/authorize?${p}`;
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; error?: string; error_description?: string };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${AUTH}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.MS_CLIENT_ID!, client_secret: process.env.MS_CLIENT_SECRET!, scope: MS_SCOPES, ...body }),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok || data.error) throw new Error(data.error_description || data.error || "Microsoft-inlog mislukt");
  return data;
}

export async function exchangeCode(code: string) {
  return tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri() });
}

// Access tokens are kept in memory per server instance; the refresh token lives (encrypted) in the database.
const cache = new Map<string, { token: string; exp: number }>();

export async function accessTokenFor(supabase: SupabaseClient, locationId: string): Promise<string> {
  const hit = cache.get(locationId);
  if (hit && hit.exp > Date.now() + 60_000) return hit.token;
  const { data } = await supabase.from("excel_settings").select("ms_refresh_token").eq("location_id", locationId).maybeSingle();
  if (!data?.ms_refresh_token) throw new Error("Geen Microsoft-account gekoppeld");
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(data.ms_refresh_token) });
  cache.set(locationId, { token: t.access_token, exp: Date.now() + t.expires_in * 1000 });
  if (t.refresh_token) {
    await supabase.from("excel_settings").update({ ms_refresh_token: encrypt(t.refresh_token) }).eq("location_id", locationId);
  }
  return t.access_token;
}

export async function graph<T = unknown>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path.startsWith("http") ? path : `${GRAPH}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = `${res.status}`;
    try {
      const j = (await res.json()) as { error?: { code?: string; message?: string } };
      msg = j.error?.message || j.error?.code || msg;
    } catch {}
    if (res.status === 423) msg = "Het bestand is op dit moment vergrendeld (iemand heeft het open in een oude Excel-versie). Probeer het zo opnieuw.";
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Turns a OneDrive/SharePoint sharing link into the file's drive id + item id. */
export async function resolveShareLink(token: string, url: string) {
  const id = "u!" + Buffer.from(url.trim()).toString("base64").replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-");
  return graph<{ id: string; name: string; webUrl: string; parentReference: { driveId: string } }>(token, `/shares/${id}/driveItem?$select=id,name,webUrl,parentReference`);
}

export type Sheet = { id: string; name: string; position: number };
export type UsedRange = { address: string; text: string[][]; formulas: (string | number | boolean | null)[][] };

export function wbPath(driveId: string, itemId: string) {
  return `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/workbook`;
}

export async function listSheets(token: string, driveId: string, itemId: string) {
  const r = await graph<{ value: Sheet[] }>(token, `${wbPath(driveId, itemId)}/worksheets?$select=id,name,position`);
  return r.value.sort((a, b) => a.position - b.position);
}

export async function usedRange(token: string, driveId: string, itemId: string, sheetId: string) {
  return graph<UsedRange>(token, `${wbPath(driveId, itemId)}/worksheets/${encodeURIComponent(sheetId)}/usedRange?$select=address,text,formulas`);
}

export async function writeRange(token: string, driveId: string, itemId: string, sheetId: string, address: string, formulas: (string | number | boolean | null)[][]) {
  return graph(token, `${wbPath(driveId, itemId)}/worksheets/${encodeURIComponent(sheetId)}/range(address='${address}')`, {
    method: "PATCH",
    body: JSON.stringify({ formulas }),
  });
}
