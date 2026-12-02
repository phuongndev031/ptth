"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PERIODS } from "@/lib/period";
import { DatePicker } from "./ui/date-picker";

/*
 * Next.js dựng lại toàn bộ trang (kể cả component này) mỗi khi đổi ?p=…,
 * nên trạng thái "viên ngọc đang ở đâu / người dùng vừa bấm gì" phải nằm
 * NGOÀI component để sống sót qua các lần dựng lại, và để bấm nhanh liên tiếp
 * không bị phản hồi cũ của server kéo viên ngọc lùi về.
 */
let shown: string | null = null; // tab mà viên ngọc đang hiển thị
let intent: string | null = null; // tab người dùng bấm gần nhất, server chưa xác nhận
let navTimer: ReturnType<typeof setTimeout> | undefined;
let intentTimer: ReturnType<typeof setTimeout> | undefined;

export function PeriodFilter({
  base,
  current,
  from,
  to,
  extra = {},
}: {
  base: string;
  current: string;
  from: string;
  to: string;
  extra?: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [sel, setSel] = useState(intent ?? current);
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const mounted = useRef(false);

  const put = (key: string, animate: boolean) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-key="${key}"]`);
    const p = pill.current;
    if (!el || !p) return;
    p.classList.toggle("no-anim", !animate);
    void p.offsetWidth; // chốt style hiện tại trước khi đổi → chắc chắn có transition
    p.style.width = `${el.offsetWidth}px`;
    p.style.transform = `translateX(${el.offsetLeft}px)`;
    if (animate) el.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    shown = key;
  };

  // Server xác nhận trang mới: chỉ nhận nếu khớp ý định, hoặc không còn ý định nào (back/forward)
  useEffect(() => {
    if (intent === null) setSel(current);
    else if (current === intent) {
      intent = null;
      clearTimeout(intentTimer);
      setSel(current);
    }
    // current khác intent → phản hồi cũ của lần bấm trước, bỏ qua
  }, [current]);

  // Đặt / trượt viên ngọc
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      if (shown && shown !== sel) {
        // Trang vừa được dựng lại giữa lúc đang trượt: tiếp tục từ chỗ cũ
        put(shown, false);
        void pill.current?.offsetWidth;
        put(sel, true);
      } else {
        put(sel, false);
      }
      return;
    }
    put(sel, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel]);

  // Canh lại khi đổi cỡ cửa sổ / font tải xong (không animate)
  const selRef = useRef(sel);
  selRef.current = sel;
  useEffect(() => {
    const on = () => put(selRef.current, false);
    window.addEventListener("resize", on);
    document.fonts?.ready.then(on);
    return () => window.removeEventListener("resize", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const href = (p: string) => {
    const u = new URLSearchParams();
    u.set("p", p);
    for (const [k, v] of Object.entries(extra)) if (v) u.set(k, v);
    return `${base}?${u}`;
  };

  const choose = (key: string) => {
    intent = key;
    setSel(key);
    const url = href(key);
    // Chờ viên ngọc trượt xong rồi mới chuyển trang; bấm tiếp thì huỷ lần chờ trước (debounce)
    clearTimeout(navTimer);
    navTimer = setTimeout(() => router.push(url, { scroll: false }), 460);
    // Phòng trường hợp trang không bao giờ xác nhận: tự bỏ ý định sau 6s
    clearTimeout(intentTimer);
    intentTimer = setTimeout(() => (intent = null), 6000);
  };

  return (
    <div className="space-y-3">
      <div className="seg" ref={box}>
        <span ref={pill} key="pill" className="seg-pill" aria-hidden />
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={href(p.key)}
            data-key={p.key}
            data-active={sel === p.key}
            scroll={false}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              if (p.key !== sel) choose(p.key);
            }}
          >
            {p.label}
          </Link>
        ))}
      </div>
      {sel === "custom" && (
        <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-bg/60 p-3" action={base}>
          <input type="hidden" name="p" value="custom" />
          {Object.entries(extra).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          <div>
            <label className="label">Từ ngày</label>
            <DatePicker name="from" defaultValue={from} className="w-44" />
          </div>
          <div>
            <label className="label">Đến ngày</label>
            <DatePicker name="to" defaultValue={to} className="w-44" />
          </div>
          <button className="btn btn-jade">Xem</button>
        </form>
      )}
    </div>
  );
}
