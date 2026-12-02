import { NextRequest } from "next/server";
import { listSales } from "@/lib/queries";
import { resolvePeriod } from "@/lib/period";

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams);
  const { from, to } = resolvePeriod(sp);
  const rows = await listSales({ from, to, category: sp.category, q: sp.q });
  const head = ["Ngày", "Sản phẩm", "Loại", "Giá bán", "Giá vốn", "Lợi nhuận", "Khách hàng", "Ghi chú"];
  const lines = rows.map((r) =>
    [r.soldAt, r.itemName, r.category, r.price, r.cost, r.price - r.cost, r.customer, r.note]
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
