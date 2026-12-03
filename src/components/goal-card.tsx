"use client";
import { useActionState, useEffect, useState } from "react";
import { saveGoal } from "@/actions/settings";
import { vnd } from "@/lib/format";
import { CountUp } from "./count-up";
import { ProgressBar } from "./progress-bar";
import { Dialog, Field, MoneyInput, SheetForm } from "./sale-dialog";

function GoalForm({ goal, onDone }: { goal: number; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveGoal, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <SheetForm title="Mục tiêu doanh thu tháng" action={action} onClose={onDone} pending={pending} submit="Lưu mục tiêu" error={state?.error} errors={state?.errors}>
      <Field name="goal">
        <label className="label">Mục tiêu mỗi tháng (triệu đồng)</label>
        <MoneyInput name="goal" defaultValue={goal || undefined} placeholder="VD: 150" autoFocus />
        <p className="mt-1 text-xs text-muted">Áp dụng cho mọi tháng. Để trống rồi lưu nếu muốn bỏ mục tiêu.</p>
      </Field>
    </SheetForm>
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
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="stat-label">Mục tiêu tháng {month}</p>
          <button type="button" onClick={() => setOpen(true)} className={`btn ${goal ? "btn-ghost" : "btn-jade"} !h-9 shrink-0 whitespace-nowrap !px-3.5 text-sm`}>
            {goal ? "Đổi mục tiêu" : "Đặt mục tiêu"}
          </button>
        </div>
        {goal > 0 ? (
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="tnum text-[32px] font-bold leading-none">
              <CountUp value={pct} />
              <span className="ml-0.5 text-lg font-semibold text-gold">%</span>
            </p>
            <p className="tnum text-sm font-medium text-muted">
              <CountUp value={revenue} fmt="vnd" /> / {vnd(goal)}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">Đặt một con số để theo dõi tiến độ mỗi ngày.</p>
        )}
      </div>

      {goal > 0 && (
        <>
          <div>
            <ProgressBar pct={pct} label="Tiến độ mục tiêu tháng" />
            <div className="mt-2 flex justify-between text-xs text-muted">
              <span>Ngày {day}/{daysInMonth}</span>
              <span>{left > 0 ? `Còn ${left} ngày` : "Hôm nay là ngày cuối tháng"}</span>
            </div>
          </div>
          {done ? (
            <p className="rounded-2xl bg-jade-soft px-4 py-3 text-sm font-semibold text-jade">Đã vượt mục tiêu {vnd(revenue - goal)}.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-line bg-bg px-3.5 py-3">
                <p className="text-xs text-muted">Cần thêm</p>
                <p className="tnum mt-1 text-[15px] font-bold leading-tight sm:text-base"><CountUp value={remain} fmt="vnd" /></p>
                {left > 0 && <p className="tnum mt-0.5 text-xs text-muted">≈ <CountUp value={perDay} fmt="vnd" />/ngày</p>}
              </div>
              <div className="rounded-2xl border border-line bg-bg px-3.5 py-3">
                <p className="text-xs text-muted">Dự kiến cuối tháng</p>
                <p className={`tnum mt-1 text-[15px] font-bold leading-tight sm:text-base ${forecast >= goal ? "text-jade" : "text-rose"}`}><CountUp value={forecast} fmt="vnd" /></p>
                <p className="mt-0.5 text-xs text-muted">theo nhịp hiện tại</p>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={open} onClose={close}>
        <GoalForm goal={goal} onDone={close} />
      </Dialog>
    </div>
  );
}
