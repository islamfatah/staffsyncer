"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCalendar, IconCalendarCheck, IconUser } from "@/components/icons";

const ITEMS = [
  { href: "/app", label: "Rooster", Icon: IconCalendar },
  { href: "/app/beschikbaarheid", label: "Beschikbaar", Icon: IconCalendarCheck },
  { href: "/app/profiel", label: "Profiel", Icon: IconUser },
];

export function AppNav() {
  const path = usePathname();
  return (
    <nav aria-label="App-menu" className="fixed bottom-0 left-1/2 grid w-full max-w-md -translate-x-1/2 grid-cols-3 border-t border-line bg-white px-1.5 pb-[max(14px,env(safe-area-inset-bottom))] pt-1.5">
      {ITEMS.map(({ href, label, Icon }) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-xs ${active ? "font-bold text-brand-700" : "font-semibold text-muted"}`}>
            <Icon size={22} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
