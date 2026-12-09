"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

const t = (fd: FormData, k: string, max = 120) => {
  const v = String(fd.get(k) ?? "").trim().slice(0, max);
  return v || null;
};

export async function saveLocation(fd: FormData) {
  const { supabase, location } = await requireAdmin();
  await supabase
    .from("locations")
    .update({
      name: t(fd, "name") ?? location.name,
      kind: t(fd, "kind") ?? "Tankstation",
      phone: t(fd, "phone"),
      street: t(fd, "street"),
      postal_code: t(fd, "postal_code", 12),
      city: t(fd, "city"),
      open_24h: fd.get("open_24h") === "yes",
    })
    .eq("id", location.id);
  revalidatePath("/", "layout");
}

export async function saveProfile(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  await supabase.from("profiles").update({ full_name: t(fd, "full_name"), phone: t(fd, "phone", 30) }).eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function saveCompany(fd: FormData) {
  const { supabase, org } = await requireAdmin();
  await supabase
    .from("organizations")
    .update({ name: t(fd, "name") ?? org.name, kvk: t(fd, "kvk", 20), btw: t(fd, "btw", 20), invoice_email: t(fd, "invoice_email") })
    .eq("id", org.id);
  revalidatePath("/instellingen");
}

export async function sendPasswordReset() {
  const { supabase, user } = await requireAdmin();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(user.email!, { redirectTo: `${site}/auth/callback?next=/app/wachtwoord` });
  return { error: error?.message };
}

// ---------------------------------------------------------------------
// Beheerders
// ---------------------------------------------------------------------
async function adminContext() {
  const ctx = await requireAdmin();
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY ontbreekt");
  return { ...ctx, admin: createAdminClient() };
}

/** Make an existing user of this organization (an employee with an app account) a manager. */
export async function makeAdmin(profileId: string) {
  const { admin, org } = await adminContext();
  const { data: target } = await admin.from("profiles").select("id, org_id, role").eq("id", profileId).maybeSingle();
  if (!target || target.org_id !== org.id) return { error: "Gebruiker niet gevonden" };
  if (target.role !== "employee") return {};
  const { error } = await admin.from("profiles").update({ role: "admin" }).eq("id", profileId);
  revalidatePath("/instellingen");
  return { error: error?.message };
}

/** Turn a manager back into a normal employee. The owner can't be changed. */
export async function removeAdmin(profileId: string) {
  const { admin, org, user } = await adminContext();
  if (profileId === user.id) return { error: "Je kunt jezelf niet als beheerder weghalen." };
  const { data: target } = await admin.from("profiles").select("id, org_id, role").eq("id", profileId).maybeSingle();
  if (!target || target.org_id !== org.id) return { error: "Gebruiker niet gevonden" };
  if (target.role === "owner") return { error: "De eigenaar blijft altijd beheerder." };
  const { error } = await admin.from("profiles").update({ role: "employee" }).eq("id", profileId);
  revalidatePath("/instellingen");
  return { error: error?.message };
}

/** Invite someone new as manager (no employee needed). */
export type InviteState = { error?: string; message?: string };
export async function inviteAdmin(_prev: InviteState, fd: FormData): Promise<InviteState> {
  const { admin, org, location } = await adminContext();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const full_name = String(fd.get("full_name") || "").trim().slice(0, 80);
  if (!email.includes("@") || !full_name) return { error: "Vul een naam en e-mailadres in." };
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/app/wachtwoord`, data: { full_name } });
  if (error || !data.user) {
    if (/already been registered|already registered|exists/i.test(error?.message ?? "")) {
      return { error: "Dit e-mailadres heeft al een account. Is het een medewerker van jou? Maak hem dan hieronder beheerder." };
    }
    return { error: error?.message ?? "Uitnodigen mislukt" };
  }
  const { error: pErr } = await admin.from("profiles").upsert({ id: data.user.id, org_id: org.id, location_id: location.id, role: "admin", full_name }, { onConflict: "id" });
  revalidatePath("/instellingen");
  return pErr ? { error: pErr.message } : { message: `${full_name} is uitgenodigd als beheerder.` };
}

/** Delete a manager's account completely (login gone). If they were also in the roster, they stay there without app access. */
export async function deleteAdmin(profileId: string) {
  const { admin, org, user } = await adminContext();
  if (profileId === user.id) return { error: "Je kunt jezelf niet verwijderen." };
  const { data: target } = await admin.from("profiles").select("id, org_id, role").eq("id", profileId).maybeSingle();
  if (!target || target.org_id !== org.id) return { error: "Gebruiker niet gevonden" };
  if (target.role === "owner") return { error: "De eigenaar kun je niet verwijderen." };
  if (target.role === "employee") return { error: "Dit is geen beheerder." };
  const { error } = await admin.auth.admin.deleteUser(profileId);
  revalidatePath("/instellingen");
  revalidatePath("/medewerkers");
  return { error: error?.message };
}
