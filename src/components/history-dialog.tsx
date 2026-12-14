"use client";
import { useEffect, useState } from "react";
import { getHistory, type HistoryItem } from "@/actions/history";
import { Dialog } from "./sale-dialog";

const ACTION: Record<string, { label: string; dot: string; chip: string }> = {
  create: { label: "Tạo mới", dot: "bg-jade", chip: "bg-jade-soft text-jade" },
  update: { label: "Chỉnh sửa", dot: "bg-gold", chip: "bg-gold/15 text-gold" },
  payment: { label: "Thu thêm tiền", dot: "bg-jade", chip: "bg-jade-soft text-jade" },
  delete: { label: "Đã xoá", dot: "bg-rose", chip: "bg-rose-soft text-rose" },
  return: { label: "Hoàn hàng", dot: "bg-gold", chip: "bg-gold/15 text-gold" },
  unreturn: { label: "Huỷ hoàn", dot: "bg-gold", chip: "bg-gold/15 text-gold" },
};

const TZ = "Asia/Ho_Chi_Minh";
const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} ngày trước`;
  return "";
}

function Timeline({ items }: { items: HistoryItem[] }) {
  return (
    <ol className="relative ml-2 space-y-5 border-l-2 border-line pl-6">
      {items.map((h, i) => {
        const a = ACTION[h.action] ?? ACTION.update;
        return (
          <li key={h.id} className="relative">
            <span className={`absolute -left-[33px] top-1 h-4 w-4 rounded-full ring-4 ring-surface ${a.dot} ${i === 0 ? "shadow-[0_0_0_4px_color-mix(in_srgb,var(--jade)_22%,transparent)]" : ""}`} />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${a.chip}`}>{a.label}</span>
              <span className="tnum text-xs font-medium text-ink">
                {fmtTime(h.at)} · {fmtDay(h.at)}
              </span>
              {ago(h.at) && <span className="text-xs text-muted">({ago(h.at)})</span>}
            </div>
            {h.changes.length > 0 ? (
              <ul className="mt-2.5 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-bg/60">
                {h.changes.map((c) => (
                  <li key={c.label} className="grid grid-cols-[92px_minmax(0,1fr)] items-start gap-x-3 px-3 py-2 text-[13px] sm:grid-cols-[120px_minmax(0,1fr)]">
                    <span className="pt-0.5 text-xs text-muted">{c.label}</span>
                    {h.action === "create" ? (
                      <span className="break-words font-medium">{c.to}</span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                        <span className="break-words rounded-md bg-rose-soft px-1.5 py-0.5 text-rose line-through decoration-rose/50">{c.from ?? "—"}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                        <span className="break-words rounded-md bg-jade-soft px-1.5 py-0.5 font-medium text-jade">{c.to ?? "—"}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : h.action === "delete" ? (
              <p className="mt-1.5 text-[13px] text-muted">Đã xoá “{h.title}”.</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function HistoryBody({ entity, id, title, onClose }: { entity: string; id: number; title: string; onClose: () => void }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    getHistory(entity, id)
      .then((r) => live && setItems(r))
      .catch(() => live && setErr(true));
    return () => {
      live = false;
    };
  }, [entity, id]);

  return (
    <form className="sheet-form" onSubmit={(e) => e.preventDefault()}>
      <div className="sheet-grab" aria-hidden />
      <header className="sheet-head">
        <div className="min-w-0">
          <h2 className="font-serif text-[28px] font-semibold leading-tight">Lịch sử chỉnh sửa</h2>
          <p className="mt-0.5 truncate text-sm text-muted">{title}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="sheet-x">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <div className="sheet-body">
        {err ? (
          <p className="text-sm text-danger">Không tải được lịch sử. Hãy thử lại.</p>
        ) : !items ? (
          <div className="space-y-3" aria-busy="true">
            <div className="skeleton h-5 w-40" />
            <div className="skeleton h-24 w-full" />
            <div className="skeleton h-5 w-32" />
            <div className="skeleton h-16 w-full" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-serif text-xl font-semibold">Chưa có lịch sử</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Bản ghi này được tạo trước khi có tính năng lịch sử. Các chỉnh sửa từ nay sẽ được ghi lại tại đây.</p>
          </div>
        ) : (
          <Timeline items={items} />
        )}
      </div>
    </form>
  );
}

/** Nút xem lịch sử chỉnh sửa của một bản ghi (đặt trong nhóm nút hành động của dòng) */
export function HistoryButton({ entity, id, title }: { entity: "sale" | "batch" | "expense"; id: number; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Lịch sử chỉnh sửa" data-tip="Lịch sử chỉnh sửa" className="icon-btn tip">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 12a8.5 8.5 0 108.5-8.5A8.5 8.5 0 005.6 6.3L3.5 8.5M3.5 4v4.5H8M12 8v4.2l2.8 1.8" />
        </svg>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <HistoryBody entity={entity} id={id} title={title} onClose={() => setOpen(false)} />
      </Dialog>
    </>
  );
}
