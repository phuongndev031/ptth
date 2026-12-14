import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { expenses, sales } from "@/db/schema";
import { short, vnd } from "./format";
import { todayVN } from "./period";
import { getGoal, listBatches } from "./queries";

export type Tone = "act" | "warn" | "good" | "info";
export type Tip = { area: "Nhập hàng" | "Bán hàng" | "Thu tiền" | "Chi phí"; tone: Tone; title: string; body: string };

const DAY = 86400_000;
const t = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const addDays = (iso: string, n: number) => new Date(t(iso) + n * DAY).toISOString().slice(0, 10);
const diffDays = (a: string, b: string) => Math.round((t(b) - t(a)) / DAY);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const DOW = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

/** Biên lợi nhuận tối thiểu mà ta khuyên giữ khi định giá */
export const TARGET_MARGIN = 0.3;

/**
 * Phân tích số liệu kinh doanh bằng các quy tắc cố định (không dùng AI):
 * tốc độ bán, tồn kho, biên lợi nhuận, công nợ, chi phí… rồi quy ra gợi ý nhập / bán.
 */
export async function getInsights() {
  const today = todayVN();
  const [allRows, exps, batches, goal] = await Promise.all([
    // chỉ lấy các cột cần dùng
    db()
      .select({
        id: sales.id,
        itemName: sales.itemName,
        batchId: sales.batchId,
        soldAt: sales.soldAt,
        category: sales.category,
        cost: sales.cost,
        price: sales.price,
        paid: sales.paid,
        dueAt: sales.dueAt,
        customer: sales.customer,
        consigned: sales.consigned,
        returnedAt: sales.returnedAt,
        refundAmount: sales.refundAmount,
      })
      .from(sales)
      .where(isNull(sales.deletedAt)),
    db()
      .select({ spentAt: expenses.spentAt, kind: expenses.kind, amount: expenses.amount, batchId: expenses.batchId })
      .from(expenses)
      .where(isNull(expenses.deletedAt)),
    listBatches(),
    getGoal(),
  ]);

  // Đơn đã hoàn: không còn là đơn bán (hàng về kho), chỉ phần giữ lại (đã thu − đã hoàn) là doanh thu / lãi
  const rows = allRows.filter((s) => !s.returnedAt);
  const keptRows = allRows.filter((s) => s.returnedAt);
  const kept = (s: (typeof allRows)[number]) => s.paid - s.refundAmount;
  const rev = (s: (typeof rows)[number]) => (s.consigned ? s.price - s.cost : s.price);
  const gross = (s: (typeof rows)[number]) => s.price - s.cost;
  const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
  /** tiền giữ lại từ đơn hoàn bán từ ngày `from` */
  const keptFrom = (from: string, to = "9999-12-31") => sum(keptRows.filter((s) => s.soldAt >= from && s.soldAt < to), kept);

  const n = rows.length;
  const d30 = addDays(today, -29);
  const d60 = addDays(today, -59);
  const cur = rows.filter((s) => s.soldAt >= d30);
  const prev = rows.filter((s) => s.soldAt >= d60 && s.soldAt < d30);
  const curRev = sum(cur, rev) + keptFrom(d30);
  const prevRev = sum(prev, rev) + keptFrom(d60, d30);
  const growth = prevRev > 0 ? (curRev - prevRev) / prevRev : null;

  const firstSale = rows.reduce<string | null>((m, s) => (!m || s.soldAt < m ? s.soldAt : m), null);
  const windowDays = firstSale ? Math.min(30, Math.max(7, diffDays(firstSale, today) + 1)) : 30;
  const ownCur = cur.filter((s) => !s.consigned);
  const ownRate = ownCur.length / windowDays; // vòng bán ra mỗi ngày (hàng của mình)

  // ---- Tồn kho
  const stocked = batches.filter((b) => b.remaining > 0);
  const stockUnits = sum(stocked, (b) => b.remaining);
  // Các vòng có giá vốn rất khác nhau (1tr, 2tr, 5tr…), nên tính tồn kho và tốc độ bán theo TIỀN VỐN, không đếm số vòng
  const stockValue = sum(stocked, (b) => b.remainingCost);
  const valueRate = sum(ownCur, (s) => s.cost) / windowDays; // vốn bán ra mỗi ngày
  const coverDays = valueRate > 0 ? stockValue / valueRate : null;
  const reorderQty = Math.max(0, Math.ceil(ownRate * 30 - stockUnits));
  const reorderCapital = Math.max(0, Math.round(valueRate * 30 - stockValue));
  // hệ số ship của từng lô (vốn thực tế / tiền nhập), dùng để cộng ship vào giá vốn từng vòng
  const landedFactor = new Map(batches.map((b) => [b.id, b.totalCost > 0 ? (b.totalCost + b.shipCost) / b.totalCost : 1]));

  const batchRows = batches.map((b) => {
    const age = Math.max(1, diffDays(b.importedAt, today) + 1);
    const rate = b.sold / age;
    const f = landedFactor.get(b.id) ?? 1;
    const remAvg = b.remaining > 0 ? b.remainingCost / b.remaining : b.unitCost;
    return {
      ...b,
      age,
      rate,
      daysLeft: b.remaining > 0 && rate > 0 ? b.remaining / rate : null,
      // đã bán bao nhiêu % VỐN của lô (khác % số vòng vì giá từng vòng khác nhau)
      sellThrough: b.totalCost > 0 ? Math.min(1, b.costSold / b.totalCost) : 0,
      countThrough: b.sold / b.quantity,
      // giá sàn = giá vốn từng vòng (đã gồm ship) ÷ 0,7; lô nhiều mức giá nên đưa ra hệ số thay vì một con số chung
      floorMult: f / (1 - TARGET_MARGIN),
      floor: Math.round(remAvg / (1 - TARGET_MARGIN)),
    };
  });

  // ---- Theo loại sản phẩm
  const catMap = new Map<string, { count: number; rev: number; gross: number }>();
  for (const s of rows) {
    const c = catMap.get(s.category) ?? { count: 0, rev: 0, gross: 0 };
    c.count++;
    c.rev += rev(s);
    c.gross += gross(s);
    catMap.set(s.category, c);
  }
  const catRows = [...catMap.entries()]
    .map(([name, c]) => ({ name, ...c, margin: c.rev > 0 ? c.gross / c.rev : 0 }))
    .sort((a, b) => b.gross - a.gross);

  // ---- Tổng hợp
  const totalGross = sum(rows, gross) + sum(keptRows, kept);
  const totalRev = sum(rows, rev) + sum(keptRows, kept);
  const exp90 = sum(
    exps.filter((e) => e.spentAt >= addDays(today, -89)),
    (e) => e.amount,
  );
  const rev90 =
    sum(
      rows.filter((s) => s.soldAt >= addDays(today, -89)),
      rev,
    ) + keptFrom(addDays(today, -89));
  const margin = totalRev > 0 ? totalGross / totalRev : 0;

  // ---- Công nợ
  const open = rows.filter((s) => s.paid < s.price);
  const owedTotal = sum(open, (s) => s.price - s.paid);
  const overdue = open.filter((s) => s.dueAt && s.dueAt < today);
  const overdueTotal = sum(overdue, (s) => s.price - s.paid);
  const soldValue = sum(rows, (s) => s.price);

  const tips: Tip[] = [];
  const add = (x: Tip) => tips.push(x);

  // ===== NHẬP HÀNG =====
  if (batches.length === 0) {
    add({ area: "Nhập hàng", tone: "info", title: "Chưa có lô nhập nào", body: "Hãy ghi các lô nhập vào mục Nhập hàng để hệ thống tính được tồn kho, tốc độ bán và gợi ý thời điểm nhập tiếp." });
  } else if (stockUnits === 0) {
    add({
      area: "Nhập hàng",
      tone: "act",
      title: "Đã hết hàng tồn — cần nhập lô mới",
      body: ownRate > 0
        ? `Tốc độ bán gần đây khoảng ${(ownRate * 7).toFixed(1).replace(".", ",")} vòng/tuần (vốn ~${short(valueRate * 30)} ₫/tháng). Lô kế tiếp nên cỡ ${short(Math.max(valueRate * 30, 0))} ₫ vốn (đủ bán ~1 tháng), trộn nhiều mức giá, đừng nhập quá nhiều ngay.`
        : "Chưa đủ dữ liệu để ước lượng cỡ lô. Nhập lô vừa phải rồi theo dõi tốc độ bán.",
    });
  } else if (coverDays !== null && coverDays <= 14) {
    add({
      area: "Nhập hàng",
      tone: "act",
      title: `Tồn kho chỉ đủ bán khoảng ${Math.max(1, Math.round(coverDays))} ngày`,
      body: `Còn ${stockUnits} vòng (vốn ${short(stockValue)} ₫), mỗi tháng bán ra khoảng ${short(valueRate * 30)} ₫ vốn. Nên đặt thêm khoảng ${short(Math.max(reorderCapital, 0))} ₫ để đủ ~30 ngày, trộn các mức giá bán chạy; đặt sớm vì hàng về còn mất thời gian vận chuyển và kiểm định.`,
    });
  } else if (coverDays !== null && coverDays > 75) {
    add({
      area: "Nhập hàng",
      tone: "warn",
      title: `Tồn kho đủ bán ~${Math.round(coverDays)} ngày — chưa nên nhập thêm`,
      body: `Đang chôn ${short(stockValue)} ₫ vốn trong ${stockUnits} vòng. Hãy bán bớt (giảm giá có kế hoạch, combo, đẩy qua CTV) trước khi nhập tiếp để vốn quay vòng nhanh.`,
    });
  } else if (coverDays !== null) {
    add({
      area: "Nhập hàng",
      tone: "good",
      title: `Tồn kho ổn: đủ bán ~${Math.round(coverDays)} ngày`,
      body: `Còn ${stockUnits} vòng (vốn ${short(stockValue)} ₫). Khi chỉ còn đủ khoảng 2 tuần thì nên đặt lô mới.`,
    });
  }

  for (const b of batchRows) {
    if (b.remaining > 0 && b.sold === 0 && b.age >= 14) {
      add({ area: "Nhập hàng", tone: "warn", title: `Lô “${b.name}” chưa bán được vòng nào sau ${b.age} ngày`, body: `Đang treo ${short(b.remainingCost)} ₫ vốn. Xem lại giá, ảnh, nơi đăng; thử đẩy qua CTV hoặc giảm giá nhẹ. Không nhập thêm mẫu tương tự cho đến khi lô này có động thái.` });
    } else if (b.remaining > 0 && b.age >= 30 && b.sellThrough < 0.3) {
      add({ area: "Nhập hàng", tone: "warn", title: `Lô “${b.name}” bán chậm (${pct(b.sellThrough)} sau ${b.age} ngày)`, body: `Mới bán ${b.sold}/${b.quantity} vòng, thu hồi ${pct(b.sellThrough)} vốn của lô. Cân nhắc combo hoặc giảm giá để thu hồi vốn, và nhập lần sau ít hơn / đổi mẫu.` });
    }
  }
  const fast = batchRows.filter((b) => b.sold >= 2 && b.sellThrough >= 0.6 && b.age <= 45).sort((a, b) => b.sellThrough - a.sellThrough)[0];
  if (fast) {
    add({ area: "Nhập hàng", tone: "good", title: `Lô “${fast.name}” bán rất nhanh (${pct(fast.sellThrough)} trong ${fast.age} ngày)`, body: `Đây là nguồn / mẫu đáng ưu tiên nhập lại.${fast.recouped >= 0 ? " Lô đã hoàn vốn." : ""}` });
  }
  const unrecouped = batchRows.filter((b) => b.recouped < 0 && b.sold > 0);
  if (unrecouped.length) {
    const left = sum(unrecouped, (b) => -b.recouped);
    add({ area: "Nhập hàng", tone: "info", title: `${unrecouped.length} lô chưa hoàn vốn`, body: `Còn cần thu về ${short(left)} ₫ để hoàn vốn các lô này. Giữ giá không thấp hơn giá sàn ở bảng bên dưới cho các vòng còn lại.` });
  }

  // ===== BÁN HÀNG =====
  if (growth !== null) {
    if (growth >= 0.1) add({ area: "Bán hàng", tone: "good", title: `Doanh thu 30 ngày qua tăng ${pct(growth)}`, body: "Đà bán đang tốt. Đây là lúc đảm bảo đủ hàng và không hạ giá không cần thiết." });
    else if (growth <= -0.1) add({ area: "Bán hàng", tone: "warn", title: `Doanh thu 30 ngày qua giảm ${pct(-growth)}`, body: "So với 30 ngày trước đó. Xem lại tần suất đăng bài / livestream, chăm khách cũ, và kiểm tra có mẫu nào đang bán chậm không." });
  }

  const best = catRows[0];
  if (best && n >= 5 && totalGross > 0) {
    const share = best.gross / totalGross;
    if (catRows.length > 1 && share >= 0.5) {
      add({ area: "Bán hàng", tone: "info", title: `“${best.name}” tạo ${pct(share)} lợi nhuận`, body: `Biên ${pct(best.margin)}, ${best.count} đơn. Tập trung nhập và quảng bá nhóm này, nhưng thử thêm 1–2 mẫu nhóm khác với số lượng nhỏ để không phụ thuộc một dòng hàng.` });
    }
  }
  for (const c of catRows) {
    if (c.count >= 3 && c.margin < 0.2) {
      add({ area: "Bán hàng", tone: "warn", title: `“${c.name}” biên chỉ ${pct(c.margin)}`, body: `Dưới mức an toàn (khoảng ${pct(TARGET_MARGIN)}). Tăng giá chốt, thương lượng giá nhập, hoặc giảm tỉ trọng nhóm này.` });
    }
  }

  if (n >= 3 && margin < TARGET_MARGIN) {
    add({ area: "Bán hàng", tone: margin < 0.2 ? "act" : "warn", title: `Biên lợi nhuận gộp chung ${pct(margin)}, dưới mức an toàn ${pct(TARGET_MARGIN)}`, body: "Chưa tính ship và kiểm định nên lãi thật còn thấp hơn. Nâng giá chốt ở các mẫu bán nhanh, hoặc thương lượng lại giá nhập ở lô sau." });
  }

  const ownWithCost =rows.filter((s) => !s.consigned && s.cost > 0);
  const lowMargin = ownCur.filter((s) => s.cost > 0 && (s.price - s.cost) / s.price < 0.2);
  if (lowMargin.length >= 2) {
    add({ area: "Bán hàng", tone: "warn", title: `${lowMargin.length} đơn 30 ngày qua có biên dưới 20%`, body: `Chiếm ${pct(lowMargin.length / Math.max(1, ownCur.length))} số đơn. Đặt “giá sàn” cho từng lô (giá vốn ÷ ${(1 - TARGET_MARGIN).toFixed(1).replace(".", ",")}) và chỉ xuống dưới khi có lý do rõ (khách sỉ, hàng tồn lâu).` });
  } else if (ownWithCost.length >= 5) {
    add({ area: "Bán hàng", tone: "good", title: "Giá chốt đang giữ được biên tốt", body: `Biên gộp hiện tại ${pct(margin)}. Cứ giữ kỷ luật giá sàn.` });
  }

  if (n >= 20) {
    const byDow = new Array(7).fill(0) as number[];
    for (const s of rows) byDow[new Date(`${s.soldAt}T00:00:00Z`).getUTCDay()] += rev(s);
    const top = byDow.indexOf(Math.max(...byDow));
    add({ area: "Bán hàng", tone: "info", title: `${DOW[top]} là ngày bán tốt nhất`, body: "Dồn bài đăng, livestream hoặc ưu đãi vào ngày này và hôm trước đó để tận dụng lượng khách." });
  }

  const cons = rows.filter((s) => s.consigned);
  if (cons.length >= 1) {
    const consAvg = sum(cons, gross) / cons.length;
    const own = rows.filter((s) => !s.consigned);
    const ownAvg = own.length ? sum(own, gross) / own.length : 0;
    add({
      area: "Bán hàng",
      tone: "info",
      title: `Bán hộ: lãi TB ${short(consAvg)} ₫/đơn${own.length ? ` (hàng của mình ${short(ownAvg)} ₫)` : ""}`,
      body: "Bán hộ không tốn vốn và không rủi ro tồn kho, rất hợp để mở rộng mẫu mã. Thương lượng mức chênh rõ ràng với chủ shop ngay từ đầu, ưu tiên món giá cao, bán chậm mà bạn không muốn tự nhập.",
    });
  }

  if (n >= 10) {
    const byCust = new Map<string, { count: number; rev: number }>();
    for (const s of rows) {
      const k = s.customer?.trim().toLowerCase();
      if (!k) continue;
      const c = byCust.get(k) ?? { count: 0, rev: 0 };
      c.count++;
      c.rev += rev(s);
      byCust.set(k, c);
    }
    const top = [...byCust.entries()].sort((a, b) => b[1].rev - a[1].rev)[0];
    if (top && totalRev > 0 && top[1].rev / totalRev >= 0.4) {
      add({ area: "Bán hàng", tone: "warn", title: `Một khách/CTV chiếm ${pct(top[1].rev / totalRev)} doanh thu`, body: `“${top[0]}” là nguồn chính. Nên chăm sóc tốt nhưng đồng thời mở thêm CTV / kênh khác để không phụ thuộc.` });
    }
    const repeat = [...byCust.values()].filter((c) => c.count >= 2).length;
    if (byCust.size >= 5) {
      add({ area: "Bán hàng", tone: repeat / byCust.size >= 0.3 ? "good" : "info", title: `${repeat}/${byCust.size} khách đã mua từ 2 lần`, body: repeat / byCust.size >= 0.3 ? "Tỉ lệ khách quay lại tốt. Giữ liên lạc và báo mẫu mới cho nhóm này trước." : "Khách quay lại còn ít. Chăm sóc sau bán (hỏi thăm, báo hàng mới) rẻ hơn nhiều so với tìm khách mới." });
    }
  }

  // ===== THU TIỀN =====
  if (overdue.length) {
    add({ area: "Thu tiền", tone: "act", title: `${overdue.length} khoản quá hạn, tổng ${vnd(overdueTotal)}`, body: "Nhắc ngay hôm nay (xem chuông Nhắc nợ). Nợ càng để lâu càng khó đòi; với khách hay trễ, lần sau yêu cầu cọc cao hơn." });
  }
  if (open.length && soldValue > 0 && owedTotal / soldValue >= 0.15) {
    add({ area: "Thu tiền", tone: "warn", title: `Đang bị nợ ${pct(owedTotal / soldValue)} giá trị đã bán`, body: `Tổng ${vnd(owedTotal)} chưa thu. Nên cho nợ chỉ khi đã cọc từ khoảng 50% và có ngày hẹn rõ ràng.` });
  }
  const debtByCust = new Map<string, number>();
  for (const s of open) {
    const k = s.customer?.trim().toLowerCase();
    if (k) debtByCust.set(k, (debtByCust.get(k) ?? 0) + 1);
  }
  const repeatDebtor = [...debtByCust.entries()].filter(([, c]) => c >= 2);
  if (repeatDebtor.length) {
    add({ area: "Thu tiền", tone: "warn", title: `${repeatDebtor.map(([k]) => `“${k}”`).join(", ")} đang nợ từ 2 đơn trở lên`, body: "Hãy thu hết khoản cũ trước khi cho nợ thêm đơn mới." });
  }
  const noDue = open.filter((s) => !s.dueAt);
  if (noDue.length) {
    add({ area: "Thu tiền", tone: "info", title: `${noDue.length} đơn nợ chưa có ngày hẹn thu`, body: "Đặt ngày hẹn để hệ thống nhắc đúng lúc; đơn không hẹn ngày sẽ không bao giờ được nhắc." });
  }
  if (n > 0 && open.length === 0) {
    add({ area: "Thu tiền", tone: "good", title: "Không có khoản nợ nào", body: "Dòng tiền sạch. Nếu muốn tăng doanh số bằng cho nợ, hãy giữ cọc tối thiểu để an toàn." });
  }

  // ===== CHI PHÍ =====
  if (rev90 > 0 && exp90 / rev90 >= 0.1) {
    const kinds = new Map<string, number>();
    for (const e of exps.filter((e) => e.spentAt >= addDays(today, -89))) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + e.amount);
    const topKind = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0];
    add({ area: "Chi phí", tone: "warn", title: `Chi phí khác chiếm ${pct(exp90 / rev90)} doanh thu (90 ngày)`, body: `Khoản lớn nhất: ${topKind?.[0] ?? "—"} (${short(topKind?.[1] ?? 0)} ₫). Gộp ship theo lô lớn thay vì lẻ, và tính phí ship vào giá bán hoặc thu riêng của khách.` });
  } else if (exps.length && rev90 > 0) {
    add({ area: "Chi phí", tone: "good", title: `Chi phí khác chỉ ${pct(exp90 / rev90)} doanh thu`, body: "Đang ở mức nhẹ. Đảm bảo vẫn ghi đủ mọi khoản (ship, kiểm định) để lợi nhuận phản ánh đúng." });
  }

  // ===== KẾ HOẠCH THÁNG =====
  const [yy, mm] = today.split("-").map(Number);
  const monthStart = `${today.slice(0, 8)}01`;
  const daysInMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const dayNow = Number(today.slice(8));
  const daysLeft = daysInMonth - dayNow + 1; // gồm cả hôm nay
  const monthRows = rows.filter((s) => s.soldAt >= monthStart);
  const monthKept = keptFrom(monthStart);
  const monthRev = sum(monthRows, rev) + monthKept;
  // doanh thu TB mỗi đơn: ưu tiên tháng này (nếu đủ đơn), không thì cả lịch sử
  const avgOrder = monthRows.length >= 3 ? monthRev / monthRows.length : n ? totalRev / n : 0;
  const ownCosted = rows.filter((s) => !s.consigned && s.cost > 0);
  const markup = ownCosted.length ? Math.max(1.1, sum(ownCosted, (s) => s.price) / sum(ownCosted, (s) => s.cost)) : 1.3;
  // doanh thu có thể thu từ kho = vốn còn trong kho × hệ số giá bán/giá vốn thực tế (vòng đắt, vòng rẻ đã tính đúng theo vốn)
  const stockPotential = stockValue * markup;
  const avgStockPrice = stockUnits > 0 ? stockPotential / stockUnits : 0;
  const gap = Math.max(0, goal - monthRev);
  const shortfall = Math.max(0, gap - stockPotential);

  // đơn bán dưới mức lãi tối thiểu (25%) trong tháng
  const belowFloor = monthRows
    .filter((s) => !s.consigned && s.cost > 0 && (s.price - s.cost) / s.price < 0.25)
    .map((s) => {
      // giá vốn của chính vòng này (cộng phần ship của lô nó thuộc về) ÷ 0,7
      const floor = Math.ceil((s.cost * (s.batchId ? landedFactor.get(s.batchId) ?? 1 : 1)) / (1 - TARGET_MARGIN) / 1000) * 1000;
      return { id: s.id, name: s.itemName, price: s.price, cost: s.cost, floor, lost: Math.max(0, floor - s.price), margin: (s.price - s.cost) / s.price };
    })
    .sort((a, b) => b.lost - a.lost);

  // việc dọn dữ liệu để số liệu chính xác
  const unlinked = batches.length ? rows.filter((s) => !s.consigned && s.batchId === null) : [];
  // lô chưa có khoản “Ship lô hàng” nào gắn với nó (hoặc khoản ship đã ghi nhưng chưa chọn lô, trong vòng ±14 ngày)
  const noShip = batches.filter(
    (b) =>
      !exps.some(
        (e) =>
          e.kind === "Ship lô hàng" &&
          (e.batchId === b.id || (e.batchId === null && e.spentAt >= addDays(b.importedAt, -7) && e.spentAt <= addDays(b.importedAt, 14))),
      ),
  );

  // có nên nhập thêm?
  const last = [...batches].sort((a, b) => (a.importedAt < b.importedAt ? 1 : -1))[0];
  // cỡ lô tới tính theo TIỀN VỐN (các vòng giá khác nhau): bằng 100% lô trước nếu đã bán ≥70% vốn, không thì 50%
  const lastSell = last && last.totalCost > 0 ? Math.min(1, last.costSold / last.totalCost) : 0;
  const lastLanded = last ? last.totalCost + last.shipCost : 0;
  const suggestCapital = last ? Math.round((lastLanded * (lastSell >= 0.7 ? 1 : 0.5)) / 1e5) * 1e5 : 0;
  const shortData = windowDays < 14;
  const reorderAtValue = Math.max(0, valueRate * 14); // vốn tồn còn khoảng 2 tuần bán thì đặt lô mới
  let reorder: { answer: "no" | "soon" | "now"; headline: string; detail: string };
  if (!batches.length) {
    reorder = { answer: "now", headline: "Chưa có lô nào", detail: "Hãy ghi lô nhập vào mục Nhập hàng để tính được kho và thời điểm nhập tiếp." };
  } else if (stockUnits === 0) {
    reorder = { answer: "now", headline: "Nên nhập thêm ngay", detail: `Kho đã hết. Lô tới nên cỡ khoảng ${short(suggestCapital)} ₫ vốn, trộn nhiều mức giá (rẻ để quay vòng nhanh, vài món đắt để kéo lãi).` };
  } else if (!shortData && coverDays !== null && coverDays <= 14) {
    reorder = { answer: "soon", headline: "Sắp phải nhập thêm", detail: `Vốn trong kho chỉ đủ bán khoảng ${Math.max(1, Math.round(coverDays))} ngày. Nên đặt lô cỡ ${short(suggestCapital)} ₫ vốn ngay bây giờ, ưu tiên mức giá đang bán chạy.` };
  } else {
    reorder = {
      answer: "no",
      headline: "Chưa cần nhập thêm",
      detail: `Kho còn ${stockUnits} vòng, vốn ${short(stockValue)} ₫. ${shortData ? `Mới có ${windowDays} ngày dữ liệu bán nên chưa biết tốc độ bán thật, hãy chờ thêm 1–2 tuần. ` : ""}${reorderAtValue > 0 ? `Khi vốn tồn chỉ còn khoảng ${short(reorderAtValue)} ₫ thì đặt lô mới` : "Khi kho còn ít thì đặt lô mới"}${suggestCapital ? `, cỡ ${short(suggestCapital)} ₫ vốn` : ""}.`,
    };
  }

  // ---- Phân khúc giá vốn: mức giá nào bán được và sinh lãi nhiều nhất → nên nhập nhiều mức đó
  const BANDS = [
    { key: "low", label: "Dưới 2 triệu", max: 2e6 },
    { key: "mid", label: "2 – 5 triệu", max: 5e6 },
    { key: "high", label: "Từ 5 triệu", max: Infinity },
  ];
  const bandRows = BANDS.map((b, i) => {
    const min = i === 0 ? 0 : BANDS[i - 1].max;
    const list = ownWithCost.filter((s) => s.cost >= min && s.cost < b.max);
    const costSum = sum(list, (s) => s.cost);
    const gp = sum(list, gross);
    return { ...b, count: list.length, gross: gp, margin: costSum > 0 ? gp / sum(list, (s) => s.price) : 0, avgCost: list.length ? costSum / list.length : 0 };
  }).filter((b) => b.count > 0);
  const bestBand = bandRows.length > 1 ? [...bandRows].sort((a, b) => b.gross - a.gross)[0].key : null;

  // ---- Dự báo theo nhịp bán: doanh thu/ngày của cửa sổ gần đây × số ngày còn lại
  const revPerDay = sum(cur, rev) / windowDays;
  // hôm nay đã nằm trong monthRev nên chỉ cộng các ngày sau; không thể bán quá số hàng còn trong kho
  const runRateMore = revPerDay * Math.max(0, daysLeft - 1);
  const forecastCapped = runRateMore > stockPotential;
  const forecast = monthRev + Math.min(runRateMore, stockPotential);
  const forecastGap = goal - forecast; // > 0: dự kiến thiếu; < 0: dự kiến dư

  // ---- Lợi nhuận: lãi gộp − chi phí khác; biên tính theo tháng này (đủ đơn) hoặc cả lịch sử
  const monthExp = sum(exps.filter((e) => e.spentAt >= monthStart), (e) => e.amount);
  const monthProfit = sum(monthRows, gross) + monthKept - monthExp;
  const allProfit = totalGross - sum(exps, (e) => e.amount);
  const profitMargin = monthRows.length >= 3 && monthRev > 0 ? monthProfit / monthRev : totalRev > 0 ? allProfit / totalRev : 0;
  const profitAtGoal = goal * profitMargin;

  // ---- Tiền thực thu trong tháng (theo giá bán các đơn của tháng)
  const monthPaid = sum(monthRows, (s) => Math.min(s.paid, s.price)) + monthKept;
  const monthOwed = sum(monthRows, (s) => Math.max(0, s.price - s.paid));

  const plan = {
    revPerDay,
    forecast,
    forecastCapped,
    forecastGap,
    monthProfit,
    monthExp,
    profitMargin,
    profitAtGoal,
    monthPaid,
    monthOwed,
    goal,
    monthRev,
    monthCount: monthRows.length,
    daysLeft,
    daysInMonth,
    dayNow,
    expected: goal ? (goal * dayNow) / daysInMonth : 0,
    gap,
    avgOrder,
    ordersNeeded: avgOrder > 0 ? Math.ceil(gap / avgOrder) : null,
    perDay: gap / daysLeft,
    markup,
    stockPotential,
    avgStockPrice,
    bandRows,
    bestBand,
    shortfall,
    extraCapital: shortfall / markup,
    belowFloor,
    unlinked: unlinked.length,
    noShip: noShip.map((b) => b.name),
    overdueCount: overdue.length,
    noDueCount: open.filter((s) => !s.dueAt).length,
    reorder,
    shortData,
    windowDays,
  };

  const order: Record<Tone, number> ={ act: 0, warn: 1, info: 2, good: 3 };
  tips.sort((a, b) => order[a.tone] - order[b.tone]);

  return {
    n,
    confidence: n < 15 ? ("low" as const) : n < 40 ? ("mid" as const) : ("ok" as const),
    kpis: { growth, margin, stockValue, stockUnits, coverDays, ownRate, overdueTotal, owedTotal, curRev },
    tips,
    batchRows: batchRows.filter((b) => b.remaining > 0 || b.sold > 0),
    catRows,
    reorderQty,
    plan,
  };
}
