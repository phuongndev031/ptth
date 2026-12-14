import type { CSSProperties } from "react";
import { ClickRow } from "./click-row";
import type { Sale } from "@/db/schema";
import { CATEGORY_COLOR } from "@/lib/categories";
import { owed } from "@/lib/debt";
import { dayParts, fmtDate, num, short, vnd } from "@/lib/format";
import { todayVN } from "@/lib/period";
import { SaleRowActions } from "./sale-dialog";

const COLS = "xl:grid-cols-[minmax(0,2.6fr)_minmax(120px,1fr)_minmax(110px,1fr)_minmax(130px,1.1fr)_208px]";

function DebtBadge({ s, today, className }: { s: Sale; today: string; className: string }) {
  const late = !!s.dueAt && s.dueAt < today;
  return (
    <p className={`tnum rounded-full px-2 py-0.5 text-[11px] font-semibold ${late ? "bg-rose text-white" : "bg-rose-soft text-rose"} ${className}`}>
      {s.paid > 0 ? "Cọc " + short(s.paid) + " · " : ""}Nợ {short(owed(s.price, s.paid))}
      {s.dueAt ? ` · hẹn ${fmtDate(s.dueAt).slice(0, 5)}` : ""}
      {late ? " (quá hạn)" : ""}
    </p>
  );
}

/** Danh sách đơn gom theo ngày: mỗi ngày một thẻ, có tổng doanh thu / số đơn của ngày đó. */
export function OrdersList({ rows, linked = {} }: { rows: Sale[]; linked?: Record<number, number> }) {
  const today = todayVN();
  const groups: { day: string; items: Sale[] }[] = [];
  for (const s of rows) {
    const g = groups[groups.length - 1];
    if (g && g.day === s.soldAt) g.items.push(s);
    else groups.push({ day: s.soldAt, items: [s] });
  }

  return (
    <div className="space-y-4">
      {/* Tiêu đề cột (desktop) */}
      <div className={`hidden gap-3 px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted xl:grid ${COLS}`}>
        <span>Sản phẩm</span>
        <span>Loại</span>
        <span className="text-right">Giá bán</span>
        <span className="text-right">Lợi nhuận</span>
        <span />
      </div>

      {groups.map((g) => {
        const rev = g.items.reduce((s, r) => s + (r.returnedAt ? r.paid - r.refundAmount : r.consigned ? r.price - r.cost : r.price), 0);
        const active = g.items.filter((r) => !r.returnedAt).length;
        const back = g.items.length - active;
        return (
          <section key={g.day} className="card no-lift overflow-hidden !border-line">
            <header className="day-head flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:gap-3 sm:px-5">
              <h3 className="font-soft whitespace-nowrap text-[15px] font-bold tracking-tight sm:text-[17px]">{dayParts(g.day).dow}<span className="mx-1.5 font-semibold text-muted sm:mx-2">·</span>{dayParts(g.day).date}</h3>
              <p className="tnum whitespace-nowrap text-xs text-muted sm:text-sm">
                {active} đơn{back > 0 ? ` (+${back} hoàn)` : ""} · <b className="text-ink">{vnd(rev)}</b>
              </p>
            </header>
            <ul className="divide-y divide-line/70">
              {g.items.map((s) => {
                const c = CATEGORY_COLOR[s.category] ?? CATEGORY_COLOR["Khác"];
                const extra = linked[s.id] ?? 0;
                const returned = !!s.returnedAt;
                const kept = s.paid - s.refundAmount;
                const profit = returned ? kept - extra : s.price - s.cost - extra;
                const base = returned ? kept : s.consigned ? s.price - s.cost : s.price;
                const margin = base > 0 ? Math.round((profit / base) * 100) : 0;
                return (
                  <ClickRow
key={s.id}
                    style={{ "--c": c } as CSSProperties}
                    className={`order-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 xl:gap-y-0 xl:px-5 ${COLS}`}
                  >
                    {/* Sản phẩm */}
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="order-avatar" aria-hidden>
                        {s.itemName.trim()[0]?.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium leading-snug">
                          {s.consigned && (
                            <span className="mr-1.5 rounded-full bg-gold/15 px-2 py-0.5 align-middle text-[11px] font-semibold text-gold">
                              Bán hộ{s.ownerName ? ` · ${s.ownerName}` : ""}
                            </span>
                          )}
                          {returned && (
                            <span className="tip mr-1.5 cursor-help rounded-full bg-rose-soft px-2 py-0.5 align-middle text-[11px] font-semibold text-rose" data-tip={s.returnReason ? `Lý do: ${s.returnReason}` : "Đơn đã hoàn hàng"}>
                              Đã hoàn · {fmtDate(s.returnedAt!).slice(0, 5)}
                            </span>
                          )}
                          {s.itemName}
                        </p>
                        <p className="truncate text-xs text-muted">
                          <span className="xl:hidden">{s.category}</span>
                          {s.customer && <span className="xl:hidden"> · </span>}
                          {s.customer ? `Khách: ${s.customer}` : <span className="hidden xl:inline">Khách lẻ</span>}
                          {s.note ? ` · ${s.note}` : ""}
                        </p>
                      </div>
                    </div>

                    {/* Loại (desktop) */}
                    <div className="hidden xl:block">
                      <span className="cat-badge">{s.category}</span>
                    </div>

                    {/* Giá bán + lợi nhuận (mobile gộp một cột) */}
                    <div className="text-right xl:col-start-3">
                      <p className={`tnum font-semibold ${returned ? "text-muted line-through" : ""}`}>{vnd(s.price)}</p>
                      {returned && <p className="tnum text-[11px] text-muted">Hoàn {short(s.refundAmount)} · giữ {short(kept)}</p>}
                      {!returned && s.consigned && <p className="tnum text-[11px] text-muted">Trả chủ shop {short(s.cost)}</p>}
                      {!returned && s.paid < s.price && <DebtBadge s={s} today={today} className="mt-0.5 hidden xl:inline-block" />}
                      <p className="tnum text-xs text-jade xl:hidden">+{vnd(profit)}</p>
                    </div>
                    {/* Điện thoại: nhãn nợ xuống dòng riêng để không chiếm chỗ của tên sản phẩm */}
                    {!returned && s.paid < s.price && (
                      <div className="col-span-2 xl:hidden">
                        <DebtBadge s={s} today={today} className="inline-block" />
                      </div>
                    )}

                    {/* Lợi nhuận (desktop) */}
                    <div className="hidden text-right xl:block">
                      <p className="tnum font-medium text-jade">+{num(profit)} ₫</p>
                      <p className="text-xs text-muted">
                        Biên {margin}%{extra > 0 && <span className="tip cursor-help text-rose" data-tip={`Đã trừ chi phí kèm ${num(extra)} ₫`}> · −{short(extra)}</span>}
                      </p>
                    </div>

                    {/* Hành động */}
                    <div className="col-span-2 flex justify-start xl:col-span-1 xl:justify-end">
                      <SaleRowActions sale={s} />
                    </div>
                  </ClickRow>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
