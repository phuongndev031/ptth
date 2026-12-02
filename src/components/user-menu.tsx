"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { logout } from "@/actions/auth";

type Pref = "light" | "dark" | "system";
const KEY = "theme";

const resolve = (p: Pref) =>
  p === "dark" || (p === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";

function apply(p: Pref) {
  document.documentElement.dataset.theme = resolve(p);
}

const THEMES: { key: Pref; label: string; icon: React.ReactNode }[] = [
  {
    key: "light",
    label: "Sáng",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
      </>
    ),
  },
  { key: "dark", label: "Tối", icon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" /> },
  {
    key: "system",
    label: "Hệ thống",
    icon: (
      <>
        <rect x="3" y="4.5" width="18" height="12" rx="2.5" />
        <path d="M8.5 20h7M12 16.5V20" />
      </>
    ),
  },
];

const Svg = ({ children, size = 18 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/**
 * Nút avatar tròn → menu nhỏ: chọn giao diện Sáng / Tối / Hệ thống và Đăng xuất.
 * variant "header": nút tròn ở thanh trên (mobile), menu xổ xuống, canh phải.
 * variant "sidebar": hàng trong sidebar (desktop), menu xổ lên.
 */
export function UserMenu({ variant = "header" }: { variant?: "header" | "sidebar" }) {
  const [open, setOpen] = useState(false);
  const [pref, setPref] = useState<Pref>("system");
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    setPref(saved === "light" || saved === "dark" ? saved : "system");
  }, []);

  // "Hệ thống": theo dõi khi máy đổi sáng/tối
  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [pref]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const choose = (p: Pref) => {
    setPref(p);
    if (p === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, p);
    apply(p);
  };

  const avatar = (
    <span className="user-avatar">
      <Svg size={variant === "header" ? 20 : 18}>
        <circle cx="12" cy="8.5" r="3.6" />
        <path d="M4.8 20c.9-3.6 3.9-5.6 7.2-5.6s6.3 2 7.2 5.6" />
      </Svg>
    </span>
  );

  return (
    <div ref={root} className={variant === "header" ? "relative" : "relative mt-auto border-t border-white/10 pt-4"}>
      {variant === "header" ? (
        <button
          type="button"
          aria-label="Tài khoản và giao diện"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`user-btn ${open ? "is-open" : ""}`}
        >
          {avatar}
        </button>
      ) : (
        <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="nav-link user-row w-full">
          {avatar}
          <span className="sb-label flex-1 text-left">Chloe Ha</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`sb-label transition-transform ${open ? "" : "rotate-180"}`}>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      )}

      {open && (
        <div role="menu" aria-label="Tài khoản" className={`user-pop ${variant === "header" ? "user-pop-down" : "user-pop-up"}`}>
          <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
            <span className="user-avatar user-avatar-lg">
              <Svg size={22}>
                <circle cx="12" cy="8.5" r="3.6" />
                <path d="M4.8 20c.9-3.6 3.9-5.6 7.2-5.6s6.3 2 7.2 5.6" />
              </Svg>
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">Chloe Ha</p>
              <p className="mt-0.5 truncate text-xs text-muted">Phỉ Thúy Thiên Hường</p>
            </div>
          </div>

          <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Giao diện</p>
          <div className="theme-seg" role="radiogroup" aria-label="Giao diện">
            {THEMES.map((t) => (
              <button key={t.key} type="button" role="radio" aria-checked={pref === t.key} data-on={pref === t.key} onClick={() => choose(t.key)}>
                <Svg size={18}>{t.icon}</Svg>
                {t.label}
              </button>
            ))}
          </div>

          <div className="my-2 border-t border-line" />
          <form action={logout}>
            <button role="menuitem" className="user-item user-item-danger">
              <Svg>
                <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
              </Svg>
              Đăng xuất
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
