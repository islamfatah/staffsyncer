import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/session";
import { SKILLS, type Employee } from "@/lib/types";
import { EmployeesView } from "./EmployeesView";

export const metadata = { title: "Medewerkers" };

export default async function MedewerkersPage() {
  const { supabase, location } = await requireAdmin();
  const { data } = await supabase.from("employees").select("*").eq("location_id", location.id).order("full_name");
  const employees = (data ?? []) as Employee[];
  return (
    <div>
      <PageHeader eyebrow={`Team · ${employees.length} personen`} title="Medewerkers" />
      <EmployeesView employees={employees} skills={location.skills ?? SKILLS} />
    </div>
  );
}
