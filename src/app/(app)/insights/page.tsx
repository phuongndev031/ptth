import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { ProgressBar } from "@/components/progress-bar";
import { fmtDate, num, short, vnd } from "@/lib/format";
import { getInsights, TARGET_MARGIN } from "@/lib/insights";
import { todayVN } from "@/lib/period";

export const dynamic = "force-dynamic";

// dấu cách không ngắt dòng để “₫” và đơn vị (tr, k) không bị tách khỏi số
const m = (n: number) => `${short(n).replace(" ", " ")} ₫`;

function Block({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-serif text-2xl font-semibold">{title}</h2>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="card no-lift p-4">
      <p className="stat-label">{label}</p>
      <p className="tnum mt-1.5 text-2xl font-bold leading-tight">{children}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export default async function Plan() {
  const d = await getInsights();
  const p = d.plan;
  const today = todayVN();
  const mm = today.slice(5, 7);

  const pct = p.goal > 0 ? Math.min(100, (p.monthRev / p.goal) * 100) : 0;
  const pace = p.goal > 0 ? (p.monthRev >= p.expected * 1.05 ? "ahead" : p.monthRev >= p.expected * 0.85 ? "on" : "behind") : null;

  const reorderStyle = {
    no: { chip: "bg-jade-soft text-jade", label: "Chưa" },
    soon: { chip: "bg-gold/15 text-gold", label: "Sắp" },
    now: { chip: "bg-rose text-white", label: "Ngay" },
  }[p.reorder.answer];

  const chores: { text: string; href?: string }[] = [];
  if (p.overdueCount) chores.push({ text: `${p.overdueCount} khoản nợ đã quá hạn, hãy nhắc khách`, href: "/orders?status=debt" });
  if (p.unlinked) chores.push({ text: `${p.unlinked} đơn chưa gắn vào lô nào. Nếu hàng lấy từ lô nhập thì gắn lại, kẻo kho bị tính thừa`, href: "/orders" });
  if (p.noShip.length) chores.push({ text: `Lô ${p.noShip.join(", ")} chưa có chi phí “Ship lô hàng”. Nếu có ship thì ghi vào, kẻo lãi bị tính cao hơn thực tế`, href: "/expenses" });
  if (p.noDueCount) chores.push({ text: `${p.noDueCount} đơn nợ chưa có ngày hẹn thu, nên chưa được nhắc`, href: "/orders?status=debt" });

  return (
    <div className="page-in space-y-7">
      <header>
        <p className="eyebrow">Tháng {mm}</p>
        <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Kế hoạch tháng</h1>
        <p className="mt-1 text-sm text-muted">Để đạt mục tiêu cần bán bao nhiêu, nhập gì, bán giá nào</p>
      </header>

      {/* 1. Mục tiêu */}
      <Block title="Đang ở đâu so với mục tiêu">
        {p.goal <= 0 ? (
          <div className="card no-lift p-5 text-sm">
            Bạn chưa đặt mục tiêu doanh thu tháng. Hãy đặt ở thẻ <b>Mục tiêu tháng</b> trên trang <Link href="/" className="font-semibold text-jade underline">Tổng quan</Link> để kế hoạch tính được cần bán bao nhiêu.
          </div>
        ) : (
          <div className="card no-lift space-y-3 p-4 lg:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="tnum text-2xl font-bold lg:text-3xl">
                <CountUp value={p.monthRev} fmt="vnd" /> <span className="text-base font-medium text-muted">/ {vnd(p.goal)}</span>
              </p>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${pace === "ahead" ? "bg-jade-soft text-jade" : pace === "on" ? "bg-gold/15 text-gold" : "bg-rose-soft text-rose"}`}
              >
                {pace === "ahead" ? "Nhanh hơn kế hoạch" : pace === "on" ? "Đúng nhịp" : "Chậm hơn kế hoạch"}
              </span>
            </div>
            <ProgressBar pct={pct} label="Tiến độ mục tiêu tháng" />
            <p className="text-sm text-muted">
              Hôm nay là ngày {p.dayNow} (tháng có {p.daysInMonth} ngày). Theo nhịp đều thì lúc này nên đạt khoảng <b className="text-ink">{m(p.expected)}</b>, còn {p.daysLeft} ngày nữa hết tháng.
            </p>
            <div className="grid gap-3 border-t border-line/70 pt-3 sm:grid-cols-3">
              <div>
                <p className="stat-label">Dự kiến hết tháng</p>
                <p className="tnum mt-1 whitespace-nowrap text-lg font-bold">{p.revPerDay > 0 ? <CountUp value={p.forecast} fmt="vnd" /> : "—"}</p>
                <p className={`text-xs ${p.forecastGap > 0 ? "text-rose" : "text-jade"}`}>
                  {p.revPerDay <= 0
                    ? "chưa đủ dữ liệu bán"
                    : p.forecastGap > 0
                      ? `thiếu ${vnd(p.forecastGap)} so với mục tiêu${p.forecastCapped ? " (đã hết hàng để bán, cần nhập thêm)" : ""}`
                      : `vượt mục tiêu ${vnd(-p.forecastGap)}${p.forecastCapped ? " (nếu bán hết kho)" : ""}`}
                  {p.revPerDay > 0 && p.shortData ? ` · mới ${p.windowDays} ngày dữ liệu, chỉ để tham khảo` : ""}
                </p>
              </div>
              <div>
                <p className="stat-label">Lãi ròng tháng này</p>
                <p className={`tnum mt-1 whitespace-nowrap text-lg font-bold ${p.monthProfit < 0 ? "text-rose" : "text-jade"}`}>
                  <CountUp value={p.monthProfit} fmt="vnd" />
                </p>
                <p className="text-xs text-muted">
                  đạt đủ mục tiêu thì lãi ≈ {vnd(Math.round(p.profitAtGoal))} (biên {Math.round(p.profitMargin * 100)}% sau chi phí)
                </p>
              </div>
              <div>
                <p className="stat-label">Tiền đã thu thật</p>
                <p className="tnum mt-1 whitespace-nowrap text-lg font-bold">
                  <CountUp value={p.monthPaid} fmt="vnd" />
                </p>
                <p className={`text-xs ${p.monthOwed > 0 ? "text-rose" : "text-muted"}`}>
                  {p.monthOwed > 0 ? `còn ${vnd(p.monthOwed)} khách chưa trả (đơn tháng này)` : "các đơn tháng này đã thu đủ"}
                </p>
              </div>
            </div>
          </div>
        )}
      </Block>

      {/* 2. Cần làm gì */}
      {p.goal > 0 && (
        <Block title="Cần làm gì để đạt mục tiêu">
          {p.gap <= 0 ? (
            <div className="card no-lift !border-jade/50 p-5 text-[15px] font-semibold text-jade">Đã đạt mục tiêu tháng này. Từ đây là phần lãi thêm.</div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Còn thiếu" hint="doanh thu">
                  <CountUp value={p.gap} fmt="vnd" />
                </Stat>
                <Stat label="Cần bán thêm" hint={p.avgOrder > 0 ? `đơn, giá TB ~${m(p.avgOrder)}/đơn (giá từng vòng khác nhau)` : undefined}>
                  {p.ordersNeeded != null ? <CountUp value={p.ordersNeeded} /> : "—"} <span className="text-sm font-medium text-muted">đơn</span>
                </Stat>
                <Stat label="Mỗi ngày" hint="trung bình">
                  <CountUp value={p.perDay} fmt="vnd" />
                </Stat>
              </div>
              <div className={`card no-lift p-4 text-[15px] leading-relaxed lg:p-5 ${p.shortfall > 0 ? "!border-gold/60" : ""}`}>
                {p.shortfall <= 0 ? (
                  <>
                    <b className="text-jade">Kho hiện tại đủ để đạt mục tiêu, nếu bán kịp trong tháng{p.revPerDay > 0 && p.forecastGap > 0 ? ` (nhịp hiện tại chưa kịp, cần đẩy nhanh hơn)` : ""}.</b> Bán hết {num(d.kpis.stockUnits)} vòng còn lại với mức lãi như đang bán (giá bán ≈ {p.markup.toFixed(2).replace(".", ",")} lần giá vốn) thu thêm khoảng <b><CountUp value={p.stockPotential} fmt="vnd" /></b>, đủ cho phần còn thiếu <CountUp value={p.gap} fmt="vnd" />.
                  </>
                ) : (
                  <>
                    <b className="text-gold">Ngay cả bán hết kho hiện tại cũng chưa đủ.</b> Mức tối đa: {num(d.kpis.stockUnits)} vòng còn lại thu thêm khoảng <b><CountUp value={p.stockPotential} fmt="vnd" /></b>, vẫn thiếu khoảng <b><CountUp value={p.shortfall} fmt="vnd" /></b>.
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80">
                      <li>
                        Hoặc <b>nhập thêm một lô</b> khoảng <CountUp value={p.extraCapital} fmt="vnd" /> vốn và bán kịp trong tháng.
                      </li>
                      <li>
                        Hoặc <b>hạ mục tiêu</b> xuống khoảng <CountUp value={p.monthRev + p.stockPotential} fmt="vnd" /> cho sát thực tế.
                      </li>
                    </ul>
                  </>
                )}
              </div>
            </>
          )}
          {p.shortData && (
            <p className="text-xs text-muted">Mới có {p.windowDays} ngày dữ liệu bán nên các con số trên còn dao động nhiều, sẽ chính xác dần.</p>
          )}
        </Block>
      )}

      {/* 3. Nhập thêm? */}
      <Block title="Có nên nhập thêm hàng?">
        <div className="card no-lift flex items-start gap-4 p-4 lg:p-5">
          <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-lg font-bold ${reorderStyle.chip}`}>{reorderStyle.label}</span>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-snug">{p.reorder.headline}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{p.reorder.detail}</p>
          </div>
        </div>
        {d.batchRows.length > 0 && (
          <ul className="card no-lift divide-y divide-line/70">
            {d.batchRows.map((b) => (
              <li key={b.id} className="space-y-2 px-4 py-3.5 lg:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">
                    {b.name} <span className="font-normal text-muted">· {fmtDate(b.importedAt)}</span>
                  </p>
                  <p className="tnum shrink-0 text-xs text-muted">
                    bán {b.sold}/{b.quantity} vòng · {Math.round(b.sellThrough * 100)}% vốn
                  </p>
                </div>
                <ProgressBar pct={b.sellThrough * 100} label={`Đã bán ${Math.round(b.sellThrough * 100)}% vốn của lô`} />
                {b.remaining > 0 && <p className="tnum text-xs text-muted">Còn {b.remaining} vòng, vốn còn trong kho {m(b.remainingCost)}</p>}
                <p className={`tnum text-xs font-medium ${b.recouped >= 0 ? "text-jade" : "text-gold"}`}>
                  {b.recouped >= 0
                    ? `Đã hoàn vốn, lãi ${vnd(b.recouped)}`
                    : `Thu về ${vnd(b.revenue)} / vốn ${vnd(b.totalCost + b.shipCost)}, cần bán thêm ${vnd(-b.recouped)} để hoàn vốn`}
                </p>
              </li>
            ))}
            <li className="px-4 py-3 text-xs text-muted lg:px-5">Thanh tiến độ tính theo tiền vốn chứ không đếm số vòng, vì vòng 5 triệu và vòng 1 triệu không nặng bằng nhau.</li>
          </ul>
        )}

        {d.plan.bandRows.length > 0 && (
          <div className="card no-lift p-4 lg:p-5">
            <p className="font-semibold">Nên nhập mức giá nào?</p>
            <p className="text-xs text-muted">Tính trên các đơn hàng của mình đã bán, chia theo giá vốn từng vòng</p>
            <ul className="mt-2 divide-y divide-line/70 text-sm">
              {d.plan.bandRows.map((b) => (
                <li key={b.key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                  <span className="font-medium">
                    {b.label}
                    {d.plan.bestBand === b.key && <span className="ml-2 rounded-full bg-jade-soft px-2 py-0.5 text-[11px] font-semibold text-jade">lãi nhiều nhất</span>}
                  </span>
                  <span className="tnum text-muted">
                    {b.count} đơn · lãi {m(b.gross)} · biên {Math.round(b.margin * 100)}%
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted">
              Lô tới nên trộn nhiều mức giá: vòng rẻ bán nhanh giúp quay vòng vốn, vòng đắt kéo tổng lãi. Nghiêng về mức đang cho lãi và biên tốt{d.n < 15 ? ` (mới ${d.n} đơn nên chỉ để tham khảo)` : ""}.
            </p>
          </div>
        )}
      </Block>

      {/* 4. Giá */}
      <Block title="Giá nên bán từ" sub={`Để còn lãi khoảng ${Math.round(TARGET_MARGIN * 100)}% sau khi trừ ship, kiểm định = giá vốn ÷ ${(1 - TARGET_MARGIN).toFixed(1).replace(".", ",")}`}>
        {p.belowFloor.length > 0 && (
          <div className="card no-lift !border-rose/40 p-4 lg:p-5">
            <p className="font-semibold text-rose">{p.belowFloor.length} đơn tháng này bán thấp hơn mức nên bán</p>
            <ul className="mt-2 divide-y divide-line/70 text-sm">
              {p.belowFloor.map((x) => (
                <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                  <span className="font-medium">{x.name}</span>
                  <span className="tnum text-muted">
                    bán {m(x.price)} · lãi {Math.round(x.margin * 100)}% · nên từ <b className="text-ink">{m(x.floor)}</b>
                    {x.lost > 0 && <span className="text-rose"> (thiếu {m(x.lost)})</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {d.batchRows.some((b) => b.remaining > 0) ? (
          <ul className="card no-lift divide-y divide-line/70">
            {d.batchRows
              .filter((b) => b.remaining > 0)
              .map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3.5 lg:px-5">
                  <div>
                    <p className="font-medium">{b.name}</p>
                    <p className="text-xs text-muted">
                      Còn {b.remaining} vòng · vốn còn lại trung bình {m(b.remainingCost / b.remaining)}/vòng
                    </p>
                  </div>
                  <p className="tnum text-right">
                    <span className="text-xs text-muted">giá sàn mỗi vòng = giá vốn × </span>
                    <b className="text-xl text-jade">{b.floorMult.toFixed(2).replace(".", ",")}</b>
                  </p>
                  <p className="tnum w-full text-xs text-muted">
                    VD: vòng vốn {m(1e6)} nên bán từ {m(Math.ceil((1e6 * b.floorMult) / 1e4) * 1e4)} · vốn {m(2e6)} từ {m(Math.ceil((2e6 * b.floorMult) / 1e4) * 1e4)} · vốn {m(5e6)} từ {m(Math.ceil((5e6 * b.floorMult) / 1e4) * 1e4)}
                  </p>
                </li>
              ))}
          </ul>
        ) : (
          <p className="card no-lift p-4 text-sm text-muted">Kho đang trống nên chưa có giá sàn để gợi ý.</p>
        )}
        <p className="text-xs text-muted">Mỗi vòng có giá vốn riêng nên giá sàn tính theo từng vòng (hệ số đã gồm ship của lô), không dùng một giá chung cho cả lô. Với CTV mua về bán lại, có thể lãi thấp hơn một chút nhưng không nên dưới 25%.</p>
      </Block>

      {/* 5. Dọn số liệu */}
      <Block title="Việc cần làm để số liệu chính xác">
        {chores.length === 0 ? (
          <p className="card no-lift p-4 text-sm text-jade">Số liệu đã gọn gàng, không có việc tồn đọng.</p>
        ) : (
          <ul className="card no-lift divide-y divide-line/70">
            {chores.map((c, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-3.5 text-sm leading-relaxed lg:px-5">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />
                <span className="flex-1">{c.text}</span>
                {c.href && (
                  <Link href={c.href} className="shrink-0 font-semibold text-jade underline">
                    Mở
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Block>

      <p className="text-xs leading-relaxed text-muted">
        Tính tự động từ dữ liệu của bạn ({num(d.n)} đơn), chỉ là gợi ý tham khảo. Mức lãi 30% / 25% và quy tắc nhập khi kho còn đủ bán 2 tuần là ngưỡng chung, hãy điều chỉnh theo thực tế của shop.
      </p>
    </div>
  );
}
