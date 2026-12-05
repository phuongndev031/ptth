"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePopover } from "./use-popover";

export type Option = { value: string; label: string };

export function Select({
  name,
  options,
  defaultValue,
  value,
  onChange,
  placeholder = "Chọn…",
  className = "",
  ariaLabel,
}: {
  name?: string;
  options: Option[];
  defaultValue?: string;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const val = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  const pos = usePopover(open, close, btn, pop, 180);

  const selIndex = Math.max(0, options.findIndex((o) => o.value === val));
  const current = options.find((o) => o.value === val);

  const openIt = () => {
    setActive(selIndex);
    setOpen(true);
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o) return;
    setInner(o.value);
    onChange?.(o.value);
    setOpen(false);
    btn.current?.focus();
  };

  // giữ mục đang chọn trong tầm nhìn: chỉ khi mở hoặc đổi bằng bàn phím
  // (không phụ thuộc vị trí popover, nếu không mỗi lần cuộn tay sẽ bị kéo ngược lại)
  const [tick, setTick] = useState(0);
  const shown = !!pos;
  useEffect(() => {
    if (!open || !shown) return;
    pop.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shown, tick]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openIt();
      }
      return;
    }
    const last = options.length - 1;
    if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(last, a + 1)), setTick((t) => t + 1));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(0, a - 1)), setTick((t) => t + 1));
    else if (e.key === "Home") (e.preventDefault(), setActive(0), setTick((t) => t + 1));
    else if (e.key === "End") (e.preventDefault(), setActive(last), setTick((t) => t + 1));
    else if (e.key === "Enter" || e.key === " ") (e.preventDefault(), pick(active));
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={val} />}
      <button
        ref={btn}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openIt())}
        onKeyDown={onKeyDown}
        className={`field flex w-full items-center justify-between gap-2 text-left ${open ? "!border-jade" : ""}`}
      >
        <span className={`truncate ${current ? "" : "text-muted"}`}>{current?.label ?? placeholder}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 text-muted transition-transform duration-300 ${open ? "rotate-180 text-jade" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          ref={pop}
          id={id}
          role="listbox"
          className={`pop ${pos?.above ? "pop-up" : ""}`}
          style={{
            top: pos?.top ?? 0,
            left: pos?.left ?? 0,
            minWidth: pos?.width,
            visibility: pos ? "visible" : "hidden",
          }}
        >
          <div className="select-list p-1.5">
            {options.map((o, i) => {
              const selected = o.value === val;
              return (
                <button
                  key={o.value || "__empty"}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-i={i}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(i)}
                  className={`opt ${i === active ? "opt-active" : ""} ${selected ? "opt-selected" : ""}`}
                >
                  <span className="flex-1 truncate">{o.label}</span>
                  {selected && (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l5 5L20 7" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
