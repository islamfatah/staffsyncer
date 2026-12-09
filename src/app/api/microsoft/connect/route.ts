import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession } from "@/lib/session";
import { authorizeUrl, msConfigured } from "@/lib/microsoft";

export async function GET(req: Request) {
  const { user, profile } = await getSession();
  const origin = new URL(req.url).origin;
  if (!user || !profile || profile.role === "employee") return NextResponse.redirect(new URL("/inloggen", origin));
  if (!msConfigured()) return NextResponse.redirect(new URL("/excel?fout=config", origin));
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("ms_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
