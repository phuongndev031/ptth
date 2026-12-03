"use client";
import { useActionState, useEffect, useState } from "react";
import { deleteBatch, saveBatch } from "@/actions/batches";
import type { BatchRow } from "@/lib/queries";
import { fmtDate, vnd } from "@/lib/format";
import { HistoryButton } from "./history-dialog";
import { ConfirmDelete, Dialog, Field, MoneyInput, Req, SheetForm } from "./sale-dialog";
import { DatePicker } from "./ui/date-picker";

const todayVN = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

function BatchForm({ batch, onDone }: { batch?: BatchRow; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveBatch, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <SheetForm title={batch ? "Sửa lô hàng" : "Nhập lô hàng"} action={action} onClose={onDone} pending={pending} submit="Lưu lô hàng" error={state?.error} errors={state?.errors}>
      {batch && <input type="hidden" name="id" value={batch.id} />}
      <Field name="name">
        <label className="label">Tên / mã lô <Req /></label>
        <input className="field" name="name" defaultValue={batch?.name} placeholder="VD: Lô T12-01" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field name="totalCost">
          <label className="label">Tổng tiền nhập (triệu đồng) <Req /></label>
          <MoneyInput name="totalCost" defaultValue={batch?.totalCost} placeholder="0" />
        </Field>
        <Field name="quantity">
          <label className="label">Số lượng vòng <Req /></label>
          <input className="field" name="quantity" inputMode="numeric" defaultValue={batch?.quantity} placeholder="0" />
        </Field>
      </div>
      <Field name="importedAt">
        <label className="label">Ngày nhập <Req /></label>
        <DatePicker name="importedAt" defaultValue={batch?.importedAt ?? todayVN()} />
      </Field>
      <div>
        <label className="label">Nhà cung cấp</label>
        <input className="field" name="supplier" defaultValue={batch?.supplier ?? ""} />
      </div>
      <div>
        <label className="label">Ghi chú</label>
        <textarea className="field" name="note" rows={2} defaultValue={batch?.note ?? ""} />
      </div>
    </SheetForm>
  );
}

export function NewBatchButton() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-jade">
        <span className="text-xl leading-none">+</span> Nhập lô hàng
      </button>
      <Dialog open={open} onClose={close}>
        <BatchForm onDone={close} />
      </Dialog>
    </>
  );
}

export function BatchRowActions({ batch }: { batch: BatchRow }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <div className="row-actions flex items-center justify-start gap-0.5 xl:justify-end">
        <HistoryButton entity="batch" id={batch.id} title={batch.name} />
        <button type="button" onClick={() => setOpen(true)} data-edit aria-label="Sửa lô hàng" data-tip="Sửa lô hàng" className="icon-btn tip">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20h4L18.5 9.5a2.1 2.1 0 00-3-3L5 17v3zM14 7l3 3" />
          </svg>
        </button>
        <button type="button" onClick={() => setConfirming(true)} aria-label="Xoá lô hàng" data-tip="Xoá lô hàng" className="icon-btn icon-btn-danger tip tip-danger">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
          </svg>
        </button>
      </div>
      <Dialog open={open} onClose={close}>
        <BatchForm batch={batch} onDone={close} />
      </Dialog>
      <ConfirmDelete
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Xoá lô hàng này?"
        detail={`${batch.name} · ${fmtDate(batch.importedAt)} · ${vnd(batch.totalCost)}${batch.sold ? ` · ${batch.sold} đơn đã bán sẽ chuyển về “Không thuộc lô”` : ""}`}
        onConfirm={() => deleteBatch(batch.id)}
      />
    </>
  );
}
