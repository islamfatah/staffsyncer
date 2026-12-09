export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="text-[13px] font-semibold uppercase tracking-[1.5px] text-brand-700">{eyebrow}</div>}
        <h1 className="mt-0.5 font-display text-[34px] font-extrabold leading-tight tracking-tight sm:text-[38px] text-ink">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </header>
  );
}
