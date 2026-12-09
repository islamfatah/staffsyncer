import Link from "next/link";
import { Logo } from "./Logo";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white font-display text-ink">
      <header className="border-b border-[#EEF0F2]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-6 py-3.5">
          <Link href="/" aria-label="StaffSyncer home"><Logo /></Link>
          <nav className="flex gap-5 text-[15px] font-semibold">
            <Link href="/privacy">Privacy</Link>
            <Link href="/voorwaarden">Voorwaarden</Link>
            <Link href="/inloggen" className="hidden sm:inline">Inloggen</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[760px] px-6 py-14">
        <h1 className="text-[40px] font-extrabold leading-tight tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Laatst bijgewerkt: {updated}</p>
        <div className="legal mt-8">{children}</div>
      </main>
      <footer className="bg-ink text-[#C5CBD5]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm">
          <Logo dark size={20} />
          <div className="flex gap-5">
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/voorwaarden" className="hover:text-white">Voorwaarden</Link>
            <a href="mailto:support@staffsyncer.com" className="hover:text-white">support@staffsyncer.com</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
