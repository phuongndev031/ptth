"use server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, type AuditChange } from "@/db/schema";

export type HistoryItem = {
  id: number;
  action: string;
  title: string;
  changes: AuditChange[];
  /** ISO UTC */
  at: string;
};

/** Lịch sử chỉnh sửa của một bản ghi, mới nhất trước */
export async function getHistory(entity: string, id: number): Promise<HistoryItem[]> {
  if (!["sale", "batch", "expense"].includes(entity) || !Number.isInteger(id)) return [];
  const rows = await db()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entity, entity), eq(auditLog.entityId, id)))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(100);
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    title: r.title,
    changes: r.changes,
    at: new Date(r.createdAt).toISOString(),
  }));
}
