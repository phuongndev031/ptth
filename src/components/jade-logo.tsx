export function JadeLogo({ size = 40, hole = "var(--bg)" }: { size?: number; hole?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <radialGradient id="jg" cx="32%" cy="26%" r="85%">
          <stop offset="0" stopColor="#8ee0c0" />
          <stop offset=".45" stopColor="#2c9a76" />
          <stop offset="1" stopColor="#0b3d2e" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="21" fill="url(#jg)" />
      <circle cx="24" cy="24" r="7.5" fill={hole} />
      <circle cx="24" cy="24" r="7.5" fill="none" stroke="#c8a85a" strokeWidth="1.2" />
      <path d="M11 17c5-7 15-9 23-4" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
