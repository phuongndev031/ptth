"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Thanh tiến trình mảnh trên cùng: chạy ngay khi bấm đổi trang / đổi bộ lọc,
 * hoàn tất khi trang mới đã hiện. Giúp thấy phản hồi tức thì khi mạng hoặc server chậm.
 */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const [w, setW] = useState(0); // 0 = ẩn
  const [show, setShow] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const done = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const start = () => {
    clearInterval(timer.current);
    clearTimeout(done.current);
    setShow(true);
    setW(12);
    // tiến chậm dần, không bao giờ tự chạm 100% (chỉ khi trang xong)
    timer.current = setInterval(() => setW((x) => (x < 90 ? x + (90 - x) * 0.12 : x)), 200);
  };

  // Bắt mọi lần bấm vào liên kết nội bộ
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    // capture: chạy trước trình xử lý của <Link> (nó gọi preventDefault)
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Trang mới đã hiện → chạy nốt rồi ẩn
  useEffect(() => {
    clearInterval(timer.current);
    setW(100);
    done.current = setTimeout(() => {
      setShow(false);
      setW(0);
    }, 350);
    return () => clearTimeout(done.current);
  }, [path, search]);

  useEffect(() => () => clearInterval(timer.current), []);

  return (
    <div className="nav-progress" data-show={show} aria-hidden>
      <div style={{ width: `${w}%` }} />
    </div>
  );
}
