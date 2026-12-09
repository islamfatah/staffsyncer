import { AppNav } from "./AppNav";
import { requireEmployee } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireEmployee();
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-[#F4F4F2]">
      <div className="flex-1 pb-24">{children}</div>
      <AppNav />
    </div>
  );
}
