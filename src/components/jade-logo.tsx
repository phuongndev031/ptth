import { useId } from "react";

/** Vòng ngọc phỉ thúy: lỗ thật sự trong suốt (dùng mask), viền vàng mảnh, ánh sáng nhẹ */
export function JadeLogo({ size = 40 }: { size?: number; hole?: string }) {
  // id riêng cho mỗi bản: logo xuất hiện ở nhiều chỗ, trùng id sẽ làm mất màu
  const k = "jg" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
      <defs>
        <radialGradient id={`${k}g`} cx="30%" cy="24%" r="90%">
          <stop offset="0" stopColor="#a6ecd0" />
          <stop offset=".4" stopColor="#35a781" />
          <stop offset="1" stopColor="#0b3d2e" />
        </radialGradient>
        <linearGradient id={`${k}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6cf8e" />
          <stop offset="1" stopColor="#b8963f" />
        </linearGradient>
        <mask id={`${k}m`}>
          <rect width="48" height="48" fill="#fff" />
          <circle cx="24" cy="24" r="8" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${k}m)`}>
        <circle cx="24" cy="24" r="22" fill={`url(#${k}g)`} />
        <path d="M9 18C13 8 28 4 39 11" stroke="#fff" strokeOpacity=".5" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
      <circle cx="24" cy="24" r="8" fill="none" stroke={`url(#${k}r)`} strokeWidth="1.6" />
      <circle cx="24" cy="24" r="21.4" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth=".8" />
    </svg>
  );
}
