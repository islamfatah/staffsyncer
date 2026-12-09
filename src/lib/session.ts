import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Location, Organization, Profile } from "./types";

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  return { supabase, user, profile };
}

/** For admin pages: returns the profile, organization and active location, or redirects. */
export async function requireAdmin() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/inloggen");
  if (!profile) redirect("/welkom");
  if (profile.role === "employee") redirect("/app");

  const { data: org } = await supabase.from("organizations").select("*").eq("id", profile.org_id).single<Organization>();
  let location: Location | null = null;
  if (profile.location_id) {
    const { data } = await supabase.from("locations").select("*").eq("id", profile.location_id).maybeSingle<Location>();
    location = data;
  }
  if (!location) {
    const { data } = await supabase.from("locations").select("*").eq("org_id", profile.org_id).order("created_at").limit(1).maybeSingle<Location>();
    location = data;
  }
  if (!org || !location) redirect("/welkom");
  return { supabase, user, profile, org, location };
}

/** For the employee app. */
export async function requireEmployee() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/app/login");
  const { data: employee } = await supabase.from("employees").select("*").eq("profile_id", user.id).maybeSingle();
  return { supabase, user, profile, employee };
}
