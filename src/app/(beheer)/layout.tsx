import { Sidebar } from "@/components/Sidebar";
import { requireAdmin } from "@/lib/session";

export default async function BeheerLayout({ children }: { children: React.ReactNode }) {
  const { profile, location } = await requireAdmin();
  return (
    <div className="flex min-h-screen flex-col bg-paper lg:flex-row">
      <Sidebar locationName={location.name} userName={profile.full_name || "Beheerder"} />
      <main className="min-w-0 flex-1 px-5 py-7 lg:px-8">{children}</main>
    </div>
  );
}
