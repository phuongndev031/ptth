"use client";
import { useActionState, useEffect, useState } from "react";
import { saveGoal } from "@/actions/settings";
import { vnd } from "@/lib/format";
import { Dialog, MoneyInput } from "./sale-dialog";

function GoalForm({ goal, onDone }: { goal: number; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveGoal, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={action} className="space-y-4 p-6">
      <h2 className="font-serif text-3xl font-semibold">Mục tiêu doanh thu tháng</h2>
      <div>
        <label className="label">Mục tiêu mỗi tháng (triệu đồng)</label>
        <MoneyInput name="goal" defaultValue={goal || undefined} placeholder="VD: 150" autoFocus />
        <p className="mt-1 text-xs text-muted">Áp dụng cho mọi tháng. Để trống rồi lưu nếu muốn bỏ mục tiêu.</p>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3 pt-1">
        <button type="button" className="btn btn-ghost flex-1" onClick={onDone}>
          Huỷ
        </button>
        <button className="btn btn-jade flex-[2]" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu mục tiêu"}
        </button>
      </div>
    </form>
  );
}

export function GoalCard({
  goal,
  revenue,
  day,
  daysInMonth,
  month,
}: {
  goal: number;
  revenue: number;
  day: number;
  daysInMonth: number;
  month: number;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const left = daysInMonth - day;
  const pct = goal ? Math.round((revenue / goal) * 100) : 0;
  const done = goal > 0 && revenue >= goal;
  const remain = Math.max(0, goal - revenue);
  const perDay = left > 0 ? remain / left : remain;
  const forecast = day ? (revenue / day) * daysInMonth : 0;

  return (
    <div className="card flex flex-col justify-between gap-4 p-5 lg:col-span-2 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="stat-label">Mục tiêu tháng {month}</p>
          {goal > 0 ? (
            <p className="tnum mt-2 text-[28px] font-bold leading-none">
              {pct}
              <span className="ml-0.5 text-lg font-semibold text-gold">%</span>
              <span className="ml-3 text-sm font-medium text-muted">
                {vnd(revenue)} / {vnd(goal)}
              </span>
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">Đặt một con số để theo dõi tiến độ mỗi ngày.</p>
          )}
        </div>
        <button type="button" onClick={() => setOpen(true)} className={`btn ${goal ? "btn-ghost" : "btn-jade"} !h-10 !px-4 text-sm`}>
          {goal ? "Đổi mục tiêu" : "Đặt mục tiêu"}
        </button>
      </div>

      {goal > 0 && (
        <>
          <div>
            <div className="h-3 overflow-hidden rounded-full bg-jade-soft" role="progressbar" aria-valuenow={Math.min(pct, 100)} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2c9a76] via-[#1f7a5c] to-[#c8a85a] transition-[width] duration-700"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted">
              <span>Ngày {day}/{daysInMonth}</span>
              <span>{left > 0 ? `Còn ${left} ngày` : "Hôm nay là ngày cuối tháng"}</span>
            </div>
          </div>
          <p className="text-sm text-muted">
            {done ? (
              <b className="text-jade">Đã vượt mục tiêu {vnd(revenue - goal)}.</b>
            ) : (
              <>
                Cần thêm <b className="tnum text-ink">{vnd(remain)}</b>
                {left > 0 && <> (khoảng <b className="tnum text-ink">{vnd(perDay)}</b>/ngày)</>}.
              </>
            )}{" "}
            {!done && day > 0 && (
              <>
                Với nhịp hiện tại, cuối tháng dự kiến <b className={`tnum ${forecast >= goal ? "text-jade" : "text-[#a8483a]"}`}>{vnd(forecast)}</b>.
              </>
            )}
          </p>
        </>
      )}

      <Dialog open={open} onClose={close}>
        <GoalForm goal={goal} onDone={close} />
      </Dialog>
    </div>
  );
}
