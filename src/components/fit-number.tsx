"use client";
import { useLayoutEffect, useRef } from "react";

/**
 * Số tiền lớn tự thu nhỏ chữ cho vừa bề ngang của khung chứa (không bao giờ tràn),
 * bắt đầu từ cỡ chữ do CSS đặt (giữ nguyên các cỡ theo breakpoint).
 */
export function FitNumber({ className = "", min = 12, children }: { className?: string; min?: number; children: React.ReactNode }) {
  const box = useRef<HTMLParagraphElement>(null);
  const inner = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const p = box.current;
    const s = inner.current;
    if (!p || !s) return;
    const fit = () => {
      p.style.fontSize = ""; // về cỡ chữ gốc của CSS
      let size = parseFloat(getComputedStyle(p).fontSize);
      const room = p.clientWidth;
      while (s.scrollWidth > room && size > min) {
        size -= 0.5;
        p.style.fontSize = `${size}px`;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(p);
    ro.observe(s); // số đang chạy (CountUp) đổi độ rộng liên tục
    return () => ro.disconnect();
  }, [children, min]);

  return (
    <p ref={box} className={className}>
      <span ref={inner} className="inline-block whitespace-nowrap">
        {children}
      </span>
    </p>
  );
}
