import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// For e-mail links (sign-up confirmation, invites, password reset):
// {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/app/wachtwoord
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const n = url.searchParams.get("next");
  const next = n && n.startsWith("/") && !n.startsWith("//") ? n : "/welkom";

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/inloggen?fout=link", url.origin));
}
