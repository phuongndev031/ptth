import type { CSSProperties } from "react";
import { ClickRow } from "./click-row";
import type { ExpenseRow } from "@/db/schema";
import { EXPENSE_COLOR } from "@/lib/categories";
import { dayParts, vnd } from "@/lib/format";
import { ExpenseRowActions, type SaleOption } from "./expense-dialog";

const COLS = "xl:grid-cols-[minmax(0,2.6fr)_minmax(120px,1fr)_minmax(130px,1.1fr)_164px]";

export function ExpensesList({ rows, sales }: { rows: ExpenseRow[]; sales: SaleOption[] }) {
  const groups: { day: string; items: ExpenseRow[] }[] = [];
  for (const e of rows) {
    const g = groups[groups.length - 1];
    if (g && g.day === e.spentAt) g.items.push(e);
    else groups.push({ day: e.spentAt, items: [e] });
  }

  return (
    <div className="space-y-4">
      <div className={`hidden gap-3 px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted xl:grid ${COLS}`}>
        <span>Nội dung</span>
        <span>Loại</span>
        <span className="text-right">Số tiền</span>
        <span />
      </div>

      {groups.map((g) => (
        <section key={g.day} className="card no-lift overflow-hidden !border-line">
          <header className="day-head flex items-center justify-between gap-2 border-b border-line px-4 py-3 sm:gap-3 sm:px-5">
            <h3 className="font-soft whitespace-nowrap text-[15px] font-bold tracking-tight sm:text-[17px]">{dayParts(g.day).dow}<span className="mx-1.5 font-semibold text-muted sm:mx-2">·</span>{dayParts(g.day).date}</h3>
            <p className="tnum whitespace-nowrap text-xs text-muted sm:text-sm">
              {g.items.length} khoản · <b className="text-ink">{vnd(g.items.reduce((s, r) => s + r.amount, 0))}</b>
            </p>
          </header>
          <ul className="divide-y divide-line/70">
            {g.items.map((e) => (
              <ClickRow
key={e.id}
                style={{ "--c": EXPENSE_COLOR[e.kind] ?? EXPENSE_COLOR["Khác"] } as CSSProperties}
                className={`order-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 xl:gap-y-0 xl:px-5 ${COLS}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="order-avatar" aria-hidden>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium leading-snug">{e.title}</p>
                    <p className="truncate text-xs text-muted">
                      <span className="xl:hidden">{e.kind} · </span>
                      {e.batchName ? <>Lô: <span className="text-jade">{e.batchName}</span></> : e.saleName ? <>Đơn: <span className="text-jade">{e.saleName}</span></> : "Chi phí chung"}
                      {e.note ? ` · ${e.note}` : ""}
                    </p>
                  </div>
                </div>
                <div className="hidden xl:block">
                  <span className="cat-badge">{e.kind}</span>
                </div>
                <div className="text-right xl:col-start-3">
                  <p className="tnum font-semibold text-rose">−{vnd(e.amount)}</p>
                </div>
                <div className="col-span-2 flex justify-start xl:col-span-1 xl:justify-end">
                  <ExpenseRowActions expense={e} sales={sales} />
                </div>
              </ClickRow>
))}
          </ul>
        </section>
      ))}
    </div>
  );
}
