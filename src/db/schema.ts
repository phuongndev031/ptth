import { bigint, boolean, date, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Lô hàng nhập: mỗi đơn bán (1 vòng) có thể thuộc về một lô */
export const batches = pgTable("batches", {
  id: serial("id").primaryKey(),
  importedAt: date("imported_at").notNull(),
  name: text("name").notNull(),
  supplier: text("supplier"),
  /** Tổng tiền nhập cả lô (đồng) */
  totalCost: bigint("total_cost", { mode: "number" }).notNull(),
  /** Số vòng nhập về */
  quantity: integer("quantity").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm */
  deletedAt: timestamp("deleted_at"),
});

export type Batch = typeof batches.$inferSelect;

export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  /** Đơn này bán từ lô nào (null = không thuộc lô) */
  batchId: integer("batch_id").references(() => batches.id, { onDelete: "set null" }),
  soldAt: date("sold_at").notNull(),
  itemName: text("item_name").notNull(),
  category: text("category").notNull(),
  cost: bigint("cost", { mode: "number" }).notNull().default(0),
  price: bigint("price", { mode: "number" }).notNull(),
  /** Số tiền khách đã trả. paid < price = còn nợ / đã cọc */
  paid: bigint("paid", { mode: "number" }).notNull().default(0),
  /** Hẹn thu nốt vào ngày này (chỉ khi chưa thu đủ) */
  dueAt: date("due_at"),
  customer: text("customer"),
  note: text("note"),
  /** Đơn bán hộ: `cost` là giá chủ shop lấy lại; doanh thu/lợi nhuận chỉ tính phần chênh */
  consigned: boolean("consigned").notNull().default(false),
  /** Tên chủ shop (chỉ với đơn bán hộ) */
  ownerName: text("owner_name"),
  /**
   * Khách trả hàng: có ngày = đơn đã hoàn. Hàng quay lại kho (không tính là đã bán, không có giá vốn),
   * khách được hoàn `refundAmount`; phần giữ lại (paid − refundAmount) vẫn là doanh thu / lợi nhuận.
   */
  returnedAt: date("returned_at"),
  /** Số tiền đã hoàn lại cho khách (≤ paid) */
  refundAmount: bigint("refund_amount", { mode: "number" }).notNull().default(0),
  returnReason: text("return_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm: có giá trị = đã xoá, ẩn khỏi mọi báo cáo */
  deletedAt: timestamp("deleted_at"),
});

export type Sale = typeof sales.$inferSelect;

/** Chi phí khác: ship lô hàng, ship đơn, đóng gói… Có thể gắn trực tiếp với 1 đơn bán. */
export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  spentAt: date("spent_at").notNull(),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  saleId: integer("sale_id").references(() => sales.id, { onDelete: "set null" }),
  /** Chi phí “Ship lô hàng” thuộc lô nhập nào */
  batchId: integer("batch_id").references(() => batches.id, { onDelete: "set null" }),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm: có giá trị = đã xoá, ẩn khỏi mọi báo cáo */
  deletedAt: timestamp("deleted_at"),
});

export type Expense = typeof expenses.$inferSelect;
export type ExpenseRow = Expense & { saleName: string | null; batchName: string | null };

/** Một thay đổi của một trường: giá trị cũ → mới (đã định dạng sẵn để hiển thị) */
export type AuditChange = { label: string; from: string | null; to: string | null };

/** Lịch sử chỉnh sửa bản ghi (đơn hàng, lô hàng, chi phí) */
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  /** sale | batch | expense */
  entity: text("entity").notNull(),
  entityId: integer("entity_id").notNull(),
  /** create | update | delete | payment */
  action: text("action").notNull(),
  /** Tên bản ghi tại thời điểm đó (VD: tên sản phẩm) */
  title: text("title").notNull(),
  changes: jsonb("changes").$type<AuditChange[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AuditEntry = typeof auditLog.$inferSelect;

/** Cài đặt dạng khoá–giá trị (VD: monthly_goal) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
