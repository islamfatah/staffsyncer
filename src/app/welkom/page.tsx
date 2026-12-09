import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const metadata = { title: "Welkom" };

// After sign-up: create the organization once, then go to the roster.
export default async function Welkom() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect("/inloggen");
  if (profile) redirect(profile.role === "employee" ? "/app" : "/rooster");

  const meta = user.user_metadata as { business?: string; full_name?: string };
  const { error } = await supabase.rpc("create_organization", {
    p_business: meta.business || "Mijn vestiging",
    p_full_name: meta.full_name || user.email?.split("@")[0] || "Beheerder",
  });
  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Er ging iets mis bij het aanmaken van je account</h1>
          <p className="mt-2 text-muted">{error.message}</p>
          <p className="mt-2 text-sm text-muted">Mail ons op support@staffsyncer.com als dit blijft gebeuren.</p>
        </div>
      </main>
    );
  }
  redirect("/medewerkers");
}
