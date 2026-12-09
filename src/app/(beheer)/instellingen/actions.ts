"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";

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
