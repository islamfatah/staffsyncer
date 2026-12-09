export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 32) / 40} viewBox="0 0 40 32" aria-hidden="true">
      <g strokeLinejoin="round" strokeWidth={3}>
        <polygon points="20,2 31,2 12,20 1,20" fill="#00D49A" stroke="#00D49A" />
        <polygon points="28,12 39,12 20,30 9,30" fill="#00C28C" stroke="#00C28C" />
      </g>
    </svg>
  );
}

export function Logo({ dark = false, size = 23 }: { dark?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={Math.round(size * 1.75)} />
      <span className="font-display font-extrabold tracking-tight" style={{ fontSize: size, color: dark ? "#fff" : "#0A0F1A" }}>
        Staff<span style={{ color: dark ? "#00D49A" : "#00B383" }}>Syncer</span>
      </span>
    </span>
  );
}
