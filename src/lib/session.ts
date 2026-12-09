import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Location, Organization, Profile } from "./types";

export type SessionUser = { id: string; email: string | null; user_metadata: Record<string, unknown> };

/**
 * Reads the logged-in user from the session cookie. getClaims() verifies the JWT locally
 * (no round trip to Supabase Auth on new projects), and cache() makes sure layout + page
 * share one result per request.
 */
const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  const user: SessionUser | null = c
    ? { id: String(c.sub), email: (c.email as string | undefined) ?? null, user_metadata: (c.user_metadata as Record<string, unknown>) ?? {} }
    : null;
  return { supabase, user };
});

export const getSession = cache(async () => {
  const { supabase, user } = await getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  return { supabase, user, profile };
});

type ProfileJoined = Profile & { organizations: Organization | null; locations: Location | null };

/** For admin pages: profile, organization and location in ONE query, or a redirect. */
export const requireAdmin = cache(async () => {
  const { supabase, user } = await getUser();
  if (!user) redirect("/inloggen");
  const { data } = await supabase
    .from("profiles")
    .select("*, organizations(*), locations(*)")
    .eq("id", user.id)
    .maybeSingle<ProfileJoined>();
  if (!data) redirect("/welkom");
  if (data.role === "employee") redirect("/app");

  const { organizations: org, locations, ...profile } = data;
  let location = locations;
  if (!location) {
    const { data: first } = await supabase.from("locations").select("*").eq("org_id", data.org_id).order("created_at").limit(1).maybeSingle<Location>();
    location = first;
  }
  if (!org || !location) redirect("/welkom");
  return { supabase, user, profile: profile as Profile, org, location };
});

/** For the employee app. */
export const requireEmployee = cache(async () => {
  const { supabase, user } = await getUser();
  if (!user) redirect("/app/login");
  const [{ data: profile }, { data: employee }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>(),
    supabase.from("employees").select("*").eq("profile_id", user.id).maybeSingle(),
  ]);
  return { supabase, user, profile, employee };
});
