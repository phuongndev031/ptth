import { NextRequest } from "next/server";
import { listSales, parseBatchIds } from "@/lib/queries";
import { resolvePeriod } from "@/lib/period";

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const { from, to } = resolvePeriod(sp);
  const rows = await listSales({ from, to, category: sp.category, q: sp.q, kind: sp.kind === "own" || sp.kind === "consigned" ? sp.kind : undefined, batches: parseBatchIds(sp.b), returned: sp.ret === "1" });
  const head = ["Ngày", "Sản phẩm", "Loại", "Giá bán", "Giá vốn / giá chủ shop", "Lợi nhuận", "Bán hộ (chủ shop)", "Khách hàng", "Ghi chú", "Hoàn hàng", "Tiền hoàn lại"];
  const lines = rows.map((r) =>
    [
      r.soldAt,
      r.itemName,
      r.category,
      r.price,
      r.returnedAt ? 0 : r.cost,
      r.returnedAt ? r.paid - r.refundAmount : r.price - r.cost,
      r.consigned ? r.ownerName || "Bán hộ" : "",
      r.customer,
      r.note,
      r.returnedAt ?? "",
      r.returnedAt ? r.refundAmount : "",
    ]
      .map(esc)
      .join(","),
  );
  const csv = "﻿" + [head.map(esc).join(","), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="doanh-thu_${from}_${to}.csv"`,
    },
  });
}
