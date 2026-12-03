import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { ProgressBar } from "@/components/progress-bar";
import { fmtDate, num, short } from "@/lib/format";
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
  if (p.noShip.length) chores.push({ text: `Lô ${p.noShip.join(", ")} chưa có chi phí “Ship lô hàng về”. Nếu có ship thì ghi vào, kẻo lãi bị tính cao hơn thực tế`, href: "/expenses" });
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
                <CountUp value={p.monthRev} fmt="short" /> <span className="text-base font-medium text-muted">/ {m(p.goal)}</span>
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
                  {m(p.gap)}
                </Stat>
                <Stat label="Cần bán thêm" hint={p.avgOrder > 0 ? `đơn, ~${m(p.avgOrder)}/đơn` : undefined}>
                  {p.ordersNeeded ?? "—"} <span className="text-sm font-medium text-muted">đơn</span>
                </Stat>
                <Stat label="Mỗi ngày" hint="trung bình">
                  {m(p.perDay)}
                </Stat>
              </div>
              <div className={`card no-lift p-4 text-[15px] leading-relaxed lg:p-5 ${p.shortfall > 0 ? "!border-gold/60" : ""}`}>
                {p.shortfall <= 0 ? (
                  <>
                    <b className="text-jade">Kho hiện tại đủ để đạt mục tiêu.</b> Bán hết {num(d.kpis.stockUnits)} vòng còn lại với mức lãi như đang bán (giá bán ≈ {p.markup.toFixed(2).replace(".", ",")} lần giá vốn) thu thêm khoảng <b>{m(p.stockPotential)}</b>, đủ cho phần còn thiếu {m(p.gap)}.
                  </>
                ) : (
                  <>
                    <b className="text-gold">Chỉ bán hết kho hiện tại thì chưa đủ.</b> {num(d.kpis.stockUnits)} vòng còn lại thu thêm khoảng <b>{m(p.stockPotential)}</b>, vẫn thiếu khoảng <b>{m(p.shortfall)}</b>.
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/80">
                      <li>
                        Hoặc <b>nhập thêm một lô</b> khoảng {m(p.extraCapital)} vốn và bán kịp trong tháng.
                      </li>
                      <li>
                        Hoặc <b>hạ mục tiêu</b> xuống khoảng {m(p.monthRev + p.stockPotential)} cho sát thực tế.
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
                    đã bán {b.sold}/{b.quantity}
                  </p>
                </div>
                <ProgressBar pct={b.sellThrough * 100} label={`Đã bán ${b.sold}/${b.quantity}`} />
              </li>
            ))}
          </ul>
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
                      Còn {b.remaining} vòng · vốn trung bình {m(b.unitCost)}/vòng
                    </p>
                  </div>
                  <p className="tnum text-right">
                    <span className="text-xs text-muted">nên bán từ </span>
                    <b className="text-xl text-jade">{m(b.floor)}</b>
                  </p>
                </li>
              ))}
          </ul>
        ) : (
          <p className="card no-lift p-4 text-sm text-muted">Kho đang trống nên chưa có giá sàn để gợi ý.</p>
        )}
        <p className="text-xs text-muted">Giá vốn mỗi vòng trong lô là trung bình, từng món có giá vốn riêng thì xem theo giá vốn ghi ở đơn. Với CTV mua về bán lại, có thể lãi thấp hơn một chút nhưng không nên dưới 25%.</p>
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
