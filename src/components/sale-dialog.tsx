"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { collectPayment, deleteSale, returnSale, saveSale, unreturnSale } from "@/actions/sales";
import { CATEGORIES } from "@/lib/categories";
import { owed, payStatus } from "@/lib/debt";
import { fmtDate, vnd } from "@/lib/format";
import { useBatches } from "./batch-context";
import { HistoryButton } from "./history-dialog";
import { DatePicker } from "./ui/date-picker";
import { Select } from "./ui/select";
import type { Sale } from "@/db/schema";

const nf = new Intl.NumberFormat("vi-VN");
const todayVN = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

/** đồng → chuỗi "triệu" để hiển thị trong ô nhập, VD 12500000 → "12,5" */
const toMillions = (dong?: number) =>
  dong ? String(Math.round((dong / 1e6) * 1e6) / 1e6).replace(".", ",") : "";
/** chuỗi triệu (cho phép "." hoặc ",") → đồng nguyên, VD "12.5" / "12,5" → 12500000 */
const toDong = (s: string) => Math.round(parseFloat(s.replace(",", ".")) * 1e6) || 0;

/**
 * Ô nhập tiền tính bằng TRIỆU ĐỒNG; chấp nhận cả "." và "," làm dấu thập phân.
 * Giá trị gửi lên server (input ẩn) luôn là số đồng nguyên.
 */
export function MoneyInput({ name, defaultValue, autoFocus, ...rest }: { name: string; defaultValue?: number; placeholder?: string; autoFocus?: boolean }) {
  const [v, setV] = useState(toMillions(defaultValue));
  const dong = toDong(v);
  const ref = useRef<HTMLInputElement>(null);
  // Chỉ tự focus trên máy có chuột; trên điện thoại focus sẽ bật bàn phím che mất form
  useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) ref.current?.focus();
  }, [autoFocus]);
  return (
    <div>
      <div className="relative">
        <input type="hidden" name={name} value={dong} />
        <input
          ref={ref}
          {...rest}
          value={v}
          inputMode="decimal"
          autoComplete="off"
          className="field tnum has-suffix"
          onChange={(e) => {
            let s = e.target.value.replace(/[^\d.,]/g, "");
            const i = s.search(/[.,]/);
            if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/[.,]/g, "").slice(0, 6); // 1 dấu thập phân, tối đa 6 số lẻ
            setV(s);
          }}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">triệu</span>
      </div>
      {dong > 0 && <p className="tnum mt-1.5 text-xs text-muted">= {nf.format(dong)} ₫</p>}
    </div>
  );
}

type FieldCtxValue = { errors: Record<string, string>; clear: (name: string) => void };
const FieldCtx = createContext<FieldCtxValue>({ errors: {}, clear: () => {} });

/** Dấu sao đỏ đánh dấu ô bắt buộc */
export const Req = () => (
  <span className="text-danger" aria-hidden>
    *
  </span>
);

/** Bọc một ô nhập (nhãn + input): khi server báo lỗi cho ô `name` thì viền đỏ + hiện chữ lỗi ngay dưới ô; sửa ô là hết đỏ */
export function Field({ name, children }: { name: string; children: React.ReactNode }) {
  const c = useContext(FieldCtx);
  const msg = c.errors[name];
  const clear = () => msg && c.clear(name);
  return (
    <div data-invalid={msg ? "" : undefined} onInput={clear} onClick={clear}>
      {children}
      {msg && (
        <p role="alert" className="field-error">
          {msg}
        </p>
      )}
    </div>
  );
}

/**
 * Khi server báo lưu xong: đóng modal NGAY, rồi mới làm mới dữ liệu trang ở nền.
 * (Trước đây action tự revalidate nên modal phải chờ cả trang dựng lại xong mới đóng; mạng chậm là bị treo "Đang lưu…".)
 */
export function useSaved(state: { ok?: boolean } | undefined, onDone: () => void) {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) {
      onDone();
      router.refresh();
    }
  }, [state, onDone, router]);
}

/** Khung form dùng chung cho mọi modal: tiêu đề + nút đóng cố định trên, nội dung cuộn, nút hành động cố định dưới */
export function SheetForm({
  title,
  action,
  onClose,
  pending,
  submit,
  pendingLabel = "Đang lưu…",
  error,
  errors,
  children,
}: {
  title: string;
  action: (fd: FormData) => void;
  onClose: () => void;
  pending: boolean;
  submit: string;
  pendingLabel?: string;
  error?: string;
  /** lỗi theo từng ô: tên ô → thông báo (hiện viền đỏ + chữ dưới ô, bọc ô bằng <Field name=…>) */
  errors?: Record<string, string>;
  children: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [cleared, setCleared] = useState<string[]>([]);
  const shown: Record<string, string> = {};
  for (const [k, v] of Object.entries(errors ?? {})) if (!cleared.includes(k)) shown[k] = v;
  const ctx: FieldCtxValue = { errors: shown, clear: (k) => setCleared((c) => (c.includes(k) ? c : [...c, k])) };

  // Lưu quá lâu (mạng chậm / máy chủ đang thức dậy): báo cho người dùng biết thay vì quay mãi
  const router = useRouter();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, [pending]);

  // Sau mỗi lần lưu bị từ chối: cuộn tới và focus ô lỗi đầu tiên
  useEffect(() => {
    if (pending || !errors || !Object.keys(errors).length) return;
    const box = formRef.current?.querySelector<HTMLElement>("[data-invalid]");
    box?.scrollIntoView({ block: "center", behavior: "smooth" });
    box?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, button")?.focus({ preventScroll: true });
  }, [pending, errors]);

  return (
    // Gửi bằng onSubmit (không dùng form action) để khi server báo lỗi, React không xoá sạch các ô đã nhập
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setCleared([]);
        startTransition(() => action(fd));
      }}
      className="sheet-form"
    >
      <div className="sheet-grab" aria-hidden />
      <header className="sheet-head">
        <h2 className="font-serif text-[28px] font-semibold leading-tight">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Đóng" className="sheet-x">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <div className="sheet-body">
        <FieldCtx.Provider value={ctx}>{children}</FieldCtx.Provider>
        {error && <p className="text-sm text-danger">{error}</p>}
        {slow && (
          <p className="rounded-xl border border-gold/50 bg-gold/10 p-3 text-sm leading-relaxed">
            Máy chủ đang phản hồi chậm. Dữ liệu có thể đã được lưu. Bấm{" "}
            <button type="button" className="font-semibold text-jade underline" onClick={() => (router.refresh(), onClose())}>
              Đóng và làm mới
            </button>{" "}
            rồi xem lại danh sách trước khi lưu lại, để tránh bị trùng.
          </p>
        )}
      </div>
      <footer className="sheet-foot">
        <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
          Huỷ
        </button>
        <button className="btn btn-jade flex-[2]" disabled={pending}>
          {pending ? pendingLabel : submit}
        </button>
      </footer>
    </form>
  );
}

function SaleForm({ sale, onDone }: { sale?: Sale; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveSale, undefined);
  const batches = useBatches();
  const [cat, setCat] = useState<string>(sale?.category ?? CATEGORIES[0]);
  const [consigned, setConsigned] = useState(sale?.consigned ?? false);
  const st = sale ? payStatus(sale.price, sale.paid) : "paid";
  const [mode, setMode] = useState<"full" | "deposit" | "none">(st === "paid" ? "full" : st === "partial" ? "deposit" : "none");
  useSaved(state, onDone);

  return (
    <SheetForm title={sale ? "Sửa đơn bán" : "Bán hàng"} action={action} onClose={onDone} pending={pending} submit="Lưu đơn" error={state?.error} errors={state?.errors}>
      {sale && <input type="hidden" name="id" value={sale.id} />}
      <input type="hidden" name="category" value={cat} />
      <input type="hidden" name="consigned" value={consigned ? "1" : "0"} />

      <div className="flex gap-2 rounded-full border border-line bg-bg p-1">
        {(
          [
            [false, "Hàng của mình"],
            [true, "Bán hộ"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => setConsigned(k)}
            className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition ${
              consigned === k ? "bg-jade text-white" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {consigned && (
        <div>
          <label className="label">Tên chủ shop</label>
          <input className="field" name="ownerName" defaultValue={sale?.ownerName ?? ""} placeholder="VD: Shop Ngọc Lan" />
        </div>
      )}

      <Field name="price">
        <label className="label">Giá bán (triệu đồng) <Req /></label>
        <MoneyInput name="price" defaultValue={sale?.price} placeholder="0" autoFocus />
      </Field>
      <Field name="itemName">
        <label className="label">Sản phẩm <Req /></label>
        <input className="field" name="itemName" defaultValue={sale?.itemName} placeholder="VD: Vòng tay phỉ thúy băng chủng" />
      </Field>
      <div>
        <label className="label">Loại</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`chip rounded-full border px-3.5 py-1.5 text-sm ${
                cat === c ? "border-jade bg-jade text-white" : "border-line bg-bg text-ink hover:border-jade"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      {!consigned && (
      <Field name="batchId">
        <label className="label">Bán từ lô hàng <Req /></label>
        <Select
          name="batchId"
          ariaLabel="Lô hàng"
          defaultValue={sale?.batchId ? String(sale.batchId) : "none"}
          options={[
            { value: "none", label: "Không thuộc lô" },
            ...batches
              .filter((b) => b.remaining > 0 || b.id === sale?.batchId)
              .map((b) => ({ value: String(b.id), label: `${b.name} · ${fmtDate(b.importedAt)} · còn ${b.remaining}/${b.quantity}` })),
          ]}
        />
      </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field name="cost">
          <label className="label">{consigned ? "Giá thu lại" : "Giá vốn (triệu đồng)"}</label>
          <MoneyInput name="cost" defaultValue={sale?.cost} placeholder="0" />
        </Field>
        <Field name="soldAt">
          <label className="label">Ngày bán <Req /></label>
          <DatePicker name="soldAt" defaultValue={sale?.soldAt ?? todayVN()} />
        </Field>
      </div>
      <div className="space-y-3 rounded-2xl border border-line bg-bg/50 p-3.5">
        <input type="hidden" name="payMode" value={mode} />
        <div>
          <label className="label">Khách thanh toán</label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["full", "Thu đủ"],
                ["deposit", "Đã cọc"],
                ["none", "Chưa thu (nợ)"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`chip rounded-full border px-3.5 py-1.5 text-sm ${
                  mode === k
                    ? k === "full" ? "border-jade bg-jade text-white" : "border-[#c0674f] bg-[#c0674f] text-white"
                    : "border-line bg-surface text-ink hover:border-jade"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {mode === "deposit" && (
          <Field name="paid">
            <label className="label">Số tiền đã cọc (triệu đồng) <Req /></label>
            <MoneyInput name="paid" defaultValue={st === "partial" ? sale?.paid : undefined} placeholder="0" />
          </Field>
        )}
        {mode !== "full" && (
          <Field name="dueAt">
            <label className="label">Hẹn thu nốt ngày</label>
            <DatePicker name="dueAt" defaultValue={sale?.dueAt ?? ""} />
          </Field>
        )}
      </div>
      <div>
        <label className="label">Khách hàng</label>
        <input className="field" name="customer" defaultValue={sale?.customer ?? ""} />
      </div>
      <div>
        <label className="label">Ghi chú</label>
        <textarea className="field" name="note" rows={2} defaultValue={sale?.note ?? ""} />
      </div>
    </SheetForm>
  );
}

export function Dialog({ open, onClose, children, small }: { open: boolean; onClose: () => void; children: React.ReactNode; small?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={small ? "sheet sheet-sm" : "sheet"}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {open && children}
    </dialog>
  );
}

export function NewSaleButton({ variant = "button" }: { variant?: "button" | "sidebar" | "tab" }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      {variant === "tab" ? (
        <button
          onClick={() => setOpen(true)}
          aria-label="Bán hàng"
          className="fab-float btn-gold grid h-14 w-14 place-items-center rounded-full"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className={`btn ${variant === "sidebar" ? "btn-gold w-full" : "btn-jade"}`}>
          <span className="text-xl leading-none">+</span> <span className={variant === "sidebar" ? "sb-label" : ""}>Bán hàng</span>
        </button>
      )}
      <Dialog open={open} onClose={close}>
        <SaleForm onDone={close} />
      </Dialog>
    </>
  );
}

function CollectForm({ sale, onDone }: { sale: Sale; onDone: () => void }) {
  const [state, action, pending] = useActionState(collectPayment, undefined);
  useSaved(state, onDone);
  const left = owed(sale.price, sale.paid);
  return (
    <SheetForm title="Thu tiền" action={action} onClose={onDone} pending={pending} submit="Xác nhận đã thu" error={state?.error} errors={state?.errors}>
      <input type="hidden" name="id" value={sale.id} />
      <div className="rounded-2xl border border-line bg-bg/60 p-3.5 text-sm">
        <p className="font-medium">{sale.itemName}</p>
        <p className="tnum mt-1 text-muted">
          Giá bán {vnd(sale.price)} · đã thu {vnd(sale.paid)}
        </p>
        <p className="tnum mt-1 font-semibold text-rose">Còn nợ {vnd(left)}</p>
      </div>
      <Field name="amount">
        <label className="label">Khách trả lần này (triệu đồng) <Req /></label>
        <MoneyInput name="amount" defaultValue={left} placeholder="0" autoFocus />
        <p className="mt-1 text-xs text-muted">Mặc định là số còn nợ. Nhập nhỏ hơn nếu khách trả thêm một phần.</p>
      </Field>
    </SheetForm>
  );
}

function ReturnForm({ sale, onDone }: { sale: Sale; onDone: () => void }) {
  const [state, action, pending] = useActionState(returnSale, undefined);
  useSaved(state, onDone);
  return (
    <SheetForm title="Hoàn hàng" action={action} onClose={onDone} pending={pending} submit="Xác nhận hoàn hàng" error={state?.error} errors={state?.errors}>
      <input type="hidden" name="id" value={sale.id} />
      <div className="rounded-2xl border border-line bg-bg/60 p-3.5 text-sm">
        <p className="font-medium">{sale.itemName}</p>
        <p className="tnum mt-1 text-muted">
          Giá bán {vnd(sale.price)} · khách đã trả {vnd(sale.paid)}
        </p>
        <p className="mt-1 text-xs text-muted">Hàng sẽ quay lại kho để bán tiếp, đơn không còn tính là đã bán.</p>
      </div>
      <Field name="refund">
        <label className="label">Tiền hoàn lại khách (triệu đồng)</label>
        <MoneyInput name="refund" defaultValue={sale.paid} placeholder="0" autoFocus />
        <p className="mt-1 text-xs text-muted">
          Mặc định hoàn đủ số khách đã trả; tối đa {vnd(sale.paid)}. Phần không hoàn (đã trả − hoàn lại) được tính là doanh thu / lợi nhuận.
        </p>
      </Field>
      <Field name="returnedAt">
        <label className="label">Ngày hoàn <Req /></label>
        <DatePicker name="returnedAt" defaultValue={todayVN()} />
      </Field>
      <div>
        <label className="label">Lý do hoàn</label>
        <textarea className="field" name="reason" rows={2} placeholder="VD: khách đổi ý, không vừa size…" />
      </div>
    </SheetForm>
  );
}

/** Hộp thoại xác nhận xoá dùng chung (đơn hàng, chi phí) */
export function ConfirmDelete({
  open,
  onClose,
  title,
  detail,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  detail?: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onClose={onClose} small>
      <div className="p-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-rose-soft text-rose">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
          </svg>
        </span>
        <h2 className="mt-4 font-serif text-2xl font-semibold">{title}</h2>
        {detail && <p className="mt-1.5 break-words text-sm text-muted">{detail}</p>}
        <p className="mt-1 text-xs text-muted">Thao tác này không thể hoàn tác.</p>
        <div className="mt-5 flex gap-3">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose} disabled={pending}>
            Huỷ
          </button>
          <button
            type="button"
            autoFocus
            disabled={pending}
            onClick={() =>
              start(async () => {
                await onConfirm();
                onClose();
              })
            }
            className="btn flex-1 !bg-danger !bg-none text-white"
          >
            {pending ? "Đang xoá…" : "Xoá"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function SaleRowActions({ sale, hideButtons = false }: { sale: Sale; hideButtons?: boolean }) {
  const [collecting, setCollecting] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [returning, setReturning] = useState(false);
  const [undoing, startUndo] = useTransition();
  const router = useRouter();
  const close = () => setOpen(false);
  const returned = !!sale.returnedAt;
  return (
    <>
      <div className="row-actions flex items-center justify-start gap-0.5 xl:justify-end" hidden={hideButtons}>
        {!returned && (
          <button type="button" onClick={() => setReturning(true)} aria-label="Hoàn hàng" data-tip="Hoàn hàng" className="icon-btn tip !text-gold">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />
            </svg>
          </button>
        )}
        {returned && (
          <button
            type="button"
            disabled={undoing}
            onClick={() =>
              startUndo(async () => {
                await unreturnSale(sale.id);
                router.refresh();
              })
            }
            aria-label="Huỷ hoàn"
            data-tip="Huỷ hoàn (bán lại như cũ)"
            className="icon-btn tip !text-gold"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" />
            </svg>
          </button>
        )}
        {!returned && sale.paid < sale.price && (
          <button type="button" onClick={() => setCollecting(true)} aria-label="Thu tiền" data-tip="Thu tiền" className="icon-btn tip !text-jade">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7zM3 7l12-3v3M16 13.5h2" />
            </svg>
          </button>
        )}
        <HistoryButton entity="sale" id={sale.id} title={sale.itemName} />
        {!returned && (
          <button type="button" onClick={() => setOpen(true)} data-edit aria-label="Sửa đơn" data-tip="Sửa đơn" className="icon-btn tip">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4L18.5 9.5a2.1 2.1 0 00-3-3L5 17v3zM14 7l3 3" />
            </svg>
          </button>
        )}
        <button type="button" onClick={() => setConfirming(true)} aria-label="Xoá đơn" data-tip="Xoá đơn" className="icon-btn icon-btn-danger tip tip-danger">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
          </svg>
        </button>
      </div>
      <Dialog open={open} onClose={close}>
        <SaleForm sale={sale} onDone={close} />
      </Dialog>
      <Dialog open={collecting} onClose={() => setCollecting(false)}>
        <CollectForm sale={sale} onDone={() => setCollecting(false)} />
      </Dialog>
      <Dialog open={returning} onClose={() => setReturning(false)}>
        <ReturnForm sale={sale} onDone={() => setReturning(false)} />
      </Dialog>
      <ConfirmDelete
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Xoá đơn này?"
        detail={`${sale.itemName} · ${vnd(sale.price)}`}
        onConfirm={() => deleteSale(sale.id)}
      />
    </>
  );
}
