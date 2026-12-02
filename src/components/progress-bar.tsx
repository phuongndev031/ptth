"use client";
import { useEffect, useState } from "react";

/** Thanh tiến độ kiểu "Mục tiêu tháng": cao 12px, gradient ngọc → vàng, chạy từ 0 khi hiện ra. */
export function ProgressBar({ pct, label }: { pct: number; label?: string }) {
  const target = Math.max(0, Math.min(100, pct));
  const [w, setW] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  return (
    <div className="h-3 overflow-hidden rounded-full bg-jade-soft" role="progressbar" aria-label={label} aria-valuenow={Math.round(target)} aria-valuemin={0} aria-valuemax={100}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#2c9a76] via-[#1f7a5c] to-[#c8a85a] transition-[width] duration-1000 ease-out"
        style={{ width: `${w}%` }}
      />
    </div>
  );
}
