"use client";
import { useCallback, useRef, useState } from "react";
import { todayVN } from "@/lib/period";
import { usePopover } from "./use-popover";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const MONTHS = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`);

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
const show = (s?: string) => {
  const p = parse(s);
  return p ? `${pad(p.d)}/${pad(p.m + 1)}/${p.y}` : "";
};

export function DatePicker({
  name,
  defaultValue,
  value,
  onChange,
  className = "",
  placeholder = "dd/mm/yyyy",
}: {
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const val = value ?? inner;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "months">("days");
  const base = parse(val) ?? parse(todayVN())!;
  const [view, setView] = useState({ y: base.y, m: base.m });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const pos = usePopover(open, close, btn, pop, 304);
  const today = todayVN();

  const toggle = () => {
    if (!open) {
      const p = parse(val) ?? parse(today)!;
      setView({ y: p.y, m: p.m });
      setMode("days");
    }
    setOpen(!open);
  };
  const pick = (s: string) => {
    setInner(s);
    onChange?.(s);
    setOpen(false);
    btn.current?.focus();
  };
  const shift = (dm: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + dm, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  // 6 tuần × 7 ngày, tuần bắt đầu từ Thứ Hai
  const first = new Date(view.y, view.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => new Date(view.y, view.m, 1 - offset + i));

  const Chevron = ({ dir, onClick, label }: { dir: 1 | -1; onClick: () => void; label: string }) => (
    <button type="button" aria-label={label} onClick={onClick} className="cal-nav">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir === -1 ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );

  return (
    <div className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={val} />}
      <button
        ref={btn}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className={`field flex w-full items-center justify-between gap-2 text-left ${open ? "!border-jade" : ""}`}
      >
        <span className={`tnum ${val ? "" : "text-muted"}`}>{show(val) || placeholder}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 transition-colors ${open ? "text-jade" : "text-muted"}`}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>

      {open && (
        <div
          ref={pop}
          role="dialog"
          aria-label="Chọn ngày"
          className={`pop p-3 ${pos?.above ? "pop-up" : ""}`}
          style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, width: 304, visibility: pos ? "visible" : "hidden" }}
        >
          <div className="mb-2 flex items-center justify-between">
            <Chevron dir={-1} label="Trước" onClick={() => (mode === "days" ? shift(-1) : setView((v) => ({ ...v, y: v.y - 1 })))} />
            <button type="button" onClick={() => setMode(mode === "days" ? "months" : "days")} className="cal-title">
              {mode === "days" ? `Tháng ${view.m + 1}, ${view.y}` : view.y}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${mode === "months" ? "rotate-180" : ""}`}>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <Chevron dir={1} label="Sau" onClick={() => (mode === "days" ? shift(1) : setView((v) => ({ ...v, y: v.y + 1 })))} />
          </div>

          {mode === "days" ? (
            <>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="py-1">{w}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-0.5">
                {cells.map((d) => {
                  const s = iso(d);
                  const out = d.getMonth() !== view.m;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => pick(s)}
                      aria-label={show(s)}
                      aria-pressed={s === val}
                      className={`cal-day ${out ? "cal-out" : ""} ${s === today ? "cal-today" : ""} ${s === val ? "cal-sel" : ""}`}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-sm">
                <button type="button" className="cal-link" onClick={() => pick(today)}>Hôm nay</button>
                <button type="button" className="cal-link !text-muted" onClick={close}>Đóng</button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {MONTHS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setView((v) => ({ ...v, m: i }));
                    setMode("days");
                  }}
                  className={`cal-month ${i === view.m ? "cal-sel" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
