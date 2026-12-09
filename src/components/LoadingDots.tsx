export function LoadingDots({ label = "Bezig met laden" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-1.5">
      {[0, 1, 2].map((i) => (
        <span key={i} className="loading-dot h-2 w-2 rounded-full bg-current" style={{ animationDelay: `${i * 0.16}s` }} />
      ))}
    </span>
  );
}
