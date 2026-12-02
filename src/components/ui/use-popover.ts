"use client";
import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from "react";

type Pos = { top: number; left: number; width: number; above: boolean } | null;

/**
 * Popover dùng position: fixed (không bị overflow của dialog/card cắt),
 * tự lật lên trên khi không đủ chỗ phía dưới, đóng khi bấm ra ngoài hoặc nhấn Esc.
 */
export function usePopover(
  open: boolean,
  close: () => void,
  trigger: RefObject<HTMLElement | null>,
  pop: RefObject<HTMLElement | null>,
  minWidth = 0,
) {
  const [pos, setPos] = useState<Pos>(null);

  const measure = useCallback(() => {
    const t = trigger.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const h = pop.current?.offsetHeight ?? 0;
    const width = Math.max(r.width, minWidth);
    const below = window.innerHeight - r.bottom - 12;
    const above = h > 0 && below < h && r.top > below;
    const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - width - 8));
    const top = above ? Math.max(8, r.top - h - 8) : r.bottom + 8;
    setPos({ top, left, width, above });
  }, [trigger, pop, minWidth]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    measure();
    // đo lại một lần nữa sau khi nội dung đã có chiều cao thật
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const n = e.target as Node;
      if (trigger.current?.contains(n) || pop.current?.contains(n)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, close, measure, trigger, pop]);

  return pos;
}
