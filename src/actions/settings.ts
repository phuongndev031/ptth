"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { settings } from "@/db/schema";
import type { FormState } from "@/lib/form-state";

/** Mục tiêu doanh thu tháng (đồng). Để trống / 0 = bỏ mục tiêu. */
export async function saveGoal(_: FormState, fd: FormData): Promise<FormState> {
  const v = Number(String(fd.get("goal") ?? "").replace(/[^\d]/g, "") || 0);
  if (v > 1e13) return { errors: { goal: "Số quá lớn" } };
  if (v <= 0) {
    await db().delete(settings).where(eq(settings.key, "monthly_goal"));
  } else {
    await db()
      .insert(settings)
      .values({ key: "monthly_goal", value: String(v) })
      .onConflictDoUpdate({ target: settings.key, set: { value: String(v) } });
  }
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}
