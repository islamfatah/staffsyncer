"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { IconCalendar, IconCalendarCheck, IconClock, IconLogout, IconSettings, IconSheet, IconUsers } from "./icons";
import { signOut } from "@/app/actions/auth";

const NAV = [
  { href: "/rooster", label: "Rooster", Icon: IconCalendar },
  { href: "/medewerkers", label: "Medewerkers", Icon: IconUsers },
  { href: "/bezetting", label: "Diensten & bezetting", Icon: IconClock },
  { href: "/beschikbaarheid", label: "Beschikbaarheid", Icon: IconCalendarCheck },
  { href: "/excel", label: "Excel", Icon: IconSheet },
  { href: "/instellingen", label: "Instellingen", Icon: IconSettings },
];

export function Sidebar({ locationName, userName, excelSoon = false }: { locationName: string; userName: string; excelSoon?: boolean }) {
  const path = usePathname();
  return (
    <nav aria-label="Hoofdmenu" className="flex w-full flex-col gap-1.5 bg-ink px-4 py-6 text-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0">
      <Link href="/rooster" className="px-2 pb-5">
        <Logo dark />
      </Link>
      <div className="flex flex-wrap gap-1.5 lg:flex-col">
        {NAV.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          if (href === "/excel" && excelSoon) {
            return (
              <span key={href} aria-disabled="true" title="Binnenkort beschikbaar" className="flex cursor-not-allowed items-center gap-3 rounded-[10px] px-3 py-3 font-medium text-[#6B7385]">
                <Icon />
                {label}
                <span className="ml-auto rounded-full bg-ink-700 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#A3ABB8]">Binnenkort</span>
              </span>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-[10px] px-3 py-3 ${active ? "bg-white font-semibold text-ink" : "font-medium text-[#D6DAE0] hover:bg-ink-800"}`}
            >
              <Icon />
              {label}
            </Link>
          );
        })}
      </div>
      <div className="mt-auto border-t border-ink-700 px-3 pt-4 text-[13px] text-[#A3ABB8]">
        {locationName}
        <br />
        Ingelogd als <strong className="text-white">{userName}</strong>
        <form action={signOut} className="mt-3">
          <button className="flex items-center gap-2 font-semibold text-white hover:text-brand">
            <IconLogout size={18} /> Uitloggen
          </button>
        </form>
      </div>
    </nav>
  );
}
