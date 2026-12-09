"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AVATAR_COLORS, CONTRACTS, LEVELS, SKILLS } from "@/lib/types";

export type FormState = { ok?: boolean; error?: string; message?: string };

function num(v: FormDataEntryValue | null): number | null {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export async function saveEmployee(_prev: FormState, fd: FormData): Promise<FormState> {
  const { supabase, location } = await requireAdmin();
  const id = String(fd.get("id") || "");
  const full_name = String(fd.get("full_name") || "").trim();
  const email = String(fd.get("email") || "").trim().toLowerCase() || null;
  const level = String(fd.get("level"));
  const contract = String(fd.get("contract"));
  if (!full_name) return { error: "Vul een naam in." };
  if (!LEVELS.some((l) => l.value === level) || !CONTRACTS.some((c) => c.value === contract)) return { error: "Kies ervaring en contract." };

  const row = {
    location_id: location.id,
    full_name,
    email,
    level,
    contract,
    min_hours: num(fd.get("min_hours")) ?? 0,
    max_hours: contract === "freelancer" && !fd.get("max_hours") ? null : num(fd.get("max_hours")),
    hourly_rate: num(fd.get("hourly_rate")),
    skills: fd.getAll("skills").map(String).filter((s) => (location.skills ?? SKILLS).includes(s)),
    active: id ? fd.get("active") === "on" : true,
  };

  if (id) {
    const { error } = await supabase.from("employees").update(row).eq("id", id).eq("location_id", location.id);
    if (error) return { error: error.message };
  } else {
    const { count } = await supabase.from("employees").select("id", { count: "exact", head: true }).eq("location_id", location.id);
    const { data, error } = await supabase
      .from("employees")
      .insert({ ...row, color: AVATAR_COLORS[(count ?? 0) % AVATAR_COLORS.length] })
      .select("id")
      .single();
    if (error) return { error: error.message };
    const { user } = await requireAdmin();
    const isSelf = !!email && !!user.email && email === user.email.toLowerCase();
    if (email && (fd.get("invite") === "on" || isSelf)) {
      const inv = await inviteById(data.id);
      revalidatePath("/medewerkers");
      if (inv.error) return { ok: true, message: `Opgeslagen, maar uitnodigen lukte niet: ${inv.error}` };
      return { ok: true, message: inv.linkedSelf ? "Je staat erin en bent gekoppeld aan je eigen account. Je ziet je diensten in de app zodra het rooster gepubliceerd is." : `${full_name} is toegevoegd en uitgenodigd voor de app.` };
    }
  }
  revalidatePath("/medewerkers");
  return { ok: true, message: id ? "Wijzigingen opgeslagen." : `${full_name} is toegevoegd.` };
}

export async function deleteEmployee(id: string) {
  const { supabase, location } = await requireAdmin();
  const { error } = await supabase.from("employees").delete().eq("id", id).eq("location_id", location.id);
  revalidatePath("/medewerkers");
  return { error: error?.message };
}

export async function inviteEmployee(id: string) {
  await requireAdmin();
  const r = await inviteById(id);
  revalidatePath("/medewerkers");
  return r;
}

async function inviteById(id: string): Promise<{ error?: string; linkedSelf?: boolean }> {
  const { supabase, location, profile, user } = await requireAdmin();
  const { data: emp } = await supabase.from("employees").select("*").eq("id", id).eq("location_id", location.id).single();
  if (!emp) return { error: "Medewerker niet gevonden" };
  if (!emp.email) return { error: "Geen e-mailadres ingevuld" };

  // The manager added him- or herself: link to the existing account instead of inviting.
  if (user.email && emp.email.toLowerCase() === user.email.toLowerCase()) {
    await supabase.from("employees").update({ profile_id: null }).eq("profile_id", user.id).neq("id", emp.id);
    const { error } = await supabase.from("employees").update({ profile_id: user.id, invited_at: null }).eq("id", emp.id);
    return error ? { error: error.message } : { linkedSelf: true };
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: "SUPABASE_SERVICE_ROLE_KEY ontbreekt" };

  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(emp.email, {
    redirectTo: `${site}/app/wachtwoord`,
    data: { full_name: emp.full_name },
  });
  if (error || !data.user) {
    const msg = error?.message ?? "";
    if (/already been registered|already registered|exists/i.test(msg)) return { error: "Dit e-mailadres heeft al een StaffSyncer-account. Gebruik een ander e-mailadres, of laat de medewerker contact opnemen met support@staffsyncer.com." };
    return { error: msg || "Uitnodigen mislukt" };
  }

  const { error: pErr } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, org_id: profile.org_id, location_id: location.id, role: "employee", full_name: emp.full_name }, { onConflict: "id" });
  if (pErr) return { error: pErr.message };
  await admin.from("employees").update({ profile_id: data.user.id, invited_at: new Date().toISOString() }).eq("id", emp.id);
  return {};
}

export async function addSkill(name: string) {
  const { supabase, location } = await requireAdmin();
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 40);
  if (!clean) return { error: "Vul een naam in" };
  const current = location.skills ?? SKILLS;
  if (current.some((s) => s.toLowerCase() === clean.toLowerCase())) return { error: "Bestaat al" };
  const { error } = await supabase.from("locations").update({ skills: [...current, clean] }).eq("id", location.id);
  revalidatePath("/medewerkers");
  revalidatePath("/instellingen");
  return { error: error?.message };
}

export async function removeSkill(name: string) {
  const { supabase, location } = await requireAdmin();
  const current = location.skills ?? SKILLS;
  const { error } = await supabase.from("locations").update({ skills: current.filter((s) => s !== name) }).eq("id", location.id);
  if (error) return { error: error.message };
  // also take it off everyone who had it
  const { data: emps } = await supabase.from("employees").select("id, skills").eq("location_id", location.id).contains("skills", [name]);
  await Promise.all((emps ?? []).map((e) => supabase.from("employees").update({ skills: (e.skills as string[]).filter((s) => s !== name) }).eq("id", e.id)));
  revalidatePath("/medewerkers");
  revalidatePath("/instellingen");
  return {};
}
