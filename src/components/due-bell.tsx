"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fmtDate, short, vnd } from "@/lib/format";

export type DueItem = { id: number; itemName: string; customer: string | null; dueAt: string | null; owed: number; days: number | null };

const when = (d: number | null) => (d === null ? "Chưa hẹn ngày" : d < 0 ? `Quá hạn ${-d} ngày` : d === 0 ? "Hôm nay" : `Còn ${d} ngày`);

function Row({ it, onGo }: { it: DueItem; onGo: () => void }) {
  const late = it.days !== null && it.days < 0;
  return (
    <li>
      <Link href={`/orders?status=debt&id=${it.id}`} onClick={onGo} className="bell-row">
        <span className={`bell-dot ${late ? "is-late" : "is-soon"}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{it.itemName}</span>
          <span className="block truncate text-xs text-muted">
            {it.customer ? `${it.customer}` : "Khách lẻ"}
            {it.dueAt ? ` · hẹn ${fmtDate(it.dueAt).slice(0, 5)}` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`tnum block text-sm font-semibold ${late ? "text-rose" : ""}`}>{vnd(it.owed)}</span>
          <span className={`block text-xs ${late ? "font-semibold text-rose" : "text-muted"}`}>{when(it.days)}</span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Chuông nổi góc dưới bên phải: toàn bộ khoản nợ chưa thu, chia nhóm quá hạn / sắp đến hạn (3 ngày tới) / còn lại.
 */
export function DueBell({ items }: { items: DueItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const late = items.filter((i) => i.days !== null && i.days < 0);
  const soon = items.filter((i) => i.days !== null && i.days >= 0 && i.days <= 3);
  const later = items.filter((i) => i.days === null || i.days > 3);
  const total = items.reduce((s, i) => s + i.owed, 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={root} className="bell-float">
      {open && (
        <div role="dialog" aria-label="Nhắc nợ" className="bell-pop">
          <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
            <p className="font-serif text-xl font-semibold">Nhắc thu nợ</p>
            {items.length > 0 && <p className="tnum text-xs text-muted">Tổng {vnd(total)}</p>}
          </div>

          <div className="bell-scroll">
            {items.length === 0 ? (
              <p className="px-4 pb-6 pt-3 text-center text-sm text-muted">
                Không có khoản nợ nào chưa thu.
              </p>
            ) : (
              <>
                {late.length > 0 && (
                  <section>
                    <p className="bell-h text-rose">Quá hạn · {late.length}</p>
                    <ul>{late.map((i) => <Row key={i.id} it={i} onGo={close} />)}</ul>
                  </section>
                )}
                {soon.length > 0 && (
                  <section>
                    <p className="bell-h">Sắp đến hạn (3 ngày tới) · {soon.length}</p>
                    <ul>{soon.map((i) => <Row key={i.id} it={i} onGo={close} />)}</ul>
                  </section>
                )}
                {later.length > 0 && (
                  <section>
                    <p className="bell-h">Các khoản còn lại · {later.length}</p>
                    <ul>{later.map((i) => <Row key={i.id} it={i} onGo={close} />)}</ul>
                  </section>
                )}
              </>
            )}
          </div>

          <Link href="/orders?status=debt" onClick={close} className="bell-foot">
            Xem tất cả khoản nợ →
          </Link>
        </div>
      )}

      <button
        type="button"
        aria-label={items.length ? `Nhắc nợ: ${items.length} khoản` : "Nhắc nợ"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`bell-btn ${open ? "is-open" : ""} ${late.length ? "has-late" : ""}`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
          <path d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {items.length > 0 && <span className={`bell-badge ${late.length ? "is-late" : ""}`}>{items.length}</span>}
      </button>
    </div>
  );
}
