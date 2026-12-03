import { BatchRowActions, NewBatchButton } from "@/components/batch-dialog";
import { ClickRow } from "@/components/click-row";
import { CountUp } from "@/components/count-up";
import { ProgressBar } from "@/components/progress-bar";
import { PAGE_SIZE, Pagination, pageOf } from "@/components/pagination";
import { fmtDate, num, short, vnd } from "@/lib/format";
import { listBatches } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Batches({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const all = await listBatches();
  const page = Math.min(pageOf(sp.page), Math.max(1, Math.ceil(all.length / PAGE_SIZE)));
  const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalCost = all.reduce((s, b) => s + b.totalCost + b.shipCost, 0);
  const qty = all.reduce((s, b) => s + b.quantity, 0);
  const left = all.reduce((s, b) => s + b.remaining, 0);
  // vốn đang tồn = giá vốn trung bình × số vòng còn lại của từng lô
  const stockValue = all.reduce((s, b) => s + b.remainingCost, 0);

  return (
    <div className="page-in space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Kho hàng</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Nhập hàng</h1>
          <p className="mt-1 text-sm text-muted">Quản lý các lô vòng nhập về và số đã bán</p>
        </div>
        <NewBatchButton />
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Số lô</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]"><CountUp value={all.length} /></p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Tổng vốn nhập (gồm ship)</p>
          <p className="tnum mt-1.5 truncate text-xl font-bold sm:text-2xl lg:text-[28px]">
            <CountUp value={totalCost} fmt="short" />
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Vòng còn tồn</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">
            <CountUp value={left} />
            <span className="ml-1 text-sm font-medium text-muted">/ {num(qty)}</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Vốn đang tồn</p>
          <p className="tnum mt-1.5 truncate text-xl font-bold text-jade sm:text-2xl lg:text-[28px]">
            <CountUp value={stockValue} fmt="short" />
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
      </section>

      {rows.length === 0 ? (
        <div className="card no-lift flex flex-col items-center px-6 py-16 text-center">
          <h2 className="font-serif text-2xl font-semibold">Chưa có lô hàng nào</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">Nhập lô đầu tiên để theo dõi số vòng đã bán và còn lại.</p>
          <div className="mt-5">
            <NewBatchButton />
          </div>
        </div>
      ) : (
        <ul className="card no-lift divide-y divide-line/70 overflow-hidden">
          {rows.map((b) => {
            const pct = Math.min(100, Math.round((b.sold / b.quantity) * 100));
            const out = b.remaining <= 0;
            const low = !out && b.remaining <= Math.max(1, Math.floor(b.quantity * 0.2));
            return (
              <ClickRow key={b.id} className="order-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 lg:px-5">
                <div className="min-w-0">
                  <p className="truncate font-medium leading-snug">
                    {b.name} <span className="font-normal text-muted">· {fmtDate(b.importedAt)}</span>
                  </p>
                  {(b.supplier || b.note) && (
                    <p className="truncate text-xs text-muted">{[b.supplier, b.note].filter(Boolean).join(" · ")}</p>
                  )}
                  <div className="mt-2.5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                    <div className="w-full flex-1">
                      <ProgressBar pct={pct} label={`Đã bán ${b.sold}/${b.quantity}`} />
                    </div>
                    <p className={`tnum shrink-0 text-xs font-medium ${out ? "text-rose" : low ? "text-gold" : "text-muted"}`}>
                      {out ? "Hết hàng" : low ? `Sắp hết · còn ${b.remaining}` : `Còn ${b.remaining}`} · đã bán {b.sold}/{b.quantity}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="tnum font-semibold">{vnd(b.totalCost + b.shipCost)}</p>
                  <p className="tnum text-xs text-muted">
                    {b.shipCost > 0 ? (
                      <>
                        {vnd(b.totalCost)} nhập + <span className="font-medium text-rose">{vnd(b.shipCost)} ship</span>
                      </>
                    ) : (
                      "chưa có chi phí ship"
                    )}
                  </p>
                  <p className="tnum text-xs text-muted">TB {vnd(b.unitCost)}/vòng</p>
                  <p className="tnum text-xs text-jade">
                    {b.recouped >= 0 ? `Đã hoàn vốn, lãi ${vnd(b.recouped)}` : `Thu về ${vnd(b.revenue)}`}
                  </p>
                </div>
                <div className="col-span-2 flex justify-start xl:justify-end">
                  <BatchRowActions batch={b} />
                </div>
              </ClickRow>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={all.length} href={(p) => (p > 1 ? `/batches?page=${p}` : "/batches")} unit="lô" />
    </div>
  );
}
