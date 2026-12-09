import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/session";
import { exchangeCode, graph } from "@/lib/microsoft";
import { encrypt } from "@/lib/crypto";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/excel?${q}`, url.origin));
  const jar = await cookies();
  const expected = jar.get("ms_oauth_state")?.value;
  jar.delete("ms_oauth_state");

  const err = url.searchParams.get("error");
  if (err) {
    const desc = url.searchParams.get("error_description") ?? "";
    // AADSTS65001 / 90094 = admin approval required in the company's Microsoft tenant
    if (/admin|65001|90094|consent/i.test(desc + err)) return back("fout=beheerder");
    return back(`fout=${encodeURIComponent(err)}`);
  }
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return back("fout=state");

  const { supabase, location } = await requireAdmin();
  try {
    const t = await exchangeCode(code);
    if (!t.refresh_token) return back("fout=geen-token");
    const me = await graph<{ mail?: string; userPrincipalName?: string }>(t.access_token, "/me?$select=mail,userPrincipalName");
    await supabase.from("excel_settings").upsert(
      { location_id: location.id, ms_email: me.mail || me.userPrincipalName || null, ms_refresh_token: encrypt(t.refresh_token), updated_at: new Date().toISOString() },
      { onConflict: "location_id" },
    );
    return back("gekoppeld=1");
  } catch (e) {
    return back(`fout=${encodeURIComponent(e instanceof Error ? e.message : "onbekend")}`);
  }
}
