"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePopover } from "./ui/use-popover";

export type BatchOption = { id: number; label: string };

/**
 * Lọc nhiều lô hàng: bấm để mở danh sách có ô tick, chọn xong tự áp dụng sau 0,5 giây
 * (tham số ?b=1,3 trên URL, giữ nguyên các tham số khác như p, from, to).
 */
export function BatchFilter({
  base,
  params,
  options,
  selected,
}: {
  base: string;
  /** các tham số giữ nguyên (p, from, to…) */
  params: Record<string, string | undefined>;
  options: BatchOption[];
  selected: number[];
}) {
  const router = useRouter();
  const [sel, setSel] = useState<number[]>(selected);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const close = useCallback(() => setOpen(false), []);
  const pos = usePopover(open, close, btn, pop, 280, "right");
  const key = selected.join(",");
  useEffect(() => setSel(selected), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: number[]) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
    if (next.length) u.set("b", next.join(","));
    router.replace(`${base}?${u}`, { scroll: false });
  };
  const change = (next: number[]) => {
    setSel(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(next), 500);
  };
  const toggle = (id: number) => change(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);

  const label = sel.length === 0 ? "Lọc theo lô hàng (đang xem tất cả)" : `Lọc theo lô hàng (đã chọn ${sel.length})`;

  return (
    <div className="relative shrink-0">
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen(!open)}
        className={`relative grid h-[46px] cursor-pointer w-[46px] place-items-center rounded-full border bg-surface transition-colors hover:border-jade hover:text-jade ${
          open || sel.length ? "border-jade text-jade" : "border-line text-muted"
        }`}
      >
        {/* icon lô hàng: thùng hàng */}
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M4 7.5l8 4.5 8-4.5" />
          <path d="M12 12v9" />
        </svg>
        {sel.length > 0 && (
          <span className="tnum absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-jade px-1 text-[10px] font-bold text-white">
            {sel.length}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={pop}
          role="listbox"
          aria-multiselectable="true"
          className={`pop ${pos?.above ? "pop-up" : ""}`}
          style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, minWidth: pos?.width, visibility: pos ? "visible" : "hidden" }}
        >
          <div className="flex items-center justify-between px-3.5 pb-1 pt-2.5 text-xs">
            <span className="font-semibold uppercase tracking-wider text-muted">Chọn lô hàng</span>
            {sel.length > 0 && (
              <button type="button" className="font-medium text-jade hover:underline" onClick={() => change([])}>
                Bỏ chọn hết
              </button>
            )}
          </div>
          <div className="select-list p-1.5">
            {options.length === 0 && <p className="px-3 py-3 text-sm text-muted">Chưa có lô hàng nào</p>}
            {options.map((o) => {
              const on = sel.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => toggle(o.id)}
                  className={`opt cursor-pointer ${on ? "opt-selected" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border ${on ? "border-jade bg-jade text-white" : "border-line"}`}
                  >
                    {on && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    )}
                  </span>
                  <span className="flex-1 truncate">{o.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
