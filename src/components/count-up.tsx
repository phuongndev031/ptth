"use client";
import { useEffect, useRef, useState } from "react";
import { num, short, vnd } from "@/lib/format";

const FORMATS = { num, vnd, short } as const;

/**
 * Số chạy từ giá trị hiện tại đến giá trị mới (lần đầu chạy từ 0).
 * fmt: "num" 1.234.567 · "vnd" 1.234.567 ₫ · "short" 1,2 tr
 * Tôn trọng cài đặt "giảm chuyển động" của hệ điều hành.
 */
export function CountUp({
  value,
  fmt = "num",
  duration = 900,
  decimals,
}: {
  value: number;
  fmt?: keyof typeof FORMATS;
  duration?: number;
  /** Số chữ số thập phân (dấu phẩy), VD 12,5 — bỏ qua fmt */
  decimals?: number;
}) {
  const [v, setV] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setV(value);
      return;
    }
    const a = from.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const cur = a + (value - a) * (1 - Math.pow(1 - p, 3)); // easeOutCubic
      from.current = cur;
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  if (decimals !== undefined) return <>{v.toFixed(decimals).replace(".", ",")}</>;
  return <>{FORMATS[fmt](Math.round(v))}</>;
}
