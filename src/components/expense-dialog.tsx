"use client";
import { useActionState, useEffect, useState } from "react";
import { deleteExpense, saveExpense } from "@/actions/expenses";
import type { Expense } from "@/db/schema";
import { EXPENSE_HINT, EXPENSE_KINDS } from "@/lib/categories";
import { fmtDate, vnd } from "@/lib/format";
import { ConfirmDelete, Dialog, MoneyInput } from "./sale-dialog";
import { DatePicker } from "./ui/date-picker";
import { Select } from "./ui/select";

export type SaleOption = { id: number; soldAt: string; itemName: string; price: number };

const todayVN = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

function ExpenseForm({ expense, sales, onDone }: { expense?: Expense; sales: SaleOption[]; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveExpense, undefined);
  const [kind, setKind] = useState<string>(expense?.kind ?? EXPENSE_KINDS[0]);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const options = [
    { value: "", label: "Không gắn với đơn nào (chi phí chung)" },
    ...sales.map((s) => ({ value: String(s.id), label: `${fmtDate(s.soldAt).slice(0, 5)} · ${s.itemName} · ${vnd(s.price)}` })),
  ];

  return (
    <form action={action} className="space-y-4 p-6">
      <h2 className="font-serif text-3xl font-semibold">{expense ? "Sửa chi phí" : "Thêm chi phí"}</h2>
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <input type="hidden" name="kind" value={kind} />

      <div>
        <label className="label">Số tiền (triệu đồng)</label>
        <MoneyInput name="amount" defaultValue={expense?.amount} placeholder="0" autoFocus />
      </div>
      <div>
        <label className="label">Nội dung</label>
        <input className="field" name="title" defaultValue={expense?.title} placeholder="VD: Ship vòng cho chị Lan" />
      </div>
      <div>
        <label className="label">Loại chi phí</label>
        <div className="flex flex-wrap gap-2">
          {EXPENSE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`chip rounded-full border px-3.5 py-1.5 text-sm ${
                kind === k ? "border-jade bg-jade text-white" : "border-line bg-bg text-ink hover:border-jade"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted">{EXPENSE_HINT[kind]}</p>
      </div>
      <div>
        <label className="label">Ngày chi</label>
        <DatePicker name="spentAt" defaultValue={expense?.spentAt ?? todayVN()} />
      </div>
      <div>
        <label className="label">Gắn với đơn hàng (không bắt buộc)</label>
        <Select name="saleId" ariaLabel="Đơn hàng" defaultValue={expense?.saleId ? String(expense.saleId) : ""} options={options} />
        <p className="mt-1 text-xs text-muted">Chi phí gắn với đơn sẽ được trừ thẳng vào lợi nhuận của đơn đó.</p>
      </div>
      <div>
        <label className="label">Ghi chú (không bắt buộc)</label>
        <textarea className="field" name="note" rows={2} defaultValue={expense?.note ?? ""} />
      </div>

      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      <div className="flex gap-3 pt-1">
        <button type="button" className="btn btn-ghost flex-1" onClick={onDone}>
          Huỷ
        </button>
        <button className="btn btn-jade flex-[2]" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu chi phí"}
        </button>
      </div>
    </form>
  );
}

export function NewExpenseButton({ sales }: { sales: SaleOption[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-jade">
        <span className="text-xl leading-none">+</span> Thêm chi phí
      </button>
      <Dialog open={open} onClose={close}>
        <ExpenseForm sales={sales} onDone={close} />
      </Dialog>
    </>
  );
}

export function ExpenseRowActions({ expense, sales }: { expense: Expense; sales: SaleOption[] }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <div className="row-actions flex items-center justify-end gap-0.5">
        <button type="button" onClick={() => setOpen(true)} aria-label="Sửa chi phí" data-tip="Sửa chi phí" className="icon-btn tip">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20h4L18.5 9.5a2.1 2.1 0 00-3-3L5 17v3zM14 7l3 3" />
          </svg>
        </button>
        <button type="button" onClick={() => setConfirming(true)} aria-label="Xoá chi phí" data-tip="Xoá chi phí" className="icon-btn icon-btn-danger tip tip-danger">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
          </svg>
        </button>
      </div>
      <Dialog open={open} onClose={close}>
        <ExpenseForm expense={expense} sales={sales} onDone={close} />
      </Dialog>
      <ConfirmDelete
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Xoá khoản chi này?"
        detail={`${expense.title} · ${vnd(expense.amount)}`}
        onConfirm={() => deleteExpense(expense.id)}
      />
    </>
  );
}
